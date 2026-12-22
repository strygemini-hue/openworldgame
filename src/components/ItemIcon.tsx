import { useMemo } from 'react';
import { getAtlas } from '../game/sprites';
import { ItemId } from '../game/types';

const iconUrlCache = new Map<ItemId, string>();

function getIconUrl(id: ItemId): string {
  const cached = iconUrlCache.get(id);
  if (cached) return cached;
  const atlas = getAtlas();
  const c = atlas.items[id];
  const url = c ? c.toDataURL() : '';
  iconUrlCache.set(id, url);
  return url;
}

export function ItemIcon({ id, size = 24, className = '' }: { id: ItemId; size?: number; className?: string }) {
  const src = useMemo(() => getIconUrl(id), [id]);
  if (!src) return null;
  return (
    <img
      src={src}
      alt={id}
      width={size}
      height={size}
      draggable={false}
      className={`pixelated select-none pointer-events-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
