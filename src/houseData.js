// ============================================================
// 7508 56TH AVE NE, SEATTLE, WA 98115 — ARCHITECTURAL MODEL DATA
// Based on Approved Permit Plan Set 7151165-CN (Sheets SP, A2-A6),
// Twindo As-Built Scans, IKEA Kitchen Planner & Kitchen Renderings
// ============================================================

const EXTERIOR_PRESETS = [
  {
    id: 'current',
    name: 'Current Classic (Brick & White Lap)',
    desc: 'Original variegated mid-century red brick + crisp white bevel lap siding',
    colors: ['#8f4734', '#eaedf0', '#f7f8fa', '#3b4046'],
    ext: {
      brickBase: '#8f4734',
      brickAccent: '#563126',
      mortarColor: '#bab2a4',
      brickPaintColor: '#ebe7df',
      brickPaintOpacity: 0.0,
      sidingColor: '#eaedf0',
      lapInches: 7,
      trimColor: '#f7f8fa',
      roofColor: '#3b4046',
      doorColor: '#f2f1ed',
      sideDoorColor: '#5c3b28',
      foundationColor: '#9fa4a8',
      deckColor: '#6d4c3b',
      railingColor: '#593b2c'
    }
  },
  {
    id: 'pnw_charcoal',
    name: 'Modern PNW Charcoal & Natural Brick',
    desc: 'Sherwin-Williams Iron Ore lap siding + warm original brick & black trim',
    colors: ['#8f4734', '#383c40', '#2b2e31', '#272a2e'],
    ext: {
      brickBase: '#8f4734',
      brickAccent: '#543025',
      mortarColor: '#aba396',
      brickPaintColor: '#383c40',
      brickPaintOpacity: 0.0,
      sidingColor: '#383c40',
      lapInches: 7,
      trimColor: '#2b2e31',
      roofColor: '#272a2e',
      doorColor: '#b56e3b',
      sideDoorColor: '#b56e3b',
      foundationColor: '#5c6064',
      deckColor: '#8d6442',
      railingColor: '#2b2e31'
    }
  },
  {
    id: 'sage_limewash',
    name: 'Warm Limewash Brick & Evergreen Fog',
    desc: 'Soft German-schmear limewashed brick + Pacific Northwest sage lap siding',
    colors: ['#d7d1c6', '#818c81', '#f3efe6', '#3c4043'],
    ext: {
      brickBase: '#8f4734',
      brickAccent: '#59352a',
      mortarColor: '#c9c3b8',
      brickPaintColor: '#ece7dc',
      brickPaintOpacity: 0.65,
      sidingColor: '#818c81',
      lapInches: 6,
      trimColor: '#f3efe6',
      roofColor: '#3c4043',
      doorColor: '#344943',
      sideDoorColor: '#344943',
      foundationColor: '#8c8a84',
      deckColor: '#876548',
      railingColor: '#383d39'
    }
  },
  {
    id: 'navy_cedar',
    name: 'Hale Navy Lap & Classic Brick',
    desc: 'Deep coastal navy lap siding + crisp white trim + rich cedar door',
    colors: ['#8e4835', '#2d3b4b', '#f2f0ea', '#31363c'],
    ext: {
      brickBase: '#8e4835',
      brickAccent: '#573125',
      mortarColor: '#b8b0a3',
      brickPaintColor: '#f2f0ea',
      brickPaintOpacity: 0.0,
      sidingColor: '#2d3b4b',
      lapInches: 7,
      trimColor: '#f2f0ea',
      roofColor: '#31363c',
      doorColor: '#b67440',
      sideDoorColor: '#b67440',
      foundationColor: '#7b8085',
      deckColor: '#8f6544',
      railingColor: '#2d3b4b'
    }
  },
  {
    id: 'urbane_bronze',
    name: 'Urbane Bronze Monochromatic',
    desc: 'Painted dark warm bronze brick & matching bronze lap siding + cedar accents',
    colors: ['#4a4641', '#4a4641', '#383430', '#2a2c2f'],
    ext: {
      brickBase: '#8f4734',
      brickAccent: '#543025',
      mortarColor: '#9c968d',
      brickPaintColor: '#4a4641',
      brickPaintOpacity: 0.94,
      sidingColor: '#4a4641',
      lapInches: 8,
      trimColor: '#383430',
      roofColor: '#2a2c2f',
      doorColor: '#c37b43',
      sideDoorColor: '#c37b43',
      foundationColor: '#46433f',
      deckColor: '#966b46',
      railingColor: '#383430'
    }
  },
  {
    id: 'swiss_coffee',
    name: 'Bright Scandinavian Cream & Black',
    desc: 'Painted Swiss Coffee brick & creamy lap siding + matte black trim & door',
    colors: ['#eeeae0', '#eeeae0', '#23262a', '#2c3035'],
    ext: {
      brickBase: '#8f4734',
      brickAccent: '#543025',
      mortarColor: '#c5bfb5',
      brickPaintColor: '#eeeae0',
      brickPaintOpacity: 0.96,
      sidingColor: '#eeeae0',
      lapInches: 6,
      trimColor: '#23262a',
      roofColor: '#2c3035',
      doorColor: '#23262a',
      sideDoorColor: '#23262a',
      foundationColor: '#a4a29c',
      deckColor: '#9c7856',
      railingColor: '#23262a'
    }
  }
];

const SIDING_SWATCHES = [
  { name: 'Pure White', hex: '#eaedf0' },
  { name: 'Swiss Coffee', hex: '#eeeae0' },
  { name: 'Accessible Beige', hex: '#cdc3b3' },
  { name: 'Evergreen Fog', hex: '#818c81' },
  { name: 'Pewter Green', hex: '#556159' },
  { name: 'Hale Navy', hex: '#2d3b4b' },
  { name: 'Slate Blue', hex: '#556c7e' },
  { name: 'Urbane Bronze', hex: '#4a4641' },
  { name: 'Iron Ore', hex: '#383c40' },
  { name: 'Tricorn Black', hex: '#25272a' },
  { name: 'Natural Cedar', hex: '#a46e43' },
  { name: 'Warm Clay', hex: '#9b6d58' }
];

// Curated Floor & Decor-style tile & flooring catalog (all real-world dimensions!)
const TILE_CATALOG = [
  {
    id: 'oak_warm',
    name: 'Natural White Oak Hardwood',
    category: 'Wood / Plank',
    style: 'wood',
    baseColor: '#c79c68',
    veinColor: '#996f41',
    groutColor: '#8d6941',
    groutWidth: 0.08,
    tileW: 48,
    tileH: 5,
    pattern: 'offset33',
    finish: 'satin',
    sourceUrl: 'https://www.flooranddecor.com/wood-look-plank-tile'
  },
  {
    id: 'oak_light',
    name: 'Nordic Light White Oak Plank',
    category: 'Wood / Plank',
    style: 'wood',
    baseColor: '#d7be98',
    veinColor: '#b3946c',
    groutColor: '#a88c68',
    groutWidth: 0.08,
    tileW: 48,
    tileH: 7,
    pattern: 'offset33',
    finish: 'matte',
    sourceUrl: 'https://www.flooranddecor.com/wood-look-plank-tile'
  },
  {
    id: 'walnut_rich',
    name: 'Smoked Walnut Wood-Look Tile',
    category: 'Wood / Plank',
    style: 'wood',
    baseColor: '#6f513b',
    veinColor: '#4c3423',
    groutColor: '#4e3828',
    groutWidth: 0.12,
    tileW: 36,
    tileH: 6,
    pattern: 'offset33',
    finish: 'matte',
    sourceUrl: 'https://www.flooranddecor.com/wood-look-plank-tile'
  },
  {
    id: 'oak_herringbone',
    name: 'Honey Oak Herringbone Plank',
    category: 'Wood / Plank',
    style: 'wood',
    baseColor: '#c3955d',
    veinColor: '#916738',
    groutColor: '#8a6439',
    groutWidth: 0.1,
    tileW: 18,
    tileH: 4,
    pattern: 'herringbone',
    finish: 'satin',
    sourceUrl: 'https://www.flooranddecor.com/wood-look-plank-tile'
  },
  {
    id: 'calacatta_gold_24',
    name: 'Calacatta Gold 24x24 Polished',
    category: 'Marble / Porcelain',
    style: 'marble',
    baseColor: '#f4f0e8',
    veinColor: '#bfa271',
    groutColor: '#e5e0d7',
    groutWidth: 0.18,
    tileW: 24,
    tileH: 24,
    pattern: 'grid',
    finish: 'polished',
    sourceUrl: 'https://www.flooranddecor.com/porcelain-tile/calacatta-gold-polished-porcelain-tile'
  },
  {
    id: 'carrara_12x24',
    name: 'Carrara Bianco 12x24 Matte',
    category: 'Marble / Porcelain',
    style: 'marble',
    baseColor: '#efeee9',
    veinColor: '#a8a9ad',
    groutColor: '#dad8d2',
    groutWidth: 0.22,
    tileW: 24,
    tileH: 12,
    pattern: 'running',
    finish: 'matte',
    sourceUrl: 'https://www.flooranddecor.com/porcelain-tile/carrara-bianco-matte-porcelain-tile'
  },
  {
    id: 'carrara_hex',
    name: 'Carrara Marble 4" Hexagon',
    category: 'Mosaic / Hex',
    style: 'marble',
    baseColor: '#f1f0ec',
    veinColor: '#9fa2a7',
    groutColor: '#d0d2d4',
    groutWidth: 0.32,
    tileW: 4,
    tileH: 4,
    pattern: 'hex',
    finish: 'satin',
    sourceUrl: 'https://www.flooranddecor.com/marble-stone/carrara-hexagon-marble-mosaic'
  },
  {
    id: 'slate_charcoal',
    name: 'Charcoal Slate 12x24 Textured',
    category: 'Stone / Slate',
    style: 'stone',
    baseColor: '#3f444a',
    veinColor: '#292d32',
    groutColor: '#33373c',
    groutWidth: 0.25,
    tileW: 24,
    tileH: 12,
    pattern: 'running',
    finish: 'textured',
    sourceUrl: 'https://www.flooranddecor.com/slate-stone'
  },
  {
    id: 'limestone_warm',
    name: 'Warm Travertine Limestone 24x24',
    category: 'Stone / Limestone',
    style: 'stone',
    baseColor: '#d7cab7',
    veinColor: '#b9a890',
    groutColor: '#c8baa6',
    groutWidth: 0.22,
    tileW: 24,
    tileH: 24,
    pattern: 'grid',
    finish: 'matte',
    sourceUrl: 'https://www.flooranddecor.com/travertine-stone'
  },
  {
    id: 'concrete_greige',
    name: 'Urban Concrete Greige 24x48',
    category: 'Large Format',
    style: 'concrete',
    baseColor: '#a7a49e',
    veinColor: '#88857f',
    groutColor: '#95928c',
    groutWidth: 0.16,
    tileW: 48,
    tileH: 24,
    pattern: 'offset33',
    finish: 'matte',
    sourceUrl: 'https://www.flooranddecor.com/porcelain-tile'
  },
  {
    id: 'terrazzo_venetian',
    name: 'Venetian White Terrazzo 24x24',
    category: 'Terrazzo',
    style: 'terrazzo',
    baseColor: '#eae6de',
    veinColor: '#6f7377',
    groutColor: '#d2cdc4',
    groutWidth: 0.2,
    tileW: 24,
    tileH: 24,
    pattern: 'grid',
    finish: 'satin',
    sourceUrl: 'https://www.flooranddecor.com/porcelain-tile'
  },
  {
    id: 'zellige_white',
    name: 'Cloe White Zellige 5x5 Glossy',
    category: 'Wall / Shower',
    style: 'zellige',
    baseColor: '#f0eee8',
    veinColor: '#dad6cd',
    groutColor: '#e2dfd8',
    groutWidth: 0.25,
    tileW: 5,
    tileH: 5,
    pattern: 'grid',
    finish: 'polished',
    sourceUrl: 'https://www.flooranddecor.com/ceramic-tile'
  },
  {
    id: 'zellige_sage',
    name: 'Eucalyptus Sage Zellige 4x4',
    category: 'Wall / Shower',
    style: 'zellige',
    baseColor: '#7a9482',
    veinColor: '#5c7564',
    groutColor: '#d9ddd8',
    groutWidth: 0.28,
    tileW: 4,
    tileH: 4,
    pattern: 'grid',
    finish: 'polished',
    sourceUrl: 'https://www.flooranddecor.com/ceramic-tile'
  },
  {
    id: 'zellige_navy',
    name: 'Midnight Navy Glossy 3x12',
    category: 'Wall / Shower',
    style: 'zellige',
    baseColor: '#233b56',
    veinColor: '#16293f',
    groutColor: '#cfd5dc',
    groutWidth: 0.25,
    tileW: 12,
    tileH: 3,
    pattern: 'vertical',
    finish: 'polished',
    sourceUrl: 'https://www.flooranddecor.com/ceramic-tile'
  },
  {
    id: 'subway_white',
    name: 'Classic White Subway 3x12',
    category: 'Wall / Backsplash',
    style: 'zellige',
    baseColor: '#f6f6f4',
    veinColor: '#e4e4e0',
    groutColor: '#c9cbc8',
    groutWidth: 0.25,
    tileW: 12,
    tileH: 3,
    pattern: 'running',
    finish: 'polished',
    sourceUrl: 'https://www.flooranddecor.com/ceramic-tile'
  },
  {
    id: 'terracotta_8x8',
    name: 'Spanish Terracotta 8x8 Matte',
    category: 'Terracotta',
    style: 'stone',
    baseColor: '#b96949',
    veinColor: '#8d462c',
    groutColor: '#a89787',
    groutWidth: 0.35,
    tileW: 8,
    tileH: 8,
    pattern: 'grid',
    finish: 'matte',
    sourceUrl: 'https://www.flooranddecor.com/porcelain-tile'
  },
  {
    id: 'nero_marquina',
    name: 'Nero Marquina Black Marble 12x24',
    category: 'Marble / Bold',
    style: 'marble',
    baseColor: '#26292d',
    veinColor: '#d8d9db',
    groutColor: '#1d1f22',
    groutWidth: 0.2,
    tileW: 24,
    tileH: 12,
    pattern: 'running',
    finish: 'polished',
    sourceUrl: 'https://www.flooranddecor.com/marble-stone'
  },
  {
    id: 'paint_warm_white',
    name: 'Warm Alabaster Drywall (Paint)',
    category: 'Painted Wall',
    style: 'solid',
    baseColor: '#f2efe8',
    veinColor: '#eae6de',
    groutColor: '#f2efe8',
    groutWidth: 0,
    tileW: 48,
    tileH: 48,
    pattern: 'grid',
    finish: 'matte',
    sourceUrl: ''
  }
];

const KITCHEN_LAYOUTS = [
  {
    id: 'terracotta_island',
    name: 'Remodel L-Shape + Curved Island',
    desc: 'Your measurements.jpeg & island.jpeg design: Navy lowers, cream uppers, 760×1220mm curved terracotta island'
  },
  {
    id: 'ikea_planner',
    name: 'IKEA Planner Dual-Cabinet Island',
    desc: 'From IKEA-Kitchen-Planner.pdf: 151.5" run + sink window wall + 48" straight prep island'
  },
  {
    id: 'open_peninsula',
    name: 'Open-Concept Peninsula Bar',
    desc: 'Opens kitchen fully to Dining Room with a 7-ft seating peninsula overlooking Lake Washington'
  },
  {
    id: 'u_shape',
    name: 'U-Shape Chef Kitchen',
    desc: 'Maximum counter & cabinet storage wrapping 3 walls + open pass-through to Dining'
  },
  {
    id: 'as_built',
    name: 'As-Built Original Layout (A3)',
    desc: 'Original enclosed L-shape layout from Existing Main Level Plan A3'
  }
];

function createDefaultHouseState() {
  return {
    version: 1,
    exterior: { ...EXTERIOR_PRESETS[0].ext },
    kitchen: {
      layout: 'terracotta_island',
      lowerColor: '#214257',     // Deep navy/teal from measurements.jpeg!
      upperColor: '#dfd8cc',     // Warm cream uppers from measurements.jpeg!
      islandColor: '#ad4634',    // Terracotta red from island.jpeg!
      counterColor: '#f3f1ec',   // Calacatta marble quartz
      hardwareColor: '#c9a45c',  // Brushed brass handles from measurements.jpeg!
      backsplashTileId: 'calacatta_gold_24',
      showIsland: true,
      islandX: 5.5,
      islandZ: 8.6,
      islandRot: 0
    },
    // All 4 bathrooms — exact fixture locations from Approved Plans A3 & A4, with Tub <-> Walk-In Shower swapper!
    bathrooms: {
      main_bath: {
        id: 'main_bath',
        floor: 'main',
        roomId: 'main_bath',
        name: 'Main Level Bath (Sheet A3)',
        planNote: 'Sheet A3: 5\'-5" tub on South window wall, linen closet (SE), toilet (East), vanity (West w/ extended split tile)',
        fixtureType: 'tub', // 'tub' | 'walkin_glass' | 'walkin_open' | 'curbless' | 'freestanding_tub'
        showerWallTileId: 'subway_white',
        showerUpperWallTileId: 'zellige_white',
        splitWallTile: true,
        splitWallHeight: 3.65, // 44" (bottom of tub window & above vanity counter)
        extendVanityWallTile: true,
        showerFloorTileId: 'carrara_hex',
        vanityColor: '#2c3e4f',
        glassFrameColor: '#1f2328',
        bounds: { x1: 35.1, x2: 40.7, z1: 14.8, z2: 22.2 }
      },
      base_primary_bath: {
        id: 'base_primary_bath',
        floor: 'basement',
        roomId: 'base_primary_bath',
        name: 'Basement Primary Bath (7.5\' × 8.4\')',
        planNote: 'Sheet A4: 5.5\' Walk-In Shower (NW) + separate L-wrap Vanity & Toilet Wall Tile (West & South)',
        fixtureType: 'walkin_glass', // Plan shows 5.5' tub, user noted it is actually a shower (1-click toggleable!)
        showerWallTileId: 'calacatta_gold_24',
        tileVanityWall: true,
        vanityWallTileId: 'zellige_white',
        showerFloorTileId: 'carrara_hex',
        vanityColor: '#7a5c44',
        glassFrameColor: '#202429',
        bounds: { x1: 27.6, x2: 34.9, z1: 15.4, z2: 23.4 }
      },
      base_sw_bath: {
        id: 'base_sw_bath',
        floor: 'basement',
        roomId: 'base_sw_bath',
        name: 'Basement SW Hall Bath (8.1\' × 5.6\')',
        planNote: 'Sheet A4: Half bath w/ Built-In Shelf (NW), Vanity (West), Toilet (SW) & pocket door 10N to Laundry',
        fixtureType: 'half_bath', // Exact Sheet A4 layout (can also optionally swap shelf alcove to shower/tub!)
        showerWallTileId: 'zellige_sage',
        showerFloorTileId: 'carrara_12x24',
        vanityColor: '#3a4b44',
        glassFrameColor: '#1f2328',
        bounds: { x1: 27.6, x2: 35.3, z1: 23.8, z2: 29.3 }
      },
      base_nw_bath: {
        id: 'base_nw_bath',
        floor: 'basement',
        roomId: 'base_nw_bath',
        name: 'Basement NE/NW Bath (8.3\' × 5.6\')',
        planNote: 'Full-width North shower + East vanity & toilet wall (w/ extended 2-tile split)',
        fixtureType: 'walkin_glass',
        showerWallTileId: 'zellige_sage',
        showerUpperWallTileId: 'zellige_white',
        splitWallTile: true,
        splitWallHeight: 3.45, // ~41" (half height, right between vanity counter & mirror)
        extendVanityWallTile: true,
        showerFloorTileId: 'slate_charcoal',
        vanityColor: '#48525c',
        glassFrameColor: '#c9a45c',
        bounds: { x1: 3.7, x2: 11.3, z1: 0.7, z2: 6.0 }
      }
    },
    // All rooms on both levels — each supports independent Floor Tile, Wall Tile/Paint, & saved Floor & Decor link!
    rooms: {
      // MAIN LEVEL
      main_kitchen: {
        id: 'main_kitchen', floor: 'main', name: 'Main — Kitchen',
        rects: [{ x1: 0.4, z1: 0.4, x2: 8.5, z2: 15.0 }],
        floorTileId: 'oak_warm', wallTileId: 'paint_warm_white', wallTint: '#f5f2eb', tileWalls: false
      },
      main_dining: {
        id: 'main_dining', floor: 'main', name: 'Main — Dining Room',
        rects: [{ x1: 8.5, z1: 0.4, x2: 18.1, z2: 10.5 }],
        floorTileId: 'oak_warm', wallTileId: 'paint_warm_white', wallTint: '#f4f1ea', tileWalls: false
      },
      main_living: {
        id: 'main_living', floor: 'main', name: 'Main — Living & Entry',
        rects: [{ x1: 18.1, z1: 0.4, x2: 31.5, z2: 30.3 }],
        floorTileId: 'oak_warm', wallTileId: 'paint_warm_white', wallTint: '#f4f1ea', tileWalls: false
      },
      main_hall: {
        id: 'main_hall', floor: 'main', name: 'Main — Hallway',
        rects: [{ x1: 31.5, z1: 12.5, x2: 35.0, z2: 24.8 }],
        floorTileId: 'oak_warm', wallTileId: 'paint_warm_white', wallTint: '#f2efe8', tileWalls: false
      },
      main_bath: {
        id: 'main_bath', floor: 'main', name: 'Main — Bathroom',
        rects: [{ x1: 35.0, z1: 14.7, x2: 40.9, z2: 22.3 }],
        floorTileId: 'carrara_hex', wallTileId: 'subway_white', wallTint: '#f4f3ef', tileWalls: false
      },
      main_bed_se: {
        id: 'main_bed_se', floor: 'main', name: 'Main — SE Lake Bedroom',
        rects: [{ x1: 31.5, z1: 0.4, x2: 40.9, z2: 12.5 }],
        floorTileId: 'oak_warm', wallTileId: 'paint_warm_white', wallTint: '#f1eee7', tileWalls: false
      },
      main_bed_sw: {
        id: 'main_bed_sw', floor: 'main', name: 'Main — SW Front Bedroom',
        rects: [{ x1: 31.5, z1: 24.8, x2: 40.9, z2: 36.1 }],
        floorTileId: 'oak_warm', wallTileId: 'paint_warm_white', wallTint: '#f1eee7', tileWalls: false
      },

      // BASEMENT REMODEL (Sheet A4)
      base_primary_bed: {
        id: 'base_primary_bed', floor: 'basement', name: 'Basement — Primary Bedroom (13.4\'×14.7\')',
        rects: [{ x1: 27.4, z1: 0.5, x2: 40.8, z2: 15.2 }],
        floorTileId: 'oak_light', wallTileId: 'paint_warm_white', wallTint: '#f3f0e8', tileWalls: false
      },
      base_primary_bath: {
        id: 'base_primary_bath', floor: 'basement', name: 'Basement — Primary Bath (7.5\'×8.4\')',
        rects: [{ x1: 27.4, z1: 15.2, x2: 35.0, z2: 23.6 }],
        floorTileId: 'calacatta_gold_24', wallTileId: 'calacatta_gold_24', wallTint: '#f3f1ec', tileWalls: false
      },
      base_primary_wic: {
        id: 'base_primary_wic', floor: 'basement', name: 'Basement — Primary WIC (5.6\'×8.4\')',
        rects: [{ x1: 35.0, z1: 15.2, x2: 40.8, z2: 23.6 }],
        floorTileId: 'oak_light', wallTileId: 'paint_warm_white', wallTint: '#f2efe8', tileWalls: false
      },
      base_sw_bath: {
        id: 'base_sw_bath', floor: 'basement', name: 'Basement — SW Hall Bath (8.1\'×5.6\')',
        rects: [{ x1: 27.4, z1: 23.6, x2: 35.5, z2: 29.4 }],
        floorTileId: 'carrara_12x24', wallTileId: 'zellige_sage', wallTint: '#eceee9', tileWalls: false
      },
      base_laundry: {
        id: 'base_laundry', floor: 'basement', name: 'Basement — Laundry (5\'×5.6\')',
        rects: [{ x1: 35.5, z1: 23.6, x2: 40.8, z2: 29.4 }],
        floorTileId: 'terrazzo_venetian', wallTileId: 'paint_warm_white', wallTint: '#eff0ec', tileWalls: false
      },
      base_hall: {
        id: 'base_hall', floor: 'basement', name: 'Basement — Hallway & Walkout',
        rects: [
          { x1: 22.6, z1: 0.5, x2: 27.4, z2: 11.0 },
          { x1: 18.0, z1: 11.0, x2: 27.4, z2: 29.4 }
        ],
        floorTileId: 'oak_light', wallTileId: 'paint_warm_white', wallTint: '#f2efe8', tileWalls: false
      },
      base_ne_bed: {
        id: 'base_ne_bed', floor: 'basement', name: 'Basement — NE Bedroom (11.1\'×10.5\')',
        rects: [{ x1: 11.5, z1: 0.5, x2: 22.6, z2: 11.0 }],
        floorTileId: 'oak_light', wallTileId: 'paint_warm_white', wallTint: '#f1eee7', tileWalls: false
      },
      base_nw_bath: {
        id: 'base_nw_bath', floor: 'basement', name: 'Basement — NW Bath (8.3\'×5.6\')',
        rects: [{ x1: 3.5, z1: 0.5, x2: 11.5, z2: 6.2 }],
        floorTileId: 'slate_charcoal', wallTileId: 'zellige_white', wallTint: '#eff0ed', tileWalls: false
      },
      base_nw_wic: {
        id: 'base_nw_wic', floor: 'basement', name: 'Basement — NW WIC (8.3\'×9.7\')',
        rects: [{ x1: 3.5, z1: 6.2, x2: 11.5, z2: 15.3 }],
        floorTileId: 'oak_light', wallTileId: 'paint_warm_white', wallTint: '#f2efe8', tileWalls: false
      },
      base_utility: {
        id: 'base_utility', floor: 'basement', name: 'Basement — Utility Room (Under Stairs)',
        rects: [{ x1: 11.5, z1: 11.0, x2: 17.5, z2: 15.8 }],
        floorTileId: 'concrete_greige', wallTileId: 'paint_warm_white', wallTint: '#e6e6e4', tileWalls: false
      },

      // ATTIC BONUS ROOM (6'-6" Center Height — Centered Dead-On Main Roof Ridge z = 18.27'!)
      attic_bonus: {
        id: 'attic_bonus', floor: 'attic', name: 'Attic — Bonus Room (6\'-6" Center)',
        rects: [
          { x1: 18.1, z1: 12.25, x2: 40.7, z2: 24.30 },
          { x1: 9.0, z1: 12.25, x2: 13.0, z2: 24.30 },
          { x1: 13.0, z1: 12.25, x2: 18.1, z2: 13.0 },
          { x1: 13.0, z1: 20.5, x2: 18.1, z2: 24.30 }
        ],
        floorTileId: 'oak_light', wallTileId: 'paint_warm_white', wallTint: '#f4f1ea', tileWalls: false
      }
    },

    // Custom tiles added via Floor & Decor URLs or uploaded swatch photos
    customTiles: [],

    // Editable Interior Walls (every wall can be moved, lengthened, angled, split into L-shapes, half-walled, or deleted!)
    walls: [
      // === MAIN LEVEL INTERIOR WALLS (Sheet A3) ===
      { id: 'mw_kit_div', floor: 'main', label: 'Kitchen / Dining Partial Wall (33")', x1: 8.65, z1: 0.55, x2: 8.65, z2: 3.30, height: 7.75, thick: 0.42, hasDoor: false, doorOffset: 0.5, doorWidth: 2.67, color: '#f3f0e9' },
      { id: 'mw_stair_e', floor: 'main', label: 'Stairwell East Wall', x1: 11.4, z1: 10.5, x2: 18.1, z2: 10.5, height: 7.75, thick: 0.42, hasDoor: true, doorOffset: 0.32, doorWidth: 2.67, color: '#f3f0e9' },
      { id: 'mw_stair_n', floor: 'main', label: 'Stairwell / Kitchen Wall', x1: 11.4, z1: 10.5, x2: 11.4, z2: 15.2, height: 7.75, thick: 0.42, hasDoor: false, doorOffset: 0.5, doorWidth: 2.67, color: '#f3f0e9' },
      { id: 'mw_fp_wall', floor: 'main', label: 'Fireplace & Closet Wall', x1: 18.1, z1: 10.5, x2: 18.1, z2: 20.7, height: 7.75, thick: 0.5, hasDoor: true, doorOffset: 0.78, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'mw_hall_w', floor: 'main', label: 'Bedroom Wing / Living Wall', x1: 31.5, z1: 0.4, x2: 31.5, z2: 30.3, height: 7.75, thick: 0.42, hasDoor: true, doorOffset: 0.62, doorWidth: 3.5, color: '#f3f0e9' },
      { id: 'mw_bedse_s', floor: 'main', label: 'SE Bedroom / Closet Wall', x1: 31.5, z1: 12.5, x2: 40.9, z2: 12.5, height: 7.75, thick: 0.42, hasDoor: true, doorOffset: 0.22, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'mw_bath_e', floor: 'main', label: 'Main Bath East Wall', x1: 35.0, z1: 14.7, x2: 40.9, z2: 14.7, height: 7.75, thick: 0.42, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'mw_bath_n', floor: 'main', label: 'Main Bath Entry Wall (11E)', x1: 35.0, z1: 14.7, x2: 35.0, z2: 22.3, height: 7.75, thick: 0.42, hasDoor: true, doorOffset: 0.62, doorWidth: 2.33, color: '#f3f0e9' },
      { id: 'mw_bath_w', floor: 'main', label: 'Main Bath West Wall', x1: 35.0, z1: 22.3, x2: 40.9, z2: 22.3, height: 7.75, thick: 0.42, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'mw_bedsw_e', floor: 'main', label: 'SW Bedroom / Closet Wall', x1: 31.5, z1: 24.8, x2: 40.9, z2: 24.8, height: 7.75, thick: 0.42, hasDoor: true, doorOffset: 0.22, doorWidth: 2.5, color: '#f3f0e9' },

      // === BASEMENT REMODEL INTERIOR WALLS (Sheet A4 Approved Plan!) ===
      { id: 'bw_nwbath_s', floor: 'basement', label: 'NW Bath / NE Bed Wall (11N)', x1: 11.5, z1: 0.5, x2: 11.5, z2: 6.2, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.72, doorWidth: 2.33, color: '#f2efe8' },
      { id: 'bw_nwwic_s', floor: 'basement', label: 'NW WIC / NE Bed Wall (12N)', x1: 11.5, z1: 6.2, x2: 11.5, z2: 15.3, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.48, doorWidth: 2.67, color: '#f2efe8' },
      { id: 'bw_nwbath_w1', floor: 'basement', label: 'NW Bath / WIC Wall (North)', x1: 3.5, z1: 4.3, x2: 6.2, z2: 4.3, height: 7.0, thick: 0.38, hasDoor: false, doorOffset: 0.5, doorWidth: 2.33, color: '#f2efe8' },
      { id: 'bw_nwbath_w2', floor: 'basement', label: 'NW Bath / WIC Angled Wall', x1: 6.2, z1: 4.3, x2: 8.0, z2: 6.2, height: 7.0, thick: 0.38, hasDoor: false, doorOffset: 0.5, doorWidth: 2.33, color: '#f2efe8' },
      { id: 'bw_nwbath_w3', floor: 'basement', label: 'NW Bath / WIC Wall (South)', x1: 8.0, z1: 6.2, x2: 11.5, z2: 6.2, height: 7.0, thick: 0.38, hasDoor: false, doorOffset: 0.5, doorWidth: 2.33, color: '#f2efe8' },
      { id: 'bw_nebed_s', floor: 'basement', label: 'NE Bedroom / Hallway Wall (2N)', x1: 22.6, z1: 0.5, x2: 22.6, z2: 11.0, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.74, doorWidth: 2.67, color: '#f2efe8' },
      { id: 'bw_nebed_w', floor: 'basement', label: 'NE Bedroom West Wall', x1: 11.5, z1: 11.0, x2: 22.6, z2: 11.0, height: 7.0, thick: 0.4, hasDoor: false, doorOffset: 0.5, doorWidth: 2.67, color: '#f2efe8' },
      { id: 'bw_util_w', floor: 'basement', label: 'Utility Room South Wall', x1: 13.5, z1: 15.3, x2: 13.5, z2: 19.5, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.5, doorWidth: 2.33, color: '#f2efe8' },
      { id: 'bw_pbed_n', floor: 'basement', label: 'Primary Bed / Hallway Wall (3N)', x1: 27.4, z1: 0.5, x2: 27.4, z2: 15.2, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.78, doorWidth: 2.67, color: '#f2efe8' },
      { id: 'bw_pbath_n', floor: 'basement', label: 'Primary Bath / Hallway Wall', x1: 27.4, z1: 15.2, x2: 27.4, z2: 23.6, height: 7.0, thick: 0.4, hasDoor: false, doorOffset: 0.5, doorWidth: 2.67, color: '#f2efe8' },
      { id: 'bw_swbath_n', floor: 'basement', label: 'SW Bath / Hallway Wall (9N)', x1: 27.4, z1: 23.6, x2: 27.4, z2: 29.5, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.34, doorWidth: 2.5, color: '#f2efe8' },
      { id: 'bw_pbath_e', floor: 'basement', label: 'Primary Bed / Bath Wall (4N)', x1: 27.4, z1: 15.2, x2: 35.0, z2: 15.2, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.55, doorWidth: 2.5, color: '#f2efe8' },
      { id: 'bw_pwic_e', floor: 'basement', label: 'Primary Bed / WIC Wall (5N)', x1: 35.0, z1: 15.2, x2: 40.8, z2: 15.2, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.52, doorWidth: 2.5, color: '#f2efe8' },
      { id: 'bw_pbath_s', floor: 'basement', label: 'Primary Bath / WIC Wall (Vanity)', x1: 35.0, z1: 15.2, x2: 35.0, z2: 23.6, height: 7.0, thick: 0.4, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f2efe8' },
      { id: 'bw_swbath_e', floor: 'basement', label: 'SW Bath & Laundry East Wall', x1: 27.4, z1: 23.6, x2: 40.8, z2: 23.6, height: 7.0, thick: 0.4, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f2efe8' },
      { id: 'bw_swbath_s', floor: 'basement', label: 'SW Bath / Laundry Wall (10N)', x1: 35.5, z1: 23.6, x2: 35.5, z2: 29.5, height: 7.0, thick: 0.4, hasDoor: true, doorOffset: 0.36, doorWidth: 2.5, color: '#f2efe8' },
      { id: 'bw_hall_cl', floor: 'basement', label: 'Hallway West Closet Front (7N/8N)', x1: 20.5, z1: 27.2, x2: 27.4, z2: 27.2, height: 7.0, thick: 0.35, hasDoor: true, doorOffset: 0.5, doorWidth: 4.0, color: '#f2efe8' },

      // === ATTIC BONUS ROOM WALLS (Centered under Main Roof Ridge z = 18.27' + 42" U-Shaped Stair Pony Wall) ===
      { id: 'aw_east_knee', floor: 'attic', label: 'Attic East Knee Wall', x1: 9.0, z1: 12.25, x2: 40.7, z2: 12.25, height: 4.6, thick: 0.4, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'aw_west_knee', floor: 'attic', label: 'Attic West Knee Wall', x1: 9.0, z1: 24.30, x2: 40.7, z2: 24.30, height: 4.6, thick: 0.4, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'aw_north_end', floor: 'attic', label: 'Attic North End Wall', x1: 9.0, z1: 12.25, x2: 9.0, z2: 24.30, height: 5.2, thick: 0.4, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'aw_south_end', floor: 'attic', label: 'Attic South End Wall', x1: 40.7, z1: 12.25, x2: 40.7, z2: 24.30, height: 5.2, thick: 0.4, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'aw_pony_s', floor: 'attic', label: 'Stair Pony Wall South (42")', x1: 18.1, z1: 13.0, x2: 18.1, z2: 20.5, height: 3.5, thick: 0.38, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'aw_pony_w', floor: 'attic', label: 'Stair Pony Wall West (42")', x1: 13.0, z1: 20.5, x2: 18.1, z2: 20.5, height: 3.5, thick: 0.38, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' },
      { id: 'aw_pony_n', floor: 'attic', label: 'Stair Pony Wall North (42")', x1: 13.0, z1: 15.2, x2: 13.0, z2: 20.5, height: 3.5, thick: 0.38, hasDoor: false, doorOffset: 0.5, doorWidth: 2.5, color: '#f3f0e9' }
    ],

    // Movable Furniture & Remodel Fixtures (click to select & drag directly on the floor!)
    items: [
      // Main Level
      { id: 'it_dining_tbl', floor: 'main', type: 'dining_table', label: 'Dining Table', x: 13.5, z: 5.2, w: 5.5, d: 3.3, h: 2.5, rot: 0, color: '#8f6542' },
      { id: 'it_sofa', floor: 'main', type: 'sofa', label: 'Living Room Sofa', x: 25.0, z: 14.5, w: 7.5, d: 3.1, h: 2.7, rot: Math.PI / 2, color: '#536270' },
      { id: 'it_coffee', floor: 'main', type: 'table', label: 'Coffee Table', x: 22.0, z: 14.5, w: 3.6, d: 2.0, h: 1.4, rot: Math.PI / 2, color: '#9c734c' },
      { id: 'it_bed_se', floor: 'main', type: 'bed_queen', label: 'SE Bedroom Queen Bed', x: 36.2, z: 6.2, w: 5.2, d: 6.7, h: 2.2, rot: -Math.PI / 2, color: '#d7d1c7' },
      { id: 'it_bed_sw', floor: 'main', type: 'bed_queen', label: 'SW Bedroom Bed', x: 36.2, z: 30.8, w: 5.0, d: 6.5, h: 2.2, rot: Math.PI / 2, color: '#c8d0d6' },
      // Basement Remodel
      { id: 'it_base_pbed', floor: 'basement', type: 'bed_king', label: 'Primary King Bed', x: 34.4, z: 8.6, w: 6.4, d: 6.8, h: 2.3, rot: Math.PI, color: '#dfd9ce' },
      { id: 'it_base_nebed', floor: 'basement', type: 'bed_queen', label: 'NE Bedroom Queen Bed', x: 16.8, z: 6.2, w: 5.2, d: 6.6, h: 2.2, rot: Math.PI, color: '#ccd4db' },
      { id: 'it_washer', floor: 'basement', type: 'washer', label: 'Washer & Dryer', x: 38.2, z: 27.6, w: 4.8, d: 2.4, h: 3.2, rot: 0, color: '#e8ebee' },
      { id: 'it_waterheater', floor: 'basement', type: 'water_heater', label: 'Water Heater (WH)', x: 14.0, z: 14.2, w: 2.0, d: 2.0, h: 5.0, rot: 0, color: '#9ba3ab' },
      // Attic Bonus Room
      { id: 'it_attic_sofa', floor: 'attic', type: 'sofa', label: 'Attic Lounge Sofa', x: 30.0, z: 16.5, w: 7.0, d: 3.0, h: 2.5, rot: 0, color: '#61717d' },
      { id: 'it_attic_desk', floor: 'attic', type: 'table', label: 'Attic Office Desk', x: 37.5, z: 16.5, w: 2.6, d: 5.2, h: 2.5, rot: 0, color: '#9c734c' }
    ]
  };
}
