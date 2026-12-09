import { ZONES } from '../data/worldData';
import { ZoneId } from '../types/game';

export const WATER_LEVEL = -1.2;
export const WORLD_PLAY_LIMIT = 152;

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface BridgeDeck {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
}

// Bridges crossing the river and mountain chasm
export const BRIDGES: BridgeDeck[] = [
  // Village -> Magic Lake east bridge
  { minX: 24, maxX: 38, minZ: -6, maxZ: 6, y: 0.45 },
  // Village -> Enemy Territory south bridge
  { minX: 16, maxX: 28, minZ: 38, maxZ: 52, y: 0.45 },
  // Mountain -> Ancient Castle north bridge
  { minX: -6, maxX: 6, minZ: -102, maxZ: -88, y: 7.4 },
];

export function isOnBridge(x: number, z: number): BridgeDeck | null {
  for (const b of BRIDGES) {
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return b;
    }
  }
  return null;
}

export function getRiverCenterX(z: number): number {
  return 31 + Math.sin(z * 0.045) * 9;
}

/**
 * Continuous deterministic terrain heightfield for the entire open world.
 * Smooth ramps connect Village -> Forest -> Lake -> Mountain -> Cave -> Castle -> Enemy Territory.
 */
export function getRawTerrainHeight(x: number, z: number): number {
  // Subtle organic low-poly undulation
  let h =
    Math.sin(x * 0.035) * Math.cos(z * 0.035) * 0.65 +
    Math.sin(x * 0.08 + z * 0.06) * 0.22;

  // Flatten Starting Village plaza around (0, 0)
  const dVillage = Math.hypot(x, z);
  const villageFlat = Math.max(0, 1 - Math.max(0, dVillage - 14) / 22);
  h *= 1 - villageFlat * 0.88;

  // Gentle dip for winding river
  const riverX = getRiverCenterX(z);
  const dRiver = Math.abs(x - riverX);
  if (dRiver < 8 && z > -55 && z < 85) {
    const t = Math.cos((dRiver / 8) * (Math.PI / 2));
    h -= t * t * 2.5;
  }

  // Magic Lake basin at (64, -8)
  const dLake = Math.hypot(x - 64, z + 8);
  if (dLake < 26) {
    const t = Math.cos((dLake / 26) * (Math.PI / 2));
    h -= t * t * 3.1;
  }
  // Waterfall cliff rising behind Magic Lake at (68, -42)
  const dWaterfallCliff = Math.hypot(x - 68, z + 42);
  if (dWaterfallCliff < 22) {
    const t = Math.cos((dWaterfallCliff / 22) * (Math.PI / 2));
    h += t * t * 11.5;
  }

  // Mountain Zone rising smoothly north (-72)
  const dMountain = Math.hypot(x + 8, z + 72);
  if (dMountain < 42) {
    const t = Math.max(0, 1 - dMountain / 42);
    h += t * t * 7.8;
  }

  // Ancient Castle elevated plateau at (0, -124)
  const dCastle = Math.hypot(x, z + 124);
  if (dCastle < 34) {
    const t = Math.min(1, Math.max(0, 1 - Math.max(0, dCastle - 22) / 12));
    h = Math.max(h, t * 7.2);
  }

  // Treasure Cave alcove plateau at (74, -74)
  const dCave = Math.hypot(x - 74, z + 74);
  if (dCave < 26) {
    const t = Math.min(1, Math.max(0, 1 - Math.max(0, dCave - 16) / 10));
    h = Math.max(h, t * 2.2);
  }

  // Enemy Territory volcanic crater rim at (48, 86)
  const dEnemy = Math.hypot(x - 48, z - 86);
  if (dEnemy < 38) {
    const rim = Math.exp(-Math.pow((dEnemy - 28) / 8, 2)) * 3.4;
    h += rim;
  }

  // Outer natural mountain ring perimeter beyond WORLD_PLAY_LIMIT (152..240)
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 148) {
    const t = (edgeDist - 148) / 55;
    const ridgeNoise = 0.75 + 0.35 * Math.sin(x * 0.11) * Math.cos(z * 0.11);
    h += t * t * 28 * ridgeNoise;
  }

  return h;
}

export function getGroundHeight(x: number, z: number): number {
  const bridge = isOnBridge(x, z);
  const raw = getRawTerrainHeight(x, z);
  if (bridge) {
    return Math.max(raw, bridge.y);
  }
  return raw;
}

export function getZoneAt(x: number, z: number): ZoneId {
  let closest: ZoneId = 'village';
  let bestScore = Infinity;

  for (const zone of ZONES) {
    const dist = Math.hypot(x - zone.center.x, z - zone.center.z);
    const normalized = dist / zone.radius;
    if (normalized < bestScore) {
      bestScore = normalized;
      closest = zone.id;
    }
  }
  return closest;
}

export function resolveObstacleCollisions(
  x: number,
  z: number,
  playerRadius: number,
  colliders: CircleCollider[]
): { x: number; z: number } {
  let rx = Math.max(-WORLD_PLAY_LIMIT, Math.min(WORLD_PLAY_LIMIT, x));
  let rz = Math.max(-WORLD_PLAY_LIMIT, Math.min(WORLD_PLAY_LIMIT, z));

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minDist = playerRadius + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = minDist - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      }
    }
  }

  return { x: rx, z: rz };
}
