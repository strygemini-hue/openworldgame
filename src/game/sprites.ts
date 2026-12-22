import { PropType, TileType, TILE_SIZE, ItemId, ITEMS } from './types';

function makeCanvas(w = TILE_SIZE, h = TILE_SIZE): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export interface SpriteAtlas {
  tiles: Record<TileType, HTMLCanvasElement[]>;
  props: Record<number, HTMLCanvasElement>;
  items: Record<ItemId, HTMLCanvasElement>;
  playerDown: HTMLCanvasElement[];
  playerUp: HTMLCanvasElement[];
  playerSide: HTMLCanvasElement[];
  lightStamp: HTMLCanvasElement;
  glowWarm: HTMLCanvasElement;
  glowCyan: HTMLCanvasElement;
  glowViolet: HTMLCanvasElement;
  glowGold: HTMLCanvasElement;
  glowEmerald: HTMLCanvasElement;
}

let cachedAtlas: SpriteAtlas | null = null;

function createGrassVariant(base: string, d1: string, d2: string, flowers?: string[]): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, base);
  const blades = [
    [2, 3], [7, 1], [12, 4], [4, 9], [10, 11], [14, 13], [1, 13], [8, 6],
  ];
  blades.forEach(([x, y], i) => {
    px(ctx, x, y, 1, 2, i % 2 === 0 ? d1 : d2);
    px(ctx, x + 1, y + 1, 1, 1, d1);
  });
  if (flowers) {
    px(ctx, 3, 5, 2, 2, flowers[0]);
    px(ctx, 4, 5, 1, 1, flowers[1]);
    px(ctx, 11, 10, 2, 2, flowers[2]);
    px(ctx, 11, 11, 1, 1, '#fff6c2');
  }
  return c;
}

function createWaterVariant(base: string, wave: string, deep: string, frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas();
  px(ctx, 0, 0, 16, 16, base);
  const shift = frame * 3;
  px(ctx, (2 + shift) % 16, 3, 4, 1, wave);
  px(ctx, (9 + shift) % 16, 8, 5, 1, wave);
  px(ctx, (4 + shift) % 16, 13, 3, 1, wave);
  px(ctx, (11 + shift) % 16, 2, 2, 1, deep);
  px(ctx, (1 + shift) % 16, 10, 3, 1, deep);
  return c;
}

function buildTiles(): Record<TileType, HTMLCanvasElement[]> {
  const tiles: Record<TileType, HTMLCanvasElement[]> = {} as Record<TileType, HTMLCanvasElement[]>;

  tiles[TileType.GRASS] = [
    createGrassVariant('#3e7d40', '#2d5e31', '#54a34c'),
    createGrassVariant('#3b783d', '#2b592e', '#4f9948'),
  ];
  tiles[TileType.DARK_GRASS] = [
    createGrassVariant('#244f30', '#1a3b24', '#336e3e'),
    createGrassVariant('#214a2c', '#173620', '#2f663a'),
  ];
  tiles[TileType.FLOWER_GRASS] = [
    createGrassVariant('#3e7d40', '#2d5e31', '#54a34c', ['#ff5c8a', '#ffd4e4', '#ffd94a']),
    createGrassVariant('#3e7d40', '#2d5e31', '#54a34c', ['#57c7ff', '#d6f4ff', '#fff6cc']),
  ];

  // Dirt / Village Path
  const [p, pctx] = makeCanvas();
  px(pctx, 0, 0, 16, 16, '#9c774b');
  px(pctx, 2, 2, 2, 2, '#826038');
  px(pctx, 9, 4, 3, 2, '#b88f5d');
  px(pctx, 5, 10, 2, 2, '#7d5c35');
  px(pctx, 12, 12, 2, 1, '#6e502d');
  px(pctx, 1, 7, 1, 1, '#cfb082');
  tiles[TileType.PATH] = [p];

  // Waters (2 animated frames — richer cobalt & bright shimmering crests)
  tiles[TileType.WATER] = [
    createWaterVariant('#195899', '#4cb3ff', '#124073', 0),
    createWaterVariant('#195899', '#70ccff', '#124073', 1),
  ];
  tiles[TileType.DEEP_WATER] = [
    createWaterVariant('#0f3261', '#2864ad', '#0a2245', 0),
    createWaterVariant('#0f3261', '#3578c7', '#0a2245', 1),
  ];
  tiles[TileType.OASIS_WATER] = [
    createWaterVariant('#177f8a', '#6ef5ea', '#0e5b66', 0),
    createWaterVariant('#177f8a', '#99fff6', '#0e5b66', 1),
  ];
  tiles[TileType.MARSH_WATER] = [
    createWaterVariant('#183136', '#468c7d', '#0f2024', 0),
    createWaterVariant('#183136', '#5eb396', '#0f2024', 1),
  ];

  // Sand
  const [s1, s1ctx] = makeCanvas();
  px(s1ctx, 0, 0, 16, 16, '#cc9f52');
  px(s1ctx, 3, 4, 3, 1, '#b3863d');
  px(s1ctx, 10, 9, 4, 1, '#e6be70');
  px(s1ctx, 6, 13, 2, 1, '#a87c36');
  px(s1ctx, 12, 2, 1, 1, '#f7d994');
  tiles[TileType.SAND] = [s1];

  // Snow
  const [sn, snctx] = makeCanvas();
  px(snctx, 0, 0, 16, 16, '#b8cddb');
  px(snctx, 2, 3, 4, 1, '#e8f5ff');
  px(snctx, 9, 7, 3, 1, '#92aec2');
  px(snctx, 4, 12, 5, 1, '#e8f5ff');
  px(snctx, 13, 13, 2, 1, '#85a2b8');
  tiles[TileType.SNOW] = [sn];

  // Stone floor
  const [st, stctx] = makeCanvas();
  px(stctx, 0, 0, 16, 16, '#575d6e');
  px(stctx, 0, 7, 16, 1, '#393d4a');
  px(stctx, 0, 15, 16, 1, '#393d4a');
  px(stctx, 7, 0, 1, 8, '#393d4a');
  px(stctx, 15, 8, 1, 8, '#393d4a');
  px(stctx, 2, 2, 3, 2, '#71798f');
  px(stctx, 10, 10, 3, 2, '#71798f');
  tiles[TileType.STONE_FLOOR] = [st];

  // Ruin floor
  const [rf, rfctx] = makeCanvas();
  px(rfctx, 0, 0, 16, 16, '#87795f');
  px(rfctx, 0, 0, 16, 1, '#b3a384');
  px(rfctx, 0, 15, 16, 1, '#5c513d');
  px(rfctx, 4, 4, 8, 8, '#73664e');
  px(rfctx, 5, 5, 6, 6, '#998b6f');
  px(rfctx, 7, 7, 2, 2, '#5c513d');
  tiles[TileType.RUIN_FLOOR] = [rf];

  // Marsh ground
  const [mg, mgctx] = makeCanvas();
  px(mgctx, 0, 0, 16, 16, '#22332c');
  px(mgctx, 2, 2, 3, 2, '#182420');
  px(mgctx, 9, 5, 2, 2, '#345244');
  px(mgctx, 5, 11, 3, 1, '#523466');
  px(mgctx, 12, 12, 2, 2, '#182420');
  tiles[TileType.MARSH_GROUND] = [mg];

  // Bridge
  const [br, brctx] = makeCanvas();
  px(brctx, 0, 0, 16, 16, '#613a1c');
  for (let y = 0; y < 16; y += 4) {
    px(brctx, 0, y, 16, 3, '#965d2f');
    px(brctx, 0, y + 3, 16, 1, '#452711');
  }
  px(brctx, 1, 1, 1, 14, '#c4864b');
  px(brctx, 14, 1, 1, 14, '#c4864b');
  tiles[TileType.BRIDGE] = [br];

  // Cliff wall
  const [cl, clctx] = makeCanvas();
  px(clctx, 0, 0, 16, 16, '#363847');
  px(clctx, 0, 0, 16, 5, '#595e75');
  px(clctx, 0, 5, 16, 2, '#242530');
  px(clctx, 2, 8, 5, 3, '#494d61');
  px(clctx, 9, 9, 5, 4, '#494d61');
  px(clctx, 0, 14, 16, 2, '#1a1b24');
  tiles[TileType.CLIFF] = [cl];

  return tiles;
}

function buildProps(): Record<number, HTMLCanvasElement> {
  const props: Record<number, HTMLCanvasElement> = {};

  // Oak tree (16x22 tall canopy for nice depth)
  {
    const [c, ctx] = makeCanvas(16, 24);
    px(ctx, 3, 19, 10, 4, 'rgba(0,0,0,0.28)');
    px(ctx, 6, 13, 4, 8, '#6e4524');
    px(ctx, 7, 13, 1, 7, '#8a5930');
    px(ctx, 2, 4, 12, 10, '#2e6e35');
    px(ctx, 1, 6, 14, 6, '#38873e');
    px(ctx, 3, 2, 10, 8, '#46a348');
    px(ctx, 4, 3, 4, 3, '#69c75a');
    px(ctx, 9, 6, 3, 2, '#69c75a');
    px(ctx, 3, 11, 10, 2, '#225429');
    props[PropType.OAK_TREE] = c;
  }

  // Hollow Ancient Oak (secret tree with glowing amber knot!)
  {
    const [c, ctx] = makeCanvas(16, 24);
    px(ctx, 2, 19, 12, 4, 'rgba(0,0,0,0.32)');
    px(ctx, 5, 12, 6, 9, '#5e391f');
    px(ctx, 7, 15, 2, 3, '#ffb833'); // glowing hint!
    px(ctx, 2, 4, 12, 10, '#296342');
    px(ctx, 1, 6, 14, 6, '#307a4e');
    px(ctx, 3, 2, 10, 8, '#439c5f');
    px(ctx, 6, 5, 2, 2, '#ffe073'); // firefly glint
    px(ctx, 10, 8, 2, 1, '#ffe073');
    props[PropType.HOLLOW_OAK] = c;
  }

  // Pine tree
  {
    const [c, ctx] = makeCanvas(16, 24);
    px(ctx, 4, 19, 8, 4, 'rgba(0,0,0,0.28)');
    px(ctx, 6, 16, 4, 5, '#664023');
    px(ctx, 2, 12, 12, 5, '#265947');
    px(ctx, 3, 8, 10, 5, '#307058');
    px(ctx, 4, 4, 8, 5, '#3b876a');
    px(ctx, 6, 1, 4, 4, '#d9eef5'); // snow tip
    px(ctx, 4, 8, 2, 1, '#d9eef5');
    px(ctx, 10, 12, 2, 1, '#d9eef5');
    props[PropType.PINE_TREE] = c;
  }

  // Dead marsh tree
  {
    const [c, ctx] = makeCanvas(16, 24);
    px(ctx, 4, 19, 8, 3, 'rgba(0,0,0,0.28)');
    px(ctx, 6, 8, 4, 13, '#473c3c');
    px(ctx, 7, 9, 1, 11, '#5e5050');
    px(ctx, 2, 6, 5, 2, '#473c3c');
    px(ctx, 2, 4, 2, 3, '#473c3c');
    px(ctx, 9, 8, 5, 2, '#473c3c');
    px(ctx, 12, 5, 2, 4, '#473c3c');
    px(ctx, 5, 4, 2, 5, '#473c3c');
    px(ctx, 3, 10, 2, 1, '#9c5cff'); // eerie spore
    props[PropType.DEAD_TREE] = c;
  }

  // Palm tree
  {
    const [c, ctx] = makeCanvas(16, 24);
    px(ctx, 4, 19, 8, 3, 'rgba(0,0,0,0.24)');
    px(ctx, 7, 8, 3, 13, '#a67642');
    px(ctx, 7, 10, 3, 1, '#855a2e');
    px(ctx, 7, 14, 3, 1, '#855a2e');
    px(ctx, 1, 6, 6, 3, '#3c9e47');
    px(ctx, 9, 6, 6, 3, '#3c9e47');
    px(ctx, 3, 3, 10, 3, '#52bd56');
    px(ctx, 5, 2, 6, 2, '#73d46e');
    px(ctx, 6, 7, 2, 2, '#694222'); // coconut
    props[PropType.PALM_TREE] = c;
  }

  // Rock
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 2, 11, 12, 4, 'rgba(0,0,0,0.28)');
    px(ctx, 3, 6, 10, 7, '#6b7080');
    px(ctx, 2, 8, 12, 4, '#7d8394');
    px(ctx, 4, 5, 8, 3, '#9ba2b5');
    px(ctx, 5, 6, 3, 2, '#c5ccde');
    props[PropType.ROCK] = c;
  }

  // Iron ore
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 2, 11, 12, 4, 'rgba(0,0,0,0.28)');
    px(ctx, 2, 5, 12, 8, '#545a6b');
    px(ctx, 4, 4, 8, 3, '#72798f');
    px(ctx, 4, 7, 3, 3, '#74a9d8');
    px(ctx, 5, 7, 1, 1, '#cfe9ff');
    px(ctx, 9, 5, 3, 2, '#74a9d8');
    px(ctx, 9, 9, 2, 2, '#99c9f0');
    props[PropType.IRON_ORE] = c;
  }

  // Crystal ore
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 2, 11, 12, 4, 'rgba(0,0,0,0.28)');
    px(ctx, 2, 8, 12, 5, '#4c5163');
    px(ctx, 4, 4, 4, 7, '#27b8b8');
    px(ctx, 5, 2, 2, 6, '#70f5f5');
    px(ctx, 9, 5, 3, 6, '#27b8b8');
    px(ctx, 10, 3, 1, 4, '#d1ffff');
    px(ctx, 6, 7, 2, 3, '#fff6bd');
    props[PropType.CRYSTAL_ORE] = c;
  }

  // Berry bush
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 2, 11, 12, 4, 'rgba(0,0,0,0.24)');
    px(ctx, 2, 5, 12, 8, '#2d7536');
    px(ctx, 3, 4, 10, 6, '#439c44');
    px(ctx, 5, 5, 2, 2, '#d93d54');
    px(ctx, 10, 7, 2, 2, '#d93d54');
    px(ctx, 7, 9, 2, 2, '#d93d54');
    px(ctx, 5, 5, 1, 1, '#ffa8b5');
    props[PropType.BERRY_BUSH] = c;
  }

  // Moonberry bush
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 2, 11, 12, 4, 'rgba(0,0,0,0.24)');
    px(ctx, 2, 5, 12, 8, '#264f4d');
    px(ctx, 3, 4, 10, 6, '#36756f');
    px(ctx, 4, 6, 2, 2, '#a864ff');
    px(ctx, 10, 5, 2, 2, '#a864ff');
    px(ctx, 7, 9, 2, 2, '#c89cff');
    px(ctx, 4, 6, 1, 1, '#f3e5ff');
    px(ctx, 10, 5, 1, 1, '#f3e5ff');
    props[PropType.MOONBERRY_BUSH] = c;
  }

  // Cactus
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 5, 12, 6, 3, 'rgba(0,0,0,0.22)');
    px(ctx, 6, 2, 4, 12, '#3d994e');
    px(ctx, 7, 3, 1, 10, '#62c46c');
    px(ctx, 3, 6, 3, 2, '#3d994e');
    px(ctx, 3, 4, 2, 3, '#3d994e');
    px(ctx, 10, 8, 3, 2, '#3d994e');
    px(ctx, 11, 5, 2, 4, '#3d994e');
    px(ctx, 7, 1, 2, 1, '#f56e9b'); // tiny cactus flower
    props[PropType.CACTUS] = c;
  }

  // Mushroom
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 5, 12, 6, 2, 'rgba(0,0,0,0.22)');
    px(ctx, 6, 9, 4, 4, '#f0dec2');
    px(ctx, 3, 5, 10, 4, '#cf6a2d');
    px(ctx, 4, 4, 8, 2, '#e38042');
    px(ctx, 5, 6, 2, 2, '#fff1d9');
    px(ctx, 10, 5, 1, 1, '#fff1d9');
    props[PropType.MUSHROOM] = c;
  }

  // Campfire
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 2, 10, 12, 5, 'rgba(0,0,0,0.32)');
    px(ctx, 3, 10, 10, 2, '#734220');
    px(ctx, 4, 8, 8, 2, '#8c5328');
    px(ctx, 4, 5, 8, 5, '#eb5b26');
    px(ctx, 5, 3, 6, 6, '#ff9c29');
    px(ctx, 6, 5, 4, 4, '#fff08a');
    px(ctx, 2, 11, 2, 2, '#848b9c');
    px(ctx, 12, 11, 2, 2, '#848b9c');
    px(ctx, 6, 13, 4, 2, '#6d7382');
    props[PropType.CAMPFIRE] = c;
  }

  // Torch
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 6, 12, 4, 3, 'rgba(0,0,0,0.28)');
    px(ctx, 7, 6, 2, 8, '#7a4b26');
    px(ctx, 6, 3, 4, 4, '#ff7d26');
    px(ctx, 7, 2, 2, 3, '#ffdf5e');
    px(ctx, 7, 4, 2, 1, '#fff8c9');
    props[PropType.TORCH] = c;
  }

  // Workbench
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 1, 12, 14, 3, 'rgba(0,0,0,0.32)');
    px(ctx, 1, 5, 14, 4, '#b8763e');
    px(ctx, 2, 4, 12, 2, '#d49557');
    px(ctx, 2, 9, 3, 5, '#7a4b24');
    px(ctx, 11, 9, 3, 5, '#7a4b24');
    px(ctx, 4, 9, 8, 2, '#5e3819');
    // tiny hammer & saw on top
    px(ctx, 4, 5, 4, 2, '#9fa8ba');
    px(ctx, 10, 5, 3, 1, '#e8e2d3');
    props[PropType.WORKBENCH] = c;
  }

  // Wood Barricade
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 0, 12, 16, 3, 'rgba(0,0,0,0.3)');
    px(ctx, 1, 2, 4, 12, '#8c552b');
    px(ctx, 6, 1, 4, 13, '#9e6233');
    px(ctx, 11, 2, 4, 12, '#8c552b');
    px(ctx, 0, 5, 16, 2, '#693c1c');
    px(ctx, 0, 10, 16, 2, '#693c1c');
    props[PropType.BARRICADE] = c;
  }

  // Chest (closed)
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 1, 12, 14, 3, 'rgba(0,0,0,0.3)');
    px(ctx, 2, 4, 12, 10, '#8f5221');
    px(ctx, 2, 4, 12, 4, '#b56d2d');
    px(ctx, 2, 7, 12, 2, '#f2c138');
    px(ctx, 6, 7, 4, 4, '#f2c138');
    px(ctx, 7, 8, 2, 2, '#3b2410');
    props[PropType.CHEST] = c;
  }

  // Chest (open)
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 1, 12, 14, 3, 'rgba(0,0,0,0.3)');
    px(ctx, 2, 2, 12, 4, '#6b3b16');
    px(ctx, 2, 6, 12, 8, '#8f5221');
    px(ctx, 3, 6, 10, 3, '#2b180b');
    px(ctx, 2, 9, 12, 1, '#c99c2a');
    props[PropType.OPEN_CHEST] = c;
  }

  // Signpost
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 5, 12, 6, 3, 'rgba(0,0,0,0.24)');
    px(ctx, 7, 8, 2, 6, '#704422');
    px(ctx, 2, 3, 12, 6, '#a8703c');
    px(ctx, 3, 4, 10, 4, '#c78c52');
    px(ctx, 4, 5, 8, 1, '#5e391b');
    px(ctx, 4, 7, 6, 1, '#5e391b');
    props[PropType.SIGNPOST] = c;
  }

  // Cracked wall (secret!)
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 0, 0, 16, 16, '#505366');
    px(ctx, 0, 0, 16, 4, '#6d728a');
    px(ctx, 0, 4, 16, 1, '#393b4a');
    px(ctx, 7, 2, 2, 4, '#1b1c24');
    px(ctx, 6, 6, 2, 4, '#1b1c24');
    px(ctx, 8, 8, 3, 2, '#1b1c24');
    px(ctx, 5, 10, 2, 4, '#1b1c24');
    px(ctx, 7, 7, 1, 1, '#ffd45e'); // subtle secret glint inside crack
    props[PropType.CRACKED_WALL] = c;
  }

  // Runestone
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 2, 12, 12, 3, 'rgba(0,0,0,0.3)');
    px(ctx, 3, 3, 10, 11, '#5e657a');
    px(ctx, 4, 2, 8, 11, '#798199');
    px(ctx, 6, 5, 4, 1, '#61e6e6');
    px(ctx, 7, 6, 2, 4, '#61e6e6');
    px(ctx, 5, 8, 6, 1, '#61e6e6');
    props[PropType.RUNESTONE] = c;
  }

  // Wishing well
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 1, 12, 14, 4, 'rgba(0,0,0,0.3)');
    px(ctx, 2, 7, 12, 7, '#757d8f');
    px(ctx, 3, 8, 10, 3, '#2d82c4');
    px(ctx, 4, 9, 4, 1, '#8fd1ff');
    px(ctx, 2, 2, 2, 6, '#7a4b26');
    px(ctx, 12, 2, 2, 6, '#7a4b26');
    px(ctx, 1, 0, 14, 3, '#a64137');
    px(ctx, 3, 0, 10, 1, '#cf594c');
    props[PropType.WISHING_WELL] = c;
  }

  // Brazier off / on
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 3, 12, 10, 3, 'rgba(0,0,0,0.3)');
    px(ctx, 4, 7, 8, 6, '#505566');
    px(ctx, 3, 5, 10, 3, '#6c7285');
    px(ctx, 5, 5, 6, 2, '#2d2d36');
    props[PropType.BRAZIER_OFF] = c;

    const [c2, ctx2] = makeCanvas();
    ctx2.drawImage(c, 0, 0);
    px(ctx2, 4, 2, 8, 4, '#ff7d26');
    px(ctx2, 5, 1, 6, 4, '#ffd94f');
    px(ctx2, 6, 3, 4, 2, '#fff9d1');
    props[PropType.BRAZIER_ON] = c2;
  }

  // Village House Wall / Roof / Door
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 0, 0, 16, 16, '#ded3b8');
    px(ctx, 0, 0, 16, 2, '#80522b');
    px(ctx, 0, 14, 16, 2, '#694121');
    px(ctx, 0, 0, 2, 16, '#80522b');
    px(ctx, 14, 0, 2, 16, '#80522b');
    px(ctx, 5, 5, 6, 6, '#46749e');
    px(ctx, 7, 5, 2, 6, '#80522b');
    px(ctx, 5, 7, 6, 2, '#80522b');
    props[PropType.HOUSE_WALL] = c;

    const [r, rctx] = makeCanvas();
    px(rctx, 0, 0, 16, 16, '#b5453a');
    for (let y = 0; y < 16; y += 4) {
      px(rctx, 0, y + 3, 16, 1, '#822b23');
      px(rctx, (y % 8 === 0 ? 2 : 6), y, 4, 2, '#cf594c');
    }
    props[PropType.HOUSE_ROOF] = r;

    const [d, dctx] = makeCanvas();
    px(dctx, 0, 0, 16, 16, '#ded3b8');
    px(dctx, 3, 3, 10, 13, '#6b3e1d');
    px(dctx, 4, 4, 8, 12, '#8c5328');
    px(dctx, 10, 9, 2, 2, '#f2c138');
    props[PropType.HOUSE_DOOR] = d;
  }

  // Fence
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 0, 6, 16, 2, '#a36b39');
    px(ctx, 0, 11, 16, 2, '#8c582b');
    px(ctx, 2, 4, 3, 11, '#b87d46');
    px(ctx, 11, 4, 3, 11, '#b87d46');
    props[PropType.FENCE] = c;
  }

  // Lantern post
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 5, 13, 6, 3, 'rgba(0,0,0,0.28)');
    px(ctx, 7, 3, 2, 12, '#4f5463');
    px(ctx, 5, 2, 6, 2, '#3a3e4a');
    px(ctx, 5, 4, 6, 4, '#ffd257');
    px(ctx, 6, 5, 4, 2, '#fff8c4');
    px(ctx, 5, 8, 6, 1, '#3a3e4a');
    props[PropType.LANTERN_POST] = c;
  }

  // Village Shrine (Dawn Forge)
  {
    const [c, ctx] = makeCanvas(16, 24);
    px(ctx, 1, 19, 14, 4, 'rgba(0,0,0,0.34)');
    px(ctx, 1, 16, 14, 5, '#7c8499');
    px(ctx, 3, 6, 10, 11, '#9ca4b8');
    px(ctx, 5, 2, 6, 5, '#ffd45e');
    px(ctx, 6, 3, 4, 3, '#fff9d6');
    px(ctx, 6, 9, 4, 5, '#4ee0d9');
    props[PropType.SHRINE] = c;
  }

  // Shadow Gate (Marsh boss altar)
  {
    const [c, ctx] = makeCanvas(16, 24);
    px(ctx, 1, 19, 14, 4, 'rgba(0,0,0,0.4)');
    px(ctx, 1, 3, 4, 18, '#3d2c4f');
    px(ctx, 11, 3, 4, 18, '#3d2c4f');
    px(ctx, 2, 1, 12, 4, '#4e3966');
    px(ctx, 5, 5, 6, 14, '#7d2bd4');
    px(ctx, 6, 7, 4, 10, '#cf80ff');
    props[PropType.SHADOW_GATE] = c;
  }

  // Tall grass
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 3, 8, 2, 6, '#398038');
    px(ctx, 6, 6, 2, 8, '#4ba346');
    px(ctx, 9, 9, 2, 5, '#398038');
    px(ctx, 11, 7, 2, 7, '#64c257');
    props[PropType.TALL_GRASS] = c;
  }

  // Flower pot
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 5, 9, 6, 5, '#b55636');
    px(ctx, 4, 8, 8, 2, '#cf6a46');
    px(ctx, 5, 4, 3, 4, '#4ca64a');
    px(ctx, 8, 5, 3, 3, '#4ca64a');
    px(ctx, 5, 3, 2, 2, '#ff6e91');
    px(ctx, 9, 4, 2, 2, '#ffd74f');
    props[PropType.FLOWER_POT] = c;
  }

  // Stump
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 4, 10, 8, 4, 'rgba(0,0,0,0.24)');
    px(ctx, 5, 8, 6, 5, '#6e4524');
    px(ctx, 5, 7, 6, 2, '#b88351');
    px(ctx, 7, 7, 2, 1, '#8c5a30');
    props[PropType.STUMP] = c;
  }

  // Gold sparkle floor (for secret cache)
  {
    const [c, ctx] = makeCanvas();
    px(ctx, 4, 6, 3, 3, '#ffd44f');
    px(ctx, 9, 9, 4, 3, '#e8b32c');
    px(ctx, 5, 7, 1, 1, '#fff9c4');
    props[PropType.CAVE_FLOOR_GOLD] = c;
  }

  // Desert ruin pillar
  {
    const [c, ctx] = makeCanvas(16, 22);
    px(ctx, 2, 17, 12, 4, 'rgba(0,0,0,0.26)');
    px(ctx, 3, 15, 10, 4, '#b89863');
    px(ctx, 4, 4, 8, 12, '#cfaf76');
    px(ctx, 5, 5, 2, 10, '#e8cfa0');
    px(ctx, 3, 2, 10, 3, '#b89863');
    props[PropType.SAND_RUIN_PILLAR] = c;
  }

  return props;
}

function buildItemIcons(): Record<ItemId, HTMLCanvasElement> {
  const icons: Record<ItemId, HTMLCanvasElement> = {} as Record<ItemId, HTMLCanvasElement>;
  (Object.keys(ITEMS) as ItemId[]).forEach((id) => {
    const def = ITEMS[id];
    const [c, ctx] = makeCanvas(12, 12);
    const col = def.color;
    const acc = def.accent;

    if (id.includes('sword') || id === 'dawn_blade') {
      px(ctx, 8, 1, 2, 2, acc);
      px(ctx, 6, 3, 3, 3, col);
      px(ctx, 4, 5, 3, 3, col);
      px(ctx, 2, 6, 5, 2, '#f2c138');
      px(ctx, 1, 9, 3, 2, '#7a4b24');
    } else if (id.includes('pick')) {
      px(ctx, 2, 2, 7, 2, col);
      px(ctx, 7, 3, 2, 3, acc);
      px(ctx, 2, 3, 2, 2, acc);
      px(ctx, 5, 4, 2, 7, '#8a552a');
    } else if (id.includes('axe')) {
      px(ctx, 5, 2, 5, 5, col);
      px(ctx, 8, 3, 2, 3, acc);
      px(ctx, 4, 3, 2, 8, '#8a552a');
    } else if (id === 'wood') {
      px(ctx, 2, 4, 8, 5, col);
      px(ctx, 1, 5, 2, 3, acc);
      px(ctx, 4, 5, 5, 1, acc);
    } else if (id === 'stone' || id === 'iron') {
      px(ctx, 2, 4, 8, 6, col);
      px(ctx, 3, 3, 6, 2, acc);
      px(ctx, 4, 5, 2, 2, acc);
    } else if (id === 'crystal' || id === 'relic_shard' || id === 'heart_crystal') {
      px(ctx, 5, 1, 2, 10, col);
      px(ctx, 3, 3, 6, 6, col);
      px(ctx, 4, 3, 2, 4, acc);
    } else if (id === 'torch') {
      px(ctx, 5, 5, 2, 6, '#7a4b24');
      px(ctx, 4, 2, 4, 4, col);
      px(ctx, 5, 1, 2, 3, acc);
    } else if (id === 'campfire') {
      px(ctx, 2, 8, 8, 3, '#7a4b24');
      px(ctx, 3, 4, 6, 5, col);
      px(ctx, 4, 2, 4, 5, acc);
    } else if (id === 'workbench') {
      px(ctx, 1, 3, 10, 3, acc);
      px(ctx, 2, 6, 2, 5, col);
      px(ctx, 8, 6, 2, 5, col);
    } else if (id === 'barricade') {
      px(ctx, 1, 2, 3, 9, col);
      px(ctx, 5, 1, 3, 10, acc);
      px(ctx, 9, 2, 2, 9, col);
    } else if (id.includes('lantern')) {
      px(ctx, 4, 1, 4, 2, '#5c6070');
      px(ctx, 3, 3, 6, 6, col);
      px(ctx, 4, 4, 4, 4, acc);
      px(ctx, 4, 9, 4, 2, '#5c6070');
    } else if (id === 'coin') {
      px(ctx, 3, 2, 6, 8, col);
      px(ctx, 2, 3, 8, 6, col);
      px(ctx, 4, 3, 2, 4, acc);
    } else if (id === 'berry' || id === 'moonberry') {
      px(ctx, 3, 4, 6, 6, col);
      px(ctx, 4, 5, 2, 2, acc);
      px(ctx, 5, 2, 3, 2, '#4ba346');
    } else if (id === 'healing_brew' || id === 'golden_stew') {
      px(ctx, 4, 1, 4, 3, '#d6ceb8');
      px(ctx, 2, 4, 8, 7, col);
      px(ctx, 4, 5, 2, 3, acc);
    } else if (id.includes('armor')) {
      px(ctx, 2, 2, 8, 5, col);
      px(ctx, 3, 7, 6, 3, col);
      px(ctx, 4, 10, 4, 1, col);
      px(ctx, 4, 3, 4, 3, acc);
    } else if (id === 'relic_compass') {
      px(ctx, 2, 2, 8, 8, col);
      px(ctx, 3, 3, 6, 6, '#232030');
      px(ctx, 5, 3, 2, 3, '#ff4d6d');
      px(ctx, 5, 6, 2, 3, acc);
    } else if (id === 'bone') {
      px(ctx, 2, 5, 8, 2, col);
      px(ctx, 1, 4, 2, 4, col);
      px(ctx, 9, 4, 2, 4, col);
    } else if (id === 'gel' || id === 'shadow_essence') {
      px(ctx, 3, 4, 6, 6, col);
      px(ctx, 4, 2, 4, 2, col);
      px(ctx, 4, 5, 2, 2, acc);
    } else {
      // default neat icon
      px(ctx, 3, 3, 6, 6, col);
      px(ctx, 4, 4, 3, 2, acc);
    }
    icons[id] = c;
  });
  return icons;
}

function buildPlayerFrames(dir: 'down' | 'up' | 'side'): HTMLCanvasElement[] {
  const frames: HTMLCanvasElement[] = [];
  for (let f = 0; f < 3; f++) {
    const [c, ctx] = makeCanvas(16, 18);
    // crisp dark drop shadow
    px(ctx, 3, 15, 10, 2, 'rgba(0,0,0,0.45)');
    const bob = f === 0 ? 0 : -1;
    const legShift = f === 1 ? -1 : f === 2 ? 1 : 0;

    // subtle dark rim silhouette behind torso & head for vibrant pop
    px(ctx, 3, 2 + bob, 10, 12, '#13111c');

    // boots
    px(ctx, 5, 13 + (f === 1 ? -1 : 0), 2, 3, '#4f3322');
    px(ctx, 9, 13 + (f === 2 ? -1 : 0), 2, 3, '#4f3322');

    // tunic (high-contrast vibrant emerald adventurer tunic)
    px(ctx, 4, 8 + bob, 8, 6, '#28b864');
    px(ctx, 5, 9 + bob, 6, 3, '#57e387');
    px(ctx, 4, 12 + bob, 8, 1, '#7a4b26'); // belt
    px(ctx, 7, 12 + bob, 2, 1, '#ffe052'); // bright gold buckle

    // arms
    px(ctx, 3, 9 + bob + (legShift > 0 ? 0 : 1), 1, 3, '#f7cfa6');
    px(ctx, 12, 9 + bob + (legShift < 0 ? 0 : 1), 1, 3, '#f7cfa6');

    // head
    px(ctx, 4, 3 + bob, 8, 5, '#f2c79d');
    // hair / hood
    px(ctx, 3, 1 + bob, 10, 3, '#2d7d4d');
    px(ctx, 4, 0 + bob, 8, 2, '#3ea364');
    px(ctx, 3, 3 + bob, 1, 3, '#6e4524');
    px(ctx, 12, 3 + bob, 1, 3, '#6e4524');

    if (dir === 'down') {
      px(ctx, 5, 5 + bob, 2, 2, '#1d1b26');
      px(ctx, 9, 5 + bob, 2, 2, '#1d1b26');
      px(ctx, 5, 5 + bob, 1, 1, '#ffffff');
      px(ctx, 9, 5 + bob, 1, 1, '#ffffff');
    } else if (dir === 'up') {
      px(ctx, 4, 3 + bob, 8, 4, '#6e4524');
      px(ctx, 4, 1 + bob, 8, 3, '#2d7d4d');
      px(ctx, 6, 9 + bob, 4, 4, '#b8763a'); // backpack
    } else {
      px(ctx, 9, 5 + bob, 2, 2, '#1d1b26');
      px(ctx, 9, 5 + bob, 1, 1, '#ffffff');
      px(ctx, 4, 3 + bob, 4, 4, '#6e4524');
      px(ctx, 2, 9 + bob, 2, 4, '#b8763a'); // pack on back
    }

    frames.push(c);
  }
  return frames;
}

function buildLightStamp(): HTMLCanvasElement {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.62)');
  grad.addColorStop(0.82, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function buildColorGlowStamp(inner: string, mid: string, outer: string): HTMLCanvasElement {
  const size = 96;
  const [c, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(0.7, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function getAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = {
    tiles: buildTiles(),
    props: buildProps(),
    items: buildItemIcons(),
    playerDown: buildPlayerFrames('down'),
    playerUp: buildPlayerFrames('up'),
    playerSide: buildPlayerFrames('side'),
    lightStamp: buildLightStamp(),
    glowWarm: buildColorGlowStamp('rgba(255, 226, 140, 0.72)', 'rgba(255, 138, 43, 0.36)', 'rgba(214, 72, 24, 0.09)'),
    glowCyan: buildColorGlowStamp('rgba(190, 255, 255, 0.78)', 'rgba(56, 224, 232, 0.38)', 'rgba(24, 120, 196, 0.1)'),
    glowViolet: buildColorGlowStamp('rgba(240, 196, 255, 0.76)', 'rgba(170, 74, 255, 0.38)', 'rgba(92, 26, 168, 0.1)'),
    glowGold: buildColorGlowStamp('rgba(255, 248, 184, 0.78)', 'rgba(255, 196, 56, 0.36)', 'rgba(196, 118, 22, 0.08)'),
    glowEmerald: buildColorGlowStamp('rgba(200, 255, 214, 0.68)', 'rgba(64, 230, 128, 0.3)', 'rgba(22, 130, 74, 0.08)'),
  };
  return cachedAtlas;
}
