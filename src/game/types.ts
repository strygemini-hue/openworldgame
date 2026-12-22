export type GameMode = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export const WORLD_SIZE = 140; // 140x140 tiles = 19,600 explorable tiles
export const TILE_SIZE = 16;

export enum Biome {
  VILLAGE = 0,
  FOREST = 1,
  DESERT = 2,
  HIGHLANDS = 3,
  MARSH = 4,
}

export enum TileType {
  GRASS = 0,
  DARK_GRASS = 1,
  PATH = 2,
  WATER = 3,
  DEEP_WATER = 4,
  SAND = 5,
  SNOW = 6,
  STONE_FLOOR = 7,
  MARSH_GROUND = 8,
  BRIDGE = 9,
  CLIFF = 10,
  FLOWER_GRASS = 11,
  RUIN_FLOOR = 12,
  MARSH_WATER = 13,
  OASIS_WATER = 14,
}

export enum PropType {
  NONE = 0,
  OAK_TREE = 1,
  PINE_TREE = 2,
  DEAD_TREE = 3,
  PALM_TREE = 4,
  ROCK = 5,
  IRON_ORE = 6,
  CRYSTAL_ORE = 7,
  BERRY_BUSH = 8,
  MOONBERRY_BUSH = 9,
  CACTUS = 10,
  MUSHROOM = 11,
  CAMPFIRE = 12,
  TORCH = 13,
  WORKBENCH = 14,
  BARRICADE = 15,
  CHEST = 16,
  OPEN_CHEST = 17,
  SIGNPOST = 18,
  CRACKED_WALL = 19,
  HOLLOW_OAK = 20,
  RUNESTONE = 21,
  WISHING_WELL = 22,
  BRAZIER_OFF = 23,
  BRAZIER_ON = 24,
  HOUSE_WALL = 25,
  HOUSE_ROOF = 26,
  HOUSE_DOOR = 27,
  FENCE = 28,
  LANTERN_POST = 29,
  SHRINE = 30,
  SHADOW_GATE = 31,
  TALL_GRASS = 32,
  FLOWER_POT = 33,
  STUMP = 34,
  CAVE_FLOOR_GOLD = 35,
  SAND_RUIN_PILLAR = 36,
}

export type ItemId =
  | 'wood'
  | 'stone'
  | 'iron'
  | 'crystal'
  | 'berry'
  | 'moonberry'
  | 'mushroom'
  | 'meat'
  | 'cooked_meat'
  | 'gel'
  | 'fang'
  | 'bone'
  | 'shadow_essence'
  | 'coin'
  | 'relic_shard'
  | 'wood_sword'
  | 'stone_sword'
  | 'iron_sword'
  | 'dawn_blade'
  | 'stone_axe'
  | 'stone_pick'
  | 'iron_pick'
  | 'torch'
  | 'campfire'
  | 'workbench'
  | 'barricade'
  | 'stone_lantern'
  | 'star_lantern'
  | 'healing_brew'
  | 'golden_stew'
  | 'wood_armor'
  | 'iron_armor'
  | 'relic_compass'
  | 'heart_crystal';

export type ItemCategory = 'resource' | 'weapon' | 'tool' | 'placeable' | 'food' | 'armor' | 'special';

export interface ItemDef {
  id: ItemId;
  name: string;
  category: ItemCategory;
  color: string;
  accent: string;
  damage?: number;
  minePower?: number;
  chopPower?: number;
  heal?: number;
  hunger?: number;
  defense?: number;
  placeProp?: PropType;
  lightRadius?: number;
  desc: string;
  sellValue?: number;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  wood: { id: 'wood', name: 'Wood', category: 'resource', color: '#9a6134', accent: '#c78a52', desc: 'Sturdy timber from trees.' },
  stone: { id: 'stone', name: 'Stone', category: 'resource', color: '#7f8491', accent: '#b7bdc9', desc: 'Solid rock for tools & walls.' },
  iron: { id: 'iron', name: 'Iron Ore', category: 'resource', color: '#5c7fa3', accent: '#9bc4e8', desc: 'Forged metal from Frostpeak.' },
  crystal: { id: 'crystal', name: 'Sun Crystal', category: 'resource', color: '#45d6d6', accent: '#c7ffff', desc: 'Rare glowing highland shard.' },
  berry: { id: 'berry', name: 'Berry', category: 'food', color: '#d93d54', accent: '#ff96a5', heal: 8, hunger: 16, desc: 'Sweet wild berries. Eat for energy.' },
  moonberry: { id: 'moonberry', name: 'Moonberry', category: 'food', color: '#9c5cff', accent: '#e0c7ff', heal: 14, hunger: 20, desc: 'Glows in the dark! Forest & marsh.' },
  mushroom: { id: 'mushroom', name: 'Shroom', category: 'food', color: '#d67e3a', accent: '#f5dec2', heal: 6, hunger: 14, desc: 'Earthy cap found in shaded woods.' },
  meat: { id: 'meat', name: 'Raw Meat', category: 'food', color: '#b53f49', accent: '#f0bcc0', heal: 6, hunger: 18, desc: 'Cook near a campfire for big heals.' },
  cooked_meat: { id: 'cooked_meat', name: 'Roast Meat', category: 'food', color: '#b85c27', accent: '#f2ba77', heal: 30, hunger: 45, desc: 'Hearty campfire meal.' },
  gel: { id: 'gel', name: 'Slime Gel', category: 'resource', color: '#4bd46f', accent: '#b5ffbf', desc: 'Sticky drop from night slimes.' },
  fang: { id: 'fang', name: 'Bat Fang', category: 'resource', color: '#e6e1f0', accent: '#9d93b0', desc: 'Sharp fang from dusk bats.' },
  bone: { id: 'bone', name: 'Bone', category: 'resource', color: '#ebe4d1', accent: '#b8af98', desc: 'Old bone dropped by skeletons.' },
  shadow_essence: { id: 'shadow_essence', name: 'Shadow Dust', category: 'resource', color: '#7a3ec9', accent: '#df9cff', desc: 'Concentrated night magic.' },
  coin: { id: 'coin', name: 'Gold Coin', category: 'special', color: '#f2c138', accent: '#fff4a3', desc: 'Shiny currency for wishes & gear.' },
  relic_shard: { id: 'relic_shard', name: 'Relic Shard', category: 'special', color: '#ffb338', accent: '#fff5b8', desc: 'Ancient fragment of the Dawn.' },
  wood_sword: { id: 'wood_sword', name: 'Wood Sword', category: 'weapon', color: '#b0743f', accent: '#e0aa6d', damage: 14, chopPower: 1, desc: 'Light blade for early nights.' },
  stone_sword: { id: 'stone_sword', name: 'Stone Sword', category: 'weapon', color: '#8f96a6', accent: '#d6dce8', damage: 22, chopPower: 1, desc: 'Reliable edge against monsters.' },
  iron_sword: { id: 'iron_sword', name: 'Iron Blade', category: 'weapon', color: '#6ea3d4', accent: '#d6eeff', damage: 34, chopPower: 2, desc: 'Keen forged steel sword.' },
  dawn_blade: { id: 'dawn_blade', name: 'Dawn Blade', category: 'weapon', color: '#ffb82e', accent: '#fff9c4', damage: 60, chopPower: 3, minePower: 3, lightRadius: 80, desc: 'Bane of the Night! Lights the dark.' },
  stone_axe: { id: 'stone_axe', name: 'Stone Axe', category: 'tool', color: '#8a919e', accent: '#b87640', damage: 15, chopPower: 3, desc: 'Fells trees fast.' },
  stone_pick: { id: 'stone_pick', name: 'Stone Pick', category: 'tool', color: '#8b93a3', accent: '#c9d0de', damage: 12, minePower: 2, desc: 'Mines iron & breaks cracked walls.' },
  iron_pick: { id: 'iron_pick', name: 'Iron Pick', category: 'tool', color: '#6999c9', accent: '#cfe9ff', damage: 18, minePower: 4, desc: 'Shatters Sun Crystal veins.' },
  torch: { id: 'torch', name: 'Torch', category: 'placeable', color: '#ff9633', accent: '#fff08a', placeProp: PropType.TORCH, lightRadius: 96, desc: 'Place to push back night monsters.' },
  campfire: { id: 'campfire', name: 'Campfire', category: 'placeable', color: '#ff6c29', accent: '#ffe169', placeProp: PropType.CAMPFIRE, lightRadius: 132, desc: 'Warms, heals, cooks & skips night.' },
  workbench: { id: 'workbench', name: 'Workbench', category: 'placeable', color: '#9c6230', accent: '#deb17c', placeProp: PropType.WORKBENCH, desc: 'Unlocks advanced tool recipes.' },
  barricade: { id: 'barricade', name: 'Wood Wall', category: 'placeable', color: '#8a582e', accent: '#bf854e', placeProp: PropType.BARRICADE, desc: 'Blocks hostile monsters.' },
  stone_lantern: { id: 'stone_lantern', name: 'Lantern', category: 'placeable', color: '#ffcb52', accent: '#fff6cc', placeProp: PropType.LANTERN_POST, lightRadius: 145, desc: 'Bright permanent beacon.' },
  star_lantern: { id: 'star_lantern', name: 'Star Lantern', category: 'special', color: '#61e6e6', accent: '#fff4a8', lightRadius: 135, desc: 'Passive glow + pings secrets nearby!' },
  healing_brew: { id: 'healing_brew', name: 'Heal Brew', category: 'food', color: '#e84873', accent: '#ffc2d4', heal: 60, hunger: 25, desc: 'Strong herbal tonic.' },
  golden_stew: { id: 'golden_stew', name: 'Gold Stew', category: 'food', color: '#f2b738', accent: '#fff2b0', heal: 100, hunger: 100, desc: 'Full HP & Hunger restoration.' },
  wood_armor: { id: 'wood_armor', name: 'Wood Shield', category: 'armor', color: '#a8703d', accent: '#d9a468', defense: 3, desc: 'Reduces monster damage by 3.' },
  iron_armor: { id: 'iron_armor', name: 'Iron Mail', category: 'armor', color: '#6e9ac7', accent: '#d4ecff', defense: 7, desc: 'Reduces monster damage by 7.' },
  relic_compass: { id: 'relic_compass', name: 'Relic Compass', category: 'special', color: '#f2be35', accent: '#4ce0d2', desc: 'Shows secret & shard direction.' },
  heart_crystal: { id: 'heart_crystal', name: 'Heart Gem', category: 'special', color: '#ff4778', accent: '#ffd6e0', desc: 'Permanently boosts Max HP +20.' },
};

export interface Recipe {
  id: string;
  result: ItemId;
  count: number;
  ingredients: Partial<Record<ItemId, number>>;
  station: 'hand' | 'workbench' | 'campfire';
  category: 'survival' | 'tools' | 'gear' | 'food' | 'legendary';
  /** If true, hidden until player discovers at least one key ingredient or completes a quest */
  discoverWith?: ItemId[];
}

export const RECIPES: Recipe[] = [
  { id: 'r_torch', result: 'torch', count: 3, ingredients: { wood: 2, gel: 1 }, station: 'hand', category: 'survival' },
  { id: 'r_torch_simple', result: 'torch', count: 2, ingredients: { wood: 2, stone: 1 }, station: 'hand', category: 'survival' },
  { id: 'r_campfire', result: 'campfire', count: 1, ingredients: { wood: 4, stone: 3 }, station: 'hand', category: 'survival' },
  { id: 'r_workbench', result: 'workbench', count: 1, ingredients: { wood: 6 }, station: 'hand', category: 'survival' },
  { id: 'r_barricade', result: 'barricade', count: 2, ingredients: { wood: 3 }, station: 'hand', category: 'survival' },
  { id: 'r_wood_sword', result: 'wood_sword', count: 1, ingredients: { wood: 4 }, station: 'hand', category: 'tools' },
  { id: 'r_stone_axe', result: 'stone_axe', count: 1, ingredients: { wood: 3, stone: 3 }, station: 'hand', category: 'tools' },
  { id: 'r_stone_pick', result: 'stone_pick', count: 1, ingredients: { wood: 3, stone: 4 }, station: 'hand', category: 'tools' },
  { id: 'r_stone_sword', result: 'stone_sword', count: 1, ingredients: { wood: 2, stone: 5 }, station: 'workbench', category: 'tools' },
  { id: 'r_wood_armor', result: 'wood_armor', count: 1, ingredients: { wood: 7, gel: 2 }, station: 'workbench', category: 'gear', discoverWith: ['wood', 'gel'] },
  { id: 'r_cooked_meat', result: 'cooked_meat', count: 1, ingredients: { meat: 1, wood: 1 }, station: 'campfire', category: 'food', discoverWith: ['meat'] },
  { id: 'r_healing_brew', result: 'healing_brew', count: 1, ingredients: { moonberry: 2, berry: 2 }, station: 'hand', category: 'food', discoverWith: ['moonberry', 'berry'] },
  { id: 'r_golden_stew', result: 'golden_stew', count: 1, ingredients: { mushroom: 2, berry: 2, moonberry: 1 }, station: 'campfire', category: 'food', discoverWith: ['mushroom', 'moonberry'] },
  { id: 'r_stone_lantern', result: 'stone_lantern', count: 1, ingredients: { stone: 5, torch: 2, iron: 1 }, station: 'workbench', category: 'survival', discoverWith: ['iron'] },
  { id: 'r_iron_pick', result: 'iron_pick', count: 1, ingredients: { wood: 2, iron: 4 }, station: 'workbench', category: 'tools', discoverWith: ['iron'] },
  { id: 'r_iron_sword', result: 'iron_sword', count: 1, ingredients: { wood: 2, iron: 5, bone: 1 }, station: 'workbench', category: 'tools', discoverWith: ['iron'] },
  { id: 'r_iron_armor', result: 'iron_armor', count: 1, ingredients: { iron: 6, fang: 2 }, station: 'workbench', category: 'gear', discoverWith: ['iron', 'fang'] },
  { id: 'r_relic_compass', result: 'relic_compass', count: 1, ingredients: { iron: 3, crystal: 1, coin: 5 }, station: 'workbench', category: 'legendary', discoverWith: ['iron', 'crystal', 'coin'] },
  { id: 'r_star_lantern', result: 'star_lantern', count: 1, ingredients: { crystal: 2, iron: 2, shadow_essence: 1 }, station: 'workbench', category: 'legendary', discoverWith: ['crystal', 'shadow_essence'] },
  { id: 'r_dawn_blade', result: 'dawn_blade', count: 1, ingredients: { relic_shard: 3, iron: 4, crystal: 2 }, station: 'workbench', category: 'legendary', discoverWith: ['relic_shard', 'crystal'] },
];

export type QuestId = 'q_hearth' | 'q_tools' | 'q_harvest' | 'q_secrets' | 'q_dawn';

export interface QuestDef {
  id: QuestId;
  title: string;
  giver: string;
  summary: string;
  goalLabel: string;
  rewardText: string;
}

export const QUEST_DEFS: Record<QuestId, QuestDef> = {
  q_hearth: {
    id: 'q_hearth',
    title: 'First Hearthfire',
    giver: 'Elder Rowan',
    summary: 'Monsters stalk the dark after sunset. Craft a Campfire (4 Wood, 3 Stone) and place it anywhere!',
    goalLabel: 'Place a Campfire',
    rewardText: '+10 Gold · +4 Berries',
  },
  q_tools: {
    id: 'q_tools',
    title: 'Tools of Frostpeak',
    giver: 'Blacksmith Taro',
    summary: 'Craft a Stone Pickaxe and mine 4 Iron Ore from the snowy Frostpeak Highlands to the north-east.',
    goalLabel: 'Bring 4 Iron Ore',
    rewardText: '+18 Gold · +1 Sun Crystal',
  },
  q_harvest: {
    id: 'q_harvest',
    title: 'Midnight Harvest',
    giver: 'Herbalist Mira',
    summary: 'Moonberries glow violet at night in Whisperwood & the Marsh. Craft 1 Healing Brew for the road.',
    goalLabel: 'Craft a Healing Brew',
    rewardText: '+12 Gold · +1 Heart Gem',
  },
  q_secrets: {
    id: 'q_secrets',
    title: 'Hidden Echoes',
    giver: 'Elder Rowan',
    summary: 'Search for cracked walls, wishing wells, hollow oaks, and mirage chests across the realm.',
    goalLabel: 'Find 2 Hidden Secrets',
    rewardText: '+20 Gold · +1 Relic Compass',
  },
  q_dawn: {
    id: 'q_dawn',
    title: 'Bane of the Night',
    giver: 'Village Shrine',
    summary: 'Claim 3 Relic Shards (Desert Obelisk, Frostpeak Beacon & Obsidian Marsh Boss) and forge the Dawn Blade.',
    goalLabel: 'Forge the Dawn Blade',
    rewardText: 'Banish the Endless Night!',
  },
};

export interface SecretDef {
  id: string;
  name: string;
  hint: string;
  biome: Biome;
  tx: number;
  ty: number;
}

export interface NpcData {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  color: string;
  hairColor: string;
  hatColor?: string;
  questId?: QuestId;
}

export type EnemyKind = 'slime' | 'bat' | 'skeleton' | 'wraith' | 'warden';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  radius: number;
  hitTimer: number;
  attackCooldown: number;
  aiTimer: number;
  dirX: number;
  dirY: number;
  phase: number;
}

export interface Critter {
  id: number;
  kind: 'chicken' | 'bunny';
  x: number;
  y: number;
  vx: number;
  vy: number;
  timer: number;
  hop: number;
}

export interface Drop {
  id: number;
  item: ItemId;
  count: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bob: number;
  life: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  color: string;
  fromEnemy: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface DialoguePayload {
  speaker: string;
  role: string;
  color: string;
  hairColor: string;
  hatColor?: string;
  lines: string[];
  questAction?: {
    label: string;
    questId: QuestId;
    type: 'accept' | 'turnin';
  };
}

export interface ToastMessage {
  id: number;
  text: string;
  color: string;
  life: number;
}

export interface QuestState {
  status: 'locked' | 'available' | 'active' | 'ready' | 'done';
  progress: number;
  target: number;
}

export interface HudSnapshot {
  mode: GameMode;
  hp: number;
  maxHp: number;
  hunger: number;
  energy: number;
  day: number;
  timeOfDay: number; // 0..1 (0.0 dawn, 0.25 noon, 0.55 dusk, 0.65 night, 0.95 late night)
  isNight: boolean;
  biome: Biome;
  biomeName: string;
  coins: number;
  defense: number;
  hasStarLantern: boolean;
  hasRelicCompass: boolean;
  hasDawnBlade: boolean;
  inventory: Partial<Record<ItemId, number>>;
  hotbar: (ItemId | null)[];
  selectedSlot: number;
  nearWorkbench: boolean;
  nearCampfire: boolean;
  craftableCount: number;
  discoveredItems: ItemId[];
  quests: Record<QuestId, QuestState>;
  secretsFound: string[];
  secretsTotal: number;
  allSecrets: SecretDef[];
  relicShards: number;
  monstersDefeated: number;
  muted: boolean;
  musicOn: boolean;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossName: string;
  toast: ToastMessage | null;
  dialogue: DialoguePayload | null;
  hasSave: boolean;
  compassTarget: { angle: number; dist: number; label: string } | null;
  playerTx: number;
  playerTy: number;
  mainGoal: string;
  mainGoalSub: string;
  storyAct: number;
  dawnForged: boolean;
  wardenDefeated: boolean;
}

export const BIOME_NAMES: Record<Biome, string> = {
  [Biome.VILLAGE]: 'Sunmeadow Village',
  [Biome.FOREST]: 'Whisperwood Forest',
  [Biome.DESERT]: 'Amber Dunes',
  [Biome.HIGHLANDS]: 'Frostpeak Highlands',
  [Biome.MARSH]: 'Obsidian Marsh',
};

export const HOTBAR_SIZE = 6;
