import React, { useEffect, useState } from 'react';

interface CreatureSpriteProps {
  spriteKey: string;
  backFacing?: boolean;
  pose?: 'idle' | 'attack' | 'hit' | 'faint';
  size?: number;
  className?: string;
}

/**
 * Renders crisp nearest-neighbor animated frames from 8x2 (384x96) Evomon sprite sheets.
 * Row 0 = Front-facing, Row 1 = Back-facing.
 * Cols: 0=Idle1, 1=Blink, 2-3=Walk, 4=Anticipate, 5=Attack, 6=Hit, 7=Faint.
 */
export const CreatureSprite: React.FC<CreatureSpriteProps> = ({
  spriteKey,
  backFacing = false,
  pose = 'idle',
  size = 120,
  className = '',
}) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => (t + 1) % 6), 340);
    return () => window.clearInterval(id);
  }, []);

  let col = 0;
  if (pose === 'idle') {
    col = tick === 4 ? 1 : tick % 2 === 0 ? 0 : 2;
  } else if (pose === 'attack') {
    col = tick % 2 === 0 ? 5 : 4;
  } else if (pose === 'hit') {
    col = 6;
  } else if (pose === 'faint') {
    col = 7;
  }

  const row = backFacing ? 1 : 0;

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(/assets/creatures/${spriteKey}_sheet.png)`,
        backgroundSize: '800% 200%',
        backgroundPosition: `${(col / 7) * 100}% ${row * 100}%`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
      }}
    />
  );
};
