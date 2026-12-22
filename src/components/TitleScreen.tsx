import { Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  hasSave: boolean;
  muted: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({ hasSave, muted, onNewGame, onContinue, onToggleMute }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between p-6 bg-gradient-to-b from-[#14121d]/45 via-[#14121d]/25 to-[#14121d]/80 pointer-events-auto">
      {/* Top right quick mute for school */}
      <div className="w-full flex justify-end">
        <button
          onClick={onToggleMute}
          className="pixel-btn px-3 py-2 bg-[#1c1926]/90 text-[#f4f1e6] flex items-center gap-2 text-xs cursor-pointer"
          title="Toggle Sound (V)"
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          <span>{muted ? 'Sound Off' : 'Sound On'}</span>
        </button>
      </div>

      {/* Center hero title */}
      <div className="flex flex-col items-center text-center max-w-2xl">
        <h1
          className="font-pixel-display text-4xl sm:text-6xl text-[#ffeb7a] tracking-wider leading-tight mb-4"
          style={{
            textShadow:
              '0 0 28px rgba(255, 196, 56, 0.78), 0 0 10px rgba(255, 136, 36, 0.65), 0 6px 0 #6e3110, 4px 0 0 #140d12, -4px 0 0 #140d12, 0 -3px 0 #140d12',
          }}
        >
          PIXELDALE
        </h1>
        <p className="font-pixel-ui text-sm sm:text-base text-[#faf6e8] bg-[#0e0c18]/86 px-4 py-2.5 border-2 border-[#f2e7c9]/75 shadow-[0_0_20px_rgba(0,0,0,0.65)] mb-8 max-w-lg">
          The Sunstone is shattered. Survive the night, recover the 3 Relic Shards, defeat the Night Warden, and forge the Dawn Blade.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          {hasSave && (
            <button
              onClick={onContinue}
              className="pixel-btn px-7 py-3.5 bg-[#3ba85c] text-[#fffdf5] font-pixel-display text-xs sm:text-sm cursor-pointer"
            >
              Continue
            </button>
          )}
          <button
            onClick={onNewGame}
            className={`pixel-btn px-7 py-3.5 font-pixel-display text-xs sm:text-sm cursor-pointer ${
              hasSave ? 'bg-[#363147] text-[#f4f1e6]' : 'bg-[#f2a629] text-[#1c1410]'
            }`}
          >
            {hasSave ? 'New World' : 'Play Game'}
          </button>
        </div>
      </div>

      {/* Crisp bottom controls strip */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] sm:text-xs text-[#e6dec8] bg-[#14121d]/80 px-4 py-2 border-2 border-[#474059]">
        <span>WASD / Arrows: Move</span>
        <span aria-hidden="true">·</span>
        <span>Space / Click: Swing</span>
        <span aria-hidden="true">·</span>
        <span>E: Interact</span>
        <span aria-hidden="true">·</span>
        <span>C: Craft</span>
        <span aria-hidden="true">·</span>
        <span>M: Map</span>
        <span aria-hidden="true">·</span>
        <span>Shift: Dash</span>
      </div>
    </div>
  );
}
