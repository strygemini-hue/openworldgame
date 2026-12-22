import { Hammer, Map as MapIcon, Moon, Music, Pause, ScrollText, Sun, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot, ITEMS } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface HudProps {
  snap: HudSnapshot;
  onSelectSlot: (slot: number) => void;
  onOpenCraft: () => void;
  onOpenMap: () => void;
  onOpenQuest: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
}

export function Hud({
  snap,
  onSelectSlot,
  onOpenCraft,
  onOpenMap,
  onOpenQuest,
  onTogglePause,
  onToggleMute,
  onToggleMusic,
}: HudProps) {
  const hpPct = Math.max(0, Math.min(100, (snap.hp / snap.maxHp) * 100));
  const hungerPct = Math.max(0, Math.min(100, snap.hunger));
  const energyPct = Math.max(0, Math.min(100, snap.energy));

  // Clock readout: 0.0 = 6:00 AM, 0.5 = 6:00 PM sunset, 0.6 = dusk/night
  const totalHours = (snap.timeOfDay * 24 + 6) % 24;
  const hh = Math.floor(totalHours);
  const mm = Math.floor((totalHours - hh) * 60);
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const timeStr = `${hour12}:${mm < 10 ? '0' : ''}${mm} ${ampm}`;

  const activeQuestsReady = Object.values(snap.quests).filter((q) => q.status === 'ready').length;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3">
      {/* Top Row: Vital bars (left) · Time/Biome (center) · Action buttons (right) */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Compact survival bars */}
        <div className="pixel-panel-dark px-2.5 py-2 flex flex-col gap-1.5 min-w-[164px] pointer-events-auto">
          <div className="flex items-center gap-2 text-[10px]">
            <span className="w-7 text-[#ff6e8c] font-bold">HP</span>
            <div className="flex-1 h-2.5 bg-[#09080f] border border-[#7c7196] relative">
              <div
                className="h-full bg-[#ff3b62] shadow-[0_0_8px_rgba(255,59,98,0.65)]"
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="w-11 text-right tabular-nums text-[#fffaf0]">
              {snap.hp}/{snap.maxHp}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <span className="w-7 text-[#ffb547] font-bold">FD</span>
            <div className="flex-1 h-2.5 bg-[#09080f] border border-[#7c7196] relative">
              <div
                className="h-full bg-[#ff9b2e] shadow-[0_0_8px_rgba(255,155,46,0.58)]"
                style={{ width: `${hungerPct}%` }}
              />
            </div>
            <span className="w-11 text-right tabular-nums text-[#fffaf0]">{snap.hunger}%</span>
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <span className="w-7 text-[#5cf2e6] font-bold">ST</span>
            <div className="flex-1 h-2 bg-[#09080f] border border-[#7c7196] relative">
              <div
                className="h-full bg-[#36ebd9] shadow-[0_0_8px_rgba(54,235,217,0.58)]"
                style={{ width: `${energyPct}%` }}
              />
            </div>
            <span className="w-11 text-right tabular-nums text-[#d6fffb]">{snap.energy}%</span>
          </div>
          <div className="flex items-center justify-between pt-0.5 border-t border-[#3b354d] text-[10px] text-[#e6dec8] tabular-nums">
            <span className="text-[#ffd45e]">Gold {snap.coins}</span>
            <span>·</span>
            <span className="text-[#ffd985]">Shards {snap.relicShards}/3</span>
          </div>
        </div>

        {/* Center: Day/Night & Biome + Clear Main Goal + Compass */}
        <div className="flex flex-col items-center gap-1 pointer-events-auto">
          <div className="pixel-panel-dark px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] text-[#f4f1e6] tabular-nums">
            {snap.isNight ? <Moon size={13} className="text-[#b68cff]" /> : <Sun size={13} className="text-[#ffd45e]" />}
            <span>D{snap.day}</span>
            <span aria-hidden="true">·</span>
            <span>{timeStr}</span>
            <span className="hidden lg:inline" aria-hidden="true">·</span>
            <span className={`hidden lg:inline ${snap.isNight ? 'text-[#d2b3ff]' : 'text-[#ffe08a]'}`}>
              {snap.biomeName}
            </span>
          </div>
          <button
            onClick={onOpenQuest}
            title="View Story & Quests (Q)"
            className="bg-[#0e0c18]/90 border border-[#ffe066]/75 px-2.5 py-0.5 text-[10px] text-[#fff6c7] hover:border-[#fff3a6] shadow-[0_0_10px_rgba(255,224,102,0.2)] cursor-pointer max-w-[320px] truncate"
          >
            <span className="text-[#ffd45e] font-bold">Goal:</span> {snap.mainGoal}
          </button>
          {snap.compassTarget && (
            <div className="bg-[#14121d]/85 border border-[#61e6e6]/70 px-2.5 py-0.5 text-[10px] text-[#a3ffff] flex items-center gap-2 tabular-nums">
              <span
                className="inline-block font-bold"
                style={{ transform: `rotate(${(snap.compassTarget.angle * 180) / Math.PI}deg)` }}
              >
                →
              </span>
              <span>
                {snap.compassTarget.label} ({snap.compassTarget.dist}m)
              </span>
            </div>
          )}
        </div>

        {/* Right: Quick Action Buttons (Craft, Map, Quests, Music, Mute, Pause) */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            onClick={onOpenCraft}
            className="pixel-btn px-2.5 py-1.5 bg-[#2d283d] text-[#f4f1e6] flex items-center gap-1.5 text-[11px] cursor-pointer relative"
            title="Crafting (C)"
          >
            <Hammer size={14} className="text-[#ffd45e]" />
            <span className="hidden sm:inline">Craft</span>
            {snap.craftableCount > 0 && (
              <span className="bg-[#3ba85c] text-white text-[9px] px-1 tabular-nums leading-tight">
                {snap.craftableCount}
              </span>
            )}
          </button>

          <button
            onClick={onOpenMap}
            className="pixel-btn px-2.5 py-1.5 bg-[#2d283d] text-[#f4f1e6] flex items-center gap-1.5 text-[11px] cursor-pointer"
            title="World Map (M)"
          >
            <MapIcon size={14} className="text-[#69d6d6]" />
            <span className="hidden sm:inline">Map</span>
          </button>

          <button
            onClick={onOpenQuest}
            className="pixel-btn px-2.5 py-1.5 bg-[#2d283d] text-[#f4f1e6] flex items-center gap-1.5 text-[11px] cursor-pointer relative"
            title="Quests & Secrets (Q)"
          >
            <ScrollText size={14} className="text-[#e6a4ff]" />
            <span className="hidden sm:inline">Quests</span>
            {activeQuestsReady > 0 && (
              <span className="bg-[#f2a629] text-[#1c1410] text-[9px] px-1 font-bold leading-tight">!</span>
            )}
          </button>

          <button
            onClick={onToggleMusic}
            className="pixel-btn p-1.5 bg-[#2d283d] text-[#f4f1e6] cursor-pointer"
            title="Toggle Music"
          >
            <Music size={14} className={snap.musicOn && !snap.muted ? 'text-[#8ee89f]' : 'text-[#6c6382]'} />
          </button>

          <button
            onClick={onToggleMute}
            className="pixel-btn p-1.5 bg-[#2d283d] text-[#f4f1e6] cursor-pointer"
            title="Mute (V)"
          >
            {snap.muted ? <VolumeX size={14} className="text-[#ff738f]" /> : <Volume2 size={14} />}
          </button>

          <button
            onClick={onTogglePause}
            className="pixel-btn p-1.5 bg-[#2d283d] text-[#f4f1e6] cursor-pointer"
            title="Pause (P / Esc)"
          >
            <Pause size={14} />
          </button>
        </div>
      </div>

      {/* Upper notification & boss bar stack (keeps center playfield clear) */}
      <div className="flex flex-col items-center gap-2 mb-auto mt-2 pointer-events-none">
        {snap.bossActive && (
          <div className="w-full max-w-md pixel-panel-dark px-3 py-2">
            <div className="flex items-center justify-between text-[11px] text-[#f2b3ff] mb-1">
              <span className="font-pixel-display text-[10px]">{snap.bossName}</span>
              <span className="tabular-nums">
                {snap.bossHp}/{snap.bossMaxHp}
              </span>
            </div>
            <div className="h-3 bg-[#0e0c14] border border-[#9c5cff]">
              <div
                className="h-full bg-gradient-to-r from-[#7d2bd4] to-[#ff5cb8]"
                style={{ width: `${Math.max(0, (snap.bossHp / snap.bossMaxHp) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {snap.toast && (
          <div
            className="pixel-panel-dark px-4 py-1.5 text-xs text-center max-w-md"
            style={{ color: snap.toast.color, borderColor: snap.toast.color }}
          >
            {snap.toast.text}
          </div>
        )}
      </div>

      {/* Bottom: Hotbar 1-6 */}
      <div className="flex items-end justify-center gap-2 pointer-events-auto">
        <div className="pixel-panel-dark p-1.5 flex items-center gap-1.5">
          {snap.hotbar.map((itemId, i) => {
            const active = i === snap.selectedSlot;
            const qty = itemId ? snap.inventory[itemId] || 0 : 0;
            const def = itemId ? ITEMS[itemId] : null;
            return (
              <button
                key={i}
                onClick={() => onSelectSlot(i)}
                title={def ? `${def.name}: ${def.desc}` : `Slot ${i + 1}`}
                className={`w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center relative cursor-pointer transition-transform ${
                  active
                    ? 'bg-[#3e3459] border-2 border-[#ffe875] shadow-[0_0_14px_rgba(255,224,102,0.52)] -translate-y-0.5'
                    : 'bg-[#14121f] border-2 border-[#4f4669] hover:border-[#b8adcf]'
                }`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] text-[#9d93b0]">{i + 1}</span>
                {itemId && qty > 0 && (
                  <>
                    <ItemIcon id={itemId} size={26} />
                    {qty > 1 && (
                      <span className="absolute bottom-0.5 right-1 text-[9px] font-bold text-[#fff7d1] tabular-nums drop-shadow">
                        {qty}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
