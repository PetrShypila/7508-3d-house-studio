// ============================================================
// INTERACTIVE 2D BLUEPRINT WALL EDITOR (TOUCH & MOUSE FRIENDLY)
// Drag wall endpoints on a 3" snap grid, split into L-shapes,
// add/delete walls, with live feet-inches dimension labels!
// ============================================================

const WallEditor2D = (() => {
  let canvas = null;
  let ctx = null;
  let activeFloor = 'basement';
  let selectedWallId = null;
  let dragTarget = null; // { wallId, end: 'p1'|'p2'|'mid', startX, startZ, orig }
  let getState = null;
  let onChange = null;

  const PAD = 42;
  const WORLD_W = 43.0; // X: 0..42
  const WORLD_D = 38.0; // Z: 0..37

  function fmtFeetIn(ft) {
    const totalIn = Math.round(ft * 12);
    const f = Math.floor(totalIn / 12);
    const ins = totalIn % 12;
    return `${f}'-${ins}"`;
  }

  function getScale() {
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(300, rect.width);
    const ch = Math.max(300, rect.height);
    const sx = (cw - PAD * 2) / WORLD_W;
    const sz = (ch - PAD * 2) / WORLD_D;
    const scale = Math.min(sx, sz);
    const ox = (cw - WORLD_W * scale) / 2;
    const oz = (ch - WORLD_D * scale) / 2;
    return { cw, ch, scale, ox, oz };
  }

  function w2c(x, z) {
    const { scale, ox, oz } = getScale();
    return { cx: ox + x * scale, cy: oz + z * scale };
  }

  function c2w(cx, cy) {
    const { scale, ox, oz } = getScale();
    const snap = 0.25; // 3-inch architectural snap grid!
    const x = Math.round(((cx - ox) / scale) / snap) * snap;
    const z = Math.round(((cy - oz) / scale) / snap) * snap;
    return {
      x: Math.max(0.5, Math.min(40.8, x)),
      z: Math.max(0.5, Math.min(36.0, z))
    };
  }

  function draw() {
    if (!canvas || !ctx || !getState) return;
    const state = getState();
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { cw, ch, scale } = getScale();

    // Blueprint dark background
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, cw, ch);

    // 1-foot & 5-foot architectural grid
    for (let gx = 0; gx <= 42; gx++) {
      const p = w2c(gx, 0);
      const p2 = w2c(gx, 37);
      ctx.strokeStyle = gx % 5 === 0 ? 'rgba(56,189,248,0.16)' : 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.cx, p.cy); ctx.lineTo(p2.cx, p2.cy); ctx.stroke();
    }
    for (let gz = 0; gz <= 37; gz++) {
      const p = w2c(0, gz);
      const p2 = w2c(42, gz);
      ctx.strokeStyle = gz % 5 === 0 ? 'rgba(56,189,248,0.16)' : 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.cx, p.cy); ctx.lineTo(p2.cx, p2.cy); ctx.stroke();
    }

    // Compass Labels
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 11px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const topMid = w2c(21, -0.8);
    ctx.fillText('EAST — REAR / LAKE WASHINGTON VIEW', topMid.cx, Math.max(16, topMid.cy));
    const botMid = w2c(21, 37.6);
    ctx.fillText('WEST — FRONT / 56TH AVE NE & CARPORT', botMid.cx, Math.min(ch - 8, botMid.cy));

    // Room floor fills & labels
    Object.values(state.rooms).filter(r => r.floor === activeFloor).forEach(room => {
      room.rects.forEach((rc, idx) => {
        const a = w2c(rc.x1, rc.z1);
        const b = w2c(rc.x2, rc.z2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1;
        ctx.fillRect(a.cx, a.cy, b.cx - a.cx, b.cy - a.cy);
        ctx.strokeRect(a.cx, a.cy, b.cx - a.cx, b.cy - a.cy);
        if (idx === 0) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
          ctx.font = '600 10px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          const shortName = room.name.replace(/^(Main|Basement)\s*—\s*/, '').replace(/\s*\(.*\)/, '');
          ctx.fillText(shortName, (a.cx + b.cx) / 2, (a.cy + b.cy) / 2 + 3);
        }
      });
    });

    // Exterior footprint shell outline
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    if (activeFloor === 'basement') {
      const a = w2c(3.0, 0.0), b = w2c(41.33, 30.0);
      ctx.strokeRect(a.cx, a.cy, b.cx - a.cx, b.cy - a.cy);
    } else if (activeFloor === 'attic') {
      const a = w2c(9.0, 12.25), b = w2c(40.7, 24.30);
      ctx.strokeRect(a.cx, a.cy, b.cx - a.cx, b.cy - a.cy);
      // Draw stairwell cutout outline
      const sa = w2c(13.0, 13.0), sb = w2c(18.1, 20.5);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(sa.cx, sa.cy, sb.cx - sa.cx, sb.cy - sa.cy);
    } else {
      const pts = [
        [0, 0], [41.33, 0], [41.33, 36.54], [31.5, 36.54],
        [31.5, 30.75], [18.1, 30.75], [18.1, 20.75],
        [12.9, 20.75], [12.9, 15.33], [0, 15.33]
      ];
      ctx.beginPath();
      pts.forEach(([px, pz], i) => {
        const p = w2c(px, pz);
        if (i === 0) ctx.moveTo(p.cx, p.cy); else ctx.lineTo(p.cx, p.cy);
      });
      ctx.closePath();
      ctx.stroke();
    }

    // Draw all editable interior walls + dimension labels + draggable handles!
    const walls = state.walls.filter(w => w.floor === activeFloor);
    walls.forEach(w => {
      const p1 = w2c(w.x1, w.z1);
      const p2 = w2c(w.x2, w.z2);
      const isSel = w.id === selectedWallId;
      const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);

      ctx.strokeStyle = isSel ? '#38bdf8' : '#f8fafc';
      ctx.lineWidth = isSel ? Math.max(6, w.thick * scale * 1.4) : Math.max(4, w.thick * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p1.cx, p1.cy);
      ctx.lineTo(p2.cx, p2.cy);
      ctx.stroke();

      // Door gap marker (directly draggable along the wall!)
      if (w.hasDoor) {
        const off = w.doorOffset ?? 0.5;
        const dw = Math.min(len - 0.5, w.doorWidth || 2.5);
        const halfFrac = (dw * 0.5) / Math.max(0.5, len);
        const tA = Math.max(0.03, off - halfFrac);
        const tB = Math.min(0.97, off + halfFrac);
        const ax = p1.cx + (p2.cx - p1.cx) * tA;
        const ay = p1.cy + (p2.cy - p1.cy) * tA;
        const bx = p1.cx + (p2.cx - p1.cx) * tB;
        const by = p1.cy + (p2.cy - p1.cy) * tB;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = Math.max(6, w.thick * scale * 1.4);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        const mx = p1.cx + (p2.cx - p1.cx) * off;
        const my = p1.cy + (p2.cy - p1.cy) * off;
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, my, isSel ? 8 : 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Length callout
      const midX = (p1.cx + p2.cx) / 2;
      const midY = (p1.cy + p2.cy) / 2;
      ctx.fillStyle = isSel ? '#38bdf8' : '#cbd5e1';
      ctx.font = isSel ? 'bold 11px ui-monospace, monospace' : '10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fmtFeetIn(len), midX, midY - 7);

      // Endpoint drag handles
      [p1, p2].forEach(pt => {
        ctx.fillStyle = isSel ? '#38bdf8' : '#64748b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.cx, pt.cy, isSel ? 8 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    });
  }

  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return { x: src.clientX - rect.left, y: src.clientY - rect.top };
  }

  function distToSeg(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  function onDown(e) {
    e.preventDefault();
    const pos = getPointerPos(e);
    const state = getState();
    const walls = state.walls.filter(w => w.floor === activeFloor);

    // 1. Check draggable amber DOOR handles first (generous 18px radius!)
    for (const w of walls) {
      if (!w.hasDoor) continue;
      const p1 = w2c(w.x1, w.z1);
      const p2 = w2c(w.x2, w.z2);
      const off = w.doorOffset ?? 0.5;
      const mx = p1.cx + (p2.cx - p1.cx) * off;
      const my = p1.cy + (p2.cy - p1.cy) * off;
      if (Math.hypot(pos.x - mx, pos.y - my) < 18) {
        selectedWallId = w.id;
        dragTarget = { wallId: w.id, end: 'door' };
        draw();
        return;
      }
    }

    // 2. Check wall endpoints (generous 18px radius for finger touch!)
    for (const w of walls) {
      const p1 = w2c(w.x1, w.z1);
      const p2 = w2c(w.x2, w.z2);
      if (Math.hypot(pos.x - p1.cx, pos.y - p1.cy) < 18) {
        selectedWallId = w.id;
        dragTarget = { wallId: w.id, end: 'p1' };
        draw();
        return;
      }
      if (Math.hypot(pos.x - p2.cx, pos.y - p2.cy) < 18) {
        selectedWallId = w.id;
        dragTarget = { wallId: w.id, end: 'p2' };
        draw();
        return;
      }
    }

    // 2. Check wall segment body (drag whole wall parallel!)
    let bestW = null, bestD = 16;
    for (const w of walls) {
      const p1 = w2c(w.x1, w.z1);
      const p2 = w2c(w.x2, w.z2);
      const d = distToSeg(pos.x, pos.y, p1.cx, p1.cy, p2.cx, p2.cy);
      if (d < bestD) { bestD = d; bestW = w; }
    }
    if (bestW) {
      selectedWallId = bestW.id;
      const wp = c2w(pos.x, pos.y);
      dragTarget = {
        wallId: bestW.id,
        end: 'mid',
        startX: wp.x,
        startZ: wp.z,
        orig: { x1: bestW.x1, z1: bestW.z1, x2: bestW.x2, z2: bestW.z2 }
      };
    } else {
      selectedWallId = null;
      dragTarget = null;
    }
    draw();
  }

  function onMove(e) {
    if (!dragTarget) return;
    e.preventDefault();
    const pos = getPointerPos(e);
    const wp = c2w(pos.x, pos.y);
    const state = getState();
    const w = state.walls.find(x => x.id === dragTarget.wallId);
    if (!w) return;

    if (dragTarget.end === 'door') {
      const dx = w.x2 - w.x1;
      const dz = w.z2 - w.z1;
      const l2 = dx * dx + dz * dz;
      if (l2 > 0.25) {
        let t = ((wp.x - w.x1) * dx + (wp.z - w.z1) * dz) / l2;
        t = Math.max(0.06, Math.min(0.94, t));
        w.doorOffset = Math.round(t * 100) / 100;
      }
    } else if (dragTarget.end === 'p1') {
      w.x1 = wp.x; w.z1 = wp.z;
    } else if (dragTarget.end === 'p2') {
      w.x2 = wp.x; w.z2 = wp.z;
    } else if (dragTarget.end === 'mid') {
      const dx = wp.x - dragTarget.startX;
      const dz = wp.z - dragTarget.startZ;
      w.x1 = Math.max(0.5, Math.min(40.8, dragTarget.orig.x1 + dx));
      w.z1 = Math.max(0.5, Math.min(36.0, dragTarget.orig.z1 + dz));
      w.x2 = Math.max(0.5, Math.min(40.8, dragTarget.orig.x2 + dx));
      w.z2 = Math.max(0.5, Math.min(36.0, dragTarget.orig.z2 + dz));
    }
    draw();
  }

  function onUp() {
    if (dragTarget) {
      dragTarget = null;
      if (onChange) onChange(selectedWallId);
    }
  }

  function init(canvasEl, stateGetter, changeCb) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    getState = stateGetter;
    onChange = changeCb;

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);

    canvas.addEventListener('touchstart', onDown, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    window.addEventListener('resize', draw);
  }

  function setFloor(f) {
    activeFloor = f;
    selectedWallId = null;
    draw();
  }

  function getSelectedId() { return selectedWallId; }
  function setSelectedId(id) { selectedWallId = id; draw(); }

  return { init, draw, setFloor, getSelectedId, setSelectedId, fmtFeetIn };
})();
