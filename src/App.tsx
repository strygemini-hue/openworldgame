import { useEffect, useRef, useState } from 'react';
import { CraftingModal } from './components/CraftingModal';
import { DialogueBox } from './components/DialogueBox';
import { Hud } from './components/Hud';
import { MapModal } from './components/MapModal';
import { QuestModal } from './components/QuestModal';
import { StoryIntro } from './components/StoryIntro';
import { TitleScreen } from './components/TitleScreen';
import { GameEngine } from './game/engine';
import { HudSnapshot } from './game/types';

type ActiveModal = 'none' | 'craft' | 'map' | 'quest' | 'pause' | 'story';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [modal, setModal] = useState<ActiveModal>('none');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (next) => setSnap(next));
    engineRef.current = engine;

    engine.onOpenModal = (kind) => {
      setModal((prev) => {
        const next = prev === kind ? 'none' : kind;
        engine.setModalOpen(next !== 'none');
        return next;
      });
    };

    const preventCtx = (e: MouseEvent) => e.preventDefault();
    canvas.addEventListener('contextmenu', preventCtx);

    return () => {
      canvas.removeEventListener('contextmenu', preventCtx);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const closeModal = () => {
    setModal('none');
    engineRef.current?.setModalOpen(false);
  };

  const openModal = (kind: ActiveModal) => {
    setModal(kind);
    engineRef.current?.setModalOpen(kind !== 'none');
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0c0a14]">
      <canvas
        ref={canvasRef}
        className="block w-full h-full pixelated cursor-crosshair"
      />
      <div className="fixed inset-0 pointer-events-none game-vignette" />

      {snap?.mode === 'TITLE_MENU' && (
        <TitleScreen
          hasSave={snap.hasSave}
          muted={snap.muted}
          onNewGame={() => {
            engineRef.current?.startNewGame();
            openModal('story');
          }}
          onContinue={() => {
            setModal('none');
            engineRef.current?.continueGame();
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {modal === 'story' && <StoryIntro onFinish={closeModal} />}

      {snap && snap.mode === 'PLAYING' && (
        <Hud
          snap={snap}
          onSelectSlot={(s) => engineRef.current?.selectSlot(s)}
          onOpenCraft={() => openModal(modal === 'craft' ? 'none' : 'craft')}
          onOpenMap={() => openModal(modal === 'map' ? 'none' : 'map')}
          onOpenQuest={() => openModal(modal === 'quest' ? 'none' : 'quest')}
          onTogglePause={() => openModal(modal === 'pause' ? 'none' : 'pause')}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleMusic={() => engineRef.current?.toggleMusic()}
        />
      )}

      {snap?.dialogue && snap.mode === 'PLAYING' && modal === 'none' && (
        <DialogueBox
          dialogue={snap.dialogue}
          onQuestAction={(qid) => engineRef.current?.acceptOrTurnInQuest(qid)}
          onClose={() => engineRef.current?.closeDialogue()}
        />
      )}

      {snap && modal === 'craft' && (
        <CraftingModal
          snap={snap}
          onCraft={(id) => engineRef.current?.craft(id)}
          onEquip={(id) => engineRef.current?.equipItem(id)}
          onClose={closeModal}
        />
      )}

      {snap && engineRef.current && modal === 'map' && (
        <MapModal engine={engineRef.current} snap={snap} onClose={closeModal} />
      )}

      {snap && modal === 'quest' && <QuestModal snap={snap} onClose={closeModal} />}

      {snap && modal === 'pause' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0b14]/78">
          <div className="pixel-panel p-6 w-full max-w-sm text-center space-y-4">
            <h2 className="font-pixel-display text-lg text-[#ffe066]">Paused</h2>
            <p className="text-xs text-[#c7bfd6] tabular-nums">
              Day {snap.day} · {snap.biomeName} · Secrets {snap.secretsFound.length}/{snap.secretsTotal}
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={closeModal}
                className="pixel-btn py-2.5 bg-[#3ba85c] text-white text-xs cursor-pointer"
              >
                Resume Game
              </button>
              <button
                onClick={() => {
                  engineRef.current?.saveGame();
                  closeModal();
                }}
                className="pixel-btn py-2.5 bg-[#3b6e8c] text-white text-xs cursor-pointer"
              >
                Save Progress
              </button>
              <button
                onClick={() => {
                  closeModal();
                  engineRef.current?.startNewGame();
                }}
                className="pixel-btn py-2.5 bg-[#453d5c] text-[#f4f1e6] text-xs cursor-pointer"
              >
                Restart New World
              </button>
              <button
                onClick={() => {
                  closeModal();
                  engineRef.current?.saveGame();
                  engineRef.current?.setMode('TITLE_MENU');
                }}
                className="pixel-btn py-2.5 bg-[#2a2538] text-[#d6cedf] text-xs cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {snap?.mode === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1a0c14]/82">
          <div className="pixel-panel p-6 w-full max-w-sm text-center space-y-4">
            <h2 className="font-pixel-display text-lg text-[#ff6b78]">You Fell!</h2>
            <p className="text-xs text-[#d6cedf] leading-relaxed">
              The monsters of the night overwhelmed you on Day {snap.day}. You kept all your gear and discovered secrets!
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.respawnAtVillage()}
                className="pixel-btn py-2.5 bg-[#3ba85c] text-white text-xs cursor-pointer"
              >
                Wake in Village
              </button>
              <button
                onClick={() => engineRef.current?.startNewGame()}
                className="pixel-btn py-2.5 bg-[#363147] text-[#f4f1e6] text-xs cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}

      {snap?.mode === 'VICTORY' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141224]/82">
          <div className="pixel-panel p-6 w-full max-w-md text-center space-y-4 border-[#ffe066]">
            <h2 className="font-pixel-display text-base sm:text-lg text-[#ffe066]">Dawn Blade Forged!</h2>
            <p className="text-xs text-[#f4f1e6] leading-relaxed">
              Sunlight surges across Pixeldale! You conquered the night on Day {snap.day} with{' '}
              {snap.secretsFound.length}/{snap.secretsTotal} secrets uncovered and {snap.monstersDefeated} monsters defeated.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <button
                onClick={() => engineRef.current?.keepExploringAfterVictory()}
                className="pixel-btn px-5 py-2.5 bg-[#f2a629] text-[#1c1410] text-xs font-bold cursor-pointer"
              >
                Keep Exploring
              </button>
              <button
                onClick={() => engineRef.current?.startNewGame()}
                className="pixel-btn px-5 py-2.5 bg-[#363147] text-[#f4f1e6] text-xs cursor-pointer"
              >
                New World
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
