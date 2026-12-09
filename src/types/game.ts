export type ScreenState =
  | 'start'
  | 'character_select'
  | 'zone_select'
  | 'loading'
  | 'playing';

export type HeroClassId = 'knight' | 'ranger' | 'mage';

export type ZoneId =
  | 'village'
  | 'forest'
  | 'lake'
  | 'mountain'
  | 'cave'
  | 'castle'
  | 'enemy_territory';

export type ItemType = 'coin' | 'key' | 'diamond' | 'food' | 'potion' | 'weapon' | 'crystal';

export interface HeroClassDef {
  id: HeroClassId;
  name: string;
  title: string;
  description: string;
  portrait: string;
  primaryColor: number;
  accentColor: number;
  weaponName: string;
  baseHp: number;
  baseStamina: number;
  baseAttack: number;
  moveSpeed: number;
  critChance: number;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  englishName: string;
  description: string;
  center: { x: number; z: number };
  radius: number;
  recommendedLevel: number;
  fogColor: string;
  fogDensity: number;
  themeColor: string;
  unlockRequirement?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  type: ItemType;
  description: string;
  quantity: number;
  usable: boolean;
  healHp?: number;
  restoreStamina?: number;
  attackBonus?: number;
  equipped?: boolean;
}

export interface QuestObjective {
  id: string;
  description: string;
  type: 'collect' | 'kill' | 'visit' | 'talk';
  targetId: string; // item id, enemy type, zone id, or npc id
  required: number;
  current: number;
}

export interface QuestDef {
  id: string;
  title: string;
  giverNpcId: string;
  giverName: string;
  isMain: boolean;
  description: string;
  dialogueOffer: string;
  dialogueProgress: string;
  dialogueComplete: string;
  objectives: QuestObjective[];
  rewardExp: number;
  rewardCoins: number;
  rewardItems?: { id: string; quantity: number }[];
  unlocksZone?: ZoneId;
  prerequisiteQuestId?: string;
}

export interface QuestState {
  id: string;
  status: 'locked' | 'available' | 'active' | 'ready_to_turn_in' | 'completed';
  progress: Record<string, number>;
}

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  zoneId: ZoneId;
  x: number;
  z: number;
  greeting: string;
  cloakColor: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardExp: number;
}

export interface GameSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  masterVolume: number; // 0..1
  dayNightSpeed: number; // 0 (paused), 1 (normal), 3 (fast)
  timeOfDay: number; // 0..1 (0.25 = morning, 0.5 = noon, 0.75 = sunset, 0 = midnight)
  showMobileControls: boolean;
  graphicsQuality: 'high' | 'balanced';
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  amount: number;
  isCrit?: boolean;
  isHeal?: boolean;
  isPlayerHit?: boolean;
}

export interface ToastMessage {
  id: number;
  title: string;
  subtitle?: string;
  variant: 'info' | 'quest' | 'item' | 'level' | 'warning';
}

export interface MiniMapEntity {
  x: number;
  z: number;
  kind: 'enemy' | 'boss' | 'npc' | 'chest' | 'item';
  label?: string;
}

export interface PlayerRuntimeStats {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  level: number;
  exp: number;
  expToNext: number;
  attack: number;
  defense: number;
  coins: number;
  keys: number;
  diamonds: number;
  score: number;
  enemiesDefeated: number;
  chestsOpened: number;
  x: number;
  z: number;
  yaw: number;
  currentZone: ZoneId;
  timeOfDay: number;
  nearbyPrompt: {
    type: 'npc' | 'chest' | 'portal';
    id: string;
    label: string;
  } | null;
}

export interface SaveGameData {
  version: number;
  heroClass: HeroClassId;
  currentZone: ZoneId;
  playerPos: { x: number; z: number };
  level: number;
  exp: number;
  hp: number;
  coins: number;
  keys: number;
  diamonds: number;
  score: number;
  enemiesDefeated: number;
  chestsOpened: number;
  visitedZones: ZoneId[];
  unlockedZones: ZoneId[];
  inventory: InventoryItem[];
  quests: Record<string, QuestState>;
  unlockedAchievements: string[];
  openedChests: string[];
  collectedWorldItems: string[];
  equippedWeaponId: string;
  savedAt: string;
}
