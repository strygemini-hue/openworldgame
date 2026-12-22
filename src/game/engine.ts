import { sound } from './audio';
import { getAtlas, SpriteAtlas } from './sprites';
import {
  Biome,
  BIOME_NAMES,
  Critter,
  DialoguePayload,
  Drop,
  Enemy,
  EnemyKind,
  FloatingText,
  GameMode,
  HOTBAR_SIZE,
  HudSnapshot,
  ItemId,
  ITEMS,
  NpcData,
  Particle,
  Projectile,
  PropType,
  QUEST_DEFS,
  QuestId,
  QuestState,
  Recipe,
  RECIPES,
  TileType,
  TILE_SIZE,
  ToastMessage,
  WORLD_SIZE,
} from './types';
import { GeneratedWorld, generateWorld, idx, isSolidProp, isSolidTile } from './world';

const SAVE_KEY = 'pixeldale_save_v1';
const DAY_LENGTH_SEC = 210; // 3.5 minutes per full day-night cycle

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;
  private onSnapshot: (snap: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private accumSnap = 0;
  private saveTimer = 0;
  private animTime = 0;
  private hitstop = 0;
  private shake = 0;

  // Virtual crisp 8-bit resolution (scaled cleanly onto Chromebook viewport)
  private vw = 426;
  private vh = 240;

  public mode: GameMode = 'TITLE_MENU';
  public world: GeneratedWorld;

  // Player state
  private px = 0;
  private py = 0;
  private pvx = 0;
  private pvy = 0;
  private facingX = 0;
  private facingY = 1;
  private hp = 100;
  private maxHp = 100;
  private hunger = 100;
  private energy = 100;
  private invulnTimer = 0;
  private swingTimer = 0;
  private swingCooldown = 0;
  private swingAngle = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private stepTimer = 0;
  private walkAnim = 0;

  // Progression
  private day = 1;
  private timeOfDay = 0.12; // start crisp bright morning!
  private wasNight = false;
  private wasDusk = false;
  private inventory: Partial<Record<ItemId, number>> = {};
  private hotbar: (ItemId | null)[] = new Array(HOTBAR_SIZE).fill(null);
  private selectedSlot = 0;
  private discoveredItems = new Set<ItemId>();
  private secretsFound = new Set<string>();
  private monstersDefeated = 0;
  private wellUsed = false;
  private wardenDefeated = false;
  private dawnForged = false;
  private quests: Record<QuestId, QuestState> = this.defaultQuests();

  // Dynamic entities
  private nextId = 1;
  private enemies: Enemy[] = [];
  private critters: Critter[] = [];
  private drops: Drop[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private fireflies: { x: number; y: number; p: number }[] = [];
  private spawnTimer = 0;
  private bossSpawned = false;
  private wardenRef: Enemy | null = null;

  // Camera
  private camX = 0;
  private camY = 0;

  // UI overlays
  private toast: ToastMessage | null = null;
  private toastId = 1;
  private dialogue: DialoguePayload | null = null;
  private modalOpen = false;
  private hasSave = false;

  // Input
  private keys = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  private mouseDown = false;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: () => void;

  // External action hooks for App
  public onOpenModal?: (kind: 'craft' | 'map' | 'quest' | 'pause') => void;

  constructor(canvas: HTMLCanvasElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.ctx.imageSmoothingEnabled = false;
    this.onSnapshot = onSnapshot;
    this.atlas = getAtlas();

    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 213;
    this.lightCanvas.height = 120;
    this.lightCtx = this.lightCanvas.getContext('2d')!;

    this.world = generateWorld(2026);
    this.hasSave = !!localStorage.getItem(SAVE_KEY);
    this.resetPlayerToSpawn();
    this.initAmbientArrays();
    this.spawnInitialCritters();

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundResize = this.resize.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerUp = () => {
      this.mouseDown = false;
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    canvas.addEventListener('pointermove', this.boundPointerMove);
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointerup', this.boundPointerUp);

    this.resize();
    this.emitSnapshot();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    this.canvas.removeEventListener('pointermove', this.boundPointerMove);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointerup', this.boundPointerUp);
  }

  private defaultQuests(): Record<QuestId, QuestState> {
    return {
      q_hearth: { status: 'available', progress: 0, target: 1 },
      q_tools: { status: 'available', progress: 0, target: 4 },
      q_harvest: { status: 'available', progress: 0, target: 1 },
      q_secrets: { status: 'available', progress: 0, target: 2 },
      q_dawn: { status: 'active', progress: 0, target: 3 },
    };
  }

  private initAmbientArrays() {
    this.fireflies = [];
    for (let i = 0; i < 24; i++) {
      this.fireflies.push({
        x: (Math.random() - 0.5) * 440,
        y: (Math.random() - 0.5) * 260,
        p: Math.random() * Math.PI * 2,
      });
    }
  }

  private spawnInitialCritters() {
    this.critters = [];
    const cx = this.world.spawnX;
    const cy = this.world.spawnY;
    for (let i = 0; i < 10; i++) {
      this.critters.push({
        id: this.nextId++,
        kind: i % 2 === 0 ? 'chicken' : 'bunny',
        x: cx + (Math.random() - 0.5) * 280,
        y: cy + (Math.random() - 0.5) * 220,
        vx: 0,
        vy: 0,
        timer: Math.random() * 2,
        hop: 0,
      });
    }
  }

  private resetPlayerToSpawn() {
    this.px = this.world.spawnX;
    this.py = this.world.spawnY;
    this.camX = this.px - this.vw / 2;
    this.camY = this.py - this.vh / 2;
    this.revealFog(this.px, this.py, 11);
  }

  public startNewGame() {
    sound.unlock();
    sound.playQuestComplete();
    this.world = generateWorld(2026);
    this.enemies = [];
    this.drops = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.hp = 100;
    this.maxHp = 100;
    this.hunger = 100;
    this.energy = 100;
    this.day = 1;
    this.timeOfDay = 0.12;
    this.wasNight = false;
    this.wasDusk = false;
    this.inventory = {
      wood_sword: 1,
      berry: 4,
      torch: 2,
      wood: 2,
      stone: 1,
    };
    this.hotbar = ['wood_sword', 'torch', 'berry', null, null, null];
    this.selectedSlot = 0;
    this.discoveredItems = new Set(['wood_sword', 'berry', 'torch', 'wood', 'stone']);
    this.secretsFound = new Set();
    this.monstersDefeated = 0;
    this.wellUsed = false;
    this.wardenDefeated = false;
    this.dawnForged = false;
    this.bossSpawned = false;
    this.wardenRef = null;
    this.quests = this.defaultQuests();
    this.dialogue = null;
    this.modalOpen = false;
    this.mode = 'PLAYING';
    this.resetPlayerToSpawn();
    this.spawnInitialCritters();
    this.pushToast('Chapter 1: Craft a Campfire [C] before sunset!', '#ffe066');
    this.saveGame();
    this.emitSnapshot();
  }

  public continueGame() {
    sound.unlock();
    sound.playUiClick();
    if (!this.loadGame()) {
      this.startNewGame();
      return;
    }
    this.mode = 'PLAYING';
    this.dialogue = null;
    this.modalOpen = false;
    this.pushToast(`Welcome back! Day ${this.day}`, '#8ee89f');
    this.emitSnapshot();
  }

  public setMode(m: GameMode) {
    this.mode = m;
    if (m !== 'PLAYING') {
      this.keys.clear();
      this.mouseDown = false;
    }
    this.emitSnapshot();
  }

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.mouseDown = false;
    }
  }

  public respawnAtVillage() {
    sound.playDawnChime();
    this.hp = this.maxHp;
    this.hunger = Math.max(60, this.hunger);
    this.energy = 100;
    this.enemies = this.enemies.filter((e) => dist(e.x, e.y, this.world.spawnX, this.world.spawnY) > 180);
    this.resetPlayerToSpawn();
    this.mode = 'PLAYING';
    this.pushToast('You woke safely by the village fire.', '#9ee6ff');
    this.emitSnapshot();
  }

  public keepExploringAfterVictory() {
    sound.playUiClick();
    this.mode = 'PLAYING';
    this.pushToast('Endless exploration unlocked!', '#ffd966');
    this.emitSnapshot();
  }

  public selectSlot(slot: number) {
    if (slot < 0 || slot >= HOTBAR_SIZE) return;
    this.selectedSlot = slot;
    sound.playUiClick();
    this.emitSnapshot();
  }

  public toggleMute(): boolean {
    sound.unlock();
    const muted = sound.toggleMute();
    this.emitSnapshot();
    return muted;
  }

  public toggleMusic(): boolean {
    sound.unlock();
    const on = sound.toggleMusic();
    this.emitSnapshot();
    return on;
  }

  public resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Target ~236px vertical virtual resolution for authentic 8-bit & blazing Chromebook speed
    const scale = Math.max(2, Math.floor(h / 230));
    this.vh = Math.max(180, Math.ceil(h / scale));
    this.vw = Math.max(280, Math.ceil(w / scale));
    this.canvas.width = this.vw;
    this.canvas.height = this.vh;
    this.ctx.imageSmoothingEnabled = false;

    // Half-res lightmap for ultra-smooth 60fps night lighting
    this.lightCanvas.width = Math.ceil(this.vw / 2);
    this.lightCanvas.height = Math.ceil(this.vh / 2);
  }

  private handleKeyDown(e: KeyboardEvent) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }

    if (code === 'KeyV') {
      this.toggleMute();
      return;
    }

    if (this.mode === 'TITLE_MENU') {
      if (code === 'Enter' || code === 'Space') {
        this.hasSave ? this.continueGame() : this.startNewGame();
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.dialogue) {
        this.dialogue = null;
        this.emitSnapshot();
        return;
      }
      this.onOpenModal?.('pause');
      return;
    }

    if (this.mode !== 'PLAYING') return;

    if (code === 'KeyC' || code === 'Tab' || code === 'KeyI') {
      this.onOpenModal?.('craft');
      return;
    }
    if (code === 'KeyM') {
      this.onOpenModal?.('map');
      return;
    }
    if (code === 'KeyQ' || code === 'KeyJ') {
      this.onOpenModal?.('quest');
      return;
    }

    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= HOTBAR_SIZE) {
        this.selectSlot(n - 1);
      }
      return;
    }

    if (this.modalOpen) return;

    if (code === 'KeyE' || code === 'KeyF') {
      if (this.dialogue) {
        this.dialogue = null;
        this.emitSnapshot();
      } else {
        this.interact();
      }
      return;
    }

    if (code === 'Space' && !this.dialogue) {
      this.useActiveItem();
      return;
    }

    if ((code === 'ShiftLeft' || code === 'ShiftRight') && !this.dialogue) {
      this.tryDash();
    }

    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handlePointerMove(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = ((e.clientX - rect.left) / rect.width) * this.vw;
    this.mouseY = ((e.clientY - rect.top) / rect.height) * this.vh;
  }

  private handlePointerDown(e: PointerEvent) {
    sound.unlock();
    this.handlePointerMove(e);
    if (this.mode !== 'PLAYING' || this.modalOpen || this.dialogue) return;
    if (e.button === 2) {
      this.interact();
      return;
    }
    this.mouseDown = true;
    const worldMx = this.mouseX + this.camX;
    const worldMy = this.mouseY + this.camY;
    const dx = worldMx - this.px;
    const dy = worldMy - this.py;
    const len = Math.hypot(dx, dy);
    if (len > 2) {
      this.facingX = dx / len;
      this.facingY = dy / len;
    }
    this.useActiveItem();
  }

  public addItem(id: ItemId, count = 1, silent = false) {
    if (id === 'heart_crystal') {
      this.maxHp += 20 * count;
      this.hp = this.maxHp;
      if (!silent) {
        sound.playSecret();
        this.spawnFloatingText(this.px, this.py - 14, '+20 MAX HP!', '#ff739b');
        this.pushToast('Heart Gem absorbed! Max HP +20', '#ff739b');
      }
      this.discoveredItems.add(id);
      this.emitSnapshot();
      return;
    }

    this.inventory[id] = (this.inventory[id] || 0) + count;
    this.discoveredItems.add(id);

    // Auto-place weapons/tools/placeables/food into an empty hotbar slot
    if (!this.hotbar.includes(id) && ITEMS[id].category !== 'resource' && ITEMS[id].category !== 'special') {
      const empty = this.hotbar.indexOf(null);
      if (empty !== -1) this.hotbar[empty] = id;
    }

    if (id === 'coin' && !silent) {
      sound.playCoin();
    } else if (!silent) {
      sound.playPickup();
    }

    if (id === 'iron') this.syncQuestProgress();
    if (id === 'relic_shard') {
      this.syncQuestProgress();
      const total = this.inventory.relic_shard || 0;
      if (!silent) {
        if (total === 1) {
          this.pushToast('Shard 1/3 Recovered! Two remain across Pixeldale.', '#ffe066');
        } else if (total === 2) {
          this.pushToast('Shard 2/3 Recovered! One final shard remains!', '#ffe066');
        } else if (total >= 3) {
          sound.playQuestComplete();
          this.pushToast('All 3 Shards Found! Forge the Dawn Blade at a Workbench [C]!', '#ffe066');
        }
      }
    }
  }

  public hasItem(id: ItemId, count = 1): boolean {
    return (this.inventory[id] || 0) >= count;
  }

  private removeItem(id: ItemId, count = 1) {
    const next = (this.inventory[id] || 0) - count;
    if (next <= 0) {
      delete this.inventory[id];
      const slot = this.hotbar.indexOf(id);
      if (slot !== -1) this.hotbar[slot] = null;
    } else {
      this.inventory[id] = next;
    }
  }

  public getNearWorkbench(): boolean {
    const ptx = Math.floor(this.px / TILE_SIZE);
    const pty = Math.floor(this.py / TILE_SIZE);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = ptx + dx;
        const ty = pty + dy;
        if (tx < 0 || ty < 0 || tx >= WORLD_SIZE || ty >= WORLD_SIZE) continue;
        if (this.world.props[idx(tx, ty)] === PropType.WORKBENCH) return true;
      }
    }
    return false;
  }

  public getNearCampfire(): boolean {
    const ptx = Math.floor(this.px / TILE_SIZE);
    const pty = Math.floor(this.py / TILE_SIZE);
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const tx = ptx + dx;
        const ty = pty + dy;
        if (tx < 0 || ty < 0 || tx >= WORLD_SIZE || ty >= WORLD_SIZE) continue;
        if (this.world.props[idx(tx, ty)] === PropType.CAMPFIRE) return true;
      }
    }
    return false;
  }

  public canCraft(r: Recipe): boolean {
    if (r.station === 'workbench' && !this.getNearWorkbench()) return false;
    if (r.station === 'campfire' && !this.getNearCampfire()) return false;
    for (const [item, req] of Object.entries(r.ingredients) as [ItemId, number][]) {
      if ((this.inventory[item] || 0) < req) return false;
    }
    return true;
  }

  public craft(recipeId: string): boolean {
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r || !this.canCraft(r)) return false;

    for (const [item, req] of Object.entries(r.ingredients) as [ItemId, number][]) {
      this.removeItem(item, req);
    }
    this.addItem(r.result, r.count, true);
    sound.playCraft();
    this.spawnParticles(this.px, this.py, ITEMS[r.result].accent, 10);
    this.spawnFloatingText(this.px, this.py - 12, `+${r.count} ${ITEMS[r.result].name}`, '#a8f5b8');

    // Auto-select newly crafted tool/placeable
    const slot = this.hotbar.indexOf(r.result);
    if (slot !== -1) this.selectedSlot = slot;

    if (r.result === 'healing_brew') {
      if (this.quests.q_harvest.status === 'active' || this.quests.q_harvest.status === 'available') {
        this.quests.q_harvest.progress = 1;
        this.quests.q_harvest.status = 'ready';
        this.pushToast('Quest Ready: Return to Herbalist Mira!', '#ffd966');
      }
    }

    if (r.result === 'dawn_blade' && !this.dawnForged) {
      this.dawnForged = true;
      this.quests.q_dawn.status = 'done';
      this.quests.q_dawn.progress = 3;
      sound.playQuestComplete();
      this.saveGame();
      this.mode = 'VICTORY';
    }

    this.saveGame();
    this.emitSnapshot();
    return true;
  }

  public equipItem(id: ItemId) {
    if (!this.hasItem(id)) return;
    const existing = this.hotbar.indexOf(id);
    if (existing !== -1) {
      this.selectedSlot = existing;
    } else {
      this.hotbar[this.selectedSlot] = id;
    }
    sound.playUiClick();
    this.emitSnapshot();
  }

  public acceptOrTurnInQuest(questId: QuestId) {
    const qs = this.quests[questId];
    if (qs.status === 'available') {
      qs.status = 'active';
      sound.playUiClick();
      this.pushToast(`Quest Started: ${QUEST_DEFS[questId].title}`, '#ffd966');
      this.syncQuestProgress();
    } else if (qs.status === 'ready') {
      qs.status = 'done';
      sound.playQuestComplete();
      if (questId === 'q_hearth') {
        this.addItem('coin', 10, true);
        this.addItem('berry', 4, true);
        this.pushToast('Quest Complete! +10 Gold · +4 Berries', '#9effb0');
      } else if (questId === 'q_tools') {
        this.removeItem('iron', 4);
        this.addItem('coin', 18, true);
        this.addItem('crystal', 1, true);
        this.pushToast('Quest Complete! +18 Gold · +1 Sun Crystal', '#9effb0');
      } else if (questId === 'q_harvest') {
        this.addItem('coin', 12, true);
        this.addItem('heart_crystal', 1, true);
        this.pushToast('Quest Complete! +12 Gold · +1 Heart Gem', '#9effb0');
      } else if (questId === 'q_secrets') {
        this.addItem('coin', 20, true);
        this.addItem('relic_compass', 1, true);
        this.pushToast('Quest Complete! Earned Relic Compass!', '#ffd966');
      }
      this.saveGame();
    }
    this.dialogue = null;
    this.emitSnapshot();
  }

  public closeDialogue() {
    this.dialogue = null;
    this.emitSnapshot();
  }

  private syncQuestProgress() {
    // Tools quest: 4 iron ore
    const ironCount = this.inventory.iron || 0;
    if (this.quests.q_tools.status === 'active' || this.quests.q_tools.status === 'ready') {
      this.quests.q_tools.progress = Math.min(4, ironCount);
      this.quests.q_tools.status = ironCount >= 4 ? 'ready' : 'active';
    }
    // Secrets quest
    if (this.quests.q_secrets.status !== 'done') {
      this.quests.q_secrets.progress = Math.min(2, this.secretsFound.size);
      if (this.secretsFound.size >= 2 && this.quests.q_secrets.status === 'active') {
        this.quests.q_secrets.status = 'ready';
        this.pushToast('Quest Ready: Talk to Elder Rowan!', '#ffd966');
      }
    }
    // Dawn quest shards
    if (this.quests.q_dawn.status !== 'done') {
      this.quests.q_dawn.progress = Math.min(3, this.inventory.relic_shard || 0);
    }
  }

  private discoverSecret(id: string, name: string) {
    if (this.secretsFound.has(id)) return;
    this.secretsFound.add(id);
    sound.playSecret();
    this.shake = 6;
    this.spawnParticles(this.px, this.py - 8, '#ffe066', 18);
    this.spawnFloatingText(this.px, this.py - 18, `SECRET FOUND!`, '#ffe066');
    this.pushToast(`Secret Discovered: ${name} (${this.secretsFound.size}/${this.world.secrets.length})`, '#ffe066');
    this.syncQuestProgress();
    this.saveGame();
    this.emitSnapshot();
  }

  private pushToast(text: string, color = '#f4f1e6') {
    this.toast = { id: this.toastId++, text, color, life: 3.4 };
  }

  private spawnParticles(x: number, y: number, color: string, count = 6) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 140) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 55;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        color,
        size: i % 3 === 0 ? 2 : 1.5,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        gravity: 95,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color = '#ffffff') {
    if (this.floatingTexts.length > 26) this.floatingTexts.shift();
    this.floatingTexts.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
  }

  private spawnDrop(x: number, y: number, item: ItemId, count = 1) {
    const ang = Math.random() * Math.PI * 2;
    this.drops.push({
      id: this.nextId++,
      item,
      count,
      x,
      y,
      vx: Math.cos(ang) * 42,
      vy: Math.sin(ang) * 42,
      bob: Math.random() * 6,
      life: 90,
    });
  }

  private tryDash() {
    if (this.dashCooldown > 0 || this.energy < 22) return;
    this.energy -= 22;
    this.dashTimer = 0.14;
    this.dashCooldown = 0.55;
    this.invulnTimer = Math.max(this.invulnTimer, 0.18);
    sound.playDash();
    this.spawnParticles(this.px, this.py + 5, '#e8e4d8', 6);
  }

  private useActiveItem() {
    const itemId = this.hotbar[this.selectedSlot];
    const def = itemId ? ITEMS[itemId] : null;

    // Eat food
    if (def && def.category === 'food' && itemId) {
      if (this.hp < this.maxHp || this.hunger < 98) {
        this.hp = Math.min(this.maxHp, this.hp + (def.heal || 0));
        this.hunger = Math.min(100, this.hunger + (def.hunger || 0));
        this.removeItem(itemId, 1);
        sound.playEat();
        this.spawnParticles(this.px, this.py - 4, '#9effb0', 8);
        this.spawnFloatingText(this.px, this.py - 12, `+${def.heal} HP`, '#9effb0');
        this.emitSnapshot();
      }
      return;
    }

    // Place placeables (torch, campfire, workbench, barricade, lantern)
    if (def && def.placeProp !== undefined && itemId) {
      const tx = Math.floor((this.px + this.facingX * 18) / TILE_SIZE);
      const ty = Math.floor((this.py + this.facingY * 18) / TILE_SIZE);
      if (tx >= 2 && ty >= 2 && tx < WORLD_SIZE - 2 && ty < WORLD_SIZE - 2) {
        const ii = idx(tx, ty);
        if (!isSolidTile(this.world.tiles[ii]) && this.world.props[ii] === PropType.NONE) {
          this.world.props[ii] = def.placeProp;
          this.removeItem(itemId, 1);
          sound.playPlace();
          this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, def.accent, 8);
          if (def.placeProp === PropType.CAMPFIRE && this.quests.q_hearth.status !== 'done') {
            this.quests.q_hearth.progress = 1;
            this.quests.q_hearth.status = 'ready';
            this.pushToast('Campfire lit! Return to Elder Rowan for reward!', '#ffd966');
          }
          this.saveGame();
          this.emitSnapshot();
          return;
        } else {
          this.spawnFloatingText(this.px, this.py - 14, 'Blocked!', '#ff9696');
          return;
        }
      }
    }

    // Otherwise swing weapon / tool / bare hands
    if (this.swingCooldown > 0) return;
    this.swingCooldown = itemId === 'dawn_blade' ? 0.2 : 0.26;
    this.swingTimer = 0.16;
    this.swingAngle = Math.atan2(this.facingY, this.facingX);
    sound.playSwing();

    const reach = itemId === 'dawn_blade' ? 32 : 25;
    const hitX = this.px + this.facingX * 15;
    const hitY = this.py + this.facingY * 15;
    const dmg = def?.damage || 7;
    const chopPow = def?.chopPower || 1;
    const minePow = def?.minePower || 1;

    // 1. Check enemies hit
    let hitAny = false;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (dist(hitX, hitY, e.x, e.y) <= e.radius + reach * 0.58) {
        hitAny = true;
        e.hp -= dmg;
        e.hitTimer = 0.14;
        const dx = e.x - this.px;
        const dy = e.y - this.py;
        const len = Math.hypot(dx, dy) || 1;
        e.vx = (dx / len) * (e.kind === 'warden' ? 45 : 115);
        e.vy = (dy / len) * (e.kind === 'warden' ? 45 : 115);
        sound.playHitEnemy();
        this.spawnParticles(e.x, e.y, '#ff6e7a', 6);
        this.spawnFloatingText(e.x, e.y - 10, `-${dmg}`, '#ffe073');
        this.hitstop = 0.032;
        this.shake = Math.max(this.shake, 3);
        if (e.hp <= 0) {
          this.killEnemy(e, i);
        }
      }
    }

    // 2. Check critters hit (drop meat!)
    for (let i = this.critters.length - 1; i >= 0; i--) {
      const cr = this.critters[i];
      if (dist(hitX, hitY, cr.x, cr.y) <= 18) {
        sound.playHitEnemy();
        this.spawnParticles(cr.x, cr.y, '#fff5e0', 6);
        this.spawnDrop(cr.x, cr.y, 'meat', 1);
        this.critters.splice(i, 1);
        hitAny = true;
        break;
      }
    }

    if (hitAny) return;

    // 3. Check harvestable props (trees, rocks, ores, bushes, cracked wall, hollow oak, braziers)
    const tx = Math.floor((this.px + this.facingX * 16) / TILE_SIZE);
    const ty = Math.floor((this.py + this.facingY * 16) / TILE_SIZE);
    if (tx >= 0 && ty >= 0 && tx < WORLD_SIZE && ty < WORLD_SIZE) {
      this.hitProp(tx, ty, chopPow, minePow, itemId === 'torch' || itemId === 'dawn_blade');
    }
  }

  private hitProp(tx: number, ty: number, chopPow: number, minePow: number, canLight: boolean) {
    const ii = idx(tx, ty);
    const prop = this.world.props[ii] as PropType;
    if (prop === PropType.NONE) return;
    const cx = tx * TILE_SIZE + 8;
    const cy = ty * TILE_SIZE + 8;

    // Lighting Frostpeak brazier by hitting with torch or interacting!
    if (prop === PropType.BRAZIER_OFF && (canLight || this.hasItem('torch'))) {
      this.lightBrazier(tx, ty);
      return;
    }

    const damageProp = (maxHp: number, power: number, onBreak: () => void, sfx: () => void, pColor: string) => {
      sfx();
      this.shake = Math.max(this.shake, 1.8);
      this.spawnParticles(cx, cy, pColor, 4);
      const cur = (this.world.propHp.get(ii) ?? maxHp) - power;
      if (cur <= 0) {
        this.world.propHp.delete(ii);
        this.hitstop = 0.028;
        onBreak();
      } else {
        this.world.propHp.set(ii, cur);
      }
    };

    switch (prop) {
      case PropType.OAK_TREE:
      case PropType.PINE_TREE:
      case PropType.PALM_TREE:
      case PropType.DEAD_TREE:
        damageProp(
          3,
          chopPow,
          () => {
            this.world.props[ii] = PropType.STUMP;
            this.spawnDrop(cx, cy, 'wood', prop === PropType.OAK_TREE ? 3 : 2);
            if (Math.random() < 0.35) this.spawnDrop(cx, cy, 'berry', 1);
            this.spawnParticles(cx, cy, '#67ba59', 10);
          },
          () => sound.playChop(),
          '#9a6134'
        );
        break;
      case PropType.HOLLOW_OAK:
        damageProp(
          3,
          chopPow,
          () => {
            this.world.props[ii] = PropType.STUMP;
            this.spawnDrop(cx, cy, 'wood', 4);
            this.spawnDrop(cx, cy, 'moonberry', 3);
            this.spawnDrop(cx, cy, 'coin', 14);
            this.discoverSecret('sec_oak', 'Hollow Spirit Oak');
          },
          () => sound.playChop(),
          '#ffd966'
        );
        break;
      case PropType.STUMP:
        damageProp(
          2,
          chopPow,
          () => {
            this.world.props[ii] = PropType.NONE;
            this.spawnDrop(cx, cy, 'wood', 1);
          },
          () => sound.playChop(),
          '#9a6134'
        );
        break;
      case PropType.ROCK:
        damageProp(
          3,
          minePow,
          () => {
            this.world.props[ii] = PropType.NONE;
            this.spawnDrop(cx, cy, 'stone', 3);
            if (Math.random() < 0.25) this.spawnDrop(cx, cy, 'coin', 2);
          },
          () => sound.playMine(false),
          '#aeb5c4'
        );
        break;
      case PropType.IRON_ORE:
        if (minePow < 2) {
          this.spawnFloatingText(cx, cy - 10, 'Need Stone Pick!', '#ffab73');
          sound.playMine(false);
          return;
        }
        damageProp(
          5,
          minePow,
          () => {
            this.world.props[ii] = PropType.NONE;
            this.spawnDrop(cx, cy, 'iron', 2);
            this.spawnDrop(cx, cy, 'stone', 1);
          },
          () => sound.playMine(true),
          '#8bc2f5'
        );
        break;
      case PropType.CRYSTAL_ORE:
        if (minePow < 3) {
          this.spawnFloatingText(cx, cy - 10, 'Need Iron Pick!', '#8ae8ff');
          sound.playMine(false);
          return;
        }
        damageProp(
          7,
          minePow,
          () => {
            this.world.props[ii] = PropType.NONE;
            this.spawnDrop(cx, cy, 'crystal', 2);
            this.spawnParticles(cx, cy, '#70f5f5', 14);
          },
          () => sound.playMine(true),
          '#70f5f5'
        );
        break;
      case PropType.CRACKED_WALL:
        if (minePow < 2) {
          this.spawnFloatingText(cx, cy - 10, 'Crack! Use Pickaxe', '#ffe073');
          sound.playMine(false);
          return;
        }
        damageProp(
          4,
          minePow,
          () => {
            this.world.props[ii] = PropType.NONE;
            this.shake = 7;
            this.spawnParticles(cx, cy, '#ffe073', 16);
            this.discoverSecret('sec_cavern', 'Hidden Cliff Vault');
          },
          () => sound.playMine(true),
          '#ffe073'
        );
        break;
      case PropType.BERRY_BUSH:
        sound.playChop();
        this.world.props[ii] = PropType.NONE;
        this.spawnDrop(cx, cy, 'berry', 2);
        this.spawnParticles(cx, cy, '#d93d54', 7);
        break;
      case PropType.MOONBERRY_BUSH:
        sound.playPickup();
        this.world.props[ii] = PropType.NONE;
        this.spawnDrop(cx, cy, 'moonberry', 2);
        this.spawnParticles(cx, cy, '#c48aff', 8);
        break;
      case PropType.MUSHROOM:
        sound.playPickup();
        this.world.props[ii] = PropType.NONE;
        this.spawnDrop(cx, cy, 'mushroom', 2);
        break;
      case PropType.CACTUS:
        damageProp(
          2,
          chopPow,
          () => {
            this.world.props[ii] = PropType.NONE;
            this.spawnDrop(cx, cy, 'wood', 1);
            this.spawnDrop(cx, cy, 'berry', 1);
          },
          () => sound.playChop(),
          '#4db85f'
        );
        break;
      case PropType.TALL_GRASS:
        this.world.props[ii] = PropType.NONE;
        this.spawnParticles(cx, cy, '#67c259', 4);
        if (Math.random() < 0.2) this.spawnDrop(cx, cy, 'coin', 1);
        break;
      case PropType.BARRICADE:
      case PropType.TORCH:
      case PropType.CAMPFIRE:
      case PropType.WORKBENCH:
        // Pick back up!
        this.world.props[ii] = PropType.NONE;
        const dropMap: Partial<Record<PropType, ItemId>> = {
          [PropType.BARRICADE]: 'barricade',
          [PropType.TORCH]: 'torch',
          [PropType.CAMPFIRE]: 'campfire',
          [PropType.WORKBENCH]: 'workbench',
        };
        const back = dropMap[prop];
        if (back) this.spawnDrop(cx, cy, back, 1);
        sound.playChop();
        break;
    }
  }

  private lightBrazier(tx: number, ty: number) {
    const b = this.world.brazierCoords.find((c) => c.tx === tx && c.ty === ty);
    if (!b || b.lit) return;
    b.lit = true;
    this.world.props[idx(tx, ty)] = PropType.BRAZIER_ON;
    sound.playCraft();
    this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#ffbf47', 14);
    const litCount = this.world.brazierCoords.filter((x) => x.lit).length;
    if (litCount === this.world.brazierCoords.length) {
      this.spawnDrop(108 * TILE_SIZE + 8, 26 * TILE_SIZE + 20, 'relic_shard', 1);
      this.spawnDrop(108 * TILE_SIZE + 16, 26 * TILE_SIZE + 20, 'crystal', 2);
      this.discoverSecret('sec_beacon', 'Frostpeak Beacon');
    } else {
      this.pushToast(`Brazier lit (${litCount}/3)!`, '#ffd966');
    }
  }

  private killEnemy(e: Enemy, index: number) {
    this.enemies.splice(index, 1);
    this.monstersDefeated++;
    sound.playEnemyDie();
    this.spawnParticles(e.x, e.y, e.kind === 'wraith' ? '#cf80ff' : e.kind === 'slime' ? '#4bd46f' : '#ffe073', 14);

    if (e.kind === 'slime') {
      this.spawnDrop(e.x, e.y, 'gel', 1);
      if (Math.random() < 0.6) this.spawnDrop(e.x, e.y, 'coin', 2);
    } else if (e.kind === 'bat') {
      this.spawnDrop(e.x, e.y, 'fang', 1);
      if (Math.random() < 0.7) this.spawnDrop(e.x, e.y, 'coin', 3);
    } else if (e.kind === 'skeleton') {
      this.spawnDrop(e.x, e.y, 'bone', 1);
      this.spawnDrop(e.x, e.y, 'coin', 4);
    } else if (e.kind === 'wraith') {
      this.spawnDrop(e.x, e.y, 'shadow_essence', 1);
      this.spawnDrop(e.x, e.y, 'coin', 6);
    } else if (e.kind === 'warden') {
      this.wardenDefeated = true;
      this.bossSpawned = false;
      this.wardenRef = null;
      sound.playSecret();
      this.shake = 10;
      this.spawnDrop(e.x, e.y, 'relic_shard', 1);
      this.spawnDrop(e.x + 8, e.y, 'shadow_essence', 3);
      this.spawnDrop(e.x - 8, e.y, 'coin', 30);
      this.spawnDrop(e.x, e.y + 8, 'heart_crystal', 1);
      this.pushToast('NIGHT WARDEN DEFEATED! Claim the Relic Shard!', '#ffd966');
    }
    this.emitSnapshot();
  }

  private interact() {
    // 1. Check NPCs
    for (const npc of this.world.npcs) {
      if (dist(this.px, this.py, npc.x, npc.y) < 30) {
        this.openNpcDialogue(npc);
        return;
      }
    }

    // 2. Check nearby tiles for interactables (Chests, Campfire sleep, Well, Brazier, Shadow Gate, Shrine, Signpost)
    const ptx = Math.floor(this.px / TILE_SIZE);
    const pty = Math.floor(this.py / TILE_SIZE);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = ptx + dx;
        const ty = pty + dy;
        if (tx < 0 || ty < 0 || tx >= WORLD_SIZE || ty >= WORLD_SIZE) continue;
        const ii = idx(tx, ty);
        const prop = this.world.props[ii] as PropType;
        if (prop === PropType.CHEST) {
          const chest = this.world.chests.get(ii);
          this.world.props[ii] = PropType.OPEN_CHEST;
          sound.playChest();
          this.spawnParticles(tx * TILE_SIZE + 8, ty * TILE_SIZE + 8, '#ffd966', 14);
          if (chest) {
            chest.loot.forEach((l) => this.addItem(l.item as ItemId, l.count, true));
            this.pushToast(`Chest opened! ${chest.loot.map((l) => `+${l.count} ${ITEMS[l.item as ItemId].name}`).join(', ')}`, '#ffd966');
            if (chest.secretId) {
              const sec = this.world.secrets.find((s) => s.id === chest.secretId);
              if (sec) this.discoverSecret(sec.id, sec.name);
            }
          }
          this.saveGame();
          this.emitSnapshot();
          return;
        }
        if (prop === PropType.WISHING_WELL) {
          if (this.wellUsed) {
            this.pushToast('The well glows warmly. It remembers your wish.', '#9ee6ff');
          } else if (this.hasItem('coin', 5)) {
            this.removeItem('coin', 5);
            this.wellUsed = true;
            this.addItem('heart_crystal', 1, true);
            this.addItem('moonberry', 3, true);
            this.discoverSecret('sec_well', 'Whispering Well');
          } else {
            this.pushToast('Toss 5 Gold Coins into the Whispering Well!', '#ffd966');
          }
          this.emitSnapshot();
          return;
        }
        if (prop === PropType.BRAZIER_OFF) {
          this.lightBrazier(tx, ty);
          return;
        }
        if (prop === PropType.CAMPFIRE && this.isNight()) {
          // Rest until Dawn!
          this.timeOfDay = 0.06;
          this.day++;
          this.hp = Math.min(this.maxHp, this.hp + 40);
          this.hunger = Math.max(40, this.hunger);
          this.enemies = [];
          sound.playDawnChime();
          this.pushToast(`Dawn of Day ${this.day}! Rested & healed +40 HP`, '#ffe082');
          this.saveGame();
          this.emitSnapshot();
          return;
        }
        if (prop === PropType.SHADOW_GATE) {
          if (this.wardenDefeated) {
            this.pushToast('The Shadow Gate is quiet... the Warden is vanquished.', '#cf80ff');
          } else if (!this.bossSpawned) {
            this.spawnWarden(tx * TILE_SIZE + 8, (ty + 2) * TILE_SIZE + 8);
          }
          return;
        }
        if (prop === PropType.SHRINE) {
          if ((this.inventory.relic_shard || 0) >= 3 && !this.dawnForged) {
            this.pushToast('Open Crafting [C] near a Workbench to forge the Dawn Blade!', '#ffd966');
          } else {
            this.hp = this.maxHp;
            sound.playDawnChime();
            this.spawnParticles(this.px, this.py, '#70f5f5', 10);
            this.pushToast(`Dawn Shrine restored HP! Shards: ${this.inventory.relic_shard || 0}/3`, '#8ef5f5');
          }
          this.emitSnapshot();
          return;
        }
        if (prop === PropType.SIGNPOST) {
          this.dialogue = {
            speaker: 'Crossroads Sign',
            role: 'Directions',
            color: '#a8703c',
            hairColor: '#7a4b24',
            lines: [
              'NW: Whisperwood Forest (Wood, Moonberries, Hollow Oak)',
              'NE: Frostpeak Highlands (Iron, Sun Crystals, Beacon)',
              'SW: Amber Dunes (Sand Ruins, Mirage Oasis Shard)',
              'SE: Obsidian Marsh (Sunken Pier & Shadow Gate Boss)',
            ],
          };
          sound.playTalkBlip(1.2);
          this.emitSnapshot();
          return;
        }
        if (prop === PropType.WORKBENCH) {
          this.onOpenModal?.('craft');
          return;
        }
      }
    }
  }

  private openNpcDialogue(npc: NpcData) {
    sound.playTalkBlip(npc.id === 'mira' ? 1.35 : npc.id === 'taro' ? 0.78 : 0.96);

    if (npc.id === 'elder') {
      const h = this.quests.q_hearth;
      const s = this.quests.q_secrets;
      if (h.status === 'ready') {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          hatColor: npc.hatColor,
          lines: [
            'The campfire blazes bright! That light will keep the Night Warden’s creatures back.',
            'Now recover the 3 Relic Shards: Amber Dunes (SW), Frostpeak Beacon (NE), and Obsidian Marsh (SE).',
          ],
          questAction: { label: 'Claim Reward', questId: 'q_hearth', type: 'turnin' },
        };
      } else if (h.status === 'available') {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          hatColor: npc.hatColor,
          lines: [
            'The Night Warden shattered our Sunstone Shrine into 3 Relic Shards!',
            'First, survive the night: gather 4 Wood & 3 Stone, craft a Campfire [C], and place it before sunset.',
          ],
          questAction: { label: 'Accept Quest', questId: 'q_hearth', type: 'accept' },
        };
      } else if (s.status === 'ready') {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          hatColor: npc.hatColor,
          lines: [
            'You found two hidden secrets of the valley! Take my Relic Compass.',
            'It will guide you straight to the remaining Relic Shards and hidden vaults!',
          ],
          questAction: { label: 'Claim Compass', questId: 'q_secrets', type: 'turnin' },
        };
      } else if (s.status !== 'done') {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          hatColor: npc.hatColor,
          lines: [
            'Before facing the Night Warden, search for hidden relics—like the Wishing Well east of town or the cracked cliff wall.',
            `Find 2 hidden secrets (${this.secretsFound.size}/2) and I'll gift you a Relic Compass!`,
          ],
          questAction: s.status === 'available' ? { label: 'Accept Quest', questId: 'q_secrets', type: 'accept' } : undefined,
        };
      } else {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          hatColor: npc.hatColor,
          lines: [
            (this.inventory.relic_shard || 0) >= 3
              ? 'You hold all 3 Relic Shards! Use the Workbench beside the shrine to forge the Dawn Blade!'
              : 'Bring all 3 Relic Shards home: SW Amber Dunes oasis, NE Frostpeak braziers, and the SE Marsh Boss!',
          ],
        };
      }
    } else if (npc.id === 'taro') {
      const q = this.quests.q_tools;
      if (q.status === 'ready') {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          lines: [
            'Pure Frostpeak iron! Take this Sun Crystal—you’ll need 2 Crystals and 4 Iron to forge the Dawn Blade.',
          ],
          questAction: { label: 'Turn In 4 Iron', questId: 'q_tools', type: 'turnin' },
        };
      } else if (q.status === 'done') {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          lines: [
            'Dawn Blade recipe: 3 Relic Shards + 4 Iron Ore + 2 Sun Crystals at any Workbench!',
          ],
        };
      } else {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          lines: [
            'To defeat the Night Warden in Obsidian Marsh, you need real steel.',
            'Craft a Stone Pickaxe, head north-east to Frostpeak, and bring me 4 Iron Ore!',
          ],
          questAction: q.status === 'available' ? { label: 'Accept Quest', questId: 'q_tools', type: 'accept' } : undefined,
        };
      }
    } else if (npc.id === 'mira') {
      const q = this.quests.q_harvest;
      if (q.status === 'ready') {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          hatColor: npc.hatColor,
          lines: [
            'That brew glows with life! Take this Heart Gem before you challenge the Night Warden.',
          ],
          questAction: { label: 'Claim Reward', questId: 'q_harvest', type: 'turnin' },
        };
      } else if (q.status === 'done') {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          hatColor: npc.hatColor,
          lines: ['Cook mushrooms and berries at a lit campfire for Golden Stew!'],
        };
      } else {
        this.dialogue = {
          speaker: npc.name,
          role: npc.role,
          color: npc.color,
          hairColor: npc.hairColor,
          hatColor: npc.hatColor,
          lines: ['Moonberries glow bright violet in Whisperwood & the Obsidian Marsh.', 'Craft 1 Healing Brew (2 Moonberries + 2 Berries) and show me!'],
          questAction: q.status === 'available' ? { label: 'Accept Quest', questId: 'q_harvest', type: 'accept' } : undefined,
        };
      }
    }
    this.emitSnapshot();
  }

  private spawnWarden(x: number, y: number) {
    this.bossSpawned = true;
    const warden: Enemy = {
      id: this.nextId++,
      kind: 'warden',
      x,
      y,
      vx: 0,
      vy: 0,
      hp: 260,
      maxHp: 260,
      damage: 18,
      speed: 44,
      radius: 13,
      hitTimer: 0,
      attackCooldown: 1.5,
      aiTimer: 2,
      dirX: 0,
      dirY: 1,
      phase: 0,
    };
    this.wardenRef = warden;
    this.enemies.push(warden);
    sound.playBossSlam();
    this.shake = 9;
    this.pushToast('THE NIGHT WARDEN AWAKENS!', '#df8cff');
    this.emitSnapshot();
  }

  private isNight(): boolean {
    return this.timeOfDay >= 0.58;
  }

  private getDefense(): number {
    if (this.hasItem('iron_armor')) return 7;
    if (this.hasItem('wood_armor')) return 3;
    return 0;
  }

  private revealFog(wx: number, wy: number, radiusTiles = 9) {
    const cx = Math.floor(wx / TILE_SIZE);
    const cy = Math.floor(wy / TILE_SIZE);
    const r2 = radiusTiles * radiusTiles;
    for (let dy = -radiusTiles; dy <= radiusTiles; dy++) {
      for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
        if (dx * dx + dy * dy > r2) continue;
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx < 0 || ty < 0 || tx >= WORLD_SIZE || ty >= WORLD_SIZE) continue;
        this.world.explored[idx(tx, ty)] = 1;
      }
    }
  }

  private tryMove(x: number, y: number, dx: number, dy: number, radius = 5): [number, number] {
    let nx = x + dx;
    let ny = y;
    if (this.collides(nx, ny, radius)) nx = x;
    ny = y + dy;
    if (this.collides(nx, ny, radius)) ny = y;
    return [nx, ny];
  }

  private collides(x: number, y: number, r: number): boolean {
    const corners = [
      [x - r, y - r + 2],
      [x + r, y - r + 2],
      [x - r, y + r + 2],
      [x + r, y + r + 2],
    ];
    for (const [cx, cy] of corners) {
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= WORLD_SIZE || ty >= WORLD_SIZE) return true;
      const ii = idx(tx, ty);
      if (isSolidTile(this.world.tiles[ii] as TileType)) return true;
      if (isSolidProp(this.world.props[ii] as PropType)) return true;
    }
    return false;
  }

  private spawnNightMonster() {
    if (this.enemies.length >= 16) return;
    const ang = Math.random() * Math.PI * 2;
    const d = 140 + Math.random() * 90;
    const mx = this.px + Math.cos(ang) * d;
    const my = this.py + Math.sin(ang) * d;
    if (this.collides(mx, my, 6)) return;

    // Don't spawn directly beside lit campfires/torches/village shrine
    const mtx = Math.floor(mx / TILE_SIZE);
    const mty = Math.floor(my / TILE_SIZE);
    for (let oy = -4; oy <= 4; oy++) {
      for (let ox = -4; ox <= 4; ox++) {
        const tx = mtx + ox;
        const ty = mty + oy;
        if (tx < 0 || ty < 0 || tx >= WORLD_SIZE || ty >= WORLD_SIZE) continue;
        const p = this.world.props[idx(tx, ty)] as PropType;
        if (p === PropType.CAMPFIRE || p === PropType.LANTERN_POST || p === PropType.TORCH || p === PropType.SHRINE) {
          return;
        }
      }
    }

    const biome = this.world.biomes[idx(mtx, mty)] as Biome;
    const roll = Math.random();
    let kind: EnemyKind = 'slime';
    if (biome === Biome.MARSH) {
      kind = roll < 0.45 ? 'wraith' : roll < 0.78 ? 'skeleton' : 'bat';
    } else if (biome === Biome.HIGHLANDS) {
      kind = roll < 0.5 ? 'skeleton' : 'bat';
    } else if (biome === Biome.DESERT) {
      kind = roll < 0.55 ? 'skeleton' : 'slime';
    } else {
      kind = roll < 0.45 ? 'slime' : roll < 0.78 ? 'bat' : 'wraith';
    }

    const stats: Record<EnemyKind, { hp: number; dmg: number; spd: number; r: number }> = {
      slime: { hp: 28, dmg: 8, spd: 32, r: 6 },
      bat: { hp: 24, dmg: 10, spd: 58, r: 5 },
      skeleton: { hp: 46, dmg: 12, spd: 38, r: 6 },
      wraith: { hp: 54, dmg: 14, spd: 30, r: 7 },
      warden: { hp: 260, dmg: 18, spd: 44, r: 13 },
    };
    const st = stats[kind];
    this.enemies.push({
      id: this.nextId++,
      kind,
      x: mx,
      y: my,
      vx: 0,
      vy: 0,
      hp: st.hp,
      maxHp: st.hp,
      damage: st.dmg,
      speed: st.spd,
      radius: st.r,
      hitTimer: 0,
      attackCooldown: 0.6,
      aiTimer: 1,
      dirX: 0,
      dirY: 1,
      phase: Math.random() * 6,
    });
  }

  private loop = (now: number) => {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.animTime += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);

    if (this.mode === 'TITLE_MENU') {
      // Gentle scenic camera pan around Sunmeadow Village on Title screen
      this.camX = this.world.spawnX - this.vw / 2 + Math.sin(this.animTime * 0.25) * 32;
      this.camY = this.world.spawnY - this.vh / 2 - 22 + Math.cos(this.animTime * 0.18) * 18;
      this.timeOfDay = 0.22 + Math.sin(this.animTime * 0.06) * 0.12;
      this.render();
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    if (this.mode === 'PLAYING' && !this.modalOpen) {
      if (this.hitstop > 0) {
        this.hitstop -= dt;
      } else {
        this.update(dt);
      }
    }

    this.render();

    this.accumSnap += dt;
    if (this.accumSnap >= 0.1) {
      this.accumSnap = 0;
      this.emitSnapshot();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    // 1. Day-Night cycle
    this.timeOfDay += dt / DAY_LENGTH_SEC;
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.day++;
      sound.playDawnChime();
      this.pushToast(`Dawn of Day ${this.day}!`, '#ffe082');
      // Sunlight burns away regular night monsters leaving bonus loot!
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.kind !== 'warden') {
          this.spawnParticles(e.x, e.y, '#ffd966', 6);
          if (Math.random() < 0.35) this.spawnDrop(e.x, e.y, 'coin', 1);
          this.enemies.splice(i, 1);
        }
      }
    }
    const dusk = this.timeOfDay >= 0.5 && this.timeOfDay < 0.58;
    const night = this.isNight();
    if (dusk && !this.wasDusk) {
      sound.playDuskWarning();
      this.pushToast('Sunset approaches... light a torch or campfire!', '#ffaa5e');
    }
    this.wasDusk = dusk;
    if (night && !this.wasNight) {
      this.pushToast('Night has fallen! Monsters stalk the dark.', '#cf8cff');
    }
    this.wasNight = night;
    sound.setNight(night);

    // 2. Survival stats
    this.energy = Math.min(100, this.energy + dt * 26);
    this.hunger = Math.max(0, this.hunger - dt * 0.42);
    if (this.hunger <= 0) {
      this.hp -= dt * 1.6;
    } else if (this.getNearCampfire() && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + dt * 4.5);
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.swingTimer > 0) this.swingTimer -= dt;
    if (this.swingCooldown > 0) this.swingCooldown -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;

    // 3. Player movement
    let ix = 0;
    let iy = 0;
    if (!this.dialogue) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    }
    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len;
      iy /= len;
      this.facingX = ix;
      this.facingY = iy;
      this.walkAnim += dt * 9;
    } else {
      this.walkAnim = 0;
    }

    const baseSpd = this.dashTimer > 0 ? 195 : 78;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.pvx = this.facingX * baseSpd;
      this.pvy = this.facingY * baseSpd;
    } else {
      this.pvx = ix * baseSpd;
      this.pvy = iy * baseSpd;
    }

    const [npx, npy] = this.tryMove(this.px, this.py, this.pvx * dt, this.pvy * dt, 5);
    const moved = dist(this.px, this.py, npx, npy);
    this.px = npx;
    this.py = npy;

    if (moved > 0.25 && this.dashTimer <= 0) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.28;
        const tile = this.world.tiles[idx(Math.floor(this.px / TILE_SIZE), Math.floor(this.py / TILE_SIZE))] as TileType;
        const surf = tile === TileType.SAND ? 'sand' : tile === TileType.SNOW ? 'snow' : tile === TileType.STONE_FLOOR || tile === TileType.RUIN_FLOOR || tile === TileType.PATH ? 'stone' : 'grass';
        sound.playStep(surf);
      }
      this.revealFog(this.px, this.py, 9);
    }

    if (this.mouseDown && !this.dialogue) {
      this.useActiveItem();
    }

    // 4. Spawn monsters after sunset
    if (night) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 2.6;
        this.spawnNightMonster();
      }
    }

    // 5. Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.phase += dt * 4;
      if (e.hitTimer > 0) e.hitTimer -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      const dToPlayer = dist(e.x, e.y, this.px, this.py);
      if (dToPlayer > 380 && e.kind !== 'warden') {
        this.enemies.splice(i, 1);
        continue;
      }

      const dx = (this.px - e.x) / (dToPlayer || 1);
      const dy = (this.py - e.y) / (dToPlayer || 1);

      if (e.hitTimer > 0) {
        // knockback decay
        const [ex, ey] = this.tryMove(e.x, e.y, e.vx * dt, e.vy * dt, e.radius * 0.7);
        e.x = ex;
        e.y = ey;
        e.vx *= 0.85;
        e.vy *= 0.85;
      } else if (e.kind === 'warden') {
        const [ex, ey] = this.tryMove(e.x, e.y, dx * e.speed * dt, dy * e.speed * dt, 9);
        e.x = ex;
        e.y = ey;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.aiTimer = 2.4;
          sound.playBossSlam();
          this.shake = Math.max(this.shake, 4);
          // 8-way shadow bolt volley
          for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * Math.PI * 2 + e.phase * 0.2;
            this.projectiles.push({
              id: this.nextId++,
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * 95,
              vy: Math.sin(ang) * 95,
              damage: 12,
              life: 2.2,
              color: '#cf80ff',
              fromEnemy: true,
            });
          }
        }
      } else if (e.kind === 'bat') {
        const wobble = Math.sin(e.phase * 2) * 24;
        e.x += (dx * e.speed - dy * wobble) * dt;
        e.y += (dy * e.speed + dx * wobble) * dt;
      } else if (e.kind === 'skeleton' && dToPlayer < 130 && e.attackCooldown <= 0) {
        e.attackCooldown = 2.2;
        this.projectiles.push({
          id: this.nextId++,
          x: e.x,
          y: e.y,
          vx: dx * 105,
          vy: dy * 105,
          damage: 9,
          life: 1.6,
          color: '#f2ecdb',
          fromEnemy: true,
        });
      } else {
        const [ex, ey] = this.tryMove(e.x, e.y, dx * e.speed * dt, dy * e.speed * dt, e.radius * 0.7);
        e.x = ex;
        e.y = ey;
      }

      if (dToPlayer < e.radius + 7 && this.invulnTimer <= 0 && !this.dialogue) {
        this.damagePlayer(e.damage, e.x, e.y);
      }
    }

    // 6. Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      if (p.fromEnemy && dist(p.x, p.y, this.px, this.py) < 9 && this.invulnTimer <= 0) {
        this.damagePlayer(p.damage, p.x, p.y);
        this.projectiles.splice(i, 1);
      }
    }

    // 7. Update critters
    for (const c of this.critters) {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.timer = 1.4 + Math.random() * 2.5;
        if (Math.random() < 0.5) {
          const ang = Math.random() * Math.PI * 2;
          c.vx = Math.cos(ang) * 20;
          c.vy = Math.sin(ang) * 20;
        } else {
          c.vx = 0;
          c.vy = 0;
        }
      }
      const [cx, cy] = this.tryMove(c.x, c.y, c.vx * dt, c.vy * dt, 4);
      c.x = cx;
      c.y = cy;
      c.hop = Math.abs(c.vx) + Math.abs(c.vy) > 1 ? Math.abs(Math.sin(this.animTime * 11 + c.id)) * 2 : 0;
    }

    // 8. Update drops (magnetic pickup!)
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      d.bob += dt * 5;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.88;
      d.vy *= 0.88;

      const dd = dist(d.x, d.y, this.px, this.py);
      if (dd < 34) {
        d.x += ((this.px - d.x) / (dd || 1)) * 125 * dt;
        d.y += ((this.py - d.y) / (dd || 1)) * 125 * dt;
      }
      if (dd < 11) {
        this.addItem(d.item, d.count);
        this.spawnFloatingText(d.x, d.y - 6, `+${d.count} ${ITEMS[d.item].name}`, ITEMS[d.item].accent);
        this.drops.splice(i, 1);
      } else if (d.life <= 0) {
        this.drops.splice(i, 1);
      }
    }

    // 9. Particles & floating text & toast
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= dt * 18;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    if (this.toast) {
      this.toast.life -= dt;
      if (this.toast.life <= 0) this.toast = null;
    }

    // 10. Death check
    if (this.hp <= 0) {
      this.hp = 0;
      this.mode = 'GAME_OVER';
      sound.playPlayerHurt();
      this.emitSnapshot();
      return;
    }

    // 11. Smooth camera clamped to world
    const targetX = clamp(this.px - this.vw / 2, 0, WORLD_SIZE * TILE_SIZE - this.vw);
    const targetY = clamp(this.py - this.vh / 2, 0, WORLD_SIZE * TILE_SIZE - this.vh);
    this.camX += (targetX - this.camX) * Math.min(1, dt * 10);
    this.camY += (targetY - this.camY) * Math.min(1, dt * 10);

    // 12. Periodic autosave every 20s
    this.saveTimer += dt;
    if (this.saveTimer >= 20) {
      this.saveTimer = 0;
      this.saveGame();
    }
  }

  private damagePlayer(rawDmg: number, fromX: number, fromY: number) {
    const actual = Math.max(2, rawDmg - this.getDefense());
    this.hp = Math.max(0, this.hp - actual);
    this.invulnTimer = 0.72;
    this.shake = 6;
    sound.playPlayerHurt();
    this.spawnFloatingText(this.px, this.py - 12, `-${actual}`, '#ff6b78');
    this.spawnParticles(this.px, this.py, '#ff4d63', 8);
    const dx = this.px - fromX;
    const dy = this.py - fromY;
    const len = Math.hypot(dx, dy) || 1;
    const [nx, ny] = this.tryMove(this.px, this.py, (dx / len) * 14, (dy / len) * 14, 5);
    this.px = nx;
    this.py = ny;
  }

  private render() {
    const ctx = this.ctx;
    const sx = this.shake > 0 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    const sy = this.shake > 0 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    const camX = Math.round(this.camX + sx);
    const camY = Math.round(this.camY + sy);

    const startCol = Math.max(0, Math.floor(camX / TILE_SIZE));
    const endCol = Math.min(WORLD_SIZE - 1, Math.ceil((camX + this.vw) / TILE_SIZE));
    const startRow = Math.max(0, Math.floor(camY / TILE_SIZE));
    const endRow = Math.min(WORLD_SIZE - 1, Math.ceil((camY + this.vh) / TILE_SIZE));
    const waterFrame = Math.floor(this.animTime * 2) % 2;

    // 1. Tiles layer
    for (let r = startRow; r <= endRow; r++) {
      const dy = r * TILE_SIZE - camY;
      for (let c = startCol; c <= endCol; c++) {
        const dx = c * TILE_SIZE - camX;
        const ii = idx(c, r);
        const tile = this.world.tiles[ii] as TileType;
        const variants = this.atlas.tiles[tile];
        const vIdx = variants.length > 1
          ? (tile === TileType.WATER || tile === TileType.DEEP_WATER || tile === TileType.MARSH_WATER || tile === TileType.OASIS_WATER
            ? waterFrame
            : (c * 7 + r * 13) % variants.length)
          : 0;
        ctx.drawImage(variants[vIdx], dx, dy);
      }
    }

    // 2. Collect Y-sorted drawables (props, NPCs, critters, enemies, player)
    const drawList: { y: number; draw: () => void }[] = [];

    // Light sources to punch into the night lightmap
    const lights: { x: number; y: number; r: number }[] = [];
    // Additive colored bloom halos (ultra-fast pre-baked stamps!)
    const glows: { x: number; y: number; r: number; stamp: HTMLCanvasElement; alpha: number }[] = [];

    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const ii = idx(c, r);
        const prop = this.world.props[ii] as PropType;
        if (prop === PropType.NONE) continue;
        const wx = c * TILE_SIZE;
        const wy = r * TILE_SIZE;
        const sprite = this.atlas.props[prop];
        if (!sprite) continue;

        if (prop === PropType.CAMPFIRE) {
          const flick = Math.sin(this.animTime * 13 + c) * 6;
          lights.push({ x: wx + 8, y: wy + 8, r: 102 + flick });
          glows.push({ x: wx + 8, y: wy + 6, r: 46 + flick * 0.6, stamp: this.atlas.glowWarm, alpha: 0.95 });
        } else if (prop === PropType.TORCH || prop === PropType.BRAZIER_ON) {
          const flick = Math.sin(this.animTime * 12 + r) * 4;
          lights.push({ x: wx + 8, y: wy + 6, r: 74 + flick });
          glows.push({ x: wx + 8, y: wy + 4, r: 34 + flick * 0.5, stamp: this.atlas.glowWarm, alpha: 0.9 });
        } else if (prop === PropType.LANTERN_POST) {
          lights.push({ x: wx + 8, y: wy + 6, r: 92 });
          glows.push({ x: wx + 8, y: wy + 5, r: 40, stamp: this.atlas.glowGold, alpha: 0.85 });
        } else if (prop === PropType.SHRINE) {
          const pulse = Math.sin(this.animTime * 3.5) * 5;
          lights.push({ x: wx + 8, y: wy + 6, r: 108 + pulse });
          glows.push({ x: wx + 8, y: wy + 4, r: 50 + pulse, stamp: this.atlas.glowCyan, alpha: 0.88 });
          glows.push({ x: wx + 8, y: wy - 2, r: 22, stamp: this.atlas.glowGold, alpha: 0.72 });
        } else if (prop === PropType.SHADOW_GATE) {
          const pulse = Math.sin(this.animTime * 4) * 6;
          lights.push({ x: wx + 8, y: wy + 8, r: 86 + pulse });
          glows.push({ x: wx + 8, y: wy + 6, r: 48 + pulse, stamp: this.atlas.glowViolet, alpha: 0.95 });
        } else if (prop === PropType.MOONBERRY_BUSH) {
          lights.push({ x: wx + 8, y: wy + 8, r: 36 });
          glows.push({ x: wx + 8, y: wy + 8, r: 20, stamp: this.atlas.glowViolet, alpha: 0.78 });
        } else if (prop === PropType.CRYSTAL_ORE) {
          const pulse = Math.sin(this.animTime * 4 + c) * 3;
          lights.push({ x: wx + 8, y: wy + 8, r: 44 + pulse });
          glows.push({ x: wx + 8, y: wy + 6, r: 26 + pulse, stamp: this.atlas.glowCyan, alpha: 0.85 });
        } else if (prop === PropType.RUNESTONE) {
          const pulse = Math.sin(this.animTime * 3 + r) * 3;
          lights.push({ x: wx + 8, y: wy + 8, r: 40 });
          glows.push({ x: wx + 8, y: wy + 6, r: 26 + pulse, stamp: this.atlas.glowCyan, alpha: 0.75 });
        } else if (prop === PropType.CHEST || prop === PropType.WISHING_WELL || prop === PropType.HOLLOW_OAK) {
          const pulse = Math.sin(this.animTime * 3.5 + c) * 3;
          lights.push({ x: wx + 8, y: wy + 8, r: 28 });
          glows.push({ x: wx + 8, y: wy + 6, r: 22 + pulse, stamp: this.atlas.glowGold, alpha: 0.65 });
        } else if (prop === PropType.CRACKED_WALL) {
          const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 4);
          glows.push({ x: wx + 8, y: wy + 8, r: 16, stamp: this.atlas.glowGold, alpha: 0.45 * pulse });
        }

        drawList.push({
          y: wy + 15,
          draw: () => {
            const ox = wx - camX;
            const oy = wy - camY - (sprite.height - TILE_SIZE);
            ctx.drawImage(sprite, ox, oy);
            // Crisp sparkle glint on secrets!
            if (prop === PropType.CHEST || prop === PropType.HOLLOW_OAK || prop === PropType.CRACKED_WALL || prop === PropType.WISHING_WELL) {
              const pulse = Math.sin(this.animTime * 5 + c);
              if (pulse > 0.4) {
                ctx.fillStyle = '#fff9c4';
                ctx.fillRect(ox + 6 + Math.round(pulse * 3), oy + 3, 2, 2);
                ctx.fillRect(ox + 5 + Math.round(pulse * 3), oy + 4, 4, 1);
              }
            }
            // Bright flickering ember tip on campfires
            if (prop === PropType.CAMPFIRE && Math.sin(this.animTime * 16 + c) > 0) {
              ctx.fillStyle = '#fff8bd';
              ctx.fillRect(ox + 7, oy + 1, 2, 3);
            }
          },
        });
      }
    }

    // Drops (with subtle radiant halo on rare loot!)
    for (const d of this.drops) {
      if (d.x < camX - 16 || d.x > camX + this.vw + 16 || d.y < camY - 16 || d.y > camY + this.vh + 16) continue;
      const icon = this.atlas.items[d.item];
      if (d.item === 'coin' || d.item === 'relic_shard' || d.item === 'dawn_blade') {
        glows.push({ x: d.x, y: d.y - 2, r: 15, stamp: this.atlas.glowGold, alpha: 0.85 });
      } else if (d.item === 'crystal' || d.item === 'star_lantern') {
        glows.push({ x: d.x, y: d.y - 2, r: 16, stamp: this.atlas.glowCyan, alpha: 0.85 });
      } else if (d.item === 'moonberry' || d.item === 'shadow_essence') {
        glows.push({ x: d.x, y: d.y - 2, r: 15, stamp: this.atlas.glowViolet, alpha: 0.8 });
      } else if (d.item === 'heart_crystal') {
        glows.push({ x: d.x, y: d.y - 2, r: 18, stamp: this.atlas.glowWarm, alpha: 0.85 });
      }
      drawList.push({
        y: d.y,
        draw: () => {
          const by = Math.sin(d.bob) * 2;
          ctx.fillStyle = 'rgba(0,0,0,0.38)';
          ctx.fillRect(Math.round(d.x - 4 - camX), Math.round(d.y + 3 - camY), 8, 2);
          ctx.drawImage(icon, Math.round(d.x - 6 - camX), Math.round(d.y - 7 + by - camY));
        },
      });
    }

    // NPCs
    for (const n of this.world.npcs) {
      drawList.push({
        y: n.y + 4,
        draw: () => {
          const ox = Math.round(n.x - camX);
          const oy = Math.round(n.y - camY);
          const bob = Math.sin(this.animTime * 3 + n.x) > 0.5 ? -1 : 0;
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.fillRect(ox - 5, oy + 4, 10, 2);
          ctx.fillStyle = '#14121d';
          ctx.fillRect(ox - 5, oy - 9 + bob, 10, 14);
          ctx.fillStyle = n.color;
          ctx.fillRect(ox - 4, oy - 3 + bob, 8, 7);
          ctx.fillStyle = '#f7cfa6';
          ctx.fillRect(ox - 4, oy - 8 + bob, 8, 5);
          ctx.fillStyle = n.hairColor;
          ctx.fillRect(ox - 4, oy - 10 + bob, 8, 3);
          if (n.hatColor) {
            ctx.fillStyle = n.hatColor;
            ctx.fillRect(ox - 5, oy - 11 + bob, 10, 3);
          }
          ctx.fillStyle = '#1d1b26';
          ctx.fillRect(ox - 2, oy - 6 + bob, 1, 2);
          ctx.fillRect(ox + 1, oy - 6 + bob, 1, 2);

          // Glowing quest marker ! or ?
          const marker = this.getNpcMarker(n.id);
          if (marker) {
            const my = oy - 19 + Math.round(Math.sin(this.animTime * 6) * 2);
            glows.push({
              x: n.x,
              y: n.y - 20,
              r: 16,
              stamp: marker === '?' ? this.atlas.glowEmerald : this.atlas.glowGold,
              alpha: 0.78,
            });
            ctx.fillStyle = marker === '?' ? '#6eff9f' : '#ffe047';
            ctx.fillRect(ox - 3, my - 5, 6, 8);
            ctx.fillStyle = '#1d1b26';
            ctx.fillRect(ox - 1, my - 4, 2, 4);
            ctx.fillRect(ox - 1, my + 1, 2, 1);
          }
        },
      });
    }

    // Critters
    for (const cr of this.critters) {
      drawList.push({
        y: cr.y + 3,
        draw: () => {
          const ox = Math.round(cr.x - camX);
          const oy = Math.round(cr.y - camY - cr.hop);
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.fillRect(ox - 3, Math.round(cr.y - camY + 3), 6, 2);
          if (cr.kind === 'chicken') {
            ctx.fillStyle = '#fffcf2';
            ctx.fillRect(ox - 3, oy - 3, 6, 5);
            ctx.fillStyle = '#ff475a';
            ctx.fillRect(ox - 1, oy - 5, 2, 2);
            ctx.fillStyle = '#ffb830';
            ctx.fillRect(ox + 2, oy - 2, 2, 1);
          } else {
            ctx.fillStyle = '#e3c7ab';
            ctx.fillRect(ox - 3, oy - 2, 6, 5);
            ctx.fillRect(ox - 2, oy - 6, 1, 4);
            ctx.fillRect(ox + 1, oy - 6, 1, 4);
            ctx.fillStyle = '#1d1b26';
            ctx.fillRect(ox + 1, oy - 1, 1, 1);
          }
        },
      });
    }

    // Enemies (with ominous glowing auras!)
    for (const e of this.enemies) {
      if (e.kind === 'slime') {
        glows.push({ x: e.x, y: e.y, r: 16, stamp: this.atlas.glowEmerald, alpha: 0.62 });
      } else if (e.kind === 'wraith') {
        glows.push({ x: e.x, y: e.y - 2, r: 24, stamp: this.atlas.glowViolet, alpha: 0.85 });
      } else if (e.kind === 'warden') {
        const pulse = Math.sin(this.animTime * 6) * 6;
        glows.push({ x: e.x, y: e.y - 6, r: 44 + pulse, stamp: this.atlas.glowViolet, alpha: 1 });
        lights.push({ x: e.x, y: e.y - 6, r: 64 + pulse });
      }

      drawList.push({
        y: e.y + 5,
        draw: () => {
          const ox = Math.round(e.x - camX);
          const oy = Math.round(e.y - camY);
          const flash = e.hitTimer > 0;
          ctx.fillStyle = 'rgba(0,0,0,0.46)';
          ctx.fillRect(ox - e.radius, oy + 4, e.radius * 2, 3);

          if (e.kind === 'slime') {
            const sq = Math.sin(e.phase * 2) * 1.5;
            ctx.fillStyle = flash ? '#ffffff' : '#3ee66d';
            ctx.fillRect(ox - 6, oy - 4 - sq, 12, 8 + sq);
            ctx.fillStyle = flash ? '#ffffff' : '#b8ffcb';
            ctx.fillRect(ox - 4, oy - 3 - sq, 4, 2);
            ctx.fillStyle = '#1d1b26';
            ctx.fillRect(ox - 3, oy - 1, 2, 2);
            ctx.fillRect(ox + 1, oy - 1, 2, 2);
          } else if (e.kind === 'bat') {
            const flap = Math.sin(e.phase * 6) > 0 ? -3 : 2;
            ctx.fillStyle = flash ? '#ffffff' : '#633c82';
            ctx.fillRect(ox - 4, oy - 5, 8, 6);
            ctx.fillRect(ox - 9, oy - 4 + flap, 5, 3);
            ctx.fillRect(ox + 4, oy - 4 + flap, 5, 3);
            ctx.fillStyle = '#ff5487';
            ctx.fillRect(ox - 2, oy - 3, 1, 1);
            ctx.fillRect(ox + 1, oy - 3, 1, 1);
          } else if (e.kind === 'skeleton') {
            ctx.fillStyle = flash ? '#ffffff' : '#f7f1df';
            ctx.fillRect(ox - 4, oy - 9, 8, 6);
            ctx.fillRect(ox - 3, oy - 2, 6, 6);
            ctx.fillStyle = '#14121d';
            ctx.fillRect(ox - 3, oy - 7, 2, 2);
            ctx.fillRect(ox + 1, oy - 7, 2, 2);
          } else if (e.kind === 'wraith') {
            const floatY = Math.sin(e.phase) * 3;
            ctx.fillStyle = flash ? '#ffffff' : '#2e154f';
            ctx.fillRect(ox - 5, oy - 10 + floatY, 10, 12);
            ctx.fillStyle = flash ? '#ffffff' : '#9c4dff';
            ctx.fillRect(ox - 4, oy - 9 + floatY, 8, 8);
            ctx.fillStyle = '#ff85ff';
            ctx.fillRect(ox - 3, oy - 6 + floatY, 2, 2);
            ctx.fillRect(ox + 1, oy - 6 + floatY, 2, 2);
          } else if (e.kind === 'warden') {
            const bob = Math.sin(e.phase) * 2;
            ctx.fillStyle = flash ? '#ffffff' : '#24103b';
            ctx.fillRect(ox - 11, oy - 20 + bob, 22, 24);
            ctx.fillStyle = flash ? '#ffffff' : '#9a47ff';
            ctx.fillRect(ox - 9, oy - 18 + bob, 18, 12);
            // glowing crown & eyes
            ctx.fillStyle = '#ffe052';
            ctx.fillRect(ox - 7, oy - 24 + bob, 14, 4);
            ctx.fillStyle = '#ff5cb8';
            ctx.fillRect(ox - 5, oy - 14 + bob, 3, 3);
            ctx.fillRect(ox + 2, oy - 14 + bob, 3, 3);
          }

          // Enemy mini HP bar when damaged
          if (e.hp < e.maxHp && e.kind !== 'warden') {
            ctx.fillStyle = '#14121d';
            ctx.fillRect(ox - 7, oy - 13, 14, 3);
            ctx.fillStyle = '#ff4d6d';
            ctx.fillRect(ox - 6, oy - 12, Math.max(1, Math.round((e.hp / e.maxHp) * 12)), 1);
          }
        },
      });
    }

    // Player
    if (this.mode !== 'TITLE_MENU') {
      const hasDawn = this.hasItem('dawn_blade');
      const hasLantern = this.hasItem('star_lantern') || hasDawn;
      const holdingTorch = this.hotbar[this.selectedSlot] === 'torch' || this.hotbar[this.selectedSlot] === 'campfire';
      lights.push({ x: this.px, y: this.py, r: hasLantern ? 136 : holdingTorch ? 98 : 54 });
      if (hasLantern) {
        glows.push({
          x: this.px,
          y: this.py - 2,
          r: 48,
          stamp: hasDawn ? this.atlas.glowGold : this.atlas.glowCyan,
          alpha: 0.72,
        });
      } else if (holdingTorch) {
        glows.push({ x: this.px + this.facingX * 6, y: this.py - 2, r: 38, stamp: this.atlas.glowWarm, alpha: 0.78 });
      }

      drawList.push({
        y: this.py + 5,
        draw: () => {
          const ox = Math.round(this.px - camX);
          const oy = Math.round(this.py - camY);
          const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0;
          if (!blink) {
            const frame = this.walkAnim === 0 ? 0 : (Math.floor(this.walkAnim) % 2) + 1;
            let sprite = this.atlas.playerDown[frame];
            let flip = false;
            if (Math.abs(this.facingX) > Math.abs(this.facingY)) {
              sprite = this.atlas.playerSide[frame];
              flip = this.facingX < 0;
            } else if (this.facingY < 0) {
              sprite = this.atlas.playerUp[frame];
            }
            if (flip) {
              ctx.save();
              ctx.translate(ox, oy);
              ctx.scale(-1, 1);
              ctx.drawImage(sprite, -8, -12);
              ctx.restore();
            } else {
              ctx.drawImage(sprite, ox - 8, oy - 12);
            }
          }

          // Luminous double-layer weapon swing arc!
          if (this.swingTimer > 0) {
            const p = 1 - this.swingTimer / 0.16;
            const ang = this.swingAngle - 0.9 + p * 1.8;
            const item = this.hotbar[this.selectedSlot];
            const outerColor =
              item === 'dawn_blade' ? 'rgba(255, 200, 48, 0.5)' : item === 'iron_sword' ? 'rgba(92, 198, 255, 0.5)' : 'rgba(255, 255, 255, 0.42)';
            const coreColor = item === 'dawn_blade' ? '#fff9bf' : item === 'iron_sword' ? '#e0f6ff' : '#ffffff';
            const rad = item === 'dawn_blade' ? 23 : 16;
            ctx.strokeStyle = outerColor;
            ctx.lineWidth = item === 'dawn_blade' ? 7 : 5;
            ctx.beginPath();
            ctx.arc(ox, oy - 2, rad, ang - 0.65, ang + 0.52);
            ctx.stroke();
            ctx.strokeStyle = coreColor;
            ctx.lineWidth = item === 'dawn_blade' ? 3 : 2;
            ctx.beginPath();
            ctx.arc(ox, oy - 2, rad, ang - 0.55, ang + 0.48);
            ctx.stroke();
          }
        },
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 3. Projectiles (glowing energy bolts!)
    for (const p of this.projectiles) {
      glows.push({
        x: p.x,
        y: p.y,
        r: 14,
        stamp: p.color === '#cf80ff' ? this.atlas.glowViolet : this.atlas.glowGold,
        alpha: 0.9,
      });
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - 2 - camX), Math.round(p.y - 2 - camY), 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(p.x - 1 - camX), Math.round(p.y - 1 - camY), 2, 2);
    }

    // 4. Particles
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 5. Day-Night lighting overlay (rich high-contrast dusk & deep indigo night!)
    let darkness = 0;
    let tint = '12, 12, 34';
    if (this.timeOfDay >= 0.46 && this.timeOfDay < 0.62) {
      // dramatic golden-crimson sunset fading into midnight indigo
      const t = (this.timeOfDay - 0.46) / 0.16;
      darkness = t * 0.76;
      tint = t < 0.48 ? '92, 28, 34' : '16, 14, 46';
    } else if (this.timeOfDay >= 0.62 && this.timeOfDay < 0.92) {
      darkness = 0.8;
      tint = '10, 10, 32';
    } else if (this.timeOfDay >= 0.92) {
      // luminous lavender-gold dawn lift
      const t = (this.timeOfDay - 0.92) / 0.08;
      darkness = (1 - t) * 0.8;
      tint = t > 0.5 ? '74, 38, 62' : '22, 18, 52';
    }

    if (darkness > 0.04) {
      const lctx = this.lightCtx;
      const lw = this.lightCanvas.width;
      const lh = this.lightCanvas.height;
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, lw, lh);
      lctx.fillStyle = `rgba(${tint}, ${darkness.toFixed(3)})`;
      lctx.fillRect(0, 0, lw, lh);

      lctx.globalCompositeOperation = 'destination-out';
      for (const l of lights) {
        const lx = (l.x - camX) / 2;
        const ly = (l.y - camY) / 2;
        const lr = l.r / 2;
        lctx.drawImage(this.atlas.lightStamp, lx - lr, ly - lr, lr * 2, lr * 2);
      }
      ctx.drawImage(this.lightCanvas, 0, 0, this.vw, this.vh);
    }

    // 5b. Additive Colored Glow Bloom Pass (stamps vibrant halos over darkness & subtly in daylight!)
    const bloomBoost = 0.36 + darkness * 0.72;
    ctx.globalCompositeOperation = 'lighter';
    for (const g of glows) {
      const gx = g.x - camX;
      const gy = g.y - camY;
      if (gx < -g.r || gx > this.vw + g.r || gy < -g.r || gy > this.vh + g.r) continue;
      ctx.globalAlpha = Math.min(1, g.alpha * bloomBoost);
      ctx.drawImage(g.stamp, gx - g.r, gy - g.r, g.r * 2, g.r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // Glowing fireflies after dusk
    if (this.timeOfDay > 0.5) {
      ctx.globalCompositeOperation = 'lighter';
      for (const f of this.fireflies) {
        const fx = (f.x + this.px + Math.sin(this.animTime * 0.9 + f.p) * 14) - camX;
        const fy = (f.y + this.py + Math.cos(this.animTime * 0.7 + f.p) * 10) - camY;
        const tw = Math.sin(this.animTime * 3.4 + f.p);
        if (tw > -0.15) {
          ctx.globalAlpha = 0.4 + tw * 0.45;
          ctx.drawImage(this.atlas.glowGold, fx - 8, fy - 8, 16, 16);
          ctx.fillStyle = '#fff9bd';
          ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // Glowing monster eyes pierce the darkness!
    if (darkness > 0.25) {
      for (const e of this.enemies) {
        if (e.kind === 'wraith' || e.kind === 'warden' || e.kind === 'bat') {
          ctx.fillStyle = e.kind === 'bat' ? '#ff6699' : '#ff8aff';
          ctx.fillRect(Math.round(e.x - 3 - camX), Math.round(e.y - 6 - camY), 2, 2);
          ctx.fillRect(Math.round(e.x + 1 - camX), Math.round(e.y - 6 - camY), 2, 2);
        }
      }
    }

    // 6. Diegetic [E] interact prompt above closest interactable
    if (this.mode === 'PLAYING' && !this.dialogue && !this.modalOpen) {
      const prompt = this.getNearbyInteractLabel();
      if (prompt) {
        const px = Math.round(this.px - camX);
        const py = Math.round(this.py - camY - 24);
        ctx.font = 'bold 7px monospace';
        const tw = ctx.measureText(prompt).width + 8;
        ctx.fillStyle = 'rgba(14, 12, 24, 0.94)';
        ctx.fillRect(px - tw / 2, py - 8, tw, 11);
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 1;
        ctx.strokeRect(px - tw / 2 + 0.5, py - 7.5, tw - 1, 10);
        ctx.fillStyle = '#fff9c4';
        ctx.textAlign = 'center';
        ctx.fillText(prompt, px, py);
      }
    }

    // 7. Floating damage / pickup numbers
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.fillStyle = '#0e0c18';
      ctx.fillText(ft.text, Math.round(ft.x - camX) + 1, Math.round(ft.y - camY) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x - camX), Math.round(ft.y - camY));
    }
    ctx.globalAlpha = 1;

    // 8. Star Lantern secret detector ping ring!
    if (this.mode === 'PLAYING' && this.hasItem('star_lantern')) {
      for (const s of this.world.secrets) {
        if (this.secretsFound.has(s.id)) continue;
        const sd = dist(this.px, this.py, s.tx * TILE_SIZE + 8, s.ty * TILE_SIZE + 8);
        if (sd < 190) {
          const sxp = Math.round(s.tx * TILE_SIZE + 8 - camX);
          const syp = Math.round(s.ty * TILE_SIZE + 8 - camY);
          const rad = 8 + ((this.animTime * 22) % 18);
          ctx.strokeStyle = 'rgba(255, 224, 102, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sxp, syp, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  private getNpcMarker(npcId: string): '!' | '?' | null {
    if (npcId === 'elder') {
      if (this.quests.q_hearth.status === 'ready' || this.quests.q_secrets.status === 'ready') return '?';
      if (this.quests.q_hearth.status === 'available' || this.quests.q_secrets.status === 'available') return '!';
    }
    if (npcId === 'taro') {
      if (this.quests.q_tools.status === 'ready') return '?';
      if (this.quests.q_tools.status === 'available') return '!';
    }
    if (npcId === 'mira') {
      if (this.quests.q_harvest.status === 'ready') return '?';
      if (this.quests.q_harvest.status === 'available') return '!';
    }
    return null;
  }

  private getNearbyInteractLabel(): string | null {
    for (const n of this.world.npcs) {
      if (dist(this.px, this.py, n.x, n.y) < 30) return `[E] ${n.name.split(' ')[1] || n.name}`;
    }
    const ptx = Math.floor(this.px / TILE_SIZE);
    const pty = Math.floor(this.py / TILE_SIZE);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = ptx + dx;
        const ty = pty + dy;
        if (tx < 0 || ty < 0 || tx >= WORLD_SIZE || ty >= WORLD_SIZE) continue;
        const p = this.world.props[idx(tx, ty)] as PropType;
        if (p === PropType.CHEST) return '[E] Open Chest';
        if (p === PropType.WISHING_WELL) return '[E] Wishing Well';
        if (p === PropType.BRAZIER_OFF) return '[E] Light Brazier';
        if (p === PropType.CAMPFIRE && this.isNight()) return '[E] Sleep to Dawn';
        if (p === PropType.SHADOW_GATE && !this.wardenDefeated) return '[E] Awaken Boss';
        if (p === PropType.SHRINE) return '[E] Dawn Shrine';
        if (p === PropType.WORKBENCH) return '[E] Craft Bench';
        if (p === PropType.SIGNPOST) return '[E] Read Sign';
      }
    }
    return null;
  }

  private computeCompassTarget(): { angle: number; dist: number; label: string } | null {
    if (!this.hasItem('relic_compass')) return null;
    let best: { angle: number; dist: number; label: string } | null = null;
    for (const s of this.world.secrets) {
      if (this.secretsFound.has(s.id)) continue;
      const sx = s.tx * TILE_SIZE + 8;
      const sy = s.ty * TILE_SIZE + 8;
      const d = dist(this.px, this.py, sx, sy);
      if (!best || d < best.dist) {
        best = { angle: Math.atan2(sy - this.py, sx - this.px), dist: Math.round(d / TILE_SIZE), label: s.name };
      }
    }
    if (!this.wardenDefeated && (this.inventory.relic_shard || 0) < 3) {
      const gx = this.world.shadowGatePos.tx * TILE_SIZE + 8;
      const gy = this.world.shadowGatePos.ty * TILE_SIZE + 8;
      const d = dist(this.px, this.py, gx, gy);
      if (!best || d < best.dist) {
        best = { angle: Math.atan2(gy - this.py, gx - this.px), dist: Math.round(d / TILE_SIZE), label: 'Shadow Gate' };
      }
    }
    return best;
  }

  public saveGame() {
    try {
      const data = {
        px: this.px,
        py: this.py,
        hp: this.hp,
        maxHp: this.maxHp,
        hunger: this.hunger,
        day: this.day,
        timeOfDay: this.timeOfDay,
        inventory: this.inventory,
        hotbar: this.hotbar,
        selectedSlot: this.selectedSlot,
        discovered: Array.from(this.discoveredItems),
        secrets: Array.from(this.secretsFound),
        quests: this.quests,
        monstersDefeated: this.monstersDefeated,
        wellUsed: this.wellUsed,
        wardenDefeated: this.wardenDefeated,
        dawnForged: this.dawnForged,
        braziers: this.world.brazierCoords.map((b) => b.lit),
        props: Array.from(this.world.props),
        explored: Array.from(this.world.explored),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      this.hasSave = true;
    } catch {
      // Ignore quota errors on restricted school Chromebooks
    }
  }

  private loadGame(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      this.world = generateWorld(2026);
      this.px = d.px ?? this.world.spawnX;
      this.py = d.py ?? this.world.spawnY;
      this.hp = d.hp ?? 100;
      this.maxHp = d.maxHp ?? 100;
      this.hunger = d.hunger ?? 100;
      this.day = d.day ?? 1;
      this.timeOfDay = d.timeOfDay ?? 0.12;
      this.inventory = d.inventory ?? {};
      this.hotbar = Array.isArray(d.hotbar) ? d.hotbar : ['wood_sword', null, null, null, null, null];
      this.selectedSlot = d.selectedSlot ?? 0;
      this.discoveredItems = new Set(d.discovered || []);
      this.secretsFound = new Set(d.secrets || []);
      this.quests = d.quests ?? this.defaultQuests();
      this.monstersDefeated = d.monstersDefeated ?? 0;
      this.wellUsed = !!d.wellUsed;
      this.wardenDefeated = !!d.wardenDefeated;
      this.dawnForged = !!d.dawnForged;
      if (Array.isArray(d.braziers)) {
        d.braziers.forEach((lit: boolean, i: number) => {
          if (this.world.brazierCoords[i]) this.world.brazierCoords[i].lit = lit;
        });
      }
      if (Array.isArray(d.props) && d.props.length === this.world.props.length) {
        this.world.props.set(d.props);
      }
      if (Array.isArray(d.explored) && d.explored.length === this.world.explored.length) {
        this.world.explored.set(d.explored);
      }
      this.camX = this.px - this.vw / 2;
      this.camY = this.py - this.vh / 2;
      this.enemies = [];
      this.drops = [];
      this.projectiles = [];
      this.spawnInitialCritters();
      return true;
    } catch {
      return false;
    }
  }

  private computeMainGoal(): { storyAct: number; mainGoal: string; mainGoalSub: string } {
    if (this.dawnForged) {
      return {
        storyAct: 4,
        mainGoal: 'Dawn Restored!',
        mainGoalSub: `Secrets ${this.secretsFound.size}/${this.world.secrets.length} · Keep exploring freely`,
      };
    }
    const shards = this.inventory.relic_shard || 0;
    if (shards >= 3) {
      return {
        storyAct: 3,
        mainGoal: 'Forge the Dawn Blade',
        mainGoalSub: 'Use a Workbench [C] · 3 Shards, 4 Iron, 2 Crystals',
      };
    }
    if (this.quests.q_hearth.status === 'available' || this.quests.q_hearth.status === 'active') {
      return {
        storyAct: 1,
        mainGoal: 'Light Your First Campfire',
        mainGoalSub: 'Craft [C] with 4 Wood + 3 Stone before sunset',
      };
    }
    if (this.quests.q_hearth.status === 'ready') {
      return {
        storyAct: 1,
        mainGoal: 'Report to Elder Rowan',
        mainGoalSub: 'Talk [E] to Rowan in Sunmeadow Village',
      };
    }
    const parts: string[] = [];
    if (!this.secretsFound.has('sec_oasis')) parts.push('SW Dunes');
    if (!this.secretsFound.has('sec_beacon')) parts.push('NE Peak');
    if (!this.wardenDefeated) parts.push('SE Marsh Boss');
    return {
      storyAct: 2,
      mainGoal: `Recover Relic Shards (${shards}/3)`,
      mainGoalSub: parts.length ? parts.join(' · ') : 'Claim shards to forge Dawn Blade',
    };
  }

  public emitSnapshot() {
    const ptx = clamp(Math.floor(this.px / TILE_SIZE), 0, WORLD_SIZE - 1);
    const pty = clamp(Math.floor(this.py / TILE_SIZE), 0, WORLD_SIZE - 1);
    const biome = this.world.biomes[idx(ptx, pty)] as Biome;
    const craftableCount = RECIPES.filter((r) => this.canCraft(r)).length;
    const goal = this.computeMainGoal();

    this.onSnapshot({
      mode: this.mode,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      hunger: Math.ceil(this.hunger),
      energy: Math.ceil(this.energy),
      day: this.day,
      timeOfDay: this.timeOfDay,
      isNight: this.isNight(),
      biome,
      biomeName: BIOME_NAMES[biome],
      coins: this.inventory.coin || 0,
      defense: this.getDefense(),
      hasStarLantern: this.hasItem('star_lantern'),
      hasRelicCompass: this.hasItem('relic_compass'),
      hasDawnBlade: this.hasItem('dawn_blade'),
      inventory: { ...this.inventory },
      hotbar: [...this.hotbar],
      selectedSlot: this.selectedSlot,
      nearWorkbench: this.getNearWorkbench(),
      nearCampfire: this.getNearCampfire(),
      craftableCount,
      discoveredItems: Array.from(this.discoveredItems),
      quests: {
        q_hearth: { ...this.quests.q_hearth },
        q_tools: { ...this.quests.q_tools },
        q_harvest: { ...this.quests.q_harvest },
        q_secrets: { ...this.quests.q_secrets },
        q_dawn: { ...this.quests.q_dawn },
      },
      secretsFound: Array.from(this.secretsFound),
      secretsTotal: this.world.secrets.length,
      allSecrets: this.world.secrets,
      relicShards: this.inventory.relic_shard || 0,
      monstersDefeated: this.monstersDefeated,
      muted: sound.isMuted(),
      musicOn: sound.isMusicOn(),
      bossActive: !!this.wardenRef && this.wardenRef.hp > 0,
      bossHp: this.wardenRef ? Math.max(0, Math.ceil(this.wardenRef.hp)) : 0,
      bossMaxHp: this.wardenRef ? this.wardenRef.maxHp : 260,
      bossName: 'Night Warden',
      toast: this.toast ? { ...this.toast } : null,
      dialogue: this.dialogue ? { ...this.dialogue } : null,
      hasSave: this.hasSave,
      compassTarget: this.computeCompassTarget(),
      playerTx: ptx,
      playerTy: pty,
      mainGoal: goal.mainGoal,
      mainGoalSub: goal.mainGoalSub,
      storyAct: goal.storyAct,
      dawnForged: this.dawnForged,
      wardenDefeated: this.wardenDefeated,
    });
  }
}
