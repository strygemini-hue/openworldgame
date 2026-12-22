import { useEffect, useState } from 'react';
import { DialoguePayload, QuestId } from '../game/types';

interface DialogueBoxProps {
  dialogue: DialoguePayload;
  onQuestAction: (questId: QuestId) => void;
  onClose: () => void;
}

export function DialogueBox({ dialogue, onQuestAction, onClose }: DialogueBoxProps) {
  const fullText = dialogue.lines.join(' ');
  const [shown, setShown] = useState(0);

  useEffect(() => {
    setShown(0);
    const id = window.setInterval(() => {
      setShown((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [fullText]);

  return (
    <div className="fixed inset-x-0 bottom-16 sm:bottom-20 z-30 flex justify-center px-3 pointer-events-auto">
      <div className="pixel-panel w-full max-w-2xl p-3.5 sm:p-4 flex gap-3 sm:gap-4 items-start">
        {/* Crisp CSS pixel NPC portrait */}
        <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 bg-[#14121d] border-2 border-[#e6dec8] relative overflow-hidden">
          <div className="absolute inset-x-2 bottom-0 h-5" style={{ backgroundColor: dialogue.color }} />
          <div className="absolute left-3 right-3 top-4 h-5 bg-[#f2c79d]" />
          <div className="absolute left-2.5 right-2.5 top-2 h-3" style={{ backgroundColor: dialogue.hairColor }} />
          {dialogue.hatColor && (
            <div className="absolute left-1.5 right-1.5 top-1 h-2.5" style={{ backgroundColor: dialogue.hatColor }} />
          )}
          <div className="absolute left-4 top-6 w-1 h-1.5 bg-[#1d1b26]" />
          <div className="absolute right-4 top-6 w-1 h-1.5 bg-[#1d1b26]" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-pixel-display text-[11px] text-[#ffe066]">{dialogue.speaker}</span>
            <span className="text-[#9d93b0]">· {dialogue.role}</span>
          </div>
          <p className="text-xs sm:text-sm text-[#f4f1e6] mt-2 leading-relaxed min-h-[40px]">
            {fullText.slice(0, shown)}
          </p>
          <div className="flex items-center justify-end gap-2 mt-3">
            {dialogue.questAction && (
              <button
                onClick={() => onQuestAction(dialogue.questAction!.questId)}
                className="pixel-btn px-3 py-1.5 text-[11px] bg-[#3ba85c] text-white cursor-pointer"
              >
                {dialogue.questAction.label}
              </button>
            )}
            <button
              onClick={onClose}
              className="pixel-btn px-3 py-1.5 text-[11px] bg-[#363147] text-[#f4f1e6] cursor-pointer"
            >
              Close [E]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
