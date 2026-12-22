import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { GameEngine } from '../game/engine';
import { HudSnapshot, PropType, TileType, WORLD_SIZE } from '../game/types';
import { idx } from '../game/world';

interface MapModalProps {
  engine: GameEngine;
  snap: HudSnapshot;
  onClose: () => void;
}

const TILE_COLORS: Record<TileType, string> = {
  [TileType.GRASS]: '#5ba84c',
  [TileType.DARK_GRASS]: '#38703c',
  [TileType.FLOWER_GRASS]: '#72c25d',
  [TileType.PATH]: '#c7a16b',
  [TileType.WATER]: '#2e7bc4',
  [TileType.DEEP_WATER]: '#1c4478',
  [TileType.SAND]: '#e3be73',
  [TileType.SNOW]: '#dceaf2',
  [TileType.STONE_FLOOR]: '#79808f',
  [TileType.MARSH_GROUND]: '#3b5448',
  [TileType.BRIDGE]: '#9e6233',
  [TileType.CLIFF]: '#424554',
  [TileType.RUIN_FLOOR]: '#a6987e',
  [TileType.MARSH_WATER]: '#27474a',
  [TileType.OASIS_WATER]: '#2da6ab',
};

export function MapModal({ engine, snap, onClose }: MapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const scale = 3;
    c.width = WORLD_SIZE * scale;
    c.height = WORLD_SIZE * scale;
    ctx.fillStyle = '#14121d';
    ctx.fillRect(0, 0, c.width, c.height);

    const w = engine.world;
    for (let y = 0; y < WORLD_SIZE; y++) {
      for (let x = 0; x < WORLD_SIZE; x++) {
        const i = idx(x, y);
        if (!w.explored[i]) continue;
        ctx.fillStyle = TILE_COLORS[w.tiles[i] as TileType] || '#444';
        ctx.fillRect(x * scale, y * scale, scale, scale);
        const p = w.props[i] as PropType;
        if (p === PropType.CAMPFIRE) {
          ctx.fillStyle = '#ff9633';
          ctx.fillRect(x * scale, y * scale, scale, scale);
        } else if (p === PropType.SHRINE) {
          ctx.fillStyle = '#61e6e6';
          ctx.fillRect(x * scale - 1, y * scale - 1, scale + 2, scale + 2);
        }
      }
    }

    // Discovered secrets (gold stars) & Relic Compass hint rings
    snap.allSecrets.forEach((s) => {
      const found = snap.secretsFound.includes(s.id);
      if (found) {
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(s.tx * scale - 1, s.ty * scale - 1, 5, 5);
      } else if (snap.hasRelicCompass) {
        ctx.strokeStyle = '#ff7b89';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(s.tx * scale - 4, s.ty * scale - 4, 10, 10);
      }
    });

    // Shadow Gate marker
    ctx.fillStyle = '#cf80ff';
    ctx.fillRect(w.shadowGatePos.tx * scale - 2, w.shadowGatePos.ty * scale - 2, 6, 6);

    // Player marker
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(snap.playerTx * scale - 2, snap.playerTy * scale - 2, 6, 6);
    ctx.fillStyle = '#e33b5a';
    ctx.fillRect(snap.playerTx * scale - 1, snap.playerTy * scale - 1, 4, 4);
  }, [engine, snap]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0b14]/78">
      <div className="pixel-panel p-4 flex flex-col items-center gap-3 max-w-lg w-full">
        <div className="w-full flex items-center justify-between border-b-2 border-[#3b354d] pb-2">
          <div>
            <h2 className="font-pixel-display text-sm text-[#69d6d6]">World Map</h2>
            <p className="text-[10px] text-[#c7bfd6] mt-1">
              {snap.biomeName} · Secrets {snap.secretsFound.length}/{snap.secretsTotal}
            </p>
          </div>
          <button onClick={onClose} className="pixel-btn p-2 bg-[#363147] text-[#f4f1e6] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          className="pixelated border-2 border-[#6c6382] bg-[#14121d] w-full max-w-[380px] aspect-square"
        />

        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[10px] text-[#d6cedf]">
          <span className="text-[#ff6e82]">Red: You</span>
          <span className="text-[#ff9c33]">Orange: Campfire</span>
          <span className="text-[#ffe066]">Gold: Secret</span>
          <span className="text-[#cf80ff]">Violet: Shadow Gate</span>
        </div>
      </div>
    </div>
  );
}
