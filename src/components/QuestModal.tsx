import { X } from 'lucide-react';
import { BIOME_NAMES, HudSnapshot, QUEST_DEFS, QuestId } from '../game/types';

interface QuestModalProps {
  snap: HudSnapshot;
  onClose: () => void;
}

export function QuestModal({ snap, onClose }: QuestModalProps) {
  const questOrder: QuestId[] = ['q_hearth', 'q_tools', 'q_harvest', 'q_secrets', 'q_dawn'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0b14]/78">
      <div className="pixel-panel w-full max-w-2xl max-h-[84vh] flex flex-col p-4">
        <div className="flex items-center justify-between pb-3 border-b-2 border-[#3b354d]">
          <div>
            <h2 className="font-pixel-display text-sm sm:text-base text-[#e6a4ff]">Quests & Secrets</h2>
            <p className="text-[11px] text-[#c7bfd6] mt-1 tabular-nums">
              Secrets {snap.secretsFound.length}/{snap.secretsTotal} · Shards {snap.relicShards}/3 · Slain {snap.monstersDefeated}
            </p>
          </div>
          <button onClick={onClose} className="pixel-btn p-2 bg-[#363147] text-[#f4f1e6] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pixel-scroll pr-1 pt-3 space-y-5">
          {/* Main Story Arc & Clear Goal */}
          <section className="p-3.5 bg-[#181529] border-2 border-[#ffe066] shadow-[0_0_18px_rgba(255,224,102,0.16)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-pixel-display text-[11px] text-[#ffe066]">
                Main Story · Act {snap.storyAct}/4
              </h3>
              <span className="text-[10px] text-[#fff6c7] tabular-nums">
                Shards {snap.relicShards}/3
              </span>
            </div>
            <p className="text-xs text-[#faf6e8] font-bold">{snap.mainGoal}</p>
            <p className="text-[11px] text-[#cfc7de] leading-snug">{snap.mainGoalSub}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[10px]">
              <div
                className={`p-2 border ${
                  snap.secretsFound.includes('sec_oasis')
                    ? 'bg-[#1f2e24] border-[#6bd488] text-[#9effb5]'
                    : 'bg-[#12101f] border-[#453e5c] text-[#d6cedf]'
                }`}
              >
                <div className="font-bold">1. Sun Shard</div>
                <div className="opacity-85">Amber Dunes Oasis (SW)</div>
              </div>
              <div
                className={`p-2 border ${
                  snap.secretsFound.includes('sec_beacon')
                    ? 'bg-[#1f2e24] border-[#6bd488] text-[#9effb5]'
                    : 'bg-[#12101f] border-[#453e5c] text-[#d6cedf]'
                }`}
              >
                <div className="font-bold">2. Frost Shard</div>
                <div className="opacity-85">Light 3 Braziers (NE)</div>
              </div>
              <div
                className={`p-2 border ${
                  snap.wardenDefeated
                    ? 'bg-[#1f2e24] border-[#6bd488] text-[#9effb5]'
                    : 'bg-[#12101f] border-[#453e5c] text-[#d6cedf]'
                }`}
              >
                <div className="font-bold">3. Shadow Shard</div>
                <div className="opacity-85">Night Warden Boss (SE)</div>
              </div>
            </div>
          </section>

          {/* Quests */}
          <section className="space-y-2">
            <h3 className="text-xs text-[#ffe066] font-bold">Side Quests</h3>
            {questOrder.map((qid) => {
              const def = QUEST_DEFS[qid];
              const qs = snap.quests[qid];
              const statusLabel =
                qs.status === 'done'
                  ? 'Completed'
                  : qs.status === 'ready'
                  ? 'Turn In!'
                  : qs.status === 'active'
                  ? `${qs.progress}/${qs.target}`
                  : 'Talk to Giver';
              const statusColor =
                qs.status === 'done'
                  ? 'text-[#7be399]'
                  : qs.status === 'ready'
                  ? 'text-[#ffe066]'
                  : qs.status === 'active'
                  ? 'text-[#89d9ff]'
                  : 'text-[#a39ab5]';

              return (
                <div
                  key={qid}
                  className={`p-3 border-2 ${
                    qs.status === 'done'
                      ? 'bg-[#1c2621] border-[#407a52]'
                      : qs.status === 'ready'
                      ? 'bg-[#2e291c] border-[#f2c138]'
                      : 'bg-[#242030] border-[#474059]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#f4f1e6]">{def.title}</span>
                    <span className={`text-[10px] font-bold tabular-nums ${statusColor}`}>{statusLabel}</span>
                  </div>
                  <p className="text-[11px] text-[#c7bfd6] mt-1 leading-relaxed">{def.summary}</p>
                  <p className="text-[10px] text-[#a39ab5] mt-1.5">
                    {def.giver} · {def.goalLabel} · Reward: {def.rewardText}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Secrets */}
          <section className="space-y-2 pb-2">
            <h3 className="text-xs text-[#69d6d6] font-bold">
              Hidden Secrets ({snap.secretsFound.length}/{snap.secretsTotal})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {snap.allSecrets.map((s) => {
                const found = snap.secretsFound.includes(s.id);
                return (
                  <div
                    key={s.id}
                    className={`p-2.5 border-2 ${
                      found ? 'bg-[#2b291e] border-[#f2c138]' : 'bg-[#1d1a26] border-[#3d374d]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold ${found ? 'text-[#ffe066]' : 'text-[#9d93b0]'}`}>
                        {found ? s.name : 'Unknown Secret'}
                      </span>
                      <span className="text-[9px] text-[#b4abbf]">{BIOME_NAMES[s.biome].split(' ')[0]}</span>
                    </div>
                    <p className="text-[10px] text-[#b8afc4] mt-1 leading-snug">{s.hint}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
