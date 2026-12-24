import { ITEMS, ItemId } from '../../shared/types.ts';

interface Props {
  id: ItemId;
  size?: number;
}

export function ItemIcon({ id, size = 28 }: Props) {
  const def = ITEMS[id];
  const col = def.color;

  // Isometric voxel block icon
  if (def.category === 'block' && id !== 'torch' && id !== 'fence') {
    const isGrass = id === 'grass';
    const topCol = isGrass ? '#69b048' : col;
    const leftCol = isGrass ? '#7b5537' : shade(col, 0.82);
    const rightCol = isGrass ? '#63432a' : shade(col, 0.64);
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
        <polygon points="12,3 21,8 12,13 3,8" fill={topCol} stroke="#0f1419" strokeWidth="1.1" />
        <polygon points="3,8 12,13 12,21 3,16" fill={leftCol} stroke="#0f1419" strokeWidth="1.1" />
        <polygon points="21,8 12,13 12,21 21,16" fill={rightCol} stroke="#0f1419" strokeWidth="1.1" />
        {id === 'glass' && <line x1="7" y1="6.5" x2="11" y2="9" stroke="#ffffff" strokeWidth="1.4" opacity="0.8" />}
        {id === 'lamp' && <circle cx="12" cy="12" r="2.5" fill="#fef9c3" />}
        {id === 'chest' && <rect x="10.5" y="13" width="3" height="2.6" fill="#e2e8f0" stroke="#0f1419" strokeWidth="0.6" />}
      </svg>
    );
  }

  if (id === 'torch') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="10.5" y="9" width="3" height="12" fill="#7c532e" stroke="#0f1419" strokeWidth="1" />
        <polygon points="12,2 16,8 12,10 8,8" fill="#f97316" stroke="#0f1419" strokeWidth="1" />
        <rect x="10.5" y="5" width="3" height="3" fill="#fef08a" />
      </svg>
    );
  }

  if (id === 'fence') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="4" width="4" height="17" fill="#9e7242" stroke="#0f1419" strokeWidth="1" />
        <rect x="16" y="4" width="4" height="17" fill="#9e7242" stroke="#0f1419" strokeWidth="1" />
        <rect x="3" y="8" width="18" height="3" fill="#b48752" stroke="#0f1419" strokeWidth="1" />
        <rect x="3" y="14" width="18" height="3" fill="#b48752" stroke="#0f1419" strokeWidth="1" />
      </svg>
    );
  }

  // Swords
  if (def.toolType === 'sword') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <line x1="6" y1="18" x2="18" y2="6" stroke={col} strokeWidth="4" strokeLinecap="square" />
        <line x1="6" y1="18" x2="18" y2="6" stroke="#0f1419" strokeWidth="0.9" />
        <line x1="7" y1="12" x2="12" y2="17" stroke="#94a3b8" strokeWidth="2.8" />
        <line x1="4" y1="20" x2="7.5" y2="16.5" stroke="#6b4423" strokeWidth="3.2" />
      </svg>
    );
  }

  // Pickaxe
  if (def.toolType === 'pick') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <line x1="5" y1="19" x2="17" y2="7" stroke="#855a30" strokeWidth="3" />
        <path d="M9 5 Q15 4 20 10 L18 12 Q14 7.5 10 8 Z" fill={col} stroke="#0f1419" strokeWidth="1" />
      </svg>
    );
  }

  // Axe
  if (def.toolType === 'axe') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <line x1="6" y1="19" x2="17" y2="8" stroke="#855a30" strokeWidth="3" />
        <polygon points="12,5 20,6 19,13 13,11" fill={col} stroke="#0f1419" strokeWidth="1" />
      </svg>
    );
  }

  // Bow & Fishing Rod
  if (def.toolType === 'bow') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 19 Q5 6 19 5" fill="none" stroke="#8d5f32" strokeWidth="3.2" />
        <line x1="6" y1="19" x2="19" y2="5" stroke="#e2e8f0" strokeWidth="1.2" />
      </svg>
    );
  }
  if (def.toolType === 'rod') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <line x1="4" y1="20" x2="17" y2="4" stroke="#8d5f32" strokeWidth="2.6" />
        <line x1="17" y1="4" x2="19" y2="17" stroke="#e2e8f0" strokeWidth="1.2" />
        <circle cx="19" cy="18" r="2" fill="#ef4444" stroke="#0f1419" strokeWidth="0.8" />
      </svg>
    );
  }

  // Specific materials & food
  if (id === 'diamond') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,3 20,10 12,21 4,10" fill="#38bdf8" stroke="#0f1419" strokeWidth="1.2" />
        <polygon points="12,3 16,10 12,21 8,10" fill="#7dd3fc" opacity="0.7" />
      </svg>
    );
  }
  if (id === 'medkit') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="6" width="16" height="13" rx="1.5" fill="#f8fafc" stroke="#0f1419" strokeWidth="1.3" />
        <rect x="9" y="3.5" width="6" height="3" fill="#dc2626" stroke="#0f1419" strokeWidth="1" />
        <rect x="10.5" y="9" width="3" height="7" fill="#dc2626" />
        <rect x="8.5" y="11" width="7" height="3" fill="#dc2626" />
      </svg>
    );
  }
  if (id === 'arrow') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <line x1="5" y1="19" x2="18" y2="6" stroke="#a67c52" strokeWidth="2.4" />
        <polygon points="19,5 13,6 18,11" fill="#e2e8f0" stroke="#0f1419" strokeWidth="0.9" />
      </svg>
    );
  }
  if (id === 'raw_fish' || id === 'cooked_fish') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <ellipse cx="11" cy="12" rx="7" ry="4.5" fill={col} stroke="#0f1419" strokeWidth="1.2" />
        <polygon points="17,12 22,8 22,16" fill={shade(col, 0.8)} stroke="#0f1419" strokeWidth="1" />
        <circle cx="8" cy="11" r="1.2" fill="#0f1419" />
      </svg>
    );
  }

  // Generic rounded ingot / food / ore badge
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="6" width="16" height="12" rx="2" fill={col} stroke="#0f1419" strokeWidth="1.3" />
      <rect x="6" y="8" width="6" height="3" fill="#ffffff" opacity="0.32" />
    </svg>
  );
}

function shade(hex: string, factor: number): string {
  const c = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((c & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}
