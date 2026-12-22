import { useState } from 'react';
import { X } from 'lucide-react';
import { HudSnapshot, ItemId, ITEMS, Recipe, RECIPES } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface CraftingModalProps {
  snap: HudSnapshot;
  onCraft: (recipeId: string) => void;
  onEquip: (itemId: ItemId) => void;
  onClose: () => void;
}

type Tab = 'all' | 'survival' | 'tools' | 'gear' | 'food' | 'legendary' | 'bag';

export function CraftingModal({ snap, onCraft, onEquip, onClose }: CraftingModalProps) {
  const [tab, setTab] = useState<Tab>('all');

  const isDiscovered = (r: Recipe): boolean => {
    if (!r.discoverWith) return true;
    return r.discoverWith.some((id) => snap.discoveredItems.includes(id));
  };

  const canCraft = (r: Recipe): boolean => {
    if (r.station === 'workbench' && !snap.nearWorkbench) return false;
    if (r.station === 'campfire' && !snap.nearCampfire) return false;
    return (Object.entries(r.ingredients) as [ItemId, number][]).every(
      ([id, count]) => (snap.inventory[id] || 0) >= count
    );
  };

  const visibleRecipes = RECIPES.filter((r) => {
    if (!isDiscovered(r)) return false;
    if (tab === 'all') return true;
    return r.category === tab;
  });

  const bagItems = (Object.entries(snap.inventory) as [ItemId, number][]).filter(([, count]) => count > 0);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'survival', label: 'Camp' },
    { id: 'tools', label: 'Tools' },
    { id: 'gear', label: 'Armor' },
    { id: 'food', label: 'Food' },
    { id: 'legendary', label: 'Relic' },
    { id: 'bag', label: `Bag (${bagItems.length})` },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0b14]/75">
      <div className="pixel-panel w-full max-w-2xl max-h-[84vh] flex flex-col p-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-[#3b354d]">
          <div>
            <h2 className="font-pixel-display text-sm sm:text-base text-[#ffe066]">Crafting & Bag</h2>
            <p className="text-[11px] text-[#c7bfd6] mt-1">
              <span>{snap.nearWorkbench ? 'Workbench: Ready' : 'Workbench: Not nearby'}</span>
              <span aria-hidden="true"> · </span>
              <span>{snap.nearCampfire ? 'Campfire: Lit' : 'Campfire: Not nearby'}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="pixel-btn p-2 bg-[#363147] text-[#f4f1e6] cursor-pointer"
            title="Close (C / Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1.5 py-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1 text-[11px] border-2 cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#ffe066] text-[#1c1410] border-[#fff5b8] font-bold'
                  : 'bg-[#2a2538] text-[#e6dec8] border-[#4d4661] hover:border-[#9d93b0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto pixel-scroll pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {tab === 'bag' ? (
            bagItems.length === 0 ? (
              <p className="text-xs text-[#9d93b0] col-span-full py-8 text-center">Your bag is empty.</p>
            ) : (
              bagItems.map(([id, count]) => {
                const def = ITEMS[id];
                const onBar = snap.hotbar.includes(id);
                const equipable = def.category !== 'resource' && def.category !== 'special';
                return (
                  <div
                    key={id}
                    className="bg-[#252133] border-2 border-[#4d4661] p-2.5 flex items-center gap-3"
                  >
                    <div className="w-10 h-10 bg-[#171521] border border-[#6c6382] flex items-center justify-center shrink-0">
                      <ItemIcon id={id} size={24} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[#f4f1e6] truncate">{def.name}</span>
                        <span className="text-[11px] text-[#ffe066] tabular-nums">x{count}</span>
                      </div>
                      <p className="text-[10px] text-[#b4abbf] truncate">{def.desc}</p>
                    </div>
                    {equipable && (
                      <button
                        onClick={() => onEquip(id)}
                        className="pixel-btn px-2 py-1 text-[10px] bg-[#3b6e8c] text-white cursor-pointer shrink-0"
                      >
                        {onBar ? 'Select' : 'Equip'}
                      </button>
                    )}
                  </div>
                );
              })
            )
          ) : (
            visibleRecipes.map((r) => {
              const def = ITEMS[r.result];
              const ok = canCraft(r);
              const needBench = r.station === 'workbench' && !snap.nearWorkbench;
              const needFire = r.station === 'campfire' && !snap.nearCampfire;
              return (
                <div
                  key={r.id}
                  className={`p-2.5 border-2 flex flex-col gap-2 ${
                    ok ? 'bg-[#282e36] border-[#6bd488]' : 'bg-[#221e2e] border-[#443d57]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-10 h-10 bg-[#14121d] border border-[#6c6382] flex items-center justify-center shrink-0">
                      <ItemIcon id={r.result} size={24} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs text-[#f4f1e6] font-bold truncate">
                          {def.name} {r.count > 1 ? `x${r.count}` : ''}
                        </span>
                        {r.station !== 'hand' && (
                          <span
                            className={`text-[9px] shrink-0 ${
                              needBench || needFire ? 'text-[#ff8585]' : 'text-[#8ce6a3]'
                            }`}
                          >
                            {r.station === 'workbench' ? 'Bench' : 'Fire'}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#b8afc4] leading-snug">{def.desc}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#38314a]">
                    <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] tabular-nums">
                      {(Object.entries(r.ingredients) as [ItemId, number][]).map(([ing, req]) => {
                        const have = snap.inventory[ing] || 0;
                        const enough = have >= req;
                        return (
                          <span key={ing} className={enough ? 'text-[#a6f0b9]' : 'text-[#ff9494]'}>
                            {ITEMS[ing].name} {have}/{req}
                          </span>
                        );
                      })}
                    </div>
                    <button
                      disabled={!ok}
                      onClick={() => onCraft(r.id)}
                      className={`pixel-btn px-3 py-1 text-[10px] cursor-pointer shrink-0 ${
                        ok ? 'bg-[#3ba85c] text-white' : 'bg-[#363147] text-[#9d93b0]'
                      }`}
                    >
                      Craft
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
