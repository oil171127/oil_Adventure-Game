import React, { useEffect, useRef } from 'react';
import { ZONES } from '../data/worldData';
import { MiniMapEntity } from '../types/game';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  entities: MiniMapEntity[];
  size?: number;
}

export const MiniMap: React.FC<MiniMapProps> = ({
  playerX,
  playerZ,
  playerYaw,
  entities,
  size = 136,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size / 2;
    const scale = 0.72; // world units -> px

    ctx.clearRect(0, 0, size, size);

    // Circular radar background
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.fillStyle = '#09111f';
    ctx.fill();
    ctx.clip();

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (let g = -160; g <= 160; g += 40) {
      const gx = half + (g - playerX) * scale;
      const gz = half + (g - playerZ) * scale;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, gz);
      ctx.lineTo(size, gz);
      ctx.stroke();
    }

    // Draw zone territory rings
    for (const z of ZONES) {
      const zx = half + (z.center.x - playerX) * scale;
      const zz = half + (z.center.z - playerZ) * scale;
      const zr = z.radius * scale;
      ctx.beginPath();
      ctx.arc(zx, zz, zr, 0, Math.PI * 2);
      ctx.fillStyle = `${z.themeColor}22`;
      ctx.fill();
      ctx.strokeStyle = `${z.themeColor}66`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Entities
    for (const ent of entities) {
      const ex = half + (ent.x - playerX) * scale;
      const ez = half + (ent.z - playerZ) * scale;
      if (Math.hypot(ex - half, ez - half) > half - 4) continue;

      if (ent.kind === 'npc') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(ex, ez, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'chest') {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(ex - 2.5, ez - 2.5, 5, 5);
      } else if (ent.kind === 'item') {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(ex, ez, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'boss') {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(ex, ez, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ex, ez, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player directional triangle at center
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Outer compass ring
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // N marker
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', half, 12);
  }, [playerX, playerZ, playerYaw, entities, size]);

  return (
    <div className="flex flex-col items-center gap-1">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="rounded-full shadow-lg"
      />
      <span className="text-[11px] font-mono-num text-slate-300 bg-[#0b1222]/90 px-2 py-0.5 rounded border border-slate-700/80">
        X: {Math.round(playerX)} · Z: {Math.round(playerZ)}
      </span>
    </div>
  );
};
