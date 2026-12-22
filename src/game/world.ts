import { Biome, NpcData, PropType, SecretDef, TileType, TILE_SIZE, WORLD_SIZE } from './types';

export interface WorldChest {
  tx: number;
  ty: number;
  loot: { item: string; count: number }[];
  secretId?: string;
}

export interface GeneratedWorld {
  tiles: Uint8Array;
  props: Uint8Array;
  biomes: Uint8Array;
  explored: Uint8Array;
  propHp: Map<number, number>;
  chests: Map<number, WorldChest>;
  secrets: SecretDef[];
  npcs: NpcData[];
  spawnX: number;
  spawnY: number;
  brazierCoords: { tx: number; ty: number; lit: boolean }[];
  shadowGatePos: { tx: number; ty: number };
}

function hash2d(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number, scale: number, seed: number): number {
  const gx = x / scale;
  const gy = y / scale;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2d(x0, y0, seed);
  const b = hash2d(x0 + 1, y0, seed);
  const c = hash2d(x0, y0 + 1, seed);
  const d = hash2d(x0 + 1, y0 + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function idx(tx: number, ty: number): number {
  return ty * WORLD_SIZE + tx;
}

export function isSolidTile(tile: TileType): boolean {
  return (
    tile === TileType.WATER ||
    tile === TileType.DEEP_WATER ||
    tile === TileType.CLIFF ||
    tile === TileType.MARSH_WATER ||
    tile === TileType.OASIS_WATER
  );
}

export function isSolidProp(prop: PropType): boolean {
  switch (prop) {
    case PropType.NONE:
    case PropType.TALL_GRASS:
    case PropType.MUSHROOM:
    case PropType.CAVE_FLOOR_GOLD:
      return false;
    default:
      return true;
  }
}

export function generateWorld(seed = 2026): GeneratedWorld {
  const total = WORLD_SIZE * WORLD_SIZE;
  const tiles = new Uint8Array(total);
  const props = new Uint8Array(total);
  const biomes = new Uint8Array(total);
  const explored = new Uint8Array(total);
  const propHp = new Map<number, number>();
  const chests = new Map<number, WorldChest>();

  const cx = Math.floor(WORLD_SIZE / 2); // 70
  const cy = Math.floor(WORLD_SIZE / 2); // 70

  // 1. Base biomes & terrain
  for (let ty = 0; ty < WORLD_SIZE; ty++) {
    for (let tx = 0; tx < WORLD_SIZE; tx++) {
      const i = idx(tx, ty);
      const dx = tx - cx;
      const dy = ty - cy;
      const dist = Math.hypot(dx, dy);
      const n1 = valueNoise(tx, ty, 18, seed);
      const n2 = valueNoise(tx, ty, 7, seed + 91);

      // Outer ocean border
      if (tx < 3 || ty < 3 || tx >= WORLD_SIZE - 3 || ty >= WORLD_SIZE - 3) {
        tiles[i] = TileType.DEEP_WATER;
        biomes[i] = Biome.VILLAGE;
        continue;
      }
      if (dist > 64 + n1 * 7) {
        tiles[i] = TileType.WATER;
        biomes[i] = Biome.FOREST;
        continue;
      }

      // Biome selection by quadrant with organic noise wobble
      const wx = dx + (n1 - 0.5) * 14;
      const wy = dy + (n2 - 0.5) * 14;
      let biome: Biome;
      if (dist < 17) {
        biome = Biome.VILLAGE;
      } else if (wx < 0 && wy < 0) {
        biome = Biome.FOREST;
      } else if (wx >= 0 && wy < 0) {
        biome = Biome.HIGHLANDS;
      } else if (wx < 0 && wy >= 0) {
        biome = Biome.DESERT;
      } else {
        biome = Biome.MARSH;
      }
      biomes[i] = biome;

      if (biome === Biome.VILLAGE) {
        tiles[i] = n2 > 0.72 ? TileType.FLOWER_GRASS : TileType.GRASS;
      } else if (biome === Biome.FOREST) {
        tiles[i] = n1 > 0.45 ? TileType.DARK_GRASS : TileType.GRASS;
      } else if (biome === Biome.DESERT) {
        tiles[i] = TileType.SAND;
      } else if (biome === Biome.HIGHLANDS) {
        tiles[i] = n1 > 0.56 ? TileType.SNOW : TileType.STONE_FLOOR;
      } else {
        tiles[i] = n2 < 0.3 ? TileType.MARSH_WATER : TileType.MARSH_GROUND;
      }
    }
  }

  // 2. Carve dirt roads radiating from Sunmeadow Village to every biome!
  const carvePath = (x0: number, y0: number, x1: number, y1: number, width = 2) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = Math.round(x0 + (x1 - x0) * t + Math.sin(t * Math.PI * 3) * 1.5);
      const py = Math.round(y0 + (y1 - y0) * t);
      for (let ox = -width + 1; ox < width; ox++) {
        for (let oy = -width + 1; oy < width; oy++) {
          const tx = px + ox;
          const ty = py + oy;
          if (tx < 4 || ty < 4 || tx >= WORLD_SIZE - 4 || ty >= WORLD_SIZE - 4) continue;
          const ii = idx(tx, ty);
          if (tiles[ii] === TileType.MARSH_WATER || tiles[ii] === TileType.WATER) {
            tiles[ii] = TileType.BRIDGE;
          } else if (tiles[ii] !== TileType.STONE_FLOOR) {
            tiles[ii] = TileType.PATH;
          }
          props[ii] = PropType.NONE;
        }
      }
    }
  };
  carvePath(cx, cy, 34, 34, 2); // NW Forest
  carvePath(cx, cy, 108, 34, 2); // NE Frostpeak
  carvePath(cx, cy, 34, 106, 2); // SW Desert
  carvePath(cx, cy, 108, 108, 2); // SE Obsidian Marsh

  // 3. Natural props (trees, ores, bushes, cacti, mushrooms, rocks)
  for (let ty = 5; ty < WORLD_SIZE - 5; ty++) {
    for (let tx = 5; tx < WORLD_SIZE - 5; tx++) {
      const i = idx(tx, ty);
      const tile = tiles[i];
      if (isSolidTile(tile) || tile === TileType.PATH || tile === TileType.BRIDGE) continue;
      const biome = biomes[i] as Biome;
      const dist = Math.hypot(tx - cx, ty - cy);
      if (dist < 14) continue; // Keep village square open!

      const r = hash2d(tx, ty, seed + 303);
      const r2 = hash2d(tx, ty, seed + 909);

      if (biome === Biome.FOREST) {
        if (r < 0.16) props[i] = PropType.OAK_TREE;
        else if (r < 0.19) props[i] = PropType.BERRY_BUSH;
        else if (r < 0.215) props[i] = PropType.MOONBERRY_BUSH;
        else if (r < 0.235) props[i] = PropType.MUSHROOM;
        else if (r < 0.265) props[i] = PropType.ROCK;
        else if (r < 0.31) props[i] = PropType.TALL_GRASS;
      } else if (biome === Biome.DESERT) {
        if (r < 0.055) props[i] = PropType.CACTUS;
        else if (r < 0.085) props[i] = PropType.ROCK;
        else if (r < 0.095) props[i] = PropType.SAND_RUIN_PILLAR;
        else if (r < 0.105 && r2 > 0.7) props[i] = PropType.IRON_ORE;
      } else if (biome === Biome.HIGHLANDS) {
        if (r < 0.09) props[i] = PropType.PINE_TREE;
        else if (r < 0.145) props[i] = PropType.ROCK;
        else if (r < 0.205) props[i] = PropType.IRON_ORE;
        else if (r < 0.228) props[i] = PropType.CRYSTAL_ORE;
      } else if (biome === Biome.MARSH) {
        if (r < 0.1) props[i] = PropType.DEAD_TREE;
        else if (r < 0.13) props[i] = PropType.MOONBERRY_BUSH;
        else if (r < 0.155) props[i] = PropType.MUSHROOM;
        else if (r < 0.18) props[i] = PropType.ROCK;
        else if (r < 0.21) props[i] = PropType.TALL_GRASS;
      } else {
        // outer village outskirts
        if (r < 0.06) props[i] = PropType.OAK_TREE;
        else if (r < 0.09) props[i] = PropType.BERRY_BUSH;
        else if (r < 0.115) props[i] = PropType.ROCK;
      }
    }
  }

  // 4. Handcraft Sunmeadow Village (center cx=70, cy=70)
  const clearRect = (x0: number, y0: number, w: number, h: number, floorTile?: TileType) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const ii = idx(x, y);
        props[ii] = PropType.NONE;
        if (floorTile !== undefined) tiles[ii] = floorTile;
      }
    }
  };
  clearRect(cx - 10, cy - 8, 20, 16);
  clearRect(cx - 4, cy - 3, 9, 7, TileType.STONE_FLOOR);

  // Build 3 cozy cottages
  const buildHouse = (hx: number, hy: number) => {
    for (let ox = 0; ox < 4; ox++) {
      props[idx(hx + ox, hy)] = PropType.HOUSE_ROOF;
      props[idx(hx + ox, hy + 1)] = PropType.HOUSE_ROOF;
      props[idx(hx + ox, hy + 2)] = ox === 1 ? PropType.HOUSE_DOOR : PropType.HOUSE_WALL;
    }
    props[idx(hx - 1, hy + 2)] = PropType.FLOWER_POT;
  };
  buildHouse(cx - 9, cy - 7); // Elder's House
  buildHouse(cx + 5, cy - 7); // Blacksmith's House
  buildHouse(cx - 9, cy + 4); // Herbalist's Cottage

  // Village centerpiece: glowing Shrine, Campfire, Workbench, Lantern Posts, Signpost
  props[idx(cx, cy - 2)] = PropType.SHRINE;
  props[idx(cx, cy + 1)] = PropType.CAMPFIRE;
  props[idx(cx + 3, cy - 1)] = PropType.WORKBENCH;
  props[idx(cx - 3, cy - 1)] = PropType.LANTERN_POST;
  props[idx(cx + 3, cy + 2)] = PropType.LANTERN_POST;
  props[idx(cx - 3, cy + 2)] = PropType.LANTERN_POST;
  props[idx(cx + 2, cy + 3)] = PropType.SIGNPOST;
  // Starter welcome chest in village edge
  props[idx(cx + 6, cy + 4)] = PropType.CHEST;
  chests.set(idx(cx + 6, cy + 4), {
    tx: cx + 6,
    ty: cy + 4,
    loot: [
      { item: 'wood', count: 5 },
      { item: 'stone', count: 4 },
      { item: 'berry', count: 3 },
      { item: 'coin', count: 5 },
    ],
  });

  // Cozy wood fence along village edges
  for (let x = cx - 8; x <= cx + 8; x++) {
    if (Math.abs(x - cx) <= 2) continue;
    props[idx(x, cy + 8)] = PropType.FENCE;
  }

  // 5. Handcrafted LANDMARKS, SECRETS & RELIC SHARDS!
  const secrets: SecretDef[] = [];

  // SECRET 1: Whispering Wishing Well (East outskirts of village)
  const wellX = cx + 12;
  const wellY = cy + 2;
  clearRect(wellX - 2, wellY - 2, 5, 5, TileType.FLOWER_GRASS);
  props[idx(wellX, wellY)] = PropType.WISHING_WELL;
  secrets.push({
    id: 'sec_well',
    name: 'Whispering Well',
    hint: 'A stone well just east of Sunmeadow Village hums for gold.',
    biome: Biome.VILLAGE,
    tx: wellX,
    ty: wellY,
  });

  // SECRET 2: Cracked Cavern Wall (Western cliffside alcove)
  const cavX = cx - 22;
  const cavY = cy - 4;
  clearRect(cavX - 3, cavY - 3, 7, 7, TileType.STONE_FLOOR);
  for (let y = cavY - 3; y <= cavY + 3; y++) {
    for (let x = cavX - 3; x <= cavX + 3; x++) {
      if (y === cavY - 3 || y === cavY + 3 || x === cavX - 3 || x === cavX + 3) {
        tiles[idx(x, y)] = TileType.CLIFF;
      }
    }
  }
  tiles[idx(cavX + 3, cavY)] = TileType.STONE_FLOOR;
  props[idx(cavX + 3, cavY)] = PropType.CRACKED_WALL;
  props[idx(cavX - 1, cavY)] = PropType.CHEST;
  props[idx(cavX, cavY - 1)] = PropType.CAVE_FLOOR_GOLD;
  props[idx(cavX + 1, cavY + 1)] = PropType.CAVE_FLOOR_GOLD;
  chests.set(idx(cavX - 1, cavY), {
    tx: cavX - 1,
    ty: cavY,
    secretId: 'sec_cavern',
    loot: [
      { item: 'heart_crystal', count: 1 },
      { item: 'coin', count: 18 },
      { item: 'iron', count: 4 },
    ],
  });
  secrets.push({
    id: 'sec_cavern',
    name: 'Hidden Cliff Vault',
    hint: 'West of the village lies a stone chamber sealed by a cracked wall.',
    biome: Biome.FOREST,
    tx: cavX,
    ty: cavY,
  });

  // SECRET 3: Hollow Ancient Oak (Deep Whisperwood NW)
  const oakX = 26;
  const oakY = 26;
  clearRect(oakX - 3, oakY - 3, 7, 7, TileType.DARK_GRASS);
  props[idx(oakX, oakY)] = PropType.HOLLOW_OAK;
  props[idx(oakX - 2, oakY - 1)] = PropType.MOONBERRY_BUSH;
  props[idx(oakX + 2, oakY + 1)] = PropType.MOONBERRY_BUSH;
  secrets.push({
    id: 'sec_oak',
    name: 'Hollow Spirit Oak',
    hint: 'Deep in Whisperwood grows an oak with a glowing amber knot.',
    biome: Biome.FOREST,
    tx: oakX,
    ty: oakY,
  });

  // SECRET 4: Amber Dunes Oasis Mirage Chest (SW Desert)
  const oaX = 28;
  const oaY = 104;
  clearRect(oaX - 5, oaY - 4, 11, 9, TileType.SAND);
  for (let y = oaY - 2; y <= oaY + 2; y++) {
    for (let x = oaX - 3; x <= oaX + 2; x++) {
      if (Math.hypot(x - oaX, y - oaY) < 2.6) tiles[idx(x, y)] = TileType.OASIS_WATER;
    }
  }
  props[idx(oaX - 4, oaY - 2)] = PropType.PALM_TREE;
  props[idx(oaX + 3, oaY - 2)] = PropType.PALM_TREE;
  props[idx(oaX - 3, oaY + 2)] = PropType.PALM_TREE;
  props[idx(oaX + 3, oaY + 2)] = PropType.PALM_TREE;
  props[idx(oaX + 4, oaY)] = PropType.CHEST;
  chests.set(idx(oaX + 4, oaY), {
    tx: oaX + 4,
    ty: oaY,
    secretId: 'sec_oasis',
    loot: [
      { item: 'relic_shard', count: 1 },
      { item: 'coin', count: 15 },
      { item: 'crystal', count: 1 },
    ],
  });
  secrets.push({
    id: 'sec_oasis',
    name: 'Desert Oasis Relic',
    hint: 'A lush mirage oasis in Amber Dunes guards a golden shard.',
    biome: Biome.DESERT,
    tx: oaX + 4,
    ty: oaY,
  });

  // Desert Sun Ruin bonus chest
  clearRect(42, 92, 7, 7, TileType.RUIN_FLOOR);
  props[idx(42, 92)] = PropType.SAND_RUIN_PILLAR;
  props[idx(48, 92)] = PropType.SAND_RUIN_PILLAR;
  props[idx(42, 98)] = PropType.SAND_RUIN_PILLAR;
  props[idx(48, 98)] = PropType.SAND_RUIN_PILLAR;
  props[idx(45, 95)] = PropType.CHEST;
  chests.set(idx(45, 95), {
    tx: 45,
    ty: 95,
    loot: [
      { item: 'coin', count: 12 },
      { item: 'iron', count: 3 },
      { item: 'healing_brew', count: 1 },
    ],
  });

  // SECRET 5: Frostpeak Brazier Beacon (NE Highlands — light 3 braziers to unlock Relic Shard!)
  const fpX = 108;
  const fpY = 26;
  clearRect(fpX - 4, fpY - 4, 9, 9, TileType.STONE_FLOOR);
  props[idx(fpX, fpY)] = PropType.RUNESTONE;
  const brazierCoords = [
    { tx: fpX - 3, ty: fpY - 2, lit: false },
    { tx: fpX + 3, ty: fpY - 2, lit: false },
    { tx: fpX, ty: fpY + 3, lit: false },
  ];
  brazierCoords.forEach((b) => {
    props[idx(b.tx, b.ty)] = PropType.BRAZIER_OFF;
  });
  props[idx(fpX - 2, fpY + 2)] = PropType.CRYSTAL_ORE;
  props[idx(fpX + 2, fpY + 2)] = PropType.CRYSTAL_ORE;
  secrets.push({
    id: 'sec_beacon',
    name: 'Frostpeak Beacon',
    hint: 'Light the 3 stone braziers around the Frostpeak runestone.',
    biome: Biome.HIGHLANDS,
    tx: fpX,
    ty: fpY,
  });

  // SECRET 6: Obsidian Marsh Sunken Pier & Shadow Gate Boss Arena (SE Marsh)
  const sgX = 108;
  const sgY = 108;
  clearRect(sgX - 6, sgY - 6, 13, 13, TileType.MARSH_GROUND);
  for (let y = sgY - 3; y <= sgY + 3; y++) {
    for (let x = sgX - 3; x <= sgX + 3; x++) {
      tiles[idx(x, y)] = TileType.STONE_FLOOR;
    }
  }
  props[idx(sgX, sgY - 2)] = PropType.SHADOW_GATE;
  props[idx(sgX - 3, sgY - 3)] = PropType.BRAZIER_ON;
  props[idx(sgX + 3, sgY - 3)] = PropType.BRAZIER_ON;
  props[idx(sgX - 3, sgY + 3)] = PropType.LANTERN_POST;
  props[idx(sgX + 3, sgY + 3)] = PropType.LANTERN_POST;

  // Marsh hidden chest off a stepping-stone pier
  const mhX = 96;
  const mhY = 120;
  clearRect(mhX - 2, mhY - 2, 5, 5, TileType.MARSH_WATER);
  for (let x = mhX - 4; x <= mhX; x++) {
    tiles[idx(x, mhY)] = TileType.BRIDGE;
    props[idx(x, mhY)] = PropType.NONE;
  }
  tiles[idx(mhX, mhY)] = TileType.STONE_FLOOR;
  props[idx(mhX, mhY)] = PropType.CHEST;
  chests.set(idx(mhX, mhY), {
    tx: mhX,
    ty: mhY,
    secretId: 'sec_marsh',
    loot: [
      { item: 'shadow_essence', count: 3 },
      { item: 'coin', count: 20 },
      { item: 'golden_stew', count: 1 },
    ],
  });
  secrets.push({
    id: 'sec_marsh',
    name: "Witch's Sunken Pier",
    hint: 'A hidden wooden pier leads deep into the south-east bog.',
    biome: Biome.MARSH,
    tx: mhX,
    ty: mhY,
  });

  // 6. Populate NPCs in Sunmeadow Village
  const npcs: NpcData[] = [
    {
      id: 'elder',
      name: 'Elder Rowan',
      role: 'Village Elder',
      x: (cx - 2) * TILE_SIZE + 8,
      y: (cy - 4) * TILE_SIZE + 8,
      color: '#4f62a6',
      hairColor: '#e6e1d3',
      hatColor: '#36457d',
      questId: 'q_hearth',
    },
    {
      id: 'taro',
      name: 'Blacksmith Taro',
      role: 'Master Smith',
      x: (cx + 5) * TILE_SIZE + 8,
      y: (cy - 3) * TILE_SIZE + 8,
      color: '#9e4131',
      hairColor: '#2e2624',
      questId: 'q_tools',
    },
    {
      id: 'mira',
      name: 'Herbalist Mira',
      role: 'Alchemist',
      x: (cx - 5) * TILE_SIZE + 8,
      y: (cy + 5) * TILE_SIZE + 8,
      color: '#8047a6',
      hairColor: '#d98a45',
      hatColor: '#562f70',
      questId: 'q_harvest',
    },
  ];

  // Clear NPC spawn spots
  npcs.forEach((n) => {
    props[idx(Math.floor(n.x / TILE_SIZE), Math.floor(n.y / TILE_SIZE))] = PropType.NONE;
  });

  // Clear player spawn
  const spawnX = cx * TILE_SIZE + 8;
  const spawnY = (cy + 4) * TILE_SIZE + 8;
  props[idx(cx, cy + 4)] = PropType.NONE;

  return {
    tiles,
    props,
    biomes,
    explored,
    propHp,
    chests,
    secrets,
    npcs,
    spawnX,
    spawnY,
    brazierCoords,
    shadowGatePos: { tx: sgX, ty: sgY - 2 },
  };
}
