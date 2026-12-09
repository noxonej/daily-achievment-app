import { giftUrl } from './GiftSprite';

export type GiftPhase = 'idle' | 'ready' | 'charge' | 'open' | 'opened';

/**
 * The daily box (premium crate, 2026-12-09). `phase` drives the motion, all transform/opacity:
 * idle (still), ready (the seam breathes, a small hop now and then), charge (the latch flips,
 * the seam fills with the prize's colour, the crate rumbles harder), open (the lid swings back on
 * its hinge and light pours out), opened (lid back, glowing inside). Colour of the light comes
 * from `--seam` (the opening sets it to the prize tier's colour).
 */
export function Gift({ size = 96, phase = 'idle', locked = false, className = '' }: { size?: number; phase?: GiftPhase | 'shake'; locked?: boolean; className?: string }) {
  const p: GiftPhase = phase === 'shake' ? 'charge' : phase;
  const open = p === 'open' || p === 'opened';
  return (
    <span className={`gift is-${p} ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      <img src={giftUrl('plinth')} alt="" className="px-art gift-layer" draggable={false} />
      {p === 'open' && <span className="gift-beam" />}
      <span className="gift-box">
        {open && <img src={giftUrl('lidOpen', { locked })} alt="" className="px-art gift-layer gift-lid-open" draggable={false} />}
        <img src={giftUrl('base', { locked, open })} alt="" className="px-art gift-layer" draggable={false} />
        {p !== 'opened' && <img src={giftUrl('lid', { locked })} alt="" className="px-art gift-layer gift-lid" draggable={false} />}
        {!open && <img src={giftUrl('latch', { locked })} alt="" className="px-art gift-layer gift-latch" draggable={false} />}
        {!locked && (p === 'ready' || p === 'charge' || p === 'open') && <img src={giftUrl('seam')} alt="" className="px-art gift-layer gift-seam" draggable={false} />}
      </span>
      {locked && (
        <span className="gift-lock">
          <svg viewBox="0 0 8 8" width="100%" height="100%" shapeRendering="crispEdges">
            <rect x="1" y="3" width="6" height="5" fill="#0b0c10" />
            <rect x="2" y="4" width="4" height="3" fill="#c3c8d0" />
            <rect x="2" y="1" width="1" height="2" fill="#0b0c10" />
            <rect x="5" y="1" width="1" height="2" fill="#0b0c10" />
            <rect x="3" y="0" width="2" height="1" fill="#0b0c10" />
            <rect x="3.5" y="5" width="1" height="1" fill="#0b0c10" />
          </svg>
        </span>
      )}
    </span>
  );
}
