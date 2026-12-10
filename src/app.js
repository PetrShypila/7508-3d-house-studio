// ============================================================
// MAIN APPLICATION CONTROLLER — 7508 56TH AVE NE 3D REMODEL STUDIO
// ============================================================

(function () {
  const STORAGE_KEY = 'sandpoint_7508_3d_state_v3';

  function sanitizeState(parsed) {
    if (!parsed || typeof parsed !== 'object') return parsed;
    if (Array.isArray(parsed.customTiles)) {
      parsed.customTiles.forEach(t => {
        if (t && typeof t === 'object' && '_img' in t) delete t._img;
      });
    }
    return parsed;
  }

  function serializeState(st, pretty = false) {
    return JSON.stringify(st, (k, v) => (k && k.startsWith('_') ? undefined : v), pretty ? 2 : 0);
  }

  // Load or initialize state
  function loadInitialState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = sanitizeState(JSON.parse(saved));
        if (parsed && parsed.exterior && parsed.rooms && parsed.walls && parsed.bathrooms) {
          return parsed;
        }
      }
    } catch (_) {}
    return createDefaultHouseState();
  }

  let state = loadInitialState();
  let viewMode = 'exterior'; // 'exterior' | 'main' | 'basement' | 'exploded' | 'dollhouse'
  let navMode = 'orbit'; // 'orbit' | 'pan'
  let editMode = false;
  let activeRoomId = 'base_primary_bath';
  let applySurface = 'floor'; // 'floor' | 'walls' | 'both' | 'backsplash' | 'shower_wall' | 'shower_floor'
  let selectedWallId = null;
  let selectedItemId = null;
  let selectedIsIsland = false;
  let activeLighting = 'daylight';

  // Three.js Core
  const viewport = document.getElementById('viewport');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ec5e6);
  scene.fog = new THREE.FogExp2(0xb8d4eb, 0.0028);

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.25, 600);
  camera.position.set(16, 24, 64);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
  if (THREE.ACESFilmicToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
  }
  viewport.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.screenSpacePanning = true;
  controls.panSpeed = 1.15;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 5;
  controls.maxDistance = 145;
  controls.target.set(21, 10, 18);

  // Smooth screen-space pan helper (used by Mac trackpad 2-finger slide & pan mode)
  function panCameraByPixels(dxPx, dyPx) {
    const dist = camera.position.distanceTo(controls.target);
    const fovRad = (camera.fov * Math.PI) / 180;
    const worldPerPx = (2 * dist * Math.tan(fovRad / 2)) / Math.max(1, renderer.domElement.clientHeight);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    const move = new THREE.Vector3()
      .addScaledVector(right, dxPx * worldPerPx)
      .addScaledVector(up, -dyPx * worldPerPx);
    camera.position.add(move);
    controls.target.add(move);
  }

  // Smooth zoom helper (scale < 1 zooms in, scale > 1 zooms out)
  function zoomCameraByFactor(scale) {
    const offset = camera.position.clone().sub(controls.target);
    const nextLen = Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * scale));
    offset.setLength(nextLen);
    camera.position.copy(controls.target).add(offset);
  }

  function setNavMode(mode) {
    navMode = mode;
    document.getElementById('btnNavOrbit').classList.toggle('active', mode === 'orbit');
    document.getElementById('btnNavPan').classList.toggle('active', mode === 'pan');
    viewport.classList.toggle('pan-mode', mode === 'pan');
    if (mode === 'pan') {
      controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
      controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
      controls.touches.ONE = THREE.TOUCH.PAN;
      controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    } else {
      controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
      controls.touches.ONE = THREE.TOUCH.ROTATE;
      controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    }
  }

  // Smart Trackpad / Wheel handler (capture phase BEFORE OrbitControls!):
  // - Trackpad 2-finger pinch (ctrlKey === true) -> ZOOM
  // - Trackpad 2-finger slide (deltaX !== 0 or smooth pixel deltaY) or Pan mode -> PAN!
  // - Discrete mouse scroll wheel (deltaMode !== 0 or large integer vertical ticks) -> ZOOM
  renderer.domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    camAnim = null;

    if (e.ctrlKey) {
      // macOS trackpad pinch-to-zoom (and Ctrl+wheel zoom)
      const factor = Math.exp(e.deltaY * 0.012);
      zoomCameraByFactor(factor);
      return;
    }

    const isDiscreteMouseWheel = (e.deltaMode !== 0) ||
      (e.deltaX === 0 && Math.abs(e.deltaY) >= 95 && Math.abs(e.deltaY) % 10 === 0);

    if (navMode === 'pan' || e.shiftKey || !isDiscreteMouseWheel) {
      // Smooth 2-finger trackpad PAN (both X & Y!)
      panCameraByPixels(e.deltaX * 1.15, e.deltaY * 1.15);
    } else {
      // Discrete mouse scroll wheel ZOOM
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      zoomCameraByFactor(factor);
    }
  }, { passive: false, capture: true });

  // Spacebar temporary Pan hold (just like CAD / Figma!)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      if (navMode !== 'pan') { setNavMode('pan'); window._spacePanTemp = true; }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && window._spacePanTemp) {
      window._spacePanTemp = false;
      setNavMode('orbit');
    }
  });

  // Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0xdff0ff, 0x5c6b54, 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7e8, 1.18);
  sunLight.position.set(48, 56, 46);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 180;
  sunLight.shadow.camera.left = -48;
  sunLight.shadow.camera.right = 48;
  sunLight.shadow.camera.top = 48;
  sunLight.shadow.camera.bottom = -48;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0xc4dfff, 0.42);
  fillLight.position.set(-40, 28, -32);
  scene.add(fillLight);

  // Warm interior point lights (illuminated gently in cutaway & strongly in Evening mode!)
  const interiorLights = [];
  [[14, 14, 7], [24, 14, 16], [36, 14, 19], [16, 6, 8], [32, 6, 18]].forEach(([lx, ly, lz]) => {
    const pl = new THREE.PointLight(0xffdfb0, 0.25, 28);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
    interiorLights.push(pl);
  });

  // House Container & Highlight Helper
  let houseObj = null;
  let selectionBox = null;
  let localWriteEnabled = false;
  let remoteJsonSynced = false;
  let saveTimer = null;

  function setSyncUI(mode, text, showReload = false) {
    const badge = document.getElementById('syncBadge');
    const lbl = document.getElementById('syncLabel');
    const rel = document.getElementById('btnReloadDesign');
    if (!badge || !lbl) return;
    badge.className = 'sync-pill ' + mode;
    lbl.textContent = text;
    if (rel) rel.style.display = showReload ? 'inline-block' : 'none';
  }

  function applyLoadedState(parsed) {
    state = sanitizeState(parsed);
    selectedWallId = null;
    selectedItemId = null;
    selectedIsIsland = false;
    syncExteriorInputs();
    renderTileGallery();
    renderTileSchedule();
    renderBathroomsUI();
    renderEditInspector();
    // Sync kitchen inputs
    ['lowerColor', 'upperColor', 'islandColor', 'counterColor', 'hardwareColor'].forEach((k, i) => {
      const ids = ['kitLowerColor', 'kitUpperColor', 'kitIslandColor', 'kitCounterColor', 'kitHardwareColor'];
      const el = document.getElementById(ids[i]);
      if (el && state.kitchen[k]) el.value = state.kitchen[k];
    });
    const chkIsl = document.getElementById('chkShowIsland');
    if (chkIsl) chkIsl.checked = !!state.kitchen.showIsland;
    document.querySelectorAll('[data-klayout]').forEach(x => x.classList.toggle('active', x.dataset.klayout === state.kitchen.layout));
    rebuildScene(false); // do not trigger a redundant write immediately after loading
  }

  async function persistDesignToRepoNow() {
    if (!localWriteEnabled) return;
    setSyncUI('saving', 'Saving design.json...', false);
    try {
      const res = await fetch('/api/save-design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: serializeState(state)
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setSyncUI('live', 'Saved to design.json', false);
    } catch (err) {
      setSyncUI('', 'Save failed', false);
      showToast('Could not write design.json: ' + err.message);
    }
  }

  async function initDesignJsonSync(showNotice = false) {
    // 1. Check if running inside local laptop studio server (direct write to design.json!)
    try {
      const capRes = await fetch('/api/capabilities?t=' + Date.now(), { cache: 'no-store' });
      if (capRes.ok) {
        const cap = await capRes.json();
        if (cap && cap.localWrite) {
          localWriteEnabled = true;
          setSyncUI('live', 'Auto-save: design.json', false);
        }
      }
    } catch (_) {}

    // 2. Load repo design.json (both on laptop startup & on iPhone/iPad GitHub Pages!)
    let designMissing = false;
    try {
      const res = await fetch('./design.json?t=' + Date.now(), { cache: 'no-store' });
      if (res.status === 404) {
        designMissing = true;
      } else if (res.ok) {
        const parsed = sanitizeState(await res.json());
        if (parsed && parsed.exterior && parsed.rooms && parsed.walls && parsed.bathrooms) {
          remoteJsonSynced = true;
          applyLoadedState(parsed);
          try { localStorage.setItem(STORAGE_KEY, serializeState(state)); } catch (_) {}
          if (localWriteEnabled) {
            setSyncUI('live', 'Synced: design.json', true);
          } else {
            setSyncUI('readonly', 'Read-Only (Synced)', true);
          }
          if (showNotice) showToast('Loaded latest design.json!');
          return;
        }
      }
    } catch (err) {
      console.error('initDesignJsonSync failed:', err);
    }

    if (localWriteEnabled && designMissing) {
      // First run on laptop with no design.json yet -> write current state immediately!
      persistDesignToRepoNow();
    } else if (!localWriteEnabled) {
      setSyncUI('', 'Local Browser', false);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, serializeState(state));
    } catch (_) {}
    if (localWriteEnabled) {
      setSyncUI('saving', 'Saving...', false);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(persistDesignToRepoNow, 280);
    }
  }

  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  function rebuildScene(shouldSave = true) {
    if (houseObj) {
      scene.remove(houseObj.root);
    }
    if (selectionBox) {
      scene.remove(selectionBox);
      selectionBox = null;
    }

    houseObj = HouseBuilder.buildHouse(state, () => {
      renderer.render(scene, camera);
    });
    scene.add(houseObj.root);
    applyViewMode(viewMode, false);
    updateSelectionHighlight();
    if (shouldSave) saveState();
  }

  function updateSelectionHighlight() {
    if (selectionBox) {
      scene.remove(selectionBox);
      selectionBox = null;
    }
    if (!houseObj) return;
    let target = null;
    if (selectedWallId) {
      target = houseObj.groups.selectableWalls.find(w => w.userData.wallId === selectedWallId);
    } else if (selectedIsIsland) {
      target = houseObj.groups.selectableItems.find(it => it.userData.kind === 'kitchen_island');
    } else if (selectedItemId) {
      target = houseObj.groups.selectableItems.find(it => it.userData.itemId === selectedItemId);
    }
    if (target) {
      selectionBox = new THREE.BoxHelper(target, 0x38bdf8);
      scene.add(selectionBox);
    }
  }

  // Smooth Camera Animation
  let camAnim = null;
  function flyTo(pos, target, duration = 680) {
    camAnim = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...pos),
      startTgt: controls.target.clone(),
      endTgt: new THREE.Vector3(...target),
      t0: performance.now(),
      dur: duration
    };
  }

  const CAMERA_PRESETS = {
    front:      { pos: [14, 20, 66], tgt: [22, 11, 22], mode: 'exterior' },
    rear_lake:  { pos: [28, 17, -34], tgt: [21, 9, 10], mode: 'exterior' },
    aerial:     { pos: [-18, 38, 54], tgt: [21, 10, 17], mode: 'exterior' },
    attic:      { pos: [20, 35, 34], tgt: [24, 17.5, 16], mode: 'attic' },
    kitchen:    { pos: [14, 19, 19], tgt: [4.5, 10.2, 7.5], mode: 'main' },
    living:     { pos: [26, 21, 29], tgt: [22, 10.5, 11], mode: 'main' },
    main_bath:  { pos: [37.5, 23.0, 12.2], tgt: [38.2, 10.2, 19.8], mode: 'main' },
    base_all:   { pos: [22, 34, 38], tgt: [22, 2.5, 15], mode: 'basement' },
    base_pbath: { pos: [24.5, 14.5, 11.2], tgt: [31.5, 2.4, 19.6], mode: 'basement' }
  };

  function applyViewMode(mode, moveCamera = true) {
    viewMode = mode;
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === mode));
    if (!houseObj) return;
    const g = houseObj.groups;

    // Reset positions & visibility
    g.roof.visible = true;
    g.attic.visible = false;
    g.main.visible = true;
    g.basement.visible = true;
    g.site.visible = true;
    g.main.position.y = 0;
    g.attic.position.y = 0;

    if (mode === 'exterior') {
      if (moveCamera) flyTo([14, 20, 66], [22, 11, 22]);
    } else if (mode === 'attic') {
      g.roof.visible = false;
      g.attic.visible = true;
      if (moveCamera) flyTo([20, 35, 34], [24, 17.5, 16]);
    } else if (mode === 'main') {
      g.roof.visible = false;
      g.attic.visible = false;
      if (moveCamera) flyTo([20, 38, 42], [21, 9.5, 17]);
    } else if (mode === 'basement') {
      g.roof.visible = false;
      g.attic.visible = false;
      g.main.visible = false;
      g.site.visible = false;
      if (moveCamera) flyTo([22, 33, 38], [22, 2.2, 15]);
    } else if (mode === 'exploded') {
      g.roof.visible = false;
      g.site.visible = false;
      g.attic.visible = true;
      g.main.position.y = 11.0;
      g.attic.position.y = 22.0;
      if (moveCamera) flyTo([-18, 44, 62], [22, 18, 16]);
    } else if (mode === 'dollhouse') {
      g.roof.visible = false;
      g.attic.visible = true;
      if (moveCamera) flyTo([56, 32, 48], [21, 12, 17]);
    }
    updateSelectionHighlight();
  }

  function applyLighting(preset) {
    activeLighting = preset;
    document.querySelectorAll('[data-light]').forEach(b => b.classList.toggle('active', b.dataset.light === preset));
    if (preset === 'daylight') {
      scene.background.setHex(0x9ec5e6);
      scene.fog.color.setHex(0xb8d4eb);
      sunLight.color.setHex(0xfff7e8);
      sunLight.intensity = 1.22;
      sunLight.position.set(48, 56, 46);
      hemiLight.intensity = 0.74;
      interiorLights.forEach(l => l.intensity = 0.25);
    } else if (preset === 'golden') {
      scene.background.setHex(0xd69f7e);
      scene.fog.color.setHex(0xdca88a);
      sunLight.color.setHex(0xffb56b);
      sunLight.intensity = 1.35;
      sunLight.position.set(-45, 22, 52);
      hemiLight.intensity = 0.55;
      interiorLights.forEach(l => l.intensity = 0.75);
    } else if (preset === 'overcast') {
      scene.background.setHex(0xc2ccd6);
      scene.fog.color.setHex(0xc8d1da);
      sunLight.color.setHex(0xf0f4f8);
      sunLight.intensity = 0.65;
      sunLight.position.set(18, 60, 22);
      hemiLight.intensity = 0.98;
      interiorLights.forEach(l => l.intensity = 0.3);
    } else if (preset === 'evening') {
      scene.background.setHex(0x162238);
      scene.fog.color.setHex(0x18253c);
      sunLight.color.setHex(0x6b8ec9);
      sunLight.intensity = 0.35;
      sunLight.position.set(-30, 35, -35);
      hemiLight.intensity = 0.28;
      interiorLights.forEach(l => l.intensity = 1.55);
    }
  }

  // ============================================================
  // 3D RAYCASTING: CLICK WALLS / ROOMS / DRAG FURNITURE IN 3D!
  // ============================================================
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let dragging3D = null; // { kind: 'item'|'kitchen_island', id, plane, offset }
  let pointerDownPos = null;

  function setPointerNDC(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((clientX - r.left) / r.width) * 2 - 1;
    pointerNDC.y = -((clientY - r.top) / r.height) * 2 + 1;
  }

  function findHitInfo(clientX, clientY) {
    if (!houseObj) return null;
    setPointerNDC(clientX, clientY);
    raycaster.setFromCamera(pointerNDC, camera);
    const targets = [];
    if (houseObj.groups.attic.visible) {
      houseObj.groups.selectableItems.filter(o => o.parent === houseObj.groups.attic).forEach(o => targets.push(o));
      houseObj.groups.selectableWalls.filter(o => o.parent === houseObj.groups.attic).forEach(o => targets.push(o));
      houseObj.groups.roomFloorMeshes.filter(o => o.parent === houseObj.groups.attic).forEach(o => targets.push(o));
    }
    if (houseObj.groups.main.visible) {
      houseObj.groups.selectableItems.filter(o => o.parent === houseObj.groups.main).forEach(o => targets.push(o));
      houseObj.groups.selectableWalls.filter(o => o.parent === houseObj.groups.main).forEach(o => targets.push(o));
      houseObj.groups.roomFloorMeshes.filter(o => o.parent === houseObj.groups.main).forEach(o => targets.push(o));
    }
    if (houseObj.groups.basement.visible) {
      houseObj.groups.selectableItems.filter(o => o.parent === houseObj.groups.basement).forEach(o => targets.push(o));
      houseObj.groups.selectableWalls.filter(o => o.parent === houseObj.groups.basement).forEach(o => targets.push(o));
      houseObj.groups.roomFloorMeshes.filter(o => o.parent === houseObj.groups.basement).forEach(o => targets.push(o));
    }
    const hits = raycaster.intersectObjects(targets, true);
    for (const h of hits) {
      let obj = h.object;
      while (obj && (!obj.userData || !obj.userData.kind)) obj = obj.parent;
      if (obj && obj.userData && obj.userData.kind) {
        return { obj, point: h.point, data: obj.userData };
      }
    }
    return null;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
    if (!editMode) return;
    const hit = findHitInfo(e.clientX, e.clientY);
    if (hit && (hit.data.kind === 'item' || hit.data.kind === 'kitchen_island')) {
      const floorY = hit.data.kind === 'kitchen_island'
        ? HouseBuilder.MAIN_Y + houseObj.groups.main.position.y
        : (hit.data.floor === 'attic' ? HouseBuilder.ATTIC_Y + houseObj.groups.attic.position.y
          : (hit.data.floor === 'main' ? HouseBuilder.MAIN_Y + houseObj.groups.main.position.y : HouseBuilder.BASE_Y));
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
      const inter = new THREE.Vector3();
      raycaster.ray.intersectPlane(plane, inter);
      let objPosX = 0, objPosZ = 0;
      if (hit.data.kind === 'kitchen_island') {
        selectedIsIsland = true; selectedItemId = null; selectedWallId = null;
        objPosX = state.kitchen.islandX; objPosZ = state.kitchen.islandZ;
      } else {
        selectedItemId = hit.data.itemId; selectedIsIsland = false; selectedWallId = null;
        const item = state.items.find(it => it.id === selectedItemId);
        objPosX = item.x; objPosZ = item.z;
      }
      dragging3D = {
        kind: hit.data.kind,
        id: hit.data.itemId,
        plane,
        dx: objPosX - inter.x,
        dz: objPosZ - inter.z
      };
      controls.enabled = false;
      viewport.classList.add('dragging');
      renderEditInspector();
      updateSelectionHighlight();
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragging3D) return;
    setPointerNDC(e.clientX, e.clientY);
    raycaster.setFromCamera(pointerNDC, camera);
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(dragging3D.plane, pt)) {
      const nx = Math.max(1.2, Math.min(40.2, Math.round((pt.x + dragging3D.dx) * 4) / 4));
      const nz = Math.max(1.2, Math.min(35.2, Math.round((pt.z + dragging3D.dz) * 4) / 4));
      if (dragging3D.kind === 'kitchen_island') {
        state.kitchen.islandX = nx;
        state.kitchen.islandZ = nz;
        const islObj = houseObj.groups.selectableItems.find(o => o.userData.kind === 'kitchen_island');
        if (islObj) islObj.position.set(nx, HouseBuilder.MAIN_Y, nz);
      } else {
        const item = state.items.find(it => it.id === dragging3D.id);
        if (item) {
          item.x = nx; item.z = nz;
          const mesh = houseObj.groups.selectableItems.find(o => o.userData.itemId === item.id);
          if (mesh) mesh.position.set(nx, item.floor === 'attic' ? HouseBuilder.ATTIC_Y : (item.floor === 'main' ? HouseBuilder.MAIN_Y : HouseBuilder.BASE_Y), nz);
        }
      }
      if (selectionBox) selectionBox.update();
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (dragging3D) {
      dragging3D = null;
      controls.enabled = true;
      viewport.classList.remove('dragging');
      saveState();
      renderEditInspector();
      return;
    }
    if (!pointerDownPos) return;
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    if (moved > 6) return; // Was an orbit drag, not a click/tap

    const hit = findHitInfo(e.clientX, e.clientY);
    if (!hit) return;

    if (hit.data.kind === 'wall' && editMode) {
      selectedWallId = hit.data.wallId;
      selectedItemId = null;
      selectedIsIsland = false;
      updateSelectionHighlight();
      renderEditInspector();
      switchTab('edit');
      const w = state.walls.find(x => x.id === selectedWallId);
      if (w) showToast(`Selected wall: ${w.label}`);
    } else if (hit.data.kind === 'room') {
      activeRoomId = hit.data.roomId;
      const rmSel = document.getElementById('roomSelect');
      if (rmSel) rmSel.value = activeRoomId;
      syncRoomTileUI();
      showToast(`Selected room: ${state.rooms[activeRoomId].name}`);
    }
  });

  // ============================================================
  // UI BINDINGS & RENDERERS
  // ============================================================
  function switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tabName));
    if (tabName === 'edit') {
      renderEditInspector();
    }
  }

  // --- 1. EXTERIOR TAB ---
  function initExteriorUI() {
    const presetWrap = document.getElementById('extPresets');
    presetWrap.innerHTML = '';
    EXTERIOR_PRESETS.forEach(p => {
      const btn = document.createElement('button');
      btn.className = 'preset-card';
      btn.innerHTML = `
        <div class="preset-dots">${p.colors.map(c => `<span class="preset-dot" style="background:${c}"></span>`).join('')}</div>
        <div class="preset-info">
          <div class="preset-name">${p.name}</div>
          <div class="preset-desc">${p.desc}</div>
        </div>
      `;
      btn.onclick = () => {
        state.exterior = { ...p.ext };
        syncExteriorInputs();
        rebuildScene();
        showToast(`Applied: ${p.name}`);
      };
      presetWrap.appendChild(btn);
    });

    const swWrap = document.getElementById('sidingSwatches');
    swWrap.innerHTML = '';
    SIDING_SWATCHES.forEach(s => {
      const d = document.createElement('div');
      d.className = 'swatch';
      d.style.background = s.hex;
      d.title = s.name;
      d.onclick = () => {
        state.exterior.sidingColor = s.hex;
        syncExteriorInputs();
        rebuildScene();
        showToast(`Lap Siding: ${s.name}`);
      };
      swWrap.appendChild(d);
    });

    // Bind exterior color & range inputs
    const bindExt = (id, key, isFloat = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => {
        state.exterior[key] = isFloat ? parseFloat(el.value) : el.value;
        if (id === 'extBrickPaintOp') {
          document.getElementById('brickPaintPct').textContent = Math.round(state.exterior.brickPaintOpacity * 100) + '%';
        }
        rebuildScene();
      });
    };

    bindExt('extBrickBase', 'brickBase');
    bindExt('extMortarColor', 'mortarColor');
    bindExt('extBrickPaintColor', 'brickPaintColor');
    bindExt('extBrickPaintOp', 'brickPaintOpacity', true);
    bindExt('extSidingColor', 'sidingColor');
    bindExt('extLapInches', 'lapInches', true);
    bindExt('extTrimColor', 'trimColor');
    bindExt('extRoofColor', 'roofColor');
    bindExt('extDoorColor', 'doorColor');
    bindExt('extFoundationColor', 'foundationColor');
    bindExt('extDeckColor', 'deckColor');
    bindExt('extRailingColor', 'railingColor');

    syncExteriorInputs();
  }

  function syncExteriorInputs() {
    const e = state.exterior;
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setV('extBrickBase', e.brickBase);
    setV('extMortarColor', e.mortarColor);
    setV('extBrickPaintColor', e.brickPaintColor);
    setV('extBrickPaintOp', e.brickPaintOpacity);
    document.getElementById('brickPaintPct').textContent = Math.round(e.brickPaintOpacity * 100) + '%';
    setV('extSidingColor', e.sidingColor);
    setV('extLapInches', String(e.lapInches));
    setV('extTrimColor', e.trimColor);
    setV('extRoofColor', e.roofColor);
    setV('extDoorColor', e.doorColor);
    setV('extFoundationColor', e.foundationColor);
    setV('extDeckColor', e.deckColor);
    setV('extRailingColor', e.railingColor);
  }

  // --- 2. FLOOR & DECOR TILES TAB ---
  function getAllTiles() {
    return [...state.customTiles, ...TILE_CATALOG];
  }

  function initTilesUI() {
    const rmSel = document.getElementById('roomSelect');
    rmSel.innerHTML = '';
    const atticGrp = document.createElement('optgroup');
    atticGrp.label = 'Attic Bonus Room (6\'-6" Center)';
    const mainGrp = document.createElement('optgroup');
    mainGrp.label = 'Main Level (Upper Floor)';
    const baseGrp = document.createElement('optgroup');
    baseGrp.label = 'Basement Remodel (Approved Plan A4)';

    Object.values(state.rooms).forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = r.name;
      (r.floor === 'attic' ? atticGrp : (r.floor === 'main' ? mainGrp : baseGrp)).appendChild(opt);
    });
    rmSel.append(atticGrp, mainGrp, baseGrp);
    rmSel.value = activeRoomId;
    rmSel.addEventListener('change', () => {
      activeRoomId = rmSel.value;
      const room = state.rooms[activeRoomId];
      if (room && viewMode === 'exterior') {
        applyViewMode(room.floor, true);
      } else if (room && viewMode !== 'exploded') {
        applyViewMode(room.floor, false);
      }
      syncRoomTileUI();
    });

    document.getElementById('surfaceTarget').addEventListener('change', (e) => {
      applySurface = e.target.value;
      syncRoomTileUI();
    });

    // Apply Floor & Decor URL Button!
    document.getElementById('btnApplyFDLink').addEventListener('click', () => {
      const raw = document.getElementById('fdUrlInput').value.trim();
      if (!raw) { showToast('Paste a Floor & Decor link or tile name first!'); return; }
      const parsed = TextureEngine.parseFloorAndDecorUrl(raw);
      if (!parsed) return;
      // Apply user's current size/pattern/grout overrides if customized
      state.customTiles.unshift(parsed);
      applyTileToTarget(parsed.id);
      renderTileGallery();
      renderTileSchedule();
      syncRoomTileUI();
      const status = document.getElementById('fdParseStatus');
      status.style.display = 'block';
      status.innerHTML = `<strong>Loaded:</strong> ${parsed.name}<br>Detected <em>${parsed.style}</em> • ${parsed.tileW}"×${parsed.tileH}" • ${parsed.pattern} • ${parsed.finish}.<br><span style="opacity:.85">Tip: Want the exact product photo? Screenshot or save the swatch image from Floor & Decor and tap <b>Upload Tile Photo</b> below!</span>`;
      showToast(`Applied "${parsed.name}"!`);
    });

    // Upload real Floor & Decor swatch photo (works from iPhone Photos or Desktop!)
    const fileInput = document.getElementById('tileImageUpload');
    document.getElementById('btnUploadTileImg').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      loadSwatchImageFile(file);
      fileInput.value = '';
    });

    // Clipboard Paste Image Support (Cmd+V / Ctrl+V anywhere!)
    window.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const it of items) {
        if (it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) { loadSwatchImageFile(f); break; }
        }
      }
    });

    // Live Tile Spec Tuning (Size, Pattern, Grout, Finish, Base Color) on current active tile!
    ['tilePattern', 'tileSizePreset', 'tileFinish', 'tileGroutColor', 'tileBaseColor'].forEach(id => {
      document.getElementById(id).addEventListener('change', () => {
        const currentId = getActiveTargetTileId();
        let tile = HouseBuilder.getTileById(state, currentId);
        // Clone built-in tile into customTiles before mutating so user keeps original preset!
        if (!state.customTiles.find(t => t.id === tile.id)) {
          tile = { ...tile, id: 'custom_' + Date.now(), name: tile.name + ' (Edited)' };
          state.customTiles.unshift(tile);
          applyTileToTarget(tile.id, false);
        }
        tile.pattern = document.getElementById('tilePattern').value;
        const sz = document.getElementById('tileSizePreset').value.split('x').map(Number);
        if (sz.length === 2) { tile.tileW = sz[0]; tile.tileH = sz[1]; }
        tile.finish = document.getElementById('tileFinish').value;
        tile.groutColor = document.getElementById('tileGroutColor').value;
        tile.baseColor = document.getElementById('tileBaseColor').value;
        delete tile._img;
        renderTileGallery();
        rebuildScene();
        showToast(`Updated tile style: ${tile.tileW}"×${tile.tileH}" ${tile.pattern}`);
      });
    });

    // Toggle tiled walls checkbox
    document.getElementById('chkTileWalls').addEventListener('change', (e) => {
      const room = state.rooms[activeRoomId];
      if (!room) return;
      room.tileWalls = e.target.checked;
      rebuildScene();
    });

    renderTileGallery();
    renderTileSchedule();
    syncRoomTileUI();
  }

  function loadSwatchImageFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize swatch neatly to max 384px so localStorage & rendering stay lightning-fast!
        const c = document.createElement('canvas');
        const maxD = 384;
        const s = Math.min(1, maxD / Math.max(img.width, img.height));
        c.width = Math.max(64, Math.round(img.width * s));
        c.height = Math.max(64, Math.round(img.height * s));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const dataUrl = c.toDataURL('image/jpeg', 0.86);

        const urlVal = document.getElementById('fdUrlInput').value.trim();
        const sz = document.getElementById('tileSizePreset').value.split('x').map(Number);
        const newTile = {
          id: 'img_' + Date.now(),
          name: (file.name ? file.name.replace(/\.[^.]+$/, '') : 'Uploaded Swatch') + ' (Photo)',
          style: 'image',
          baseColor: '#e5e2dc',
          veinColor: '#bbb',
          groutColor: document.getElementById('tileGroutColor').value || '#d8d5ce',
          groutWidth: 0.22,
          tileW: sz[0] || 24,
          tileH: sz[1] || 12,
          pattern: document.getElementById('tilePattern').value || 'running',
          finish: document.getElementById('tileFinish').value || 'matte',
          imageDataUrl: dataUrl,
          sourceUrl: urlVal.startsWith('http') ? urlVal : ''
        };
        state.customTiles.unshift(newTile);
        applyTileToTarget(newTile.id);
        renderTileGallery();
        renderTileSchedule();
        showToast('Applied real tile swatch photo!');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function getActiveTargetTileId() {
    const room = state.rooms[activeRoomId];
    if (applySurface === 'backsplash') return state.kitchen.backsplashTileId;
    if (applySurface === 'walls') return room.wallTileId;
    if (applySurface === 'shower_wall') {
      const b = Object.values(state.bathrooms).find(x => x.roomId === activeRoomId);
      return b ? b.showerWallTileId : room.wallTileId;
    }
    if (applySurface === 'shower_upper_wall') {
      const b = Object.values(state.bathrooms).find(x => x.roomId === activeRoomId);
      return b ? (b.showerUpperWallTileId || b.showerWallTileId) : room.wallTileId;
    }
    if (applySurface === 'vanity_wall') {
      const b = Object.values(state.bathrooms).find(x => x.roomId === activeRoomId);
      return b ? (b.vanityWallTileId || 'zellige_white') : room.wallTileId;
    }
    if (applySurface === 'shower_floor') {
      const b = Object.values(state.bathrooms).find(x => x.roomId === activeRoomId);
      return b ? b.showerFloorTileId : room.floorTileId;
    }
    return room.floorTileId;
  }

  function applyTileToTarget(tileId, doRebuild = true) {
    const room = state.rooms[activeRoomId];
    if (applySurface === 'backsplash') {
      state.kitchen.backsplashTileId = tileId;
    } else if (applySurface === 'floor') {
      room.floorTileId = tileId;
    } else if (applySurface === 'walls') {
      room.wallTileId = tileId;
      room.tileWalls = true;
    } else if (applySurface === 'both') {
      room.floorTileId = tileId;
      room.wallTileId = tileId;
      room.tileWalls = true;
    } else if (applySurface === 'shower_wall') {
      const b = Object.values(state.bathrooms).find(x => x.roomId === activeRoomId);
      if (b) b.showerWallTileId = tileId; else { room.wallTileId = tileId; room.tileWalls = true; }
    } else if (applySurface === 'shower_upper_wall') {
      const b = Object.values(state.bathrooms).find(x => x.roomId === activeRoomId);
      if (b) {
        b.splitWallTile = true;
        if (!b.splitWallHeight) b.splitWallHeight = 3.65;
        b.showerUpperWallTileId = tileId;
      } else {
        room.wallTileId = tileId; room.tileWalls = true;
      }
    } else if (applySurface === 'vanity_wall') {
      const b = Object.values(state.bathrooms).find(x => x.roomId === activeRoomId);
      if (b) {
        b.tileVanityWall = true;
        b.vanityWallTileId = tileId;
      } else {
        room.wallTileId = tileId; room.tileWalls = true;
      }
    } else if (applySurface === 'shower_floor') {
      const b = Object.values(state.bathrooms).find(x => x.roomId === activeRoomId);
      if (b) b.showerFloorTileId = tileId; else room.floorTileId = tileId;
    }
    if (doRebuild) {
      rebuildScene();
      renderTileGallery();
      renderTileSchedule();
      renderBathroomsUI();
      syncRoomTileUI();
    }
  }

  function syncRoomTileUI() {
    const room = state.rooms[activeRoomId];
    if (!room) return;
    document.getElementById('chkTileWalls').checked = !!room.tileWalls;
    const tile = HouseBuilder.getTileById(state, getActiveTargetTileId());
    if (!tile) return;
    document.getElementById('tilePattern').value = tile.pattern || 'running';
    document.getElementById('tileFinish').value = tile.finish || 'matte';
    document.getElementById('tileGroutColor').value = tile.groutColor || '#d6d1c7';
    document.getElementById('tileBaseColor').value = tile.baseColor || '#ece9e2';
    const szStr = `${tile.tileW}x${tile.tileH}`;
    const szSel = document.getElementById('tileSizePreset');
    if ([...szSel.options].some(o => o.value === szStr)) szSel.value = szStr;
  }

  function renderTileGallery() {
    const grid = document.getElementById('tileGallery');
    grid.innerHTML = '';
    const activeId = getActiveTargetTileId();
    getAllTiles().forEach(tile => {
      const card = document.createElement('button');
      card.className = 'tile-card' + (tile.id === activeId ? ' active' : '');
      const thumb = TextureEngine.createTileThumbnail(tile, (asyncUrl) => {
        const imgEl = card.querySelector('.tile-thumb');
        if (imgEl) imgEl.src = asyncUrl;
      });
      card.innerHTML = `
        <img class="tile-thumb" src="${thumb}" alt="">
        <div class="tile-label">${tile.name}</div>
        <div class="tile-sub">${tile.tileW}"×${tile.tileH}" • ${tile.pattern}</div>
      `;
      card.onclick = () => {
        applyTileToTarget(tile.id);
        showToast(`Applied ${tile.name}`);
      };
      grid.appendChild(card);
    });
  }

  function renderTileSchedule() {
    const wrap = document.getElementById('tileScheduleList');
    wrap.innerHTML = '';
    Object.values(state.rooms).forEach(r => {
      const ft = HouseBuilder.getTileById(state, r.floorTileId);
      const wt = r.tileWalls ? HouseBuilder.getTileById(state, r.wallTileId) : null;
      const div = document.createElement('div');
      div.className = 'schedule-item';
      const linkHtml = ft.sourceUrl ? ` <a href="${ft.sourceUrl}" target="_blank" rel="noopener">↗ F&amp;D</a>` : '';
      div.innerHTML = `
        <div>
          <strong>${r.name.replace(/^(Main|Basement)\s*—\s*/, '')}</strong>
          <div style="color:var(--muted);font-size:10.5px">Floor: ${ft.name}${linkHtml}${wt ? `<br>Walls: ${wt.name}` : ''}</div>
        </div>
        <button class="btn sm">Edit</button>
      `;
      div.querySelector('button').onclick = () => {
        activeRoomId = r.id;
        document.getElementById('roomSelect').value = r.id;
        applyViewMode(r.floor, false);
        syncRoomTileUI();
      };
      wrap.appendChild(div);
    });
  }

  // --- 3. KITCHEN TAB ---
  function initKitchenUI() {
    const wrap = document.getElementById('kitchenLayoutList');
    wrap.innerHTML = '';
    KITCHEN_LAYOUTS.forEach(l => {
      const btn = document.createElement('button');
      btn.className = 'preset-card' + (state.kitchen.layout === l.id ? ' active' : '');
      btn.dataset.klayout = l.id;
      btn.innerHTML = `
        <div class="preset-info">
          <div class="preset-name">${l.name}</div>
          <div class="preset-desc">${l.desc}</div>
        </div>
      `;
      btn.onclick = () => {
        state.kitchen.layout = l.id;
        document.querySelectorAll('[data-klayout]').forEach(x => x.classList.toggle('active', x.dataset.klayout === l.id));
        if (viewMode === 'exterior' || viewMode === 'basement') {
          applyViewMode('main', false);
          flyTo(CAMERA_PRESETS.kitchen.pos, CAMERA_PRESETS.kitchen.tgt);
        }
        rebuildScene();
        showToast(`Kitchen layout: ${l.name}`);
      };
      wrap.appendChild(btn);
    });

    const bindK = (id, key) => {
      const el = document.getElementById(id);
      el.value = state.kitchen[key];
      el.addEventListener('input', () => { state.kitchen[key] = el.value; rebuildScene(); });
    };
    bindK('kitLowerColor', 'lowerColor');
    bindK('kitUpperColor', 'upperColor');
    bindK('kitIslandColor', 'islandColor');
    bindK('kitCounterColor', 'counterColor');
    bindK('kitHardwareColor', 'hardwareColor');

    const chkIsl = document.getElementById('chkShowIsland');
    chkIsl.checked = state.kitchen.showIsland;
    chkIsl.addEventListener('change', () => { state.kitchen.showIsland = chkIsl.checked; rebuildScene(); });

    document.getElementById('btnRotateIsland').addEventListener('click', () => {
      state.kitchen.islandRot = (state.kitchen.islandRot || 0) + Math.PI / 2;
      rebuildScene();
    });
    document.getElementById('btnFocusKitchen').addEventListener('click', () => {
      applyViewMode('main', false);
      flyTo(CAMERA_PRESETS.kitchen.pos, CAMERA_PRESETS.kitchen.tgt);
    });
  }

  // --- 4. BATHROOMS (TUB <-> SHOWER SWAPPER) TAB ---
  function renderBathroomsUI() {
    const wrap = document.getElementById('bathroomsList');
    wrap.innerHTML = '';
    const tiles = getAllTiles();

    Object.values(state.bathrooms).forEach(bath => {
      const sec = document.createElement('div');
      sec.className = 'section';
      const tileOpts = (selId) => tiles.map(t => `<option value="${t.id}" ${t.id === selId ? 'selected' : ''}>${t.name}</option>`).join('');

      const hasExtVanity = bath.id === 'main_bath' || bath.id === 'base_nw_bath';
      const hasSeparateVanityWall = bath.id === 'base_primary_bath';
      const isSplit = bath.splitWallTile ?? hasExtVanity;
      const splitH = Number(bath.splitWallHeight) || (bath.id === 'base_nw_bath' ? 3.45 : 3.65);
      const splitIn = Math.round(splitH * 12);
      const extVanity = bath.extendVanityWallTile ?? hasExtVanity;
      const tileVanityWall = bath.tileVanityWall ?? hasSeparateVanityWall;
      const vanityWallTileId = bath.vanityWallTileId || 'zellige_white';
      const upperTileId = bath.showerUpperWallTileId || (bath.id === 'base_nw_bath' ? 'zellige_white' : 'subway_white');

      sec.innerHTML = `
        <div class="section-title">
          <span>${bath.name}</span>
          <button class="btn sm focus-bath">View 3D</button>
        </div>
        <div class="hint" style="margin:-4px 0 8px">${bath.planNote}</div>
        <div class="row">
          <label>Tub / Shower Area</label>
          <select class="bath-fixture" style="max-width:190px">
            ${bath.id === 'base_sw_bath' ? `<option value="half_bath" ${bath.fixtureType === 'half_bath' ? 'selected' : ''}>Half Bath + Built-In Shelf (Sheet A4)</option>` : ''}
            <option value="tub" ${bath.fixtureType === 'tub' ? 'selected' : ''}>Alcove Bathtub</option>
            <option value="walkin_glass" ${bath.fixtureType === 'walkin_glass' ? 'selected' : ''}>Walk-In Shower (Frameless Glass)</option>
            <option value="walkin_open" ${bath.fixtureType === 'walkin_open' ? 'selected' : ''}>Walk-In Shower (Open Splash Glass)</option>
            <option value="curbless" ${bath.fixtureType === 'curbless' ? 'selected' : ''}>Curbless Wet-Room Shower</option>
            <option value="freestanding_tub" ${bath.fixtureType === 'freestanding_tub' ? 'selected' : ''}>Freestanding Soaking Tub</option>
          </select>
        </div>
        ${hasExtVanity ? `
        <div class="row">
          <label>Extend Tile Across Vanity Wall</label>
          <input type="checkbox" class="bath-ext-vanity" ${extVanity ? 'checked' : ''} style="width:auto">
        </div>
        ` : ''}
        ${hasSeparateVanityWall ? `
        <div class="row">
          <label>Tile Vanity &amp; Toilet Walls (L-Wrap)</label>
          <input type="checkbox" class="bath-vanity-wall-toggle" ${tileVanityWall ? 'checked' : ''} style="width:auto">
        </div>
        ${tileVanityWall ? `
        <div class="row">
          <label>Vanity &amp; Toilet Wall Tile</label>
          <select class="bath-vanity-wall-tile" style="max-width:190px">${tileOpts(vanityWallTileId)}</select>
        </div>
        ` : ''}
        ` : ''}
        <div class="row">
          <label>Split Wall (2 Tile Styles)</label>
          <input type="checkbox" class="bath-split-toggle" ${isSplit ? 'checked' : ''} style="width:auto">
        </div>
        <div class="row">
          <label>${isSplit ? 'Lower Wall Tile' : 'Shower Wall Tile'}</label>
          <select class="bath-wall-tile" style="max-width:190px">${tileOpts(bath.showerWallTileId)}</select>
        </div>
        ${isSplit ? `
        <div class="row">
          <label>Upper Wall Tile</label>
          <select class="bath-upper-wall-tile" style="max-width:190px">${tileOpts(upperTileId)}</select>
        </div>
        <div class="row">
          <label>Split Height <span class="val-pill bath-split-val">${splitIn}"</span></label>
          <input type="range" class="bath-split-height" min="2.0" max="6.5" step="0.05" value="${splitH.toFixed(2)}" style="max-width:130px">
        </div>
        ` : ''}
        <div class="row">
          <label>Shower Pan Floor</label>
          <select class="bath-floor-tile" style="max-width:190px">${tileOpts(bath.showerFloorTileId)}</select>
        </div>
        <div class="row">
          <label>Vanity Color</label>
          <input type="color" class="bath-vanity" value="${bath.vanityColor || '#384856'}">
        </div>
      `;

      sec.querySelector('.focus-bath').onclick = () => {
        applyViewMode(bath.floor, false);
        if (bath.id === 'main_bath') {
          flyTo(CAMERA_PRESETS.main_bath.pos, CAMERA_PRESETS.main_bath.tgt);
          return;
        }
        if (bath.id === 'base_primary_bath') {
          flyTo(CAMERA_PRESETS.base_pbath.pos, CAMERA_PRESETS.base_pbath.tgt);
          return;
        }
        if (bath.id === 'base_nw_bath') {
          flyTo([14.5, 13.5, 12.5], [7.2, 2.5, 2.8]);
          return;
        }
        const cx = (bath.bounds.x1 + bath.bounds.x2) / 2;
        const cz = (bath.bounds.z1 + bath.bounds.z2) / 2;
        const cy = bath.floor === 'main' ? HouseBuilder.MAIN_Y + 2.5 : 2.5;
        flyTo([cx - 6, cy + 10.5, cz + 8], [cx, cy, cz]);
      };
      sec.querySelector('.bath-fixture').onchange = (e) => {
        bath.fixtureType = e.target.value;
        rebuildScene();
        showToast(`${bath.name}: switched to ${e.target.selectedOptions[0].text}`);
      };
      const extChk = sec.querySelector('.bath-ext-vanity');
      if (extChk) {
        extChk.onchange = (e) => {
          bath.extendVanityWallTile = e.target.checked;
          rebuildScene();
        };
      }
      const vanWallChk = sec.querySelector('.bath-vanity-wall-toggle');
      if (vanWallChk) {
        vanWallChk.onchange = (e) => {
          bath.tileVanityWall = e.target.checked;
          if (bath.tileVanityWall && !bath.vanityWallTileId) bath.vanityWallTileId = 'zellige_white';
          rebuildScene();
          renderBathroomsUI();
        };
      }
      const vanWallSel = sec.querySelector('.bath-vanity-wall-tile');
      if (vanWallSel) {
        vanWallSel.onchange = (e) => {
          bath.vanityWallTileId = e.target.value;
          rebuildScene();
        };
      }
      sec.querySelector('.bath-split-toggle').onchange = (e) => {
        bath.splitWallTile = e.target.checked;
        if (bath.splitWallTile) {
          if (!bath.splitWallHeight) bath.splitWallHeight = 3.65;
          if (!bath.showerUpperWallTileId) bath.showerUpperWallTileId = 'subway_white';
        }
        rebuildScene();
        renderBathroomsUI();
      };
      sec.querySelector('.bath-wall-tile').onchange = (e) => {
        bath.showerWallTileId = e.target.value;
        rebuildScene();
      };
      const upSel = sec.querySelector('.bath-upper-wall-tile');
      if (upSel) {
        upSel.onchange = (e) => {
          bath.showerUpperWallTileId = e.target.value;
          rebuildScene();
        };
      }
      const spRange = sec.querySelector('.bath-split-height');
      if (spRange) {
        spRange.oninput = (e) => {
          bath.splitWallHeight = parseFloat(e.target.value);
          sec.querySelector('.bath-split-val').textContent = Math.round(bath.splitWallHeight * 12) + '"';
          rebuildScene();
        };
      }
      sec.querySelector('.bath-floor-tile').onchange = (e) => {
        bath.showerFloorTileId = e.target.value;
        rebuildScene();
      };
      sec.querySelector('.bath-vanity').oninput = (e) => {
        bath.vanityColor = e.target.value;
        rebuildScene();
      };
      wrap.appendChild(sec);
    });
  }

  // --- 5. EDIT WALLS & MOVE OBJECTS TAB ---
  function initEditUI() {
    const btnEditMode = document.getElementById('btnToggleEditMode');
    btnEditMode.addEventListener('click', () => {
      editMode = !editMode;
      btnEditMode.classList.toggle('active', editMode);
      btnEditMode.textContent = editMode ? 'Edit / Drag Mode: ON (Click Walls & Drag Items)' : 'Enable 3D Click Walls & Drag Items';
      viewport.classList.toggle('select-mode', editMode);
      showToast(editMode ? 'Tap any interior wall to reshape, or drag furniture/island!' : 'Orbit mode restored');
    });

    // 2D Blueprint Wall Editor Modal
    const modal = document.getElementById('wall2dModal');
    const canvas2d = document.getElementById('wall2dCanvas');
    WallEditor2D.init(canvas2d, () => state, (selId) => {
      selectedWallId = selId;
      rebuildScene();
      renderEditInspector();
    });

    document.getElementById('btnOpen2DEditor').addEventListener('click', () => {
      const floor = viewMode === 'attic' ? 'attic' : (viewMode === 'main' ? 'main' : 'basement');
      document.getElementById('wall2dFloorSel').value = floor;
      WallEditor2D.setFloor(floor);
      modal.classList.add('open');
      setTimeout(() => WallEditor2D.draw(), 30);
    });
    document.getElementById('btnClose2DEditor').addEventListener('click', () => modal.classList.remove('open'));
    document.getElementById('wall2dFloorSel').addEventListener('change', (e) => WallEditor2D.setFloor(e.target.value));
    document.getElementById('btn2DAddWall').addEventListener('click', () => {
      const fl = document.getElementById('wall2dFloorSel').value;
      addNewWall(fl);
      WallEditor2D.setSelectedId(selectedWallId);
    });
    document.getElementById('btn2DToggleDoor').addEventListener('click', () => {
      const sid = WallEditor2D.getSelectedId() || selectedWallId;
      const w = state.walls.find(x => x.id === sid);
      if (w) {
        w.hasDoor = !w.hasDoor;
        if (w.doorOffset == null) w.doorOffset = 0.5;
        rebuildScene();
        renderEditInspector();
        WallEditor2D.draw();
        showToast(w.hasDoor ? 'Added doorway — drag yellow dot to slide it!' : 'Removed doorway');
      } else {
        showToast('Tap a wall first to toggle its doorway!');
      }
    });
    document.getElementById('btn2DSplitWall').addEventListener('click', () => {
      const sid = WallEditor2D.getSelectedId() || selectedWallId;
      if (sid) { splitWall(sid); WallEditor2D.draw(); }
      else showToast('Tap a wall first to split it into an L-shape!');
    });
    document.getElementById('btn2DDelWall').addEventListener('click', () => {
      const sid = WallEditor2D.getSelectedId() || selectedWallId;
      if (sid) { deleteWall(sid); WallEditor2D.setSelectedId(null); }
    });

    // Add Furniture buttons
    document.querySelectorAll('[data-add-item]').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.addItem;
        const floor = viewMode === 'basement' ? 'basement' : 'main';
        const specs = {
          sofa: { label: 'Sofa', w: 7.0, d: 3.0, h: 2.6, color: '#536270' },
          bed_queen: { label: 'Queen Bed', w: 5.2, d: 6.7, h: 2.2, color: '#d7d1c7' },
          dining_table: { label: 'Dining Table', w: 5.5, d: 3.3, h: 2.5, color: '#8f6542' },
          table: { label: 'Desk / Cabinet', w: 4.5, d: 2.2, h: 2.5, color: '#7a5c44' }
        }[type];
        const newItem = {
          id: 'it_' + Date.now(),
          floor,
          type,
          ...specs,
          x: floor === 'main' ? 24 : 24,
          z: floor === 'main' ? 16 : 16,
          rot: 0
        };
        state.items.push(newItem);
        selectedItemId = newItem.id;
        selectedWallId = null;
        selectedIsIsland = false;
        rebuildScene();
        renderEditInspector();
        showToast(`Added ${specs.label} to ${floor} — drag it in 3D!`);
      });
    });

    // Export / Import / Spec Sheet / Reset
    document.getElementById('btnExportJSON').addEventListener('click', () => {
      const blob = new Blob([serializeState(state, true)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Sandpoint_7508_Remodel_Design.json';
      a.click();
      showToast('Exported design JSON!');
    });

    const impInput = document.getElementById('importJsonInput');
    document.getElementById('btnImportJSON').addEventListener('click', () => impInput.click());
    impInput.addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = sanitizeState(JSON.parse(r.result));
          if (parsed && parsed.exterior && parsed.rooms && parsed.walls) {
            state = parsed;
            syncExteriorInputs();
            renderTileGallery();
            renderTileSchedule();
            renderBathroomsUI();
            renderEditInspector();
            rebuildScene();
            showToast('Imported saved design!');
          }
        } catch (_) { showToast('Invalid design JSON file'); }
      };
      r.readAsText(f);
      impInput.value = '';
    });

    document.getElementById('btnExportSpec').addEventListener('click', () => {
      const lines = [
        '7508 56TH AVE NE, SEATTLE, WA 98115 — REMODEL SPEC SHEET',
        '========================================================',
        '',
        'EXTERIOR FINISHES:',
        `  Brick Base: ${state.exterior.brickBase} | Mortar: ${state.exterior.mortarColor} | Limewash/Paint: ${Math.round(state.exterior.brickPaintOpacity * 100)}% (${state.exterior.brickPaintColor})`,
        `  Horizontal Lap Siding: ${state.exterior.sidingColor} (${state.exterior.lapInches}" reveal)`,
        `  Trim & Posts: ${state.exterior.trimColor} | Roof: ${state.exterior.roofColor}`,
        `  Front Door: ${state.exterior.doorColor} | Foundation: ${state.exterior.foundationColor} | Deck: ${state.exterior.deckColor}`,
        '',
        'KITCHEN:',
        `  Layout: ${state.kitchen.layout} | Lowers: ${state.kitchen.lowerColor} | Uppers: ${state.kitchen.upperColor} | Island: ${state.kitchen.islandColor}`,
        `  Backsplash: ${HouseBuilder.getTileById(state, state.kitchen.backsplashTileId).name}`,
        '',
        'BATHROOMS (TUB / SHOWER SELECTIONS):',
        ...Object.values(state.bathrooms).map(b =>
          `  - ${b.name}: ${b.fixtureType} | Shower Walls: ${HouseBuilder.getTileById(state, b.showerWallTileId).name} | Pan: ${HouseBuilder.getTileById(state, b.showerFloorTileId).name}`
        ),
        '',
        'ROOM FLOOR & WALL TILES (WITH FLOOR & DECOR LINKS):',
        ...Object.values(state.rooms).map(r => {
          const ft = HouseBuilder.getTileById(state, r.floorTileId);
          const wt = r.tileWalls ? HouseBuilder.getTileById(state, r.wallTileId) : null;
          return `  - ${r.name}\n      Floor: ${ft.name} (${ft.tileW}"x${ft.tileH}" ${ft.pattern})${ft.sourceUrl ? ' -> ' + ft.sourceUrl : ''}` +
            (wt ? `\n      Walls: ${wt.name} (${wt.tileW}"x${wt.tileH}" ${wt.pattern})${wt.sourceUrl ? ' -> ' + wt.sourceUrl : ''}` : '');
        })
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Sandpoint_7508_Tile_Paint_Spec_Sheet.txt';
      a.click();
      showToast('Downloaded Tile & Paint Spec Sheet!');
    });

    document.getElementById('btnResetPlan').addEventListener('click', () => {
      if (!confirm('Reset all colors, tiles, walls, and furniture back to the default approved plan?')) return;
      state = createDefaultHouseState();
      selectedWallId = null;
      selectedItemId = null;
      selectedIsIsland = false;
      localStorage.removeItem(STORAGE_KEY);
      syncExteriorInputs();
      renderTileGallery();
      renderTileSchedule();
      renderBathroomsUI();
      renderEditInspector();
      rebuildScene();
      showToast('Reset to Approved Plan Set 7151165-CN');
    });

    renderEditInspector();
  }

  function addNewWall(floor) {
    const nw = {
      id: 'w_' + Date.now(),
      floor,
      label: `Custom Wall (${floor === 'main' ? 'Main' : 'Basement'})`,
      x1: 20, z1: 12, x2: 26, z2: 12,
      height: floor === 'main' ? 7.75 : 7.0,
      thick: 0.4,
      hasDoor: false,
      doorOffset: 0.5,
      doorWidth: 2.5,
      color: '#f2efe8'
    };
    state.walls.push(nw);
    selectedWallId = nw.id;
    selectedItemId = null;
    rebuildScene();
    renderEditInspector();
    showToast('Added new interior wall!');
  }

  function splitWall(wallId) {
    const idx = state.walls.findIndex(w => w.id === wallId);
    if (idx < 0) return;
    const w = state.walls[idx];
    const mx = Math.round(((w.x1 + w.x2) / 2) * 4) / 4;
    const mz = Math.round(((w.z1 + w.z2) / 2) * 4) / 4;
    const w2 = {
      ...w,
      id: 'w_' + Date.now(),
      label: w.label + ' (Part B)',
      x1: mx, z1: mz,
      hasDoor: false
    };
    w.x2 = mx; w.z2 = mz;
    state.walls.splice(idx + 1, 0, w2);
    selectedWallId = w2.id;
    rebuildScene();
    renderEditInspector();
    showToast('Split wall! Drag or angle Part B to form an L-shape or jog.');
  }

  function deleteWall(wallId) {
    state.walls = state.walls.filter(w => w.id !== wallId);
    if (selectedWallId === wallId) selectedWallId = null;
    rebuildScene();
    renderEditInspector();
    showToast('Deleted wall');
  }

  function renderEditInspector() {
    const wrap = document.getElementById('editInspector');
    wrap.innerHTML = '';

    // Wall Selector Dropdown (so user can pick any wall even without clicking 3D!)
    const selSec = document.createElement('div');
    selSec.className = 'section';
    const wOpts = state.walls.map(w => `<option value="${w.id}" ${w.id === selectedWallId ? 'selected' : ''}>[${w.floor === 'attic' ? 'Attic' : (w.floor === 'main' ? 'Main' : 'Base')}] ${w.label}</option>`).join('');
    selSec.innerHTML = `
      <div class="section-title"><span>Select Interior Wall</span><button class="btn sm" id="btnQuickAddWall">+ Wall</button></div>
      <select id="wallPickerSel"><option value="">— Pick a wall or click in 3D —</option>${wOpts}</select>
    `;
    wrap.appendChild(selSec);
    selSec.querySelector('#wallPickerSel').onchange = (e) => {
      selectedWallId = e.target.value || null;
      selectedItemId = null; selectedIsIsland = false;
      const w = state.walls.find(x => x.id === selectedWallId);
      if (w && viewMode === 'exterior') applyViewMode(w.floor, false);
      updateSelectionHighlight();
      renderEditInspector();
    };
    selSec.querySelector('#btnQuickAddWall').onclick = () => addNewWall(viewMode === 'attic' ? 'attic' : (viewMode === 'main' ? 'main' : 'basement'));

    // If a WALL is selected: show full dimension, angle, height, doorway & L-shape split editor!
    if (selectedWallId) {
      const w = state.walls.find(x => x.id === selectedWallId);
      if (w) {
        const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
        const deg = Math.round((Math.atan2(w.z2 - w.z1, w.x2 - w.x1) * 180) / Math.PI);
        const box = document.createElement('div');
        box.className = 'selection-banner';
        const doorOff = w.doorOffset ?? 0.5;
        const doorFt = Math.max(0, doorOff * len);
        box.innerHTML = `
          <div class="selection-banner-head">
            <span>Wall: ${w.label}</span>
            <span class="val-pill">${WallEditor2D.fmtFeetIn(len)}</span>
          </div>
          <div class="row"><label>Length (ft)</label><input type="number" id="wLen" step="0.25" min="1" max="36" value="${len.toFixed(2)}" style="max-width:95px"></div>
          <div class="row"><label>Angle (°)</label><input type="number" id="wAng" step="5" min="-180" max="180" value="${deg}" style="max-width:95px"></div>
          <div class="row"><label>Height (ft)</label><input type="number" id="wHgt" step="0.25" min="2.5" max="8" value="${w.height.toFixed(2)}" style="max-width:95px"></div>
          <div class="row"><label>Doorway Opening</label><input type="checkbox" id="wDoor" ${w.hasDoor ? 'checked' : ''} style="width:auto"></div>
          ${w.hasDoor ? `
          <div class="row"><label>Door Width (ft)</label><input type="number" id="wDoorW" step="0.25" min="2" max="8" value="${(w.doorWidth || 2.5).toFixed(2)}" style="max-width:95px"></div>
          <div class="row">
            <label>Door Position <span id="wDoorPosVal" class="val-pill">${WallEditor2D.fmtFeetIn(doorFt)}</span></label>
            <input type="range" id="wDoorPos" min="0.06" max="0.94" step="0.01" value="${doorOff.toFixed(2)}" style="max-width:125px">
          </div>
          <div class="btn-grid-2" style="margin-bottom:6px">
            <button class="btn sm" id="wDoorL">◀ Slide Door 6"</button>
            <button class="btn sm" id="wDoorR">Slide Door 6" ▶</button>
          </div>
          ` : ''}
          <div style="font-size:11px;color:var(--muted);margin:6px 0 4px">Nudge Whole Wall (6" step):</div>
          <div class="btn-grid-2" style="margin-bottom:6px">
            <button class="btn sm" id="wnN">← North</button>
            <button class="btn sm" id="wnS">South →</button>
            <button class="btn sm" id="wnE">↑ East (Lake)</button>
            <button class="btn sm" id="wnW">↓ West (Street)</button>
          </div>
          <div class="btn-grid-3">
            <button class="btn sm warm" id="wHalf">${w.height > 4 ? 'Half Wall' : 'Full Wall'}</button>
            <button class="btn sm primary" id="wSplit">Split L-Shape</button>
            <button class="btn sm danger" id="wDel">Delete</button>
          </div>
        `;
        wrap.appendChild(box);

        const updateLenAng = () => {
          const nl = Math.max(1, parseFloat(box.querySelector('#wLen').value) || len);
          const na = ((parseFloat(box.querySelector('#wAng').value) || 0) * Math.PI) / 180;
          w.x2 = Math.round((w.x1 + Math.cos(na) * nl) * 4) / 4;
          w.z2 = Math.round((w.z1 + Math.sin(na) * nl) * 4) / 4;
          rebuildScene();
        };
        box.querySelector('#wLen').onchange = updateLenAng;
        box.querySelector('#wAng').onchange = updateLenAng;
        box.querySelector('#wHgt').onchange = (e) => { w.height = Math.max(2.5, Math.min(8, parseFloat(e.target.value) || 7)); rebuildScene(); };
        box.querySelector('#wDoor').onchange = (e) => { w.hasDoor = e.target.checked; rebuildScene(); renderEditInspector(); };
        if (w.hasDoor) {
          box.querySelector('#wDoorW').onchange = (e) => { w.doorWidth = Math.max(2, parseFloat(e.target.value) || 2.5); rebuildScene(); };
          const setDoorOffset = (val) => {
            const clamped = Math.max(0.06, Math.min(0.94, val));
            w.doorOffset = clamped;
            box.querySelector('#wDoorPos').value = clamped.toFixed(2);
            box.querySelector('#wDoorPosVal').textContent = WallEditor2D.fmtFeetIn(clamped * len);
            rebuildScene();
          };
          box.querySelector('#wDoorPos').oninput = (e) => setDoorOffset(parseFloat(e.target.value));
          box.querySelector('#wDoorL').onclick = () => setDoorOffset((w.doorOffset ?? 0.5) - (0.5 / Math.max(1, len)));
          box.querySelector('#wDoorR').onclick = () => setDoorOffset((w.doorOffset ?? 0.5) + (0.5 / Math.max(1, len)));
        }

        const nudge = (dx, dz) => { w.x1 += dx; w.x2 += dx; w.z1 += dz; w.z2 += dz; rebuildScene(); };
        box.querySelector('#wnN').onclick = () => nudge(-0.5, 0);
        box.querySelector('#wnS').onclick = () => nudge(0.5, 0);
        box.querySelector('#wnE').onclick = () => nudge(0, -0.5);
        box.querySelector('#wnW').onclick = () => nudge(0, 0.5);
        box.querySelector('#wHalf').onclick = () => {
          w.height = w.height > 4 ? 3.5 : (w.floor === 'main' ? 7.75 : 7.0);
          rebuildScene(); renderEditInspector();
        };
        box.querySelector('#wSplit').onclick = () => splitWall(w.id);
        box.querySelector('#wDel').onclick = () => deleteWall(w.id);
      }
    }

    // If a FURNITURE ITEM or ISLAND is selected:
    if (selectedIsIsland) {
      const box = document.createElement('div');
      box.className = 'selection-banner';
      box.innerHTML = `
        <div class="selection-banner-head"><span>Kitchen Island</span><span class="val-pill">Draggable in 3D</span></div>
        <div class="btn-grid-2">
          <button class="btn sm primary" id="islRotBtn">Rotate 90°</button>
          <button class="btn sm" id="islResetBtn">Reset Position</button>
        </div>
      `;
      wrap.appendChild(box);
      box.querySelector('#islRotBtn').onclick = () => { state.kitchen.islandRot = (state.kitchen.islandRot || 0) + Math.PI / 2; rebuildScene(); };
      box.querySelector('#islResetBtn').onclick = () => { state.kitchen.islandX = 5.5; state.kitchen.islandZ = 8.6; state.kitchen.islandRot = 0; rebuildScene(); };
    } else if (selectedItemId) {
      const it = state.items.find(x => x.id === selectedItemId);
      if (it) {
        const box = document.createElement('div');
        box.className = 'selection-banner';
        box.innerHTML = `
          <div class="selection-banner-head"><span>Item: ${it.label}</span><span class="val-pill">Drag in 3D</span></div>
          <div class="row"><label>Width (ft)</label><input type="number" id="itW" step="0.25" value="${it.w}" style="max-width:85px"></div>
          <div class="row"><label>Depth (ft)</label><input type="number" id="itD" step="0.25" value="${it.d}" style="max-width:85px"></div>
          <div class="row"><label>Color</label><input type="color" id="itCol" value="${it.color || '#8c7a6b'}"></div>
          <div class="btn-grid-2">
            <button class="btn sm primary" id="itRot">Rotate 45°</button>
            <button class="btn sm danger" id="itDel">Delete Item</button>
          </div>
        `;
        wrap.appendChild(box);
        box.querySelector('#itW').onchange = (e) => { it.w = Math.max(1, parseFloat(e.target.value) || it.w); rebuildScene(); };
        box.querySelector('#itD').onchange = (e) => { it.d = Math.max(1, parseFloat(e.target.value) || it.d); rebuildScene(); };
        box.querySelector('#itCol').oninput = (e) => { it.color = e.target.value; rebuildScene(); };
        box.querySelector('#itRot').onclick = () => { it.rot = (it.rot || 0) + Math.PI / 4; rebuildScene(); };
        box.querySelector('#itDel').onclick = () => {
          state.items = state.items.filter(x => x.id !== it.id);
          selectedItemId = null;
          rebuildScene(); renderEditInspector();
        };
      }
    }
  }

  // ============================================================
  // GLOBAL NAVIGATION, PANEL TOGGLE & ANIMATION LOOP
  // ============================================================
  document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => applyViewMode(b.dataset.view, true)));
  document.querySelectorAll('[data-light]').forEach(b => b.addEventListener('click', () => applyLighting(b.dataset.light)));

  document.querySelectorAll('[data-cam]').forEach(b => {
    b.addEventListener('click', () => {
      const p = CAMERA_PRESETS[b.dataset.cam];
      if (!p) return;
      applyViewMode(p.mode, false);
      flyTo(p.pos, p.tgt);
    });
  });

  document.getElementById('btnCollapsePanel').addEventListener('click', () => document.body.classList.add('panel-collapsed'));
  document.getElementById('btnExpandPanel').addEventListener('click', () => document.body.classList.remove('panel-collapsed'));
  document.getElementById('btnNavOrbit').addEventListener('click', () => setNavMode('orbit'));
  document.getElementById('btnNavPan').addEventListener('click', () => setNavMode('pan'));
  document.getElementById('btnZoomIn').addEventListener('click', () => zoomCameraByFactor(0.82));
  document.getElementById('btnZoomOut').addEventListener('click', () => zoomCameraByFactor(1.22));
  document.getElementById('btnReloadDesign').addEventListener('click', () => initDesignJsonSync(true));

  // On small mobile screens, start collapsed OR expanded? Start expanded at 54% height? Actually let's start collapsed on very small phones (<520px) so the 3D house is immediately dramatic, with a prominent "Customize" button!
  if (window.innerWidth < 520) {
    document.body.classList.add('panel-collapsed');
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function animate(now) {
    requestAnimationFrame(animate);
    if (camAnim) {
      const t = Math.min(1, (now - camAnim.t0) / camAnim.dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTgt, camAnim.endTgt, ease);
      if (t >= 1) camAnim = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }

  // Initialize UI & Build Initial 3D House!
  initExteriorUI();
  initTilesUI();
  initKitchenUI();
  renderBathroomsUI();
  initEditUI();
  rebuildScene(false);
  applyLighting('daylight');
  initDesignJsonSync(false);
  requestAnimationFrame(animate);
})();
