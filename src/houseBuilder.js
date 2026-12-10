// ============================================================
// PARAMETRIC 3D HOUSE BUILDER — 7508 56TH AVE NE, SEATTLE
// Builds Exterior Shell, Main Level, Basement Remodel (A4),
// Kitchen Layouts, 4 Tub/Shower Bathrooms, Editable Walls & Furniture
// ============================================================

const HouseBuilder = (() => {
  const BASE_Y = 0.0;
  const BASE_H = 7.0;
  const MAIN_Y = 7.67; // 7'-8" floor-to-floor per Sheet A6
  const MAIN_H = 7.75; // 7'-9" ceiling per Twindo 2nd Floor Plan
  const ATTIC_Y = 15.85; // Attic bonus room finished floor above Main Level ceiling joists
  const ATTIC_H = 6.5;   // ~6'-6" center height under main roof ridge

  // Helper: create a box with clean world-scaled UVs on all 6 faces
  function makeWorldUVBox(w, h, d, tileW = 1, tileH = 1) {
    const geom = new THREE.BoxGeometry(w, h, d);
    const uv = geom.attributes.uv;
    const norm = geom.attributes.normal;
    const pos = geom.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const px = pos.getX(i) + w * 0.5;
      const py = pos.getY(i) + h * 0.5;
      const pz = pos.getZ(i) + d * 0.5;
      if (nx > 0.5) {
        uv.setXY(i, pz / tileW, py / tileH);
      } else if (ny > 0.5) {
        uv.setXY(i, px / tileW, pz / tileH);
      } else {
        uv.setXY(i, px / tileW, py / tileH);
      }
    }
    uv.needsUpdate = true;
    return geom;
  }

  // Helper: create a wall panel with rectangular cutouts (windows / doors) using THREE.Shape + ExtrudeGeometry
  // Local coordinates: X = along wall (0..len), Y = height (0..height), extruded along Z (0..thick)
  function makeWallWithOpenings(len, height, thick, openings, mat, tileW = 3, tileH = 3) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(len, 0);
    shape.lineTo(len, height);
    shape.lineTo(0, height);
    shape.closePath();

    (openings || []).forEach(op => {
      const x0 = Math.max(0.1, op.x);
      const x1 = Math.min(len - 0.1, op.x + op.w);
      const y0 = Math.max(0.0, op.y);
      const y1 = Math.min(height - 0.1, op.y + op.h);
      if (x1 <= x0 + 0.1 || y1 <= y0 + 0.1) return;
      const hole = new THREE.Path();
      hole.moveTo(x0, y0);
      hole.lineTo(x1, y0);
      hole.lineTo(x1, y1);
      hole.lineTo(x0, y1);
      hole.closePath();
      shape.holes.push(hole);
    });

    const geom = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    // Normalize world-scale UVs so brick & lap siding lines align across every facade!
    const uv = geom.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / tileW, uv.getY(i) / tileH);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Dual-layer exterior wall: exterior brick/siding wraps full corner depth + thin inset interior drywall liner!
  // Inset prevents white interior drywall from ever bleeding out at exterior corners.
  function makeDualWallWithOpenings(len, height, thick, openings, extMat, intMat, tileW = 3, tileH = 3, flipInside = false) {
    const g = new THREE.Group();
    const intThick = Math.min(0.06, thick * 0.15);
    const extThick = thick - intThick;
    const extMesh = makeWallWithOpenings(len, height, extThick, openings, extMat, tileW, tileH);

    // Inset drywall horizontally by 0.25' on each end (when wall is wide enough) so end caps stay 100% exterior material!
    const inset = len > 1.6 ? 0.25 : 0.0;
    const intLen = len - inset * 2;
    const intOps = (openings || []).map(op => ({ ...op, x: op.x - inset }));
    const intMesh = makeWallWithOpenings(intLen, height - 0.02, intThick, intOps, intMat, 4, 4);
    intMesh.position.x = inset;
    intMesh.position.y = 0.01;

    if (flipInside) {
      intMesh.position.z = 0;
      extMesh.position.z = intThick;
    } else {
      extMesh.position.z = 0;
      intMesh.position.z = extThick;
    }
    g.add(extMesh, intMesh);
    return g;
  }

  // Helper: triangular gable wall with crisp world-scale horizontal lap siding UVs
  function makeGableTriangle(width, peakH, thick, mat, tileW, tileH) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(width, 0);
    shape.lineTo(width * 0.5, peakH);
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    const uv = geom.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / tileW, uv.getY(i) / tileH);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Exact pentagon gable wall sitting flush atop a wall from zStart..zEnd under a gable roof
  // with eaves at zEastEave..zWestEave and peak ridgeH at ridgeZ! Supports optional window openings!
  function makeExactGableWall(zStart, zEnd, ridgeZ, halfSpan, ridgeH, thick, mat, tileW, tileH, openings) {
    const width = zEnd - zStart;
    const yAt = (z) => Math.max(0.05, ridgeH * (1 - Math.abs(z - ridgeZ) / halfSpan));
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(width, 0);
    shape.lineTo(width, yAt(zEnd));
    shape.lineTo(ridgeZ - zStart, ridgeH);
    shape.lineTo(0, yAt(zStart));
    shape.closePath();
    (openings || []).forEach(op => {
      const hole = new THREE.Path();
      hole.moveTo(op.x, op.y);
      hole.lineTo(op.x + op.w, op.y);
      hole.lineTo(op.x + op.w, op.y + op.h);
      hole.lineTo(op.x, op.y + op.h);
      hole.closePath();
      shape.holes.push(hole);
    });
    const geom = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    const uv = geom.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / tileW, uv.getY(i) / tileH);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Build realistic window assembly (frame + glass + mullions + sill)
  function makeWindowMesh(w, h, trimMat, glassMat, panesX = 2, panesY = 1) {
    const g = new THREE.Group();
    const f = 0.22;
    const d = 0.45;
    // Outer frame
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, f, d), trimMat);
    top.position.set(w / 2, h - f / 2, 0);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, f * 1.1, d + 0.14), trimMat);
    bot.position.set(w / 2, f / 2, 0.04);
    const left = new THREE.Mesh(new THREE.BoxGeometry(f, h, d), trimMat);
    left.position.set(f / 2, h / 2, 0);
    const right = new THREE.Mesh(new THREE.BoxGeometry(f, h, d), trimMat);
    right.position.set(w - f / 2, h / 2, 0);
    g.add(top, bot, left, right);

    // Glass pane
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w - f * 1.4, h - f * 1.4, 0.06), glassMat);
    glass.position.set(w / 2, h / 2, 0);
    g.add(glass);

    // Mullions
    for (let i = 1; i < panesX; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, h - f, 0.14), trimMat);
      m.position.set((w / panesX) * i, h / 2, 0);
      g.add(m);
    }
    for (let j = 1; j < panesY; j++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w - f, 0.09, 0.14), trimMat);
      m.position.set(w / 2, (h / panesY) * j, 0);
      g.add(m);
    }
    return g;
  }

  // Build realistic exterior door with full wood frame, jambs, sill, optional upper glass & framed sidelights
  function makeDoorMesh(w, h, doorMat, trimMat, glassMat, withWindow = false, withSidelights = false, totalOpeningW = null) {
    const g = new THREE.Group();
    const headH = 0.16;
    const sillH = 0.12;
    const jambW = 0.16;
    const d = 0.64; // Full wall-depth wood frame (wraps cleanly through 0.55'–0.60' exterior walls)

    // Door slab fits tightly inside left/right door jambs, header, and threshold (zero light gaps!)
    const panelW = w - jambW + 0.02;
    const panelH = h - headH - sillH + 0.04;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(panelW, panelH, 0.18), doorMat);
    panel.position.set(w / 2, sillH + panelH / 2 - 0.02, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    g.add(panel);

    // Door handles (exterior & interior)
    const knobMat = new THREE.MeshStandardMaterial({ color: 0x22252a, metalness: 0.7, roughness: 0.3 });
    [0.14, -0.14].forEach(kz => {
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), knobMat);
      handle.position.set(w - 0.42, 3.1, kz);
      g.add(handle);
    });

    if (withWindow) {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(panelW * 0.62, panelH * 0.42, 0.21), glassMat);
      gl.position.set(w / 2, sillH + panelH * 0.68, 0);
      g.add(gl);
    }

    if (withSidelights) {
      // Exact opening span (default 4.30' for Front Entry 7E with 8E & 9E glass-block sidelights)
      const fullW = totalOpeningW || (w + 1.63);
      const sideSpan = (fullW - w) / 2; // space from door jamb center to brick opening on each side
      const outerJambW = 0.16;
      const innerMullW = 0.18;

      // Full-width wood header & bottom threshold/sill
      const top = new THREE.Mesh(new THREE.BoxGeometry(fullW + 0.06, headH, d + 0.02), trimMat);
      top.position.set(w / 2, h - headH / 2, 0);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(fullW + 0.06, sillH, d + 0.04), trimMat);
      sill.position.set(w / 2, sillH / 2, 0);
      g.add(top, sill);

      // 4 full-height vertical wood frame posts:
      // 1) Outer left jamb (brick -> left sidelight), 2) Inner left mullion (left sidelight -> door),
      // 3) Inner right mullion (door -> right sidelight), 4) Outer right jamb (right sidelight -> brick)
      const outerLeftX = -sideSpan + outerJambW / 2 - 0.01;
      const innerLeftX = 0;
      const innerRightX = w;
      const outerRightX = w + sideSpan - outerJambW / 2 + 0.01;

      [
        [outerLeftX, outerJambW + 0.02],
        [innerLeftX, innerMullW],
        [innerRightX, innerMullW],
        [outerRightX, outerJambW + 0.02]
      ].forEach(([px, pw]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(pw, h, d), trimMat);
        post.position.set(px, h / 2, 0);
        post.castShadow = true;
        post.receiveShadow = true;
        g.add(post);
      });

      // Iconic Mid-Century Glass-Block Sidelights fitted tightly between outer jamb & inner mullion on BOTH sides!
      const gbMat = new THREE.MeshStandardMaterial({
        color: 0xfef3d6,
        emissive: 0xffd28a,
        emissiveIntensity: 0.22,
        roughness: 0.25,
        metalness: 0.1,
        transparent: true,
        opacity: 0.85
      });

      const leftGlassMin = -sideSpan + outerJambW;
      const leftGlassMax = -innerMullW / 2;
      const rightGlassMin = w + innerMullW / 2;
      const rightGlassMax = w + sideSpan - outerJambW;
      const glassH = h - headH - sillH + 0.04;
      const glassY = sillH + glassH / 2 - 0.02;

      [
        [(leftGlassMin + leftGlassMax) / 2, (leftGlassMax - leftGlassMin) + 0.04],
        [(rightGlassMin + rightGlassMax) / 2, (rightGlassMax - rightGlassMin) + 0.04]
      ].forEach(([sx, sw]) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(sw, glassH, 0.30), gbMat);
        col.position.set(sx, glassY, 0);
        g.add(col);
        for (let row = 1; row < 10; row++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.05, 0.34), trimMat);
          bar.position.set(sx, sillH + ((h - headH - sillH) / 10) * row, 0);
          g.add(bar);
        }
      });
    } else {
      // Standard exterior door: complete 4-sided wood frame (header, sill, left & right jambs)
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, headH, d), trimMat);
      top.position.set(w / 2, h - headH / 2, 0);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, sillH, d + 0.02), trimMat);
      sill.position.set(w / 2, sillH / 2, 0);
      const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, h, d), trimMat);
      leftJamb.position.set(jambW / 2 - 0.01, h / 2, 0);
      const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, h, d), trimMat);
      rightJamb.position.set(w - jambW / 2 + 0.01, h / 2, 0);
      g.add(top, sill, leftJamb, rightJamb);
    }
    return g;
  }

  // Build "7508" address sign for front carport post!
  function makeAddressPlaque() {
    const c = document.createElement('canvas');
    c.width = 96; c.height = 320;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f5f6f8';
    ctx.fillRect(0, 0, 96, 320);
    ctx.fillStyle = '#181c22';
    ctx.font = 'bold 64px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ['7', '5', '0', '8'].forEach((ch, idx) => ctx.fillText(ch, 48, 70 + idx * 72));
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
    return new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.4, 0.05), mat);
  }

  // Resolve tile spec by ID from built-in catalog or user's custom Floor & Decor tiles
  function getTileById(state, id) {
    return state.customTiles.find(t => t.id === id) ||
      TILE_CATALOG.find(t => t.id === id) ||
      TILE_CATALOG[0];
  }

  // ------------------------------------------------------------
  // MAIN ENTRYPOINT: REBUILD ENTIRE 3D HOUSE FROM STATE
  // ------------------------------------------------------------
  function buildHouse(state, onAsyncTexture) {
    const root = new THREE.Group();
    const groups = {
      site: new THREE.Group(),
      basement: new THREE.Group(),
      main: new THREE.Group(),
      attic: new THREE.Group(),
      roof: new THREE.Group(),
      exteriorShell: new THREE.Group(),
      selectableWalls: [],
      selectableItems: [],
      roomFloorMeshes: []
    };

    root.add(groups.site, groups.basement, groups.main, groups.attic, groups.roof);

    const ext = state.exterior;

    // Generate live PBR exterior materials
    const brickMaps = TextureEngine.createBrickMaps({
      baseColor: ext.brickBase,
      accentColor: ext.brickAccent,
      mortarColor: ext.mortarColor,
      paintColor: ext.brickPaintColor,
      paintOpacity: ext.brickPaintOpacity
    });
    const brickMat = new THREE.MeshStandardMaterial({
      map: brickMaps.map,
      bumpMap: brickMaps.bumpMap,
      bumpScale: 0.09,
      roughness: 0.84,
      metalness: 0.02
    });

    const sidingMaps = TextureEngine.createLapSidingMaps({
      color: ext.sidingColor,
      lapInches: ext.lapInches
    });
    const sidingMat = new THREE.MeshStandardMaterial({
      map: sidingMaps.map,
      bumpMap: sidingMaps.bumpMap,
      bumpScale: 0.075,
      roughness: 0.78,
      metalness: 0.02
    });

    const roofMaps = TextureEngine.createRoofMaps(ext.roofColor);
    const roofMat = new THREE.MeshStandardMaterial({
      map: roofMaps.map,
      bumpMap: roofMaps.bumpMap,
      bumpScale: 0.1,
      roughness: 0.88,
      metalness: 0.04
    });

    const trimMat = new THREE.MeshStandardMaterial({ color: ext.trimColor, roughness: 0.45 });
    const concMat = new THREE.MeshStandardMaterial({ map: TextureEngine.createConcreteMap(ext.foundationColor), roughness: 0.9 });
    const intWallMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.86 });
    const doorMat = new THREE.MeshStandardMaterial({ color: ext.doorColor, roughness: 0.42 });
    const sideDoorMat = new THREE.MeshStandardMaterial({ color: ext.sideDoorColor, roughness: 0.48 });
    const deckMat = new THREE.MeshStandardMaterial({ color: ext.deckColor, roughness: 0.78 });
    const railMat = new THREE.MeshStandardMaterial({ color: ext.railingColor, roughness: 0.65 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x9ec8e6,
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.46
    });

    // ============================================================
    // 1. SITE TERRAIN, DRIVEWAY, PATIO & LAKE WASHINGTON HORIZON
    // ============================================================
    buildSiteAndTerrain(groups.site, concMat);

    // ============================================================
    // 2. BASEMENT LEVEL (y = 0..7.0) — EXTERIOR SHELL + REMODEL A4
    // ============================================================
    buildBasementShell(groups.basement, brickMat, sidingMat, concMat, intWallMat, trimMat, glassMat, doorMat, sidingMaps);
    buildFloorRoomsAndInterior(groups.basement, state, 'basement', BASE_Y, BASE_H, groups, onAsyncTexture);

    // ============================================================
    // 3. MAIN LEVEL (y = 7.67..15.42) — EXTERIOR BRICK/SIDING + INTERIOR
    // ============================================================
    buildMainShell(groups.main, brickMat, sidingMat, concMat, intWallMat, trimMat, glassMat, doorMat, sideDoorMat, deckMat, railMat, brickMaps, sidingMaps);
    buildFloorRoomsAndInterior(groups.main, state, 'main', MAIN_Y, MAIN_H, groups, onAsyncTexture);

    // Kitchen (in Main Level!)
    buildKitchen(groups.main, state, groups, onAsyncTexture);

    // Stairs & Fireplaces
    buildStairsAndFireplaces(groups.basement, groups.main, brickMat, brickMaps);

    // All 4 Bathrooms (with Tub <-> Walk-In Shower Swapper!)
    Object.values(state.bathrooms).forEach(bath => {
      const targetGroup = bath.floor === 'main' ? groups.main : groups.basement;
      const floorY = bath.floor === 'main' ? MAIN_Y : BASE_Y;
      const ceilH = bath.floor === 'main' ? MAIN_H : BASE_H;
      buildBathroom(targetGroup, state, bath, floorY, ceilH, onAsyncTexture);
    });

    // Movable Furniture & Fixtures
    state.items.forEach(item => {
      const targetGroup = item.floor === 'attic' ? groups.attic : (item.floor === 'main' ? groups.main : groups.basement);
      const floorY = item.floor === 'attic' ? ATTIC_Y : (item.floor === 'main' ? MAIN_Y : BASE_Y);
      const mesh = buildFurnitureItem(item, floorY);
      targetGroup.add(mesh);
      groups.selectableItems.push(mesh);
    });

    // ============================================================
    // 3B. ATTIC BONUS ROOM (y = 15.85..22.35, 6'-6" center, U-shaped 42" stair pony wall & stairs from Main Floor!)
    // ============================================================
    buildAtticBonusRoom(groups.attic, groups.main, brickMat, brickMaps, concMat, trimMat, glassMat);
    buildFloorRoomsAndInterior(groups.attic, state, 'attic', ATTIC_Y, ATTIC_H, groups, onAsyncTexture);

    // ============================================================
    // 4. MAIN SIDE-GABLE ROOF + KITCHEN GABLE ROOF + CHIMNEY + GABLES
    // ============================================================
    buildRoofAndGables(groups.roof, roofMat, sidingMat, trimMat, brickMat, glassMat, roofMaps, sidingMaps, brickMaps);

    return { root, groups };
  }

  // ------------------------------------------------------------
  // SITE & SEATTLE SAND POINT SLOPED TERRAIN
  // ------------------------------------------------------------
  function buildSiteAndTerrain(siteGroup, concMat) {
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4c6e41, roughness: 0.96 });
    const darkGrassMat = new THREE.MeshStandardMaterial({ color: 0x3b5933, roughness: 0.98 });
    const driveMat = new THREE.MeshStandardMaterial({ map: TextureEngine.createConcreteMap('#8c9094'), roughness: 0.92 });
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x373c42, roughness: 0.95 });

    // Front (West) upper yard level (z = 36..68, y = 7.15)
    const frontLawn = new THREE.Mesh(new THREE.BoxGeometry(110, 7.6, 32), grassMat);
    frontLawn.position.set(20.6, 3.35, 52.5);
    frontLawn.receiveShadow = true;
    siteGroup.add(frontLawn);

    // Concrete driveway leading to Carport (x = 8.5..21.5, z = 36.56..60.46 — non-overlapping with carportSlab!)
    const driveway = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.25, 23.9), driveMat);
    driveway.position.set(15.0, 7.22, 48.51);
    driveway.receiveShadow = true;
    siteGroup.add(driveway);

    // 56th Ave NE Street along West edge
    const street = new THREE.Mesh(new THREE.BoxGeometry(110, 0.2, 16), roadMat);
    street.position.set(20.6, 7.15, 68.5);
    street.receiveShadow = true;
    siteGroup.add(street);

    // Rear (East) lower daylight yard & backyard (z = -38..1, y = -0.3)
    const rearYard = new THREE.Mesh(new THREE.BoxGeometry(110, 1.0, 42), darkGrassMat);
    rearYard.position.set(20.6, -0.8, -19);
    rearYard.receiveShadow = true;
    siteGroup.add(rearYard);

    // Concrete rear patio along daylight basement walkout (x = 3.0..41.5, z = -5.8..0.2 — flush with north basement foundation!)
    const rearPatio = new THREE.Mesh(new THREE.BoxGeometry(38.5, 0.22, 6.0), driveMat);
    rearPatio.position.set(22.25, -0.22, -2.8);
    rearPatio.receiveShadow = true;
    siteGroup.add(rearPatio);

    // Sloped North & South side yard embankments (connecting West y=7.15 down to East y=-0.3)
    const makeSlope = (xCenter, width) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, -1.2);
      shape.lineTo(37, -1.2);
      shape.lineTo(37, 7.15);
      shape.lineTo(29, 7.15);
      shape.lineTo(2, -0.3);
      shape.lineTo(0, -0.3);
      shape.closePath();
      const geom = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
      geom.rotateY(-Math.PI / 2); // local X (+37) -> +Z (West), extrusion -> -X
      const m = new THREE.Mesh(geom, grassMat);
      m.position.set(xCenter + width * 0.5, 0, 0);
      m.receiveShadow = true;
      return m;
    };
    siteGroup.add(makeSlope(-10.0, 26.4)); // North side slope (meets Basement North foundation x=3.2 cleanly — zero sky gap!)
    siteGroup.add(makeSlope(52.8, 23));    // South side slope (starts cleanly outside South wall x=41.33)

    // Under-carport solid hillside earth wedge (keeps carport grounded)
    const frontEarth = new THREE.Mesh(new THREE.BoxGeometry(41.4, 7.2, 6.8), darkGrassMat);
    frontEarth.position.set(20.67, 3.4, 33.4);
    frontEarth.receiveShadow = true;
    siteGroup.add(frontEarth);

    // Signature Front Shrub by the 7508 post (matching Photo 23!)
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x385732, roughness: 0.92 });
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), bushMat);
    bush.scale.set(1.2, 0.85, 1.0);
    bush.position.set(21.2, 8.3, 37.8);
    bush.castShadow = true;
    siteGroup.add(bush);

    // Distant Lake Washington water plane to the East (subtle horizon context!)
    const lakeMat = new THREE.MeshStandardMaterial({ color: 0x3b6e8c, roughness: 0.25, metalness: 0.15 });
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(360, 120), lakeMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(20, -18, -110);
    siteGroup.add(lake);
  }

  // ------------------------------------------------------------
  // BASEMENT EXTERIOR SHELL (Daylight East + Concrete Foundation)
  // ------------------------------------------------------------
  function buildBasementShell(group, brickMat, sidingMat, concMat, intWallMat, trimMat, glassMat, doorMat, sidingMaps) {
    // Full Basement Concrete Floor Slab (38'-4" x 30'-0", x: 3.0..41.33, z: 0..30.0)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(38.4, 0.45, 30.2), concMat);
    slab.position.set(22.17, -0.225, 15.0);
    slab.receiveShadow = true;
    group.add(slab);

    // EAST (REAR) DAYLIGHT WALL (z = 0.0, x = 3.65..40.68 -> zero corner Z-fighting with North/South walls!)
    // Lower concrete stem wall (y = 0..2.2) with cutout for Walkout Door 1N (x = 23.7..26.4)
    const eastStem = makeDualWallWithOpenings(
      37.03, 2.2, 0.65,
      [{ x: 19.95, y: 0.0, w: 2.75, h: 2.2 }],
      concMat, intWallMat, 5, 5, false
    );
    eastStem.position.set(3.65, 0, 0);
    group.add(eastStem);

    // Upper East Basement Wall — HORIZONTAL LAP SIDING (y = 2.2..7.67, h = 5.48')
    // Windows from Sheet A2/A4: 3E (NE Bed egress 5'-6"x3'-6"), Door 1N (2'-8"x6'-6"), 4E (Primary Bed egress 6'-2"x3'-6") (2E in NE Bath removed per remodel!)
    const eastOps = [
      { x: 10.55, y: 0.35, w: 5.5, h: 3.5, kind: 'win', px: 2 },
      { x: 19.95, y: 0.0, w: 2.75, h: 4.35, kind: 'door' },
      { x: 27.25, y: 0.35, w: 6.17, h: 3.5, kind: 'win', px: 2 }
    ];
    const eastSiding = makeDualWallWithOpenings(37.03, 5.48, 0.65, eastOps, sidingMat, intWallMat, sidingMaps.tileW, sidingMaps.tileH, false);
    eastSiding.position.set(3.65, 2.2, 0);
    group.add(eastSiding);

    // Place Basement East Windows & Walkout Door 1N
    eastOps.forEach(op => {
      if (op.kind === 'win') {
        const w = makeWindowMesh(op.w, op.h, trimMat, glassMat, op.px, 1);
        w.position.set(3.65 + op.x, 2.2 + op.y, 0.25);
        group.add(w);
      } else {
        const d = makeDoorMesh(op.w, 6.55, doorMat, trimMat, glassMat, true, false);
        d.position.set(3.65 + op.x, 0.0, 0.25);
        group.add(d);
      }
    });

    // SOUTH BASEMENT CONCRETE FOUNDATION WALL (x = 41.33, z = 0..30.0) with window 5E (3'-4"x1'-10")
    const southConc = makeDualWallWithOpenings(
      30.0, 7.67, 0.65,
      [{ x: 5.7, y: 4.8, w: 3.33, h: 1.85 }],
      concMat, intWallMat, 5, 5, false
    );
    southConc.rotation.y = -Math.PI / 2; // local X (+30) -> +Z
    southConc.position.set(41.33, 0, 0);
    group.add(southConc);

    const win5E = makeWindowMesh(3.33, 1.85, trimMat, glassMat, 2, 1);
    win5E.rotation.y = -Math.PI / 2;
    win5E.position.set(41.05, 4.8, 5.7);
    group.add(win5E);

    // NORTH BASEMENT FOUNDATION WALL (x = 3.0, z = 0..15.33 — stops cleanly under kitchen west wall!) with window 1E (3'-0"x1'-10")
    const northBase = makeDualWallWithOpenings(
      15.33, 7.67, 0.65,
      [{ x: 8.5, y: 4.6, w: 3.0, h: 1.85 }],
      concMat, intWallMat, 5, 5, true
    );
    northBase.rotation.y = -Math.PI / 2;
    northBase.position.set(3.65, 0, 0);
    group.add(northBase);

    const win1E = makeWindowMesh(3.0, 1.85, trimMat, glassMat, 2, 1);
    win1E.rotation.y = -Math.PI / 2;
    win1E.position.set(3.25, 4.6, 8.5);
    group.add(win1E);

    // WEST RETAINING FOUNDATION WALL (below grade, y = 0..7.00 so it NEVER pokes up through carport or extended concrete slabs!)
    const westBase = makeDualWallWithOpenings(26.33, 7.0, 0.7, [], concMat, intWallMat, 5, 5, true);
    westBase.position.set(15.0, 0, 29.35);
    group.add(westBase);

    const nwStep = makeDualWallWithOpenings(12.3, 7.0, 0.7, [], concMat, intWallMat, 5, 5, true);
    nwStep.position.set(3.0, 0, 14.85);
    group.add(nwStep);

    const midStep = makeDualWallWithOpenings(14.5, 7.0, 0.7, [], concMat, intWallMat, 5, 5, true);
    midStep.rotation.y = -Math.PI / 2;
    midStep.position.set(15.65, 0, 15.0);
    group.add(midStep);

    // Two existing structural wood posts in Basement (Sheet A4 & A5!)
    const postMat = new THREE.MeshStandardMaterial({ color: 0x9b6b43, roughness: 0.72 });
    [[27.4, 14.4], [34.5, 14.4]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, BASE_H, 0.55), postMat);
      p.position.set(px, BASE_H / 2, pz);
      p.castShadow = true;
      group.add(p);
    });

    // Mini-Split Heat Pump on Primary Bedroom South Wall (Note #9 on Sheet A4!)
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 1.0, 3.0),
      new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.35 })
    );
    hvac.position.set(40.4, 5.9, 12.2);
    group.add(hvac);
  }

  // ------------------------------------------------------------
  // MAIN LEVEL EXTERIOR SHELL (Brick Front/South, Lap Siding East/North, Carport & Deck!)
  // ------------------------------------------------------------
  function buildMainShell(group, brickMat, sidingMat, concMat, intWallMat, trimMat, glassMat, doorMat, sideDoorMat, deckMat, railMat, brickMaps, sidingMaps) {
    // Subfloor deck assembly (8" joists between Basement & Main Level — inset inside exterior walls so zero Z-fighting!)
    const subMain = new THREE.Mesh(new THREE.BoxGeometry(32.5, 0.67, 30.0), concMat);
    subMain.position.set(24.75, MAIN_Y - 0.335, 15.35);
    subMain.receiveShadow = true;
    group.add(subMain);

    const subBedBump = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.67, 5.8), concMat);
    subBedBump.position.set(36.4, MAIN_Y - 0.335, 33.25);
    group.add(subBedBump);

    const subKitchen = new THREE.Mesh(new THREE.BoxGeometry(8.15, 0.67, 14.6), concMat);
    subKitchen.position.set(4.42, MAIN_Y - 0.335, 7.65);
    group.add(subKitchen);

    // Concrete Carport + Front Entry Porch Slab + Extended North Patio Slab (strictly non-overlapping so ZERO floor Z-fighting!)
    const carportSlab = new THREE.Mesh(new THREE.BoxGeometry(23.08, 0.45, 15.79), concMat);
    carportSlab.position.set(19.96, 7.22, 28.645);
    carportSlab.receiveShadow = true;
    group.add(carportSlab);

    // Extended Concrete Walkway & Patio Slab (North strip x = 0.0..8.42, z = 15.33..36.54)
    const extSlabNorth = new THREE.Mesh(new THREE.BoxGeometry(8.42, 0.45, 21.21), concMat);
    extSlabNorth.position.set(4.21, 7.22, 25.935);
    extSlabNorth.receiveShadow = true;
    // Kitchen door bay slab (x = 8.42..12.90, z = 15.33..20.75 — abuts carportSlab at z=20.75 with zero overlap!)
    const extSlabKitBay = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.45, 5.42), concMat);
    extSlabKitBay.position.set(10.66, 7.22, 18.04);
    extSlabKitBay.receiveShadow = true;
    group.add(extSlabNorth, extSlabKitBay);

    // Solid Concrete Retaining Foundation Skirt underneath the Extended Slab (top at y=7.00 cleanly under slab bottom!)
    const extSlabWallN = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.0, 21.21), concMat);
    extSlabWallN.position.set(0.325, 3.5, 25.935);
    extSlabWallN.receiveShadow = true;
    const extSlabWallW = new THREE.Mesh(new THREE.BoxGeometry(12.45, 7.0, 0.65), concMat);
    extSlabWallW.position.set(6.875, 3.5, 36.215);
    extSlabWallW.receiveShadow = true;
    group.add(extSlabWallN, extSlabWallW);

    // Raised Concrete Entry Step / Landing outside Kitchen Door (x=2.67..5.34) & 2'x2' Storage Door (x=9.7..11.7)
    const kitLandingStep = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.42, 2.85), concMat);
    kitLandingStep.position.set(7.55, 7.64, 16.76);
    kitLandingStep.castShadow = true;
    kitLandingStep.receiveShadow = true;
    group.add(kitLandingStep);

    // === EAST (REAR) MAIN-LEVEL WALL — HORIZONTAL LAP SIDING (z = 0.0, x = 0.55..40.73 so zero corner Z-fighting!) ===
    // Openings: Kitchen sink window (3'x3'), Dining 11E (6'-2"x4'-4"), Deck Door 18E (2'-6"x6'-8"), Living 12E (6'-2"x4'-4"), SE Bed 13E (5'-10"x4'-2")
    const eastMainOps = [
      { x: 2.55, y: 3.1, w: 3.0, h: 3.2, kind: 'win', px: 1 },
      { x: 10.85, y: 2.33, w: 6.17, h: 4.33, kind: 'win', px: 1 },
      { x: 18.25, y: 0.0, w: 2.55, h: 6.67, kind: 'door' },
      { x: 21.95, y: 2.33, w: 6.17, h: 4.33, kind: 'win', px: 1 },
      { x: 34.25, y: 2.83, w: 5.83, h: 4.17, kind: 'win', px: 2 }
    ];
    const eastMain = makeDualWallWithOpenings(40.18, MAIN_H, 0.55, eastMainOps, sidingMat, intWallMat, sidingMaps.tileW, sidingMaps.tileH, false);
    eastMain.position.set(0.55, MAIN_Y, 0);
    group.add(eastMain);

    eastMainOps.forEach(op => {
      if (op.kind === 'win') {
        const w = makeWindowMesh(op.w, op.h, trimMat, glassMat, op.px, 1);
        w.position.set(0.55 + op.x, MAIN_Y + op.y, 0.25);
        group.add(w);
      } else {
        const d = makeDoorMesh(op.w, op.h, doorMat, trimMat, glassMat, true, false);
        d.position.set(0.55 + op.x, MAIN_Y, 0.25);
        group.add(d);
      }
    });

    // Crisp vertical corner trim boards at East-South and East-North corners (prevents any Z-fighting!)
    [[41.25, 0.02], [0.05, 0.02], [0.05, 15.28]].forEach(([cx, cz]) => {
      const ct = new THREE.Mesh(new THREE.BoxGeometry(0.28, MAIN_H, 0.28), trimMat);
      ct.position.set(cx, MAIN_Y + MAIN_H / 2, cz);
      group.add(ct);
    });

    // === SOUTH MAIN-LEVEL WALL — FULL BRICK VENEER (x = 41.33, z = 0..36.54) ===
    // Windows: SE Bed 14E (3'-10"x4'-2"), Bath high window (2'-4"x2'-6"), SW Bed 15E (5'-10"x4'-2")
    const southMainOps = [
      { x: 0.8, y: 2.83, w: 3.83, h: 4.17, px: 2 },
      { x: 18.2, y: 3.7, w: 2.33, h: 2.5, px: 1 },
      { x: 29.8, y: 2.83, w: 5.83, h: 4.17, px: 2 }
    ];
    const southMain = makeDualWallWithOpenings(36.54, MAIN_H, 0.6, southMainOps, brickMat, intWallMat, brickMaps.tileW, brickMaps.tileH, false);
    southMain.rotation.y = -Math.PI / 2;
    southMain.position.set(41.33, MAIN_Y, 0);
    group.add(southMain);

    southMainOps.forEach(op => {
      const w = makeWindowMesh(op.w, op.h, trimMat, glassMat, op.px, 1);
      w.rotation.y = -Math.PI / 2;
      w.position.set(41.05, MAIN_Y + op.y, op.x);
      group.add(w);
    });

    // === WEST (FRONT) BEDROOM WING — FULL BRICK VENEER (x = 31.5..40.73, z = 36.54) ===
    const frontBedOps = [{ x: 5.2, y: 2.83, w: 3.67, h: 4.0, px: 2 }];
    const frontBed = makeDualWallWithOpenings(9.23, MAIN_H, 0.6, frontBedOps, brickMat, intWallMat, brickMaps.tileW, brickMaps.tileH, true);
    frontBed.position.set(31.5, MAIN_Y, 35.94);
    group.add(frontBed);

    const win7E = makeWindowMesh(3.67, 4.0, trimMat, glassMat, 2, 1);
    win7E.position.set(31.5 + 5.2, MAIN_Y + 2.83, 36.25);
    group.add(win7E);

    // === ENTRY SOUTH RETURN WALL — FULL BRICK (x = 31.5..32.1, z = 30.15..35.93 — zero overlap at corners!) ===
    const entryRet = makeDualWallWithOpenings(5.78, MAIN_H, 0.6, [], brickMat, intWallMat, brickMaps.tileW, brickMaps.tileH, true);
    entryRet.rotation.y = -Math.PI / 2;
    entryRet.position.set(32.1, MAIN_Y, 30.15);
    group.add(entryRet);

    // === RECESSED FRONT ENTRY & LIVING WALL — FULL BRICK (x = 18.1..31.5, z = 30.75) ===
    // Living Picture Window 10E (6'-6" x 4'-4") + Entry Door 7E (2'-8" x 6'-8") with Glass-Block Sidelights!
    const frontLivingOps = [
      { x: 1.0, y: 2.33, w: 6.5, h: 4.33, kind: 'win' },
      { x: 8.6, y: 0.0, w: 4.3, h: 6.67, kind: 'entry' }
    ];
    const frontLiving = makeDualWallWithOpenings(13.4, MAIN_H, 0.6, frontLivingOps, brickMat, intWallMat, brickMaps.tileW, brickMaps.tileH, true);
    frontLiving.position.set(18.1, MAIN_Y, 30.15);
    group.add(frontLiving);

    const win10E = makeWindowMesh(6.5, 4.33, trimMat, glassMat, 1, 1);
    win10E.position.set(18.1 + 1.0, MAIN_Y + 2.33, 30.45);
    group.add(win10E);

    const frontDoor = makeDoorMesh(2.67, 6.67, doorMat, trimMat, glassMat, false, true, 4.3);
    frontDoor.position.set(18.1 + 8.6 + (4.3 - 2.67) / 2, MAIN_Y, 30.45);
    group.add(frontDoor);

    // Front Concrete Entry Step
    const step = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 2.0), concMat);
    step.position.set(28.8, 7.45, 31.7);
    group.add(step);

    // === CARPORT SOUTH WALL — FULL BRICK (x = 18.1..18.7, z = 20.15..30.14 — zero overlap with frontLiving!) ===
    const carportRight = makeDualWallWithOpenings(9.99, MAIN_H, 0.6, [], brickMat, intWallMat, brickMaps.tileW, brickMaps.tileH, true);
    carportRight.rotation.y = -Math.PI / 2;
    carportRight.position.set(18.7, MAIN_Y, 20.15);
    group.add(carportRight);

    // === CARPORT BACK WALL (Closet face, x = 12.9..18.1, z = 20.75) — SOLID BRICK ===
    const carportBack = makeDualWallWithOpenings(5.2, MAIN_H, 0.6, [], brickMat, intWallMat, brickMaps.tileW, brickMaps.tileH, true);
    carportBack.position.set(12.9, MAIN_Y, 20.15);
    group.add(carportBack);

    // === CARPORT TO KITCHEN STEP WALL (x = 12.9..13.5, z = 14.80..20.14 — zero overlap with carportBack!) — BRICK ===
    const kitStep = makeDualWallWithOpenings(5.34, MAIN_H, 0.6, [], brickMat, intWallMat, brickMaps.tileW, brickMaps.tileH, true);
    kitStep.rotation.y = -Math.PI / 2;
    kitStep.position.set(13.5, MAIN_Y, 14.8);
    group.add(kitStep);

    // === KITCHEN WEST WALL (x = 0..12.9, z = 15.33) — Kitchen Door (16E, 32" = 2.67' from North outer wall!) + 2'x2' Storage Door ===
    const kitWestOps = [
      { x: 2.67, y: 0, w: 2.67, h: 6.5 },
      { x: 9.7, y: 0, w: 2.0, h: 6.5 }
    ];
    const kitWest = makeDualWallWithOpenings(12.9, MAIN_H, 0.55, kitWestOps, brickMat, intWallMat, brickMaps.tileW, brickMaps.tileH, true);
    kitWest.position.set(0, MAIN_Y, 14.8);
    group.add(kitWest);

    const kitDoor = makeDoorMesh(2.67, 6.5, sideDoorMat, trimMat, glassMat, true, false);
    kitDoor.position.set(2.67, MAIN_Y, 15.08);
    group.add(kitDoor);

    // Small 2'-0" x 6'-6" Exterior Storage Door (moved here from carport back wall!)
    const storageDoor = makeDoorMesh(2.0, 6.5, doorMat, trimMat, glassMat, false, false);
    storageDoor.position.set(9.7, MAIN_Y, 15.08);
    group.add(storageDoor);

    // Recessed 2' x 2' Exterior Storage Closet Enclosure behind the storage door (x = 9.6..11.8, z = 12.7..14.8)
    const storBack = new THREE.Mesh(new THREE.BoxGeometry(2.3, MAIN_H, 0.25), intWallMat);
    storBack.position.set(10.7, MAIN_Y + MAIN_H / 2, 12.75);
    const storLeft = new THREE.Mesh(new THREE.BoxGeometry(0.25, MAIN_H, 2.2), intWallMat);
    storLeft.position.set(9.6, MAIN_Y + MAIN_H / 2, 13.8);
    const storRight = new THREE.Mesh(new THREE.BoxGeometry(0.25, MAIN_H, 2.2), intWallMat);
    storRight.position.set(11.8, MAIN_Y + MAIN_H / 2, 13.8);
    const storFloor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 2.1), concMat);
    storFloor.position.set(10.7, MAIN_Y + 0.05, 13.8);
    group.add(storBack, storLeft, storRight, storFloor);
    // 2'x2' interior storage shelves
    const storShelfMat = new THREE.MeshStandardMaterial({ color: 0xc9b498, roughness: 0.72 });
    [2.0, 3.8, 5.5].forEach(sy => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.1, 1.85), storShelfMat);
      sh.position.set(10.7, MAIN_Y + sy, 13.75);
      group.add(sh);
    });

    // === NORTH KITCHEN EXTERIOR WALL — HORIZONTAL LAP SIDING (x = 0.0, z = 0..15.33) ===
    const northKit = makeDualWallWithOpenings(15.33, MAIN_H, 0.55, [], sidingMat, intWallMat, sidingMaps.tileW, sidingMaps.tileH, true);
    northKit.rotation.y = -Math.PI / 2;
    northKit.position.set(0.55, MAIN_Y, 0);
    group.add(northKit);

    // === CARPORT SUPPORT POSTS + "7508" ADDRESS PLAQUE ===
    const postPositions = [
      [8.8, 36.2],  // NW corner carport post
      [8.8, 25.0],  // Mid-North carport post
      [19.4, 36.2]  // Front center post (carries "7508"!)
    ];
    postPositions.forEach(([px, pz], idx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.2, 0.45), trimMat);
      post.position.set(px, 7.2 + 4.1, pz);
      post.castShadow = true;
      group.add(post);
      if (idx === 2) {
        const sign = makeAddressPlaque();
        sign.position.set(px, 13.6, pz + 0.24);
        group.add(sign);
      }
    });

    // === REAR COVERED DECK (East side, x = 8.42..31.5, z = -4.5..0.0, ~100 sq ft) ===
    const deckW = 23.1;
    const deckD = 4.5;
    const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.42, deckD), deckMat);
    deckFloor.position.set(8.42 + deckW / 2, MAIN_Y - 0.25, -deckD / 2);
    deckFloor.castShadow = true;
    deckFloor.receiveShadow = true;
    group.add(deckFloor);

    // Deck Perimeter Railing (top rail + bottom rail + balusters)
    const railH = 3.1;
    const topRailE = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.16, 0.22), railMat);
    topRailE.position.set(8.42 + deckW / 2, MAIN_Y + railH, -deckD + 0.12);
    const botRailE = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.14, 0.18), railMat);
    botRailE.position.set(8.42 + deckW / 2, MAIN_Y + 0.35, -deckD + 0.12);
    group.add(topRailE, botRailE);

    // Side rails (North & South of deck)
    [8.52, 31.42].forEach(rx => {
      const srTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, deckD), railMat);
      srTop.position.set(rx, MAIN_Y + railH, -deckD / 2);
      const srBot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, deckD), railMat);
      srBot.position.set(rx, MAIN_Y + 0.35, -deckD / 2);
      group.add(srTop, srBot);
    });

    // Deck vertical balusters
    for (let bx = 8.8; bx <= 31.2; bx += 0.65) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.08, railH - 0.35, 0.08), railMat);
      bal.position.set(bx, MAIN_Y + 0.35 + (railH - 0.35) / 2, -deckD + 0.12);
      group.add(bal);
    }

    // Covered Deck Roof Support Posts (3 slender posts cleanly meeting deck ceiling soffit!)
    [8.6, 20.0, 31.35].forEach(px => {
      const postH = MAIN_H - 0.36;
      const dp = new THREE.Mesh(new THREE.BoxGeometry(0.32, postH, 0.32), railMat);
      dp.position.set(px, MAIN_Y + postH / 2, -deckD + 0.2);
      dp.castShadow = true;
      group.add(dp);
    });
  }

  // ------------------------------------------------------------
  // ROOF, GABLE LAP SIDING TRIANGLES & BRICK CHIMNEY
  // ------------------------------------------------------------
  function buildRoofAndGables(roofGroup, roofMat, sidingMat, trimMat, brickMat, glassMat, roofMaps, sidingMaps, brickMaps) {
    const eaveY = MAIN_Y + MAIN_H; // 15.42'
    const ridgeH = 7.4; // ~4.5:12 classic PNW ranch gable pitch!

    // === 1. MAIN SIDE-GABLE ROOF — CENTERED SQUARELY OVER THE 36'-6.5" HOUSE DEPTH (z = 0.0..36.54)! ===
    // Balanced 1.25' East & West eaves (zEastEave = -1.25, zWestEave = 37.79 -> EXACT ridgeZ = 18.27!)
    // Matches Photos 0 & 21: Rear Covered Deck has its OWN porch roof extension (only across x = 8.42..31.5)!
    const zEastEave = -1.25;
    const zWestEave = 37.79;
    const mainSpanZ = zWestEave - zEastEave; // 39.04
    const mainMidZ = (zEastEave + zWestEave) / 2; // 18.27 (exact center of house walls 0.0..36.54!)
    const mainLenX = 35.2; // x = 7.3..42.5 (~1.15' gable overhang past North carport & South brick wall)
    const mainMidX = 24.9;
    const halfZ = mainSpanZ / 2; // 19.52
    const slopeLen = Math.hypot(halfZ, ridgeH) + 0.25;
    const slopeAngle = Math.atan2(ridgeH, halfZ);
    const roofThick = 0.44;

    // West slope (front facing 56th Ave NE & Carport)
    const westSlope = new THREE.Mesh(makeWorldUVBox(mainLenX, roofThick, slopeLen, roofMaps.tileW, roofMaps.tileH), roofMat);
    westSlope.position.set(mainMidX, eaveY + ridgeH / 2 + 0.16, mainMidZ + halfZ / 2);
    westSlope.rotation.x = slopeAngle;
    westSlope.castShadow = true;
    westSlope.receiveShadow = true;
    roofGroup.add(westSlope);

    // East slope (rear facing Lake Washington)
    const eastSlope = new THREE.Mesh(makeWorldUVBox(mainLenX, roofThick, slopeLen, roofMaps.tileW, roofMaps.tileH), roofMat);
    eastSlope.position.set(mainMidX, eaveY + ridgeH / 2 + 0.16, mainMidZ - halfZ / 2);
    eastSlope.rotation.x = -slopeAngle;
    eastSlope.castShadow = true;
    eastSlope.receiveShadow = true;
    roofGroup.add(eastSlope);

    // Ridge Cap
    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(mainLenX + 0.14, 0.34, 0.92), roofMat);
    ridgeCap.position.set(mainMidX, eaveY + ridgeH + 0.30, mainMidZ);
    roofGroup.add(ridgeCap);

    // Front & Rear Fascia Boards
    const frontFascia = new THREE.Mesh(new THREE.BoxGeometry(mainLenX + 0.14, 0.58, 0.22), trimMat);
    frontFascia.position.set(mainMidX, eaveY - 0.02, zWestEave + 0.04);
    const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(mainLenX + 0.14, 0.58, 0.22), trimMat);
    rearFascia.position.set(mainMidX, eaveY - 0.02, zEastEave - 0.04);
    roofGroup.add(frontFascia, rearFascia);

    // Crisp Rake Trim Boards along North (x=7.38) & South (x=42.42) gable overhangs
    const rakeLen = Math.hypot(halfZ, ridgeH) + 0.15;
    [mainMidX - mainLenX / 2 + 0.08, mainMidX + mainLenX / 2 - 0.08].forEach(rx => {
      const rw = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.50, rakeLen), trimMat);
      rw.position.set(rx, eaveY + ridgeH / 2 + 0.08, mainMidZ + halfZ / 2);
      rw.rotation.x = slopeAngle;
      const re = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.50, rakeLen), trimMat);
      re.position.set(rx, eaveY + ridgeH / 2 + 0.08, mainMidZ - halfZ / 2);
      re.rotation.x = -slopeAngle;
      roofGroup.add(rw, re);
    });

    // Full-Footprint Horizontal Boxed Soffit & Attic Ceiling (seals Carport, Front Eave, Rear Eave & Gable Overhangs!)
    const fullSoffit = new THREE.Mesh(new THREE.BoxGeometry(mainLenX - 0.1, 0.22, mainSpanZ - 0.1), trimMat);
    fullSoffit.position.set(mainMidX, eaveY - 0.10, mainMidZ);
    fullSoffit.receiveShadow = true;
    roofGroup.add(fullSoffit);

    // === NORTH & SOUTH MAIN GABLES — 100% FLUSH WITH WALLS (z = 0.0..36.54) & RIDGE (18.27)! ===
    const nGable = makeExactGableWall(0.0, 36.54, mainMidZ, halfZ, ridgeH - 0.02, 0.55, sidingMat, sidingMaps.tileW, sidingMaps.tileH);
    nGable.rotation.y = -Math.PI / 2;
    nGable.position.set(8.95, eaveY - 0.02, 0.0);
    roofGroup.add(nGable);

    // South Main Gable — with 4'-0" x 2'-6" Attic Bonus Room Window centered under the ridge (z = 16.3..20.3)!
    const atticWinOp = [{ x: 16.3, y: 2.35, w: 4.0, h: 2.5 }];
    const sGable = makeExactGableWall(0.0, 36.54, mainMidZ, halfZ, ridgeH - 0.02, 0.55, sidingMat, sidingMaps.tileW, sidingMaps.tileH, atticWinOp);
    sGable.rotation.y = -Math.PI / 2;
    sGable.position.set(41.33, eaveY - 0.02, 0.0);
    roofGroup.add(sGable);

    const atticExtWin = makeWindowMesh(4.0, 2.5, trimMat, glassMat, 2, 1);
    atticExtWin.rotation.y = -Math.PI / 2;
    atticExtWin.position.set(41.05, eaveY - 0.02 + 2.35, 16.3);
    roofGroup.add(atticExtWin);

    // === 2. REAR COVERED DECK PORCH ROOF (ONLY over Deck x = 8.42..31.5, z = -4.7..0.0 — matches Photos 0 & 21!) ===
    const deckRoofW = 23.3;
    const deckRoofMidX = 8.42 + 23.1 / 2;
    const deckRoofD = 4.9;
    const deckPitch = 0.12; // subtle gentle shed drainage slope (~1.5:12) tucked under East eave!
    const deckRoofTop = new THREE.Mesh(makeWorldUVBox(deckRoofW, 0.34, deckRoofD, roofMaps.tileW, roofMaps.tileH), roofMat);
    deckRoofTop.position.set(deckRoofMidX, eaveY - 0.08, -2.35);
    deckRoofTop.rotation.x = -deckPitch;
    deckRoofTop.castShadow = true;
    deckRoofTop.receiveShadow = true;
    roofGroup.add(deckRoofTop);

    // Crisp White Covered Deck Ceiling Soffit & 3-sided Fascia (exact match to Photos 0 & 21!)
    const deckCeiling = new THREE.Mesh(new THREE.BoxGeometry(deckRoofW - 0.15, 0.18, 4.65), trimMat);
    deckCeiling.position.set(deckRoofMidX, eaveY - 0.36, -2.32);
    const deckFasciaE = new THREE.Mesh(new THREE.BoxGeometry(deckRoofW + 0.06, 0.44, 0.18), trimMat);
    deckFasciaE.position.set(deckRoofMidX, eaveY - 0.30, -4.72);
    const deckFasciaN = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 4.75), trimMat);
    deckFasciaN.position.set(deckRoofMidX - deckRoofW / 2, eaveY - 0.25, -2.35);
    const deckFasciaS = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 4.75), trimMat);
    deckFasciaS.position.set(deckRoofMidX + deckRoofW / 2, eaveY - 0.25, -2.35);
    roofGroup.add(deckCeiling, deckFasciaE, deckFasciaN, deckFasciaS);

    // === 3. KITCHEN WING PARALLEL STEPPED GABLE ROOF (North side, x = -1.0..9.2, z = -1.2..16.53) ===
    const kitEaveY = eaveY - 0.2;
    const kitRidgeH = 4.2;
    const kEastEave = -1.2;
    const kWestEave = 16.53;
    const kitSpanZ = kWestEave - kEastEave; // 17.73
    const kitMidZ = (kEastEave + kWestEave) / 2; // 7.665 (exact center of kitchen wall 0..15.33!)
    const kitHalfZ = kitSpanZ / 2; // 8.865
    const kitSlopeLen = Math.hypot(kitHalfZ, kitRidgeH) + 0.2;
    const kitAngle = Math.atan2(kitRidgeH, kitHalfZ);

    const kWestSlope = new THREE.Mesh(makeWorldUVBox(10.4, 0.38, kitSlopeLen, roofMaps.tileW, roofMaps.tileH), roofMat);
    kWestSlope.position.set(4.1, kitEaveY + kitRidgeH / 2 + 0.14, kitMidZ + kitHalfZ / 2);
    kWestSlope.rotation.x = kitAngle;
    kWestSlope.castShadow = true;
    const kEastSlope = new THREE.Mesh(makeWorldUVBox(10.4, 0.38, kitSlopeLen, roofMaps.tileW, roofMaps.tileH), roofMat);
    kEastSlope.position.set(4.1, kitEaveY + kitRidgeH / 2 + 0.14, kitMidZ - kitHalfZ / 2);
    kEastSlope.rotation.x = -kitAngle;
    kEastSlope.castShadow = true;
    roofGroup.add(kWestSlope, kEastSlope);

    const kRidgeCap = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.28, 0.72), roofMat);
    kRidgeCap.position.set(4.1, kitEaveY + kitRidgeH + 0.26, kitMidZ);
    const kFrontFascia = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.48, 0.2), trimMat);
    kFrontFascia.position.set(4.1, kitEaveY - 0.02, kWestEave + 0.02);
    const kRearFascia = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.48, 0.2), trimMat);
    kRearFascia.position.set(4.1, kitEaveY - 0.02, kEastEave - 0.02);
    const kSoffit = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.2, kitSpanZ - 0.1), trimMat);
    kSoffit.position.set(4.1, kitEaveY - 0.1, kitMidZ);
    roofGroup.add(kRidgeCap, kFrontFascia, kRearFascia, kSoffit);

    // North Kitchen Gable — 100% FLUSH WITH KITCHEN WALL (z = 0.0..15.33) & KITCHEN RIDGE (7.665)!
    const kGable = makeExactGableWall(0.0, 15.33, kitMidZ, kitHalfZ, kitRidgeH - 0.02, 0.52, sidingMat, sidingMaps.tileW, sidingMaps.tileH);
    kGable.rotation.y = -Math.PI / 2;
    kGable.position.set(0.55, kitEaveY - 0.02, 0.0);
    roofGroup.add(kGable);

    // === 4. CLASSIC RED BRICK CHIMNEY (rising cleanly through main roof near fireplace!) ===
    const chimney = new THREE.Mesh(makeWorldUVBox(2.4, 5.2, 2.2, brickMaps.tileW, brickMaps.tileH), brickMat);
    chimney.position.set(18.0, eaveY + ridgeH + 0.5, 16.0);
    chimney.castShadow = true;
    roofGroup.add(chimney);

    const chimCap = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 2.5), trimMat);
    chimCap.position.set(18.0, eaveY + ridgeH + 3.15, 16.0);
    roofGroup.add(chimCap);
  }

  // ------------------------------------------------------------
  // ROOMS (INDEPENDENT FLOORS + TILEABLE WALLS) & EDITABLE INTERIOR WALLS
  // ------------------------------------------------------------
  function buildFloorRoomsAndInterior(group, state, floorKey, floorY, ceilH, groups, onAsyncTexture) {
    const floorRooms = Object.values(state.rooms).filter(r => r.floor === floorKey);

    // Helper: find which room on this floor contains point (px, pz)
    const findRoomAt = (px, pz) => {
      for (const r of floorRooms) {
        for (const rc of r.rects) {
          if (px >= rc.x1 && px <= rc.x2 && pz >= rc.z1 && pz <= rc.z2) return r;
        }
      }
      return null;
    };

    // 1. Room Floor Slabs (plus exterior-wall-only tile veneers respecting windows!)
    floorRooms.forEach(room => {
      const floorTile = getTileById(state, room.floorTileId);
      const wallTile = getTileById(state, room.wallTileId);

      room.rects.forEach(rect => {
        const rw = rect.x2 - rect.x1;
        const rd = rect.z2 - rect.z1;
        const cx = (rect.x1 + rect.x2) / 2;
        const cz = (rect.z1 + rect.z2) / 2;

        const fMat = TextureEngine.createTileMaterial(floorTile, rw, rd, onAsyncTexture);
        const fGeom = new THREE.PlaneGeometry(rw, rd);
        fGeom.rotateX(-Math.PI / 2);
        const fMesh = new THREE.Mesh(fGeom, fMat);
        fMesh.position.set(cx, floorY + 0.03, cz);
        fMesh.receiveShadow = true;
        fMesh.userData = { kind: 'room', roomId: room.id, floor: floorKey };
        group.add(fMesh);
        groups.roomFloorMeshes.push(fMesh);
      });

      // If this room has tiled walls, tile ONLY its exterior wall faces (with exact window cutouts!)
      // Interior partition walls (and angled walls) get tiled in Step 2 below with exact doorway cutouts!
      if (room.tileWalls) {
        const wh = ceilH - 0.08;
        const addExtVeneer = (len, px, pz, rotY, openings) => {
          const tMat = TextureEngine.createTileMaterial(wallTile, len, wh, onAsyncTexture);
          const m = makeWallWithOpenings(len, wh, 0.03, openings || [], tMat, len, wh);
          m.position.set(px, floorY, pz);
          m.rotation.y = rotY;
          m.userData = { kind: 'room_wall', roomId: room.id, floor: floorKey };
          group.add(m);
        };
        if (room.id === 'main_bath') {
          // South exterior wall (x = 40.70, z = 14.9..22.1) with high bathroom window cutout!
          addExtVeneer(7.2, 40.70, 14.9, -Math.PI / 2, [{ x: 3.2, y: 3.65, w: 2.4, h: 2.55 }]);
        } else if (room.id === 'base_nw_bath') {
          // East exterior wall (z = 0.68, x = 3.7..11.3) with window 2E cutout!
          addExtVeneer(7.6, 3.7, 0.68, 0, [{ x: 1.6, y: 4.65, w: 2.95, h: 1.95 }]);
          // North exterior wall (x = 3.70, z = 0.68..4.25)
          addExtVeneer(3.57, 3.70, 0.68, -Math.PI / 2, []);
        } else if (room.id === 'base_sw_bath') {
          // West retaining wall (z = 29.32, x = 27.6..35.3)
          addExtVeneer(7.7, 27.6, 29.30, 0, []);
        }
      }
    });

    // 2. Editable Interior Partition Walls (click in 3D or edit in 2D blueprint!)
    // Automatically tiles any face bordering a room with tileWalls=true, respecting doorways & angled walls!
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0xeae7e0, roughness: 0.45 });
    state.walls
      .filter(w => w.floor === floorKey)
      .forEach(wall => {
        const dx = wall.x2 - wall.x1;
        const dz = wall.z2 - wall.z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.25) return;
        const angle = Math.atan2(dz, dx);

        const wGroup = new THREE.Group();
        wGroup.position.set(wall.x1, floorY, wall.z1);
        wGroup.rotation.y = -angle; // Three.js +X rotated by -angle moves toward +Z!
        wGroup.userData = { kind: 'wall', wallId: wall.id, floor: floorKey };

        const wMat = new THREE.MeshStandardMaterial({
          color: wall.color || '#f2efe8',
          roughness: 0.85
        });

        const openings = [];
        if (wall.id === 'aw_south_end' && len > 5.0) {
          // Attic South Gable Window cutout (4'-0" x 2'-5" centered under ridge at z = 16.3..20.3!)
          const wx = Math.max(0.5, 16.3 - Math.min(wall.z1, wall.z2));
          if (wx + 4.0 < len - 0.3) {
            openings.push({ x: wx, y: 1.9, w: 4.0, h: 2.5 });
          }
        }
        if (wall.hasDoor && len > (wall.doorWidth || 2.5) + 0.5) {
          const dw = wall.doorWidth || 2.5;
          const dh = Math.min(wall.height - 0.45, 6.55);
          const ox = Math.max(0.25, Math.min(len - dw - 0.25, (wall.doorOffset ?? 0.5) * len - dw / 2));
          openings.push({ x: ox, y: 0, w: dw, h: dh });

          // Crisp interior door casing trim
          const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.14, dh, wall.thick + 0.08), doorFrameMat);
          jambL.position.set(ox, dh / 2, 0);
          const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.14, dh, wall.thick + 0.08), doorFrameMat);
          jambR.position.set(ox + dw, dh / 2, 0);
          const head = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.24, 0.14, wall.thick + 0.08), doorFrameMat);
          head.position.set(ox + dw / 2, dh, 0);
          wGroup.add(jambL, jambR, head);
        }

        const mesh = makeWallWithOpenings(len, wall.height, wall.thick, openings, wMat, 4, 4);
        mesh.position.z = -wall.thick / 2;
        mesh.userData = { kind: 'wall', wallId: wall.id, floor: floorKey };
        wGroup.add(mesh);

        // Apply doorway-aware & angled-wall-aware Floor & Decor tile veneer on any side facing a tiled room!
        const midX = (wall.x1 + wall.x2) / 2;
        const midZ = (wall.z1 + wall.z2) / 2;
        const nx = -dz / len; // local +Z world X component
        const nz = dx / len;  // local +Z world Z component
        const roomPos = findRoomAt(midX + nx * 0.65, midZ + nz * 0.65);
        const roomNeg = findRoomAt(midX - nx * 0.65, midZ - nz * 0.65);

        if (roomPos && roomPos.tileWalls) {
          const wt = getTileById(state, roomPos.wallTileId);
          const tMat = TextureEngine.createTileMaterial(wt, len, wall.height, onAsyncTexture);
          const ven = makeWallWithOpenings(len, wall.height, 0.03, openings, tMat, len, wall.height);
          ven.position.z = wall.thick / 2 + 0.005;
          ven.userData = { kind: 'wall', wallId: wall.id, floor: floorKey };
          wGroup.add(ven);
        }
        if (roomNeg && roomNeg.tileWalls) {
          const wt = getTileById(state, roomNeg.wallTileId);
          const tMat = TextureEngine.createTileMaterial(wt, len, wall.height, onAsyncTexture);
          const ven = makeWallWithOpenings(len, wall.height, 0.03, openings, tMat, len, wall.height);
          ven.position.z = -wall.thick / 2 - 0.035;
          ven.userData = { kind: 'wall', wallId: wall.id, floor: floorKey };
          wGroup.add(ven);
        }

        // Top cap trim (looks super clean in cutaway / architectural model view!)
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(len, 0.06, wall.thick + 0.02),
          new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.6 })
        );
        cap.position.set(len / 2, wall.height + 0.02, 0);
        cap.userData = { kind: 'wall', wallId: wall.id, floor: floorKey };
        wGroup.add(cap);

        group.add(wGroup);
        groups.selectableWalls.push(wGroup);
      });
  }

  // ------------------------------------------------------------
  // KITCHEN BUILDER (ALL 5 LAYOUTS + CURVED TERRACOTTA ISLAND!)
  // ------------------------------------------------------------
  function buildKitchen(mainGroup, state, groups, onAsyncTexture) {
    const k = state.kitchen;
    const kg = new THREE.Group();
    kg.position.set(0, MAIN_Y, 0);
    mainGroup.add(kg);

    const lowMat = new THREE.MeshStandardMaterial({ color: k.lowerColor, roughness: 0.45 });
    const upMat = new THREE.MeshStandardMaterial({ color: k.upperColor, roughness: 0.45 });
    const islMat = new THREE.MeshStandardMaterial({ color: k.islandColor, roughness: 0.48 });
    const cntMat = new THREE.MeshStandardMaterial({ color: k.counterColor, roughness: 0.18, metalness: 0.05 });
    const ssMat = new THREE.MeshStandardMaterial({ color: 0xc8cfd6, roughness: 0.28, metalness: 0.78 });
    const brassMat = new THREE.MeshStandardMaterial({ color: k.hardwareColor, roughness: 0.3, metalness: 0.8 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.4, metalness: 0.4 });

    // Backsplash tile material (Floor & Decor tile!)
    const bsTile = getTileById(state, k.backsplashTileId);

    // Helper: cabinet run along X or Z
    function addBaseCab(x, z, w, d, mat = lowMat) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, 2.88, d), mat);
      box.position.set(x, 1.44, z);
      box.castShadow = true;
      box.receiveShadow = true;
      kg.add(box);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), cntMat);
      top.position.set(x, 2.95, z);
      top.castShadow = true;
      kg.add(top);
    }

    function addUpperCab(x, z, w, d, h = 2.6, mat = upMat) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      box.position.set(x, 4.7 + h / 2, z);
      box.castShadow = true;
      kg.add(box);
    }

    // === MAIN NORTH WALL RUN (x = 1.65 along North wall x=0.55, running z = 0.6..14.6 — 14.6' = 4457mm per measurements.jpeg!) ===
    // 1. Tall Pantry + 36" Stainless French-Door Fridge (z = 10.6..14.5, clears 32" kitchen door!)
    const tallPantry = new THREE.Mesh(new THREE.BoxGeometry(2.0, 7.2, 2.0), lowMat);
    tallPantry.position.set(1.56, 3.6, 13.5);
    tallPantry.castShadow = true;
    kg.add(tallPantry);

    const fridgeCab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.2, 3.15), lowMat);
    fridgeCab.position.set(1.7, 3.6, 10.9);
    kg.add(fridgeCab);

    const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 5.95, 2.95), ssMat);
    fridgeBody.position.set(1.82, 2.98, 10.9);
    fridgeBody.castShadow = true;
    kg.add(fridgeBody);
    // Fridge handles
    [-0.12, 0.12].forEach(dz => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.08), brassMat);
      h.position.set(3.05, 3.9, 10.9 + dz);
      kg.add(h);
    });

    // 2. Base cab left of range (z = 7.4..9.3) + 30" Pro Stainless Range (z = 4.9..7.4) + Base cab right of range (z = 0.6..4.9)
    addBaseCab(1.65, 8.35, 2.1, 1.9);
    addBaseCab(1.65, 2.75, 2.1, 4.3);

    // 30" Pro Gas/Induction Range
    const range = new THREE.Mesh(new THREE.BoxGeometry(2.25, 3.0, 2.5), ssMat);
    range.position.set(1.72, 1.5, 6.15);
    range.castShadow = true;
    kg.add(range);
    const ovenGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.35, 1.9), darkMat);
    ovenGlass.position.set(2.86, 1.45, 6.15);
    kg.add(ovenGlass);
    const cooktop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 2.3), darkMat);
    cooktop.position.set(1.72, 3.04, 6.15);
    kg.add(cooktop);

    // Upper cabinets + Custom Range Hood Canopy (cream uppers per measurements.jpeg!)
    addUpperCab(1.25, 8.35, 1.25, 1.9, 2.6, upMat);
    addUpperCab(1.35, 6.15, 1.45, 2.6, 2.2, upMat); // Hood canopy
    addUpperCab(1.25, 2.75, 1.25, 4.2, 2.6, upMat);

    // Backsplash along North wall (x = 0.62, z = 0.6..9.3, y = 3.02..4.7)
    const bsNorthMat = TextureEngine.createTileMaterial(bsTile, 8.7, 1.75, onAsyncTexture);
    const bsNorth = new THREE.Mesh(new THREE.PlaneGeometry(8.7, 1.75), bsNorthMat);
    bsNorth.rotation.y = Math.PI / 2;
    bsNorth.position.set(0.62, 3.88, 4.95);
    kg.add(bsNorth);

    // === EAST WINDOW WALL RUN (Sink under East Window + 24" Dishwasher, z = 1.65, x = 2.7..6.15) ===
    addBaseCab(4.42, 1.65, 3.45, 2.1);

    // Undermount Sink & Brass Gooseneck Faucet (centered under East window x = 3.1..6.1)
    const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.5), darkMat);
    sinkBasin.position.set(4.5, 2.98, 1.65);
    kg.add(sinkBasin);
    const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.15, 10), brassMat);
    faucetStem.position.set(4.5, 3.55, 0.85);
    const faucetArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.65), brassMat);
    faucetArm.position.set(4.5, 4.1, 1.15);
    kg.add(faucetStem, faucetArm);

    // Backsplash along East wall (between North cabs and tall corner cabinet)
    const bsEastMat = TextureEngine.createTileMaterial(bsTile, 3.6, 1.75, onAsyncTexture);
    const bsEast = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.75), bsEastMat);
    bsEast.position.set(4.42, 3.88, 0.62);
    kg.add(bsEast);

    // === TALL FLOOR-TO-CEILING CORNER KITCHEN CABINET (33" = 2.75' deep, flush with 33" Kitchen/Dining partial wall!) ===
    // Placed cleanly inside Kitchen SE corner (x = 6.18..8.43, z = 0.55..3.30, height = 7.75' floor-to-ceiling!)
    if (k.layout !== 'as_built') {
      const cabW = 2.25;  // 27" wide along X (inside kitchen, flush against x=8.44 partial wall!)
      const cabD = 2.75;  // 33" deep along Z (flush with 33" partial wall z = 0.55..3.30!)
      const cabH = MAIN_H; // 7'-9" floor-to-ceiling!
      const cabX = 6.18 + cabW / 2; // 7.305
      const cabZ = 0.55 + cabD / 2; // 1.925

      const tallCab = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, cabD), upMat);
      tallCab.position.set(cabX, cabH / 2, cabZ);
      tallCab.castShadow = true;
      tallCab.receiveShadow = true;
      kg.add(tallCab);

      // Subtle Shaker panel detail & brass pulls on West front face (facing Kitchen Island!)
      const trimPanelMat = new THREE.MeshStandardMaterial({ color: k.upperColor, roughness: 0.52 });
      [1.7, 5.2].forEach(py => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.35, 2.75, 0.06), trimPanelMat);
        panel.position.set(cabX, py, cabZ + cabD / 2 + 0.02);
        kg.add(panel);
      });
      // Vertical brass cabinet handles on West face & North side near sink
      const pullUpper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.08), brassMat);
      pullUpper.position.set(cabX - cabW / 2 + 0.32, 4.3, cabZ + cabD / 2 + 0.06);
      const pullLower = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.08), brassMat);
      pullLower.position.set(cabX - cabW / 2 + 0.32, 2.6, cabZ + cabD / 2 + 0.06);
      kg.add(pullUpper, pullLower);
    }

    // === LAYOUT-SPECIFIC MODULES ===
    if (k.layout === 'terracotta_island' && k.showIsland) {
      // Exact Curved Terracotta Island from kitchen/island.jpeg (760mm x 1220mm = 2.5' x 4.0' + curved overhang!)
      const ig = new THREE.Group();
      ig.position.set(k.islandX, MAIN_Y, k.islandZ);
      ig.rotation.y = k.islandRot || 0;
      ig.userData = { kind: 'kitchen_island', label: 'Kitchen Island (Terracotta)' };

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.88, 4.0), islMat);
      base.position.set(0, 1.44, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      base.userData = ig.userData;
      ig.add(base);

      // Curved stone overhang on West/South end (stadium/pill shaped countertop!)
      const topRect = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.15, 4.2), cntMat);
      topRect.position.set(0, 2.95, 0);
      topRect.userData = ig.userData;
      const topCurve = new THREE.Mesh(new THREE.CylinderGeometry(1.375, 1.375, 0.15, 24), cntMat);
      topCurve.position.set(0, 2.95, 2.1);
      topCurve.userData = ig.userData;
      const curveLip = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.24, 24), islMat);
      curveLip.position.set(0, 2.78, 2.02);
      curveLip.userData = ig.userData;
      ig.add(topRect, topCurve, curveLip);

      // Brass drawer pulls on island
      [-0.95, 0.95].forEach(dz => {
        [1.15, 2.25].forEach(dy => {
          const pull = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.55), brassMat);
          pull.position.set(-1.28, dy, dz);
          ig.add(pull);
        });
      });

      mainGroup.add(ig);
      groups.selectableItems.push(ig);
    } else if (k.layout === 'ikea_planner' && k.showIsland) {
      // IKEA Planner Dual 24" Base Cabinet Island (48" x 26" straight island from IKEA PDF!)
      const ig = new THREE.Group();
      ig.position.set(k.islandX, MAIN_Y, k.islandZ);
      ig.rotation.y = k.islandRot || 0;
      ig.userData = { kind: 'kitchen_island', label: 'IKEA Dual-Cabinet Island' };
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.88, 4.1), islMat);
      base.position.set(0, 1.44, 0);
      base.castShadow = true;
      base.userData = ig.userData;
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 4.3), cntMat);
      top.position.set(0, 2.95, 0);
      top.userData = ig.userData;
      ig.add(base, top);
      mainGroup.add(ig);
      groups.selectableItems.push(ig);
    } else if (k.layout === 'open_peninsula') {
      // 7-ft Peninsula separating Kitchen & Dining with barstools!
      addBaseCab(7.9, 6.2, 2.2, 6.8, islMat);
      const overhang = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.14, 7.0), cntMat);
      overhang.position.set(8.2, 2.95, 6.2);
      kg.add(overhang);
      // 3 Bar stools facing Kitchen from Dining side
      [4.2, 6.2, 8.2].forEach(sz => {
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.6 }));
        seat.position.set(9.7, 2.15, sz);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.1, 10), darkMat);
        leg.position.set(9.7, 1.05, sz);
        kg.add(seat, leg);
      });
    } else if (k.layout === 'u_shape') {
      // Wrap South-East side with a 3rd counter run!
      addBaseCab(7.5, 5.8, 2.0, 6.4, lowMat);
      addUpperCab(7.9, 5.8, 1.2, 5.8, 2.5, upMat);
    }
    // 'as_built' keeps the classic clean L-shape with no island
  }

  // ------------------------------------------------------------
  // BATHROOM BUILDER — EXACT APPROVED PLANS (SHEETS A3 & A4) + TUB <-> SHOWER SWAPPER
  // ------------------------------------------------------------
  function buildBathroom(group, state, bath, floorY, ceilH, onAsyncTexture) {
    const bg = new THREE.Group();
    bg.position.set(0, floorY, 0);
    group.add(bg);

    const porcMat = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.18, metalness: 0.04 });
    const vanityMat = new THREE.MeshStandardMaterial({ color: bath.vanityColor || '#384856', roughness: 0.45 });
    const cntMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.2 });
    const closetMat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.8 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.65 });
    const frameMat = new THREE.MeshStandardMaterial({ color: bath.glassFrameColor || '#202429', roughness: 0.3, metalness: 0.72 });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xd9e8f2, roughness: 0.08, metalness: 0.85 });
    const showerGlassMat = new THREE.MeshStandardMaterial({
      color: 0xd6eef8,
      roughness: 0.06,
      metalness: 0.12,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide
    });

    const shWallTile = getTileById(state, bath.showerWallTileId);
    const shUpperWallTile = getTileById(state, bath.showerUpperWallTileId || 'subway_white');
    const shFloorTile = getTileById(state, bath.showerFloorTileId);
    const defaultSplitBath = bath.id === 'main_bath' || bath.id === 'base_nw_bath';
    const useSplitWall = bath.splitWallTile ?? defaultSplitBath;
    const splitWallH = Math.max(1.5, Math.min(ceilH - 1.0, Number(bath.splitWallHeight) || (bath.id === 'base_nw_bath' ? 3.45 : 3.65)));
    const extendVanityWall = bath.extendVanityWallTile ?? defaultSplitBath;
    const pencilTrimMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.3 });

    // Helper: Properly oriented porcelain toilet (facingDir: '+x'|'-x'|'+z'|'-z' is the direction the bowl faces!)
    function addToilet(tx, tz, facingDir) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.46, 1.32, 14), porcMat);
      bowl.position.set(tx, 0.66, tz);
      bowl.castShadow = true;
      bg.add(bowl);

      let tankW = 1.25, tankD = 0.58, ox = 0, oz = 0;
      if (facingDir === '+z') { oz = -0.52; }
      else if (facingDir === '-z') { oz = 0.52; }
      else if (facingDir === '+x') { tankW = 0.58; tankD = 1.25; ox = -0.52; }
      else if (facingDir === '-x') { tankW = 0.58; tankD = 1.25; ox = 0.52; }

      const tank = new THREE.Mesh(new THREE.BoxGeometry(tankW, 1.4, tankD), porcMat);
      tank.position.set(tx + ox, 1.72, tz + oz);
      tank.castShadow = true;
      bg.add(tank);
    }

    // Helper: Single or Double-Sink Vanity with quartz counter, basin(s), faucet(s) & wall mirror
    function addVanity(vx, vz, vw, vd, sinkCount = 1, mirrorSide = null) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(vw, 2.75, vd), vanityMat);
      box.position.set(vx, 1.38, vz);
      box.castShadow = true;
      bg.add(box);
      const top = new THREE.Mesh(new THREE.BoxGeometry(vw + 0.08, 0.14, vd + 0.08), cntMat);
      top.position.set(vx, 2.82, vz);
      bg.add(top);

      const isLongZ = vd >= vw;
      const offsets = sinkCount === 2 ? [-0.26, 0.26] : [0];
      offsets.forEach(frac => {
        const sx = isLongZ ? vx : vx + frac * vw;
        const sz = isLongZ ? vz + frac * vd : vz;
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.1, 16), porcMat);
        basin.position.set(sx, 2.89, sz);
        bg.add(basin);
      });

      if (mirrorSide) {
        const mh = 2.6;
        const mw = (mirrorSide === '+x' || mirrorSide === '-x') ? 0.08 : vw * 0.88;
        const md = (mirrorSide === '+x' || mirrorSide === '-x') ? vd * 0.88 : 0.08;
        const mx = mirrorSide === '+x' ? vx + vw / 2 - 0.05 : mirrorSide === '-x' ? vx - vw / 2 + 0.05 : vx;
        const mz = mirrorSide === '+z' ? vz + vd / 2 - 0.05 : mirrorSide === '-z' ? vz - vd / 2 + 0.05 : vz;
        const mir = new THREE.Mesh(new THREE.BoxGeometry(mw, mh, md), mirrorMat);
        mir.position.set(mx, 4.6, mz);
        bg.add(mir);
      }
    }

    // Helper: Built-in Linen Closet enclosure
    function addClosetBox(cx, cz, cw, cd) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(cw, ceilH - 0.05, cd), closetMat);
      m.position.set(cx, (ceilH - 0.05) / 2, cz);
      m.castShadow = true;
      m.receiveShadow = true;
      bg.add(m);
    }

    // Helper: Built-in Shelf Unit (Sheet A4 SW Bath NW corner!)
    function addBuiltInShelf(sx, sz, sw, sd) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(sw, ceilH - 0.2, 0.14), closetMat);
      back.position.set(sx, (ceilH - 0.2) / 2, sz + sd / 2 - 0.07);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, ceilH - 0.2, sd), closetMat);
      sideL.position.set(sx - sw / 2 + 0.07, (ceilH - 0.2) / 2, sz);
      const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.14, ceilH - 0.2, sd), closetMat);
      sideR.position.set(sx + sw / 2 - 0.07, (ceilH - 0.2) / 2, sz);
      bg.add(back, sideL, sideR);
      [1.2, 2.5, 3.8, 5.1, 6.2].forEach(sy => {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(sw - 0.2, 0.12, sd - 0.1), shelfMat);
        sh.position.set(sx, sy, sz);
        bg.add(sh);
      });
    }

    // Helper: Wet Zone (Tub OR Walk-In Shower OR Freestanding Tub)
    // Supports optional horizontal 2-tile split (Lower Wall Tile + Upper Wall Tile + pencil liner)
    // AND optional wall-extent overrides (e.g., extending Main Bath west wall tile all the way behind the vanity!)
    function addWetZone(wetX, wetZ, wetW, wetD, openDir, ft, southWinCutout = null, wallOverrides = null) {
      const wetH = ceilH - 0.15;

      // Render one rectangular wall strip along local X (centered at px, pz, rotated rotY), supporting window cutout!
      const addBandMesh = (tileSpec, pw, yBot, yTop, px, pz, rotY, holeOp = null) => {
        const bandH = yTop - yBot;
        if (bandH <= 0.04 || pw <= 0.04) return;

        // Place a sub-rectangle [u0..u1] (along wall 0..pw) x [v0..v1] (local y 0..bandH)
        const placeSub = (u0, u1, v0, v1) => {
          const sw = u1 - u0;
          const sh = v1 - v0;
          if (sw <= 0.03 || sh <= 0.03) return;
          const mat = TextureEngine.createTileMaterial(tileSpec, sw, sh, onAsyncTexture);
          mat.side = THREE.DoubleSide;
          const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
          // Offset along wall local X axis (cos(rotY), 0, -sin(rotY)) from wall center (pw/2)
          const du = (u0 + u1) / 2 - pw / 2;
          m.position.set(
            px + Math.cos(rotY) * du,
            yBot + (v0 + v1) / 2,
            pz - Math.sin(rotY) * du
          );
          m.rotation.y = rotY;
          bg.add(m);
        };

        if (holeOp) {
          const hy0 = Math.max(0, holeOp.y - yBot);
          const hy1 = Math.min(bandH, holeOp.y + holeOp.h - yBot);
          const hx0 = Math.max(0, holeOp.x);
          const hx1 = Math.min(pw, holeOp.x + holeOp.w);
          if (hy1 > hy0 + 0.03 && hx1 > hx0 + 0.03) {
            placeSub(0, pw, 0, hy0);          // below window
            placeSub(0, pw, hy1, bandH);      // above window
            placeSub(0, hx0, hy0, hy1);       // left of window
            placeSub(hx1, pw, hy0, hy1);      // right of window
            return;
          }
        }
        placeSub(0, pw, 0, bandH);
      };

      const addSurround = (pw, px, pz, rotY, holeOps = null) => {
        const hole = holeOps && holeOps.length ? holeOps[0] : null;
        if (useSplitWall) {
          const sh = Math.max(1.5, Math.min(wetH - 0.5, splitWallH));
          addBandMesh(shWallTile, pw, 0, sh, px, pz, rotY, hole);
          addBandMesh(shUpperWallTile, pw, sh, wetH, px, pz, rotY, hole);

          // Crisp horizontal pencil liner molding right on the split seam (skipping window opening if crossed!)
          const placeTrim = (u0, u1) => {
            const tw = u1 - u0;
            if (tw <= 0.05) return;
            const du = (u0 + u1) / 2 - pw / 2;
            const bar = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.055, 0.045), pencilTrimMat);
            bar.position.set(
              px + Math.cos(rotY) * du,
              sh,
              pz - Math.sin(rotY) * du
            );
            bar.rotation.y = rotY;
            bg.add(bar);
          };
          if (hole && sh > hole.y + 0.02 && sh < hole.y + hole.h - 0.02) {
            placeTrim(0, hole.x);
            placeTrim(hole.x + hole.w, pw);
          } else {
            placeTrim(0, pw);
          }
        } else {
          addBandMesh(shWallTile, pw, 0, wetH, px, pz, rotY, hole);
        }
      };

      const ov = wallOverrides || {};
      if (openDir !== '-x') {
        const w = ov.negX || { pw: wetD, px: wetX - wetW / 2 + 0.04, pz: wetZ };
        addSurround(w.pw, w.px, w.pz, Math.PI / 2, w.holes || null);
      }
      if (openDir !== '+x') {
        const w = ov.posX || { pw: wetD, px: wetX + wetW / 2 - 0.04, pz: wetZ, holes: southWinCutout };
        addSurround(w.pw, w.px, w.pz, -Math.PI / 2, w.holes !== undefined ? w.holes : southWinCutout);
      }
      if (openDir !== '-z') {
        const w = ov.negZ || { pw: wetW, px: wetX, pz: wetZ - wetD / 2 + 0.04 };
        addSurround(w.pw, w.px, w.pz, 0, w.holes || null);
      }
      if (openDir !== '+z') {
        const w = ov.posZ || { pw: wetW, px: wetX, pz: wetZ + wetD / 2 - 0.04 };
        addSurround(w.pw, w.px, w.pz, Math.PI, w.holes || null);
      }

      if (ft === 'tub') {
        const tubOuter = new THREE.Mesh(new THREE.BoxGeometry(wetW - 0.08, 1.5, wetD - 0.08), porcMat);
        tubOuter.position.set(wetX, 0.75, wetZ);
        tubOuter.castShadow = true;
        bg.add(tubOuter);
        const tubInner = new THREE.Mesh(
          new THREE.BoxGeometry(wetW - 0.55, 1.15, wetD - 0.55),
          new THREE.MeshStandardMaterial({ color: 0xe6eef4, roughness: 0.12 })
        );
        tubInner.position.set(wetX, 1.0, wetZ);
        bg.add(tubInner);
      } else if (ft === 'freestanding_tub') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.88, 1.85, 24), porcMat);
        const isLongX = wetW >= wetD;
        body.scale.set(isLongX ? (wetW * 0.42) : 1.0, 1.0, isLongX ? 1.0 : (wetD * 0.42));
        body.position.set(wetX, 0.95, wetZ);
        body.castShadow = true;
        bg.add(body);
      } else {
        // WALK-IN SHOWER (Frameless Glass / Open / Curbless)
        const curbH = ft === 'curbless' ? 0.04 : 0.32;
        const panMat = TextureEngine.createTileMaterial(shFloorTile, wetW, wetD, onAsyncTexture);
        const pan = new THREE.Mesh(new THREE.BoxGeometry(wetW - 0.08, curbH, wetD - 0.08), panMat);
        pan.position.set(wetX, curbH / 2 + 0.03, wetZ);
        pan.receiveShadow = true;
        bg.add(pan);

        const drain = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, Math.min(wetW, wetD) * 0.6), frameMat);
        drain.position.set(wetX, curbH + 0.05, wetZ);
        bg.add(drain);

        // Recessed Shower Niche on back wall opposite openDir
        const niche = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 0.14), new THREE.MeshStandardMaterial({ color: 0xd6d3cc, roughness: 0.4 }));
        if (openDir === '+x') { niche.rotation.y = Math.PI / 2; niche.position.set(wetX - wetW / 2 + 0.09, 4.1, wetZ); }
        else if (openDir === '-x') { niche.rotation.y = Math.PI / 2; niche.position.set(wetX + wetW / 2 - 0.09, 4.1, wetZ); }
        else { niche.position.set(wetX, 4.1, openDir === '+z' ? wetZ - wetD / 2 + 0.09 : wetZ + wetD / 2 - 0.09); }
        bg.add(niche);

        // Frameless Tempered Glass Panel / Door
        const glassH = Math.min(6.3, ceilH - 0.45);
        const glassFrac = ft === 'walkin_open' ? 0.58 : 0.96;
        if (openDir === '+x' || openDir === '-x') {
          const gx = openDir === '+x' ? wetX + wetW / 2 - 0.06 : wetX - wetW / 2 + 0.06;
          const gLen = wetD * glassFrac;
          const gPanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, glassH, gLen), showerGlassMat);
          gPanel.position.set(gx, curbH + glassH / 2, wetZ - (wetD - gLen) / 2);
          bg.add(gPanel);
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, gLen), frameMat);
          topBar.position.set(gx, curbH + glassH, wetZ - (wetD - gLen) / 2);
          bg.add(topBar);
          if (ft === 'walkin_glass') {
            const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.06), frameMat);
            handle.position.set(gx, 3.2, wetZ + gLen * 0.22);
            bg.add(handle);
          }
        } else {
          const gz = openDir === '+z' ? wetZ + wetD / 2 - 0.06 : wetZ - wetD / 2 + 0.06;
          const gLen = wetW * glassFrac;
          const gPanel = new THREE.Mesh(new THREE.BoxGeometry(gLen, glassH, 0.06), showerGlassMat);
          gPanel.position.set(wetX - (wetW - gLen) / 2, curbH + glassH / 2, gz);
          bg.add(gPanel);
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(gLen, 0.08, 0.09), frameMat);
          topBar.position.set(wetX - (wetW - gLen) / 2, curbH + glassH, gz);
          bg.add(topBar);
        }
      }

      const shHead = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 16), frameMat);
      shHead.position.set(wetX, Math.min(6.2, ceilH - 0.5), wetZ);
      bg.add(shHead);
    }

    const ft = bath.fixtureType || 'walkin_glass';

    // === 1. MAIN LEVEL BATH (Sheet A3 Exact!) ===
    // South window wall: 5'-5" Tub/Shower (x=38.1..40.7, z=16.9..22.06) + Linen Closet 13E (SE corner x=38.2..40.7, z=14.85..16.85)
    // East wall: Toilet (x=36.5, z=15.8 facing +Z West) | West wall: Vanity Sink (x=36.5, z=21.18 facing -Z East)
    if (bath.id === 'main_bath') {
      // Exact flush surround walls:
      // - East tub wall (negZ): flush on linen closet west face (z=16.88), spanning x=38.20..40.68 (stops cleanly at closet corner!)
      // - South window wall (posX): flush inside south brick wall (x=40.66), spanning z=16.88..22.06 with window cutout (z=18.2..20.55)
      // - West wall (posZ): flush inside west drywall (z=22.06), extending ALL THE WAY behind the vanity to North entry wall (x=35.22..40.68) when enabled!
      const mainOverrides = {
        negZ: { pw: 2.48, px: 39.44, pz: 16.88 },
        posX: { pw: 5.18, px: 40.66, pz: 19.47, holes: [{ x: 1.32, y: 3.65, w: 2.35, h: 2.55 }] },
        posZ: extendVanityWall
          ? { pw: 5.46, px: 37.95, pz: 22.06 }
          : { pw: 2.48, px: 39.44, pz: 22.06 }
      };
      addWetZone(39.4, 19.48, 2.56, 5.12, '-x', ft === 'half_bath' ? 'tub' : ft, null, mainOverrides);
      addClosetBox(39.45, 15.85, 2.5, 2.0);
      addToilet(36.5, 15.8, '+z');
      addVanity(36.5, 21.18, 2.3, 1.7, 1, '+z');
      return;
    }

    // === 2. BASEMENT PRIMARY BATH 7.5' x 8.4' (Sheet A4 Exact!) ===
    // ORANGE ZONE (Shower 3-wall surround): East linen-closet side + North back wall + West wall inside shower glass
    // RED ZONE (Separate Vanity & Toilet L-wrap accent tile): West wall outside shower glass (toilet) + full South wall (double vanity & mirror)
    if (bath.id === 'base_primary_bath') {
      const pOverrides = {
        negZ: { pw: 2.88, px: 29.08, pz: 17.82 },
        negX: { pw: 5.54, px: 27.64, pz: 20.59 },
        posZ: { pw: 2.88, px: 29.08, pz: 23.36 }
      };
      addWetZone(29.1, 20.65, 2.9, 5.5, '+x', ft === 'half_bath' ? 'walkin_glass' : ft, null, pOverrides);

      // Separate L-Wrap Accent Tile on West wall (outside shower glass) + full South Vanity wall!
      const useVanityWall = bath.tileVanityWall ?? true;
      if (useVanityWall) {
        const vanTile = getTileById(state, bath.vanityWallTileId || 'zellige_white');
        const wallH = ceilH - 0.15;
        const addAccentPlane = (pw, px, pz, rotY) => {
          const mat = TextureEngine.createTileMaterial(vanTile, pw, wallH, onAsyncTexture);
          mat.side = THREE.DoubleSide;
          const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, wallH), mat);
          m.position.set(px, wallH / 2, pz);
          m.rotation.y = rotY;
          bg.add(m);
        };
        // West wall from shower glass line (x=30.52) to SW corner (x=35.26), facing East (-Z)
        addAccentPlane(4.74, 32.89, 23.36, Math.PI);
        // Full South wall behind double vanity & toilet (z=15.44..23.36), facing North (-X)
        addAccentPlane(7.92, 35.26, 19.40, -Math.PI / 2);
      }

      addClosetBox(28.65, 16.6, 2.0, 2.35);
      addVanity(34.26, 18.45, 1.8, 5.5, 2, '+x');
      addToilet(33.7, 22.35, '-x');
      return;
    }

    // === 3. BASEMENT SW HALL BATH 8.1' x 5.6' (Sheet A4 Exact!) ===
    // Default 'half_bath': West wall has Built-In Shelf (NW, x=27.8..30.5), Single Vanity (center, x=30.6..33.0), Toilet (SW, x=34.3)
    // Optional conversion: Replaces NW Built-In Shelf alcove with a Shower/Tub!
    if (bath.id === 'base_sw_bath') {
      if (ft === 'half_bath') {
        addBuiltInShelf(29.15, 28.45, 2.7, 1.65);
        addVanity(31.8, 28.4, 2.4, 1.75, 1, '+z');
        addToilet(34.3, 28.05, '-z');
      } else {
        addWetZone(29.4, 27.6, 3.4, 3.2, '-z', ft);
        addVanity(32.5, 28.4, 2.2, 1.7, 1, '+z');
        addToilet(34.45, 28.05, '-z');
      }
      return;
    }

    // === 4. BASEMENT NE/NW BATH 8.3' x 5.6' (Straightened Rectangular Room — Full-Width Shower + Extended Split East Vanity Wall!) ===
    // Full North end (x=3.7..6.5, z=0.7..6.0): 2.8' x 5.3' Full-Width Walk-In Shower (open +X South!)
    // East wall under window 2E (x=3.69..11.29, z=0.68): Extended tile wraps behind shower, vanity & toilet to South wall!
    // SE corner (x=10.3, z=1.65): Toilet against East wall facing +Z West!
    if (bath.id === 'base_nw_bath') {
      // Solid East wall (no window 2E!) with continuous extended split-wall tile behind shower, vanity & toilet!
      const nwOverrides = {
        negX: { pw: 5.34, px: 3.69, pz: 3.35 },
        posZ: { pw: 2.81, px: 5.10, pz: 5.99 },
        negZ: extendVanityWall
          ? { pw: 7.60, px: 7.49, pz: 0.68 }
          : { pw: 2.81, px: 5.10, pz: 0.68 }
      };
      addWetZone(5.1, 3.35, 2.8, 5.3, '+x', ft === 'half_bath' ? 'walkin_glass' : ft, null, nwOverrides);
      addVanity(8.05, 1.58, 2.5, 1.7, 1, '-z');
      addToilet(10.3, 1.68, '+z');
      return;
    }
  }

  // ------------------------------------------------------------
  // STAIRS (EXACT L-SHAPED MAIN <-> BASEMENT!) & DOUBLE-STORY BRICK FIREPLACE
  // ------------------------------------------------------------
  function buildStairsAndFireplaces(baseGroup, mainGroup, brickMat, brickMaps) {
    const treadMat = new THREE.MeshStandardMaterial({ color: 0xb98c58, roughness: 0.65 });
    const riserMat = new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.7 });

    // Exact L-Shaped Staircase from Floor 1 & Floor 2 plans:
    //   From Basement (y=0) at Hallway exit west of Fireplace (x=18.0, z=19.2):
    //   - Lower Landing at x=16.0, z=19.2 (y=0.3)
    //   - Flight 1 (5 steps): climbs EAST (-Z) from z=18.2 -> z=14.6 along x=16.0 (north of Fireplace!)
    //   - Corner Mid-Landing at x=16.0, z=12.8 (y=3.1)
    //   - Flight 2 (7 steps): turns 90° LEFT climbing NORTH (-X) from x=14.4 -> x=9.2 along z=12.8,
    //     arriving at Main Level (y=7.67) right between Kitchen & Dining Room!
    const totalRise = MAIN_Y; // 7.67'
    const totalSteps = 13;
    const stepH = totalRise / totalSteps;

    // Flight 1: 5 steps climbing East (-Z) from Basement Hallway side
    for (let i = 0; i < 5; i++) {
      const sy = (i + 1) * stepH;
      const sz = 18.2 - i * 0.72;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 0.78), treadMat);
      tread.position.set(15.8, sy, sz);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(3.0, stepH, 0.08), riserMat);
      riser.position.set(15.8, sy - stepH / 2, sz + 0.36);
      baseGroup.add(tread, riser);
    }

    // Corner Mid-Landing (x=14.3..17.3, z=11.3..14.4)
    const midY = 5.5 * stepH;
    const midLand = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.24, 3.1), treadMat);
    midLand.position.set(15.8, midY, 12.85);
    midLand.castShadow = true;
    midLand.receiveShadow = true;
    baseGroup.add(midLand);

    // Flight 2: 7 steps turning 90° Left climbing North (-X) up to Kitchen/Dining opening (tucked cleanly inside x >= 11.7!)
    for (let i = 0; i < 7; i++) {
      const sy = midY + (i + 1) * stepH;
      const sx = 14.35 - i * 0.44;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 2.9), treadMat);
      tread.position.set(sx, sy, 12.85);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.08, stepH, 2.9), riserMat);
      riser.position.set(sx + 0.24, sy - stepH / 2, 12.85);
      baseGroup.add(tread, riser);
    }

    // Main Level Brick Fireplace (facing Living Room +X at x = 18.1, z = 14.5)
    const mainFp = new THREE.Mesh(makeWorldUVBox(1.5, MAIN_H - 0.1, 4.4, brickMaps.tileW, brickMaps.tileH), brickMat);
    mainFp.position.set(18.6, MAIN_Y + (MAIN_H - 0.1) / 2, 14.5);
    mainFp.castShadow = true;
    mainGroup.add(mainFp);

    const fireboxM = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.5, 2.7), new THREE.MeshStandardMaterial({ color: 0x1a1918, roughness: 0.95 }));
    fireboxM.position.set(19.2, MAIN_Y + 1.45, 14.5);
    mainGroup.add(fireboxM);

    // Basement Brick Fireplace directly below!
    const baseFp = new THREE.Mesh(makeWorldUVBox(1.6, BASE_H - 0.1, 4.4, brickMaps.tileW, brickMaps.tileH), brickMat);
    baseFp.position.set(18.6, BASE_Y + (BASE_H - 0.1) / 2, 14.5);
    baseGroup.add(baseFp);
  }

  // ------------------------------------------------------------
  // ATTIC BONUS ROOM (6'-6" center height, 42" U-shaped stair pony wall & Main-to-Attic stairs!)
  // ------------------------------------------------------------
  function buildAtticBonusRoom(atticGroup, mainGroup, brickMat, brickMaps, concMat, trimMat, glassMat) {
    // Attic South Window Frame (visible in Attic view when roof is hidden!)
    const atticIntWin = makeWindowMesh(4.0, 2.5, trimMat, glassMat, 2, 1);
    atticIntWin.rotation.y = -Math.PI / 2;
    atticIntWin.position.set(40.7, ATTIC_Y + 1.9, 16.3);
    atticGroup.add(atticIntWin);
    const subMat = new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.85 });
    const treadMat = new THREE.MeshStandardMaterial({ color: 0xb98c58, roughness: 0.62 });
    const riserMat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.72 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x9c7248, roughness: 0.52 });

    // Attic subfloor plates framing the exact stairwell cutout (x = 13.0..18.1, z = 13.0..20.5)
    const addSub = (x1, z1, x2, z2) => {
      const w = x2 - x1, d = z2 - z1;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, d), subMat);
      m.position.set((x1 + x2) / 2, ATTIC_Y - 0.21, (z1 + z2) / 2);
      m.receiveShadow = true;
      m.castShadow = true;
      atticGroup.add(m);
    };
    addSub(18.1, 12.1, 40.9, 24.45); // South main bonus space (22.8' x 12.35', centered on ridge z=18.27!)
    addSub(8.8, 12.1, 13.0, 24.45);  // North landing & bonus space (4.2' x 12.35')
    addSub(13.0, 12.1, 18.1, 13.0);  // East walkway strip along stairwell
    addSub(13.0, 20.5, 18.1, 24.45); // West floor strip along stairwell

    // Crisp wood handrail cap atop the 42" (3.5') U-shaped stair safety pony wall!
    const ponyCapY = ATTIC_Y + 3.55;
    const capS = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 7.65), capMat);
    capS.position.set(18.1, ponyCapY, 16.75);
    const capW = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.12, 0.54), capMat);
    capW.position.set(15.55, ponyCapY, 20.5);
    const capN = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 5.45), capMat);
    capN.position.set(13.0, ponyCapY, 17.85);
    atticGroup.add(capS, capW, capN);

    // Brick chimney pass-through rising cleanly beside the stair opening
    const atticChim = new THREE.Mesh(makeWorldUVBox(2.0, ATTIC_H, 2.2, brickMaps.tileW, brickMaps.tileH), brickMat);
    atticChim.position.set(18.3, ATTIC_Y + ATTIC_H / 2, 15.2);
    atticChim.castShadow = true;
    atticGroup.add(atticChim);

    // Architectural ridge beam at 6'-6" center height (z = 18.27, y = ATTIC_Y + 6.5) for scale reference
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(31.7, 0.28, 0.32), capMat);
    ridgeBeam.position.set(24.85, ATTIC_Y + ATTIC_H - 0.14, 18.27);
    atticGroup.add(ridgeBeam);

    // === MAIN-TO-ATTIC STAIRCASE (Enters from Main Floor Door next to Fireplace at x=18.1, z=18.8!) ===
    // Follows the red arrow on Page 2:
    //   Flight 1 (4 steps): starts at Main Floor (y=7.67) going NORTH (-X) from x=17.8 -> x=15.0 at z=18.8
    //   Mid-Landing at (x=15.4, z=18.8, y=10.3)
    //   Flight 2 (7 steps): turns 90° RIGHT heading EAST (-Z) from z=17.5 -> z=13.5 along x=15.5
    //   Upper Landing at (x=15.5, z=12.4, y=14.4)
    //   Flight 3 (2 steps): turns 90° LEFT heading NORTH (-X) to exit into Attic at x=13.0, z=13.8 (y=15.85)!
    const totalRise = ATTIC_Y - MAIN_Y; // 8.18'
    const stepH = totalRise / 13;

    const addStep = (x, y, z, w, d) => {
      const tr = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), treadMat);
      tr.position.set(x, y, z);
      tr.castShadow = true;
      tr.receiveShadow = true;
      const rs = new THREE.Mesh(new THREE.BoxGeometry(w, stepH, 0.08), riserMat);
      rs.position.set(x, y - stepH / 2, z);
      atticGroup.add(tr, rs);
    };

    // Flight 1: 4 steps going North (-X) from door next to fireplace
    for (let i = 0; i < 4; i++) {
      const sy = MAIN_Y + (i + 1) * stepH;
      const sx = 17.7 - i * 0.68;
      addStep(sx, sy, 18.9, 0.72, 2.5);
    }
    // Lower corner landing (turns East)
    const land1Y = MAIN_Y + 4.5 * stepH;
    const land1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 2.7), treadMat);
    land1.position.set(14.8, land1Y, 18.9);
    atticGroup.add(land1);

    // Flight 2: 7 steps climbing East (-Z) above basement stairwell
    for (let i = 0; i < 7; i++) {
      const sy = land1Y + (i + 1) * stepH;
      const sz = 17.3 - i * 0.68;
      addStep(15.6, sy, sz, 2.6, 0.72);
    }
    // Upper corner landing (turns North & exits onto Attic Bonus Room floor!)
    const land2Y = land1Y + 7.5 * stepH;
    const land2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 2.2), treadMat);
    land2.position.set(15.4, land2Y, 13.8);
    atticGroup.add(land2);

    // Final step onto Attic floor at x = 13.6, z = 14.0
    addStep(13.6, ATTIC_Y - 0.32, 14.0, 0.9, 2.1);
  }

  // ------------------------------------------------------------
  // MOVABLE FURNITURE & APPLIANCES (DRAGGABLE IN 3D!)
  // ------------------------------------------------------------
  function buildFurnitureItem(item, floorY) {
    const g = new THREE.Group();
    g.position.set(item.x, floorY, item.z);
    g.rotation.y = item.rot || 0;
    g.userData = { kind: 'item', itemId: item.id, floor: item.floor, label: item.label };

    const mainMat = new THREE.MeshStandardMaterial({ color: item.color || '#8c7a6b', roughness: 0.72 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x3b3027, roughness: 0.65 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.8 });

    const tag = (mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = g.userData;
      g.add(mesh);
    };

    if (item.type === 'bed_queen' || item.type === 'bed_king') {
      tag(new THREE.Mesh(new THREE.BoxGeometry(item.w, 0.9, item.d), legMat));
      g.children[0].position.y = 0.45;
      const matt = new THREE.Mesh(new THREE.BoxGeometry(item.w - 0.2, 0.8, item.d - 0.25), mainMat);
      matt.position.y = 1.25; tag(matt);
      const hb = new THREE.Mesh(new THREE.BoxGeometry(item.w + 0.1, 3.2, 0.35), legMat);
      hb.position.set(0, 1.6, -item.d / 2 + 0.15); tag(hb);
      [-item.w * 0.24, item.w * 0.24].forEach(px => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(item.w * 0.38, 0.35, 1.15), whiteMat);
        pil.position.set(px, 1.8, -item.d / 2 + 1.0); tag(pil);
      });
    } else if (item.type === 'sofa') {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(item.w, 1.15, item.d), mainMat);
      seat.position.set(0, 0.72, 0); tag(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(item.w, 1.5, 0.75), mainMat);
      back.position.set(0, 1.85, -item.d / 2 + 0.38); tag(back);
      [-item.w / 2 + 0.35, item.w / 2 - 0.35].forEach(ax => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, item.d), mainMat);
        arm.position.set(ax, 1.05, 0); tag(arm);
      });
    } else if (item.type === 'dining_table') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(item.w, 0.18, item.d), mainMat);
      top.position.y = item.h; tag(top);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, item.h, 0.18), legMat);
        leg.position.set(sx * (item.w / 2 - 0.35), item.h / 2, sz * (item.d / 2 - 0.35)); tag(leg);
      });
      // 4 Dining Chairs
      const chMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.75 });
      [[-1.3, -2.0], [1.3, -2.0], [-1.3, 2.0], [1.3, 2.0]].forEach(([cx, cz]) => {
        const c = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 1.3), chMat);
        c.position.set(cx, 0.75, cz); tag(c);
      });
    } else if (item.type === 'washer') {
      // Side-by-side Washer & Dryer
      [-1.25, 1.25].forEach(ox => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(2.25, 3.1, 2.3), mainMat);
        box.position.set(ox, 1.55, 0); tag(box);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 18), new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.25 }));
        drum.rotation.x = Math.PI / 2;
        drum.position.set(ox, 1.5, -1.14); tag(drum);
      });
    } else if (item.type === 'water_heater') {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 4.9, 18), mainMat);
      cyl.position.y = 2.45; tag(cyl);
    } else {
      // Generic table / desk / cabinet / fixture
      const box = new THREE.Mesh(new THREE.BoxGeometry(item.w, item.h, item.d), mainMat);
      box.position.y = item.h / 2; tag(box);
    }

    return g;
  }

  return { buildHouse, getTileById, BASE_Y, MAIN_Y, ATTIC_Y };
})();
