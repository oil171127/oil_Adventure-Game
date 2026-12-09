import React, { useRef, useState } from 'react';
import {
  Backpack,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Gem,
  KeyRound,
  Moon,
  Pause,
  ScrollText,
  Settings,
  Shield,
  Sun,
  Sword,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HERO_CLASSES, QUESTS, ZONE_MAP } from '../data/worldData';
import {
  FloatingDamage,
  GameSettings,
  HeroClassId,
  InventoryItem,
  MiniMapEntity,
  PlayerRuntimeStats,
  QuestState,
  ToastMessage,
} from '../types/game';
import { MiniMap } from './MiniMap';

interface GameHUDProps {
  heroClass: HeroClassId;
  stats: PlayerRuntimeStats;
  miniMapEntities: MiniMapEntity[];
  inventory: InventoryItem[];
  quests: Record<string, QuestState>;
  settings: GameSettings;
  floatingDamages: FloatingDamage[];
  toasts: ToastMessage[];
  isTouchDevice: boolean;
  onOpenInventory: () => void;
  onOpenQuests: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onToggleAudio: () => void;
  onUseItem: (itemId: string) => void;
  onAttack: () => void;
  onJump: () => void;
  onBlock: (active: boolean) => void;
  onInteract: () => void;
  onMobileMove: (x: number, y: number) => void;
  onMobileSprint: (sprint: boolean) => void;
}

function getCompassLabel(yaw: number): string {
  // yaw 0 faces +Z (South in world space); normalize to compass bearing
  const deg = (((Math.PI - yaw) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function getTimeLabel(t: number): { label: string; isNight: boolean } {
  const hour = Math.floor(t * 24) % 24;
  const min = Math.floor((t * 24 * 60) % 60);
  const clock = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  if (hour >= 5 && hour < 8) return { label: `รุ่งอรุณ ${clock}`, isNight: false };
  if (hour >= 8 && hour < 17) return { label: `กลางวัน ${clock}`, isNight: false };
  if (hour >= 17 && hour < 20) return { label: `พลบค่ำ ${clock}`, isNight: false };
  return { label: `กลางคืน ${clock}`, isNight: true };
}

export const GameHUD: React.FC<GameHUDProps> = ({
  heroClass,
  stats,
  miniMapEntities,
  inventory,
  quests,
  settings,
  floatingDamages,
  toasts,
  isTouchDevice,
  onOpenInventory,
  onOpenQuests,
  onOpenSettings,
  onPause,
  onToggleAudio,
  onUseItem,
  onAttack,
  onJump,
  onBlock,
  onInteract,
  onMobileMove,
  onMobileSprint,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [joystickPos, setJoystickPos] = useState({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyActiveRef = useRef(false);

  const heroDef = HERO_CLASSES.find((h) => h.id === heroClass) || HERO_CLASSES[0];
  const zoneDef = ZONE_MAP[stats.currentZone] || ZONE_MAP.village;
  const timeInfo = getTimeLabel(stats.timeOfDay);
  const compass = getCompassLabel(stats.yaw);

  const foodCount = inventory.find((i) => i.id === 'food')?.quantity || 0;
  const potionCount = inventory.find((i) => i.id === 'potion')?.quantity || 0;

  // Active tracked quest
  const activeQuest = QUESTS.find((q) => {
    const st = quests[q.id]?.status;
    return st === 'active' || st === 'ready_to_turn_in';
  });
  const activeQuestState = activeQuest ? quests[activeQuest.id] : null;

  const showTouch = isTouchDevice || settings.showMobileControls;

  const handleJoyPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    joyActiveRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent) => {
    if (!joyActiveRef.current) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent) => {
    if (!joyActiveRef.current) return;
    e.stopPropagation();
    joyActiveRef.current = false;
    setJoystickPos({ x: 0, y: 0 });
    onMobileMove(0, 0);
  };

  const updateJoystick = (cx: number, cy: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = cx - centerX;
    let dy = cy - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoystickPos({ x: dx, y: dy });
    onMobileMove(dx / maxR, dy / maxR);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 md:p-4">
      {/* Floating Damage Numbers */}
      {floatingDamages.map((fd) => (
        <div
          key={fd.id}
          className={`animate-float-damage fixed z-30 font-mono-num font-extrabold pointer-events-none drop-shadow-md ${
            fd.isHeal
              ? 'text-emerald-400 text-lg'
              : fd.isPlayerHit
                ? 'text-rose-400 text-lg'
                : fd.isCrit
                  ? 'text-amber-300 text-2xl'
                  : 'text-white text-base'
          }`}
          style={{ left: fd.x, top: fd.y }}
        >
          {fd.isHeal ? `+${fd.amount}` : fd.isPlayerHit ? `-${fd.amount}` : `${fd.amount}${fd.isCrit ? '!' : ''}`}
        </div>
      ))}

      {/* Top Row: Left Stats | Center Zone & Compass | Right MiniMap & Actions */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Player Status Card */}
        <div className="pointer-events-auto bg-[#0a1020]/90 border border-slate-700/80 rounded-xl p-3 w-56 md:w-64 shadow-xl space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-white truncate max-w-[140px]">
                {heroDef.name}
              </div>
              <div className="text-[11px] text-amber-300 font-mono-num">
                Lv.{stats.level} · ATK {stats.attack} · คะแนน {stats.score}
              </div>
            </div>
          </div>

          {/* HP Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono-num">
              <span className="text-rose-300 font-semibold">HP</span>
              <span className="text-slate-200">
                {stats.hp} / {stats.maxHp}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-150"
                style={{ width: `${Math.max(0, Math.min(100, (stats.hp / stats.maxHp) * 100))}%` }}
              />
            </div>
          </div>

          {/* Stamina Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono-num">
              <span className="text-sky-300 font-semibold">พลังงาน</span>
              <span className="text-slate-200">
                {stats.stamina} / {stats.maxStamina}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-600 to-cyan-400 transition-all duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, (stats.stamina / stats.maxStamina) * 100))}%`,
                }}
              />
            </div>
          </div>

          {/* EXP Bar */}
          <div className="space-y-0.5">
            <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-200"
                style={{
                  width: `${Math.max(0, Math.min(100, (stats.exp / stats.expToNext) * 100))}%`,
                }}
              />
            </div>
          </div>

          {/* Currencies */}
          <div className="pt-1 border-t border-slate-800 flex items-center justify-between text-xs font-mono-num">
            <span className="flex items-center gap-1 text-amber-300" title="เหรียญทอง">
              <Coins className="w-3.5 h-3.5" /> {stats.coins}
            </span>
            <span className="flex items-center gap-1 text-yellow-200" title="กุญแจ">
              <KeyRound className="w-3.5 h-3.5" /> {stats.keys}
            </span>
            <span className="flex items-center gap-1 text-sky-300" title="เพชร">
              <Gem className="w-3.5 h-3.5" /> {stats.diamonds}
            </span>
          </div>
        </div>

        {/* Top-Center Zone, Compass, Time & Active Quest Tracker */}
        <div className="hidden sm:flex flex-col items-center gap-2 max-w-md">
          <div className="bg-[#0a1020]/90 border border-slate-700/80 rounded-xl px-4 py-2 shadow-xl flex items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: zoneDef.themeColor }}
              />
              <span className="font-display font-bold text-sm text-white">{zoneDef.name}</span>
            </div>
            <span className="text-slate-600" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5 text-amber-300 font-mono-num font-bold">
              <Compass className="w-3.5 h-3.5" />
              <span>ทิศ {compass}</span>
            </div>
            <span className="text-slate-600" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5 text-slate-200 font-mono-num">
              {timeInfo.isNight ? (
                <Moon className="w-3.5 h-3.5 text-indigo-300" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span>{timeInfo.label}</span>
            </div>
          </div>

          {activeQuest && activeQuestState && (
            <button
              onClick={onOpenQuests}
              className="pointer-events-auto bg-[#0a1020]/90 hover:bg-[#101930] border border-amber-500/40 rounded-lg px-3.5 py-1.5 text-left transition-colors shadow-lg cursor-pointer"
            >
              <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                <ScrollText className="w-3.5 h-3.5" />
                <span>{activeQuest.title}</span>
              </div>
              <div className="text-[11px] text-slate-200 mt-0.5">
                {activeQuestState.status === 'ready_to_turn_in'
                  ? `สำเร็จแล้ว! กลับไปส่งภารกิจกับ ${activeQuest.giverName}`
                  : activeQuest.objectives
                      .map((o) => {
                        const cur = Math.min(o.required, activeQuestState.progress[o.id] || 0);
                        return `${o.description} (${cur}/${o.required})`;
                      })
                      .join(' · ')}
              </div>
            </button>
          )}
        </div>

        {/* Top-Right MiniMap & Utility Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 bg-[#0a1020]/90 border border-slate-700/80 rounded-xl p-1.5 shadow-xl">
            <button
              onClick={onOpenInventory}
              title="กระเป๋าไอเทม (I)"
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Backpack className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenQuests}
              title="ภารกิจและความสำเร็จ (Q)"
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <ScrollText className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleAudio}
              title="เปิด/ปิดเสียง"
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-200 hover:text-sky-300 transition-colors cursor-pointer"
            >
              {settings.musicEnabled || settings.sfxEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-400" />
              )}
            </button>
            <button
              onClick={onOpenSettings}
              title="ตั้งค่า"
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={onPause}
              title="หยุดเกม (Esc)"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden md:block">
            <MiniMap
              playerX={stats.x}
              playerZ={stats.z}
              playerYaw={stats.yaw}
              entities={miniMapEntities}
              size={132}
            />
          </div>
        </div>
      </div>

      {/* Toast Notifications (Top-Left below status or centered) */}
      <div className="fixed top-44 left-4 z-20 flex flex-col gap-2 max-w-xs pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-lg px-3.5 py-2.5 border shadow-lg text-xs ${
              t.variant === 'level'
                ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                : t.variant === 'quest'
                  ? 'bg-violet-950/95 border-violet-400 text-violet-100'
                  : t.variant === 'warning'
                    ? 'bg-rose-950/95 border-rose-500 text-rose-100'
                    : 'bg-[#0a1020]/95 border-emerald-500/70 text-slate-100'
            }`}
          >
            <div className="font-bold">{t.title}</div>
            {t.subtitle && <div className="text-[11px] opacity-90 mt-0.5">{t.subtitle}</div>}
          </div>
        ))}
      </div>

      {/* Center-Bottom Nearby Interaction Prompt */}
      <div className="flex flex-col items-center gap-2">
        {stats.nearbyPrompt && (
          <button
            onClick={onInteract}
            className="pointer-events-auto px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xl transition-transform active:scale-95 cursor-pointer"
          >
            {stats.nearbyPrompt.label}
          </button>
        )}

        {/* Bottom Dock (PC Quick Actions & Collapsible Control Hints) */}
        <div className="w-full flex items-end justify-between gap-4">
          {/* Mobile Virtual Joystick (Bottom-Left) */}
          {showTouch ? (
            <div
              ref={joyBaseRef}
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerUp}
              onPointerCancel={handleJoyPointerUp}
              className="pointer-events-auto relative w-28 h-28 rounded-full bg-[#0a1020]/80 border-2 border-slate-600/80 flex items-center justify-center touch-none shrink-0"
            >
              <div
                className="w-11 h-11 rounded-full bg-amber-400/90 border-2 border-white shadow-lg pointer-events-none"
                style={{
                  transform: `translate(${joystickPos.x}px, ${joystickPos.y}px)`,
                }}
              />
            </div>
          ) : (
            <div className="w-1" />
          )}

          {/* Center Collapsible Quick-Slot & Action Bar */}
          <div className="pointer-events-auto flex flex-col items-center">
            <button
              onClick={() => setDockCollapsed((c) => !c)}
              className="flex items-center gap-1 px-3 py-0.5 rounded-t-lg bg-[#0a1020]/90 border border-b-0 border-slate-700/80 text-[11px] text-slate-300 hover:text-white cursor-pointer"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> แสดงแถบคำสั่ง
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> ซ่อนแถบ
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="bg-[#0a1020]/92 border border-slate-700/80 rounded-xl px-3 py-2 shadow-2xl flex items-center gap-2 md:gap-3">
                <button
                  onClick={() => onUseItem('food')}
                  disabled={foodCount <= 0}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 border border-slate-700 text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="font-mono-num text-amber-300">[1]</span>
                  <span>แอปเปิล ({foodCount})</span>
                </button>

                <button
                  onClick={() => onUseItem('potion')}
                  disabled={potionCount <= 0}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 border border-slate-700 text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="font-mono-num text-rose-300">[2]</span>
                  <span>ยาฟื้นพลัง ({potionCount})</span>
                </button>

                <button
                  onClick={onAttack}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Sword className="w-3.5 h-3.5" />
                  <span>โจมตี [F]</span>
                </button>

                <button
                  onPointerDown={() => onBlock(true)}
                  onPointerUp={() => onBlock(false)}
                  onPointerLeave={() => onBlock(false)}
                  className="px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>ป้องกัน [C]</span>
                </button>

                <span className="hidden lg:inline text-[11px] text-slate-400 pl-2 border-l border-slate-700">
                  WASD เดิน · Shift วิ่ง · Space กระโดด · ลากเมาส์หมุนกล้อง
                </span>
              </div>
            )}
          </div>

          {/* Mobile Touch Action Buttons (Bottom-Right) */}
          {showTouch ? (
            <div className="pointer-events-auto flex items-end gap-2 shrink-0">
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onMobileSprint(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onMobileSprint(false);
                }}
                onPointerCancel={() => onMobileSprint(false)}
                className="w-12 h-12 rounded-full bg-slate-900/90 border border-slate-600 text-xs font-bold text-sky-300 active:scale-95"
              >
                วิ่ง
              </button>
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onAttack();
                }}
                className="w-14 h-14 rounded-full bg-rose-600/95 border-2 border-rose-300 text-white font-bold flex items-center justify-center shadow-lg active:scale-95"
              >
                <Sword className="w-6 h-6" />
              </button>
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className="w-14 h-14 rounded-full bg-amber-500/95 border-2 border-amber-200 text-slate-950 font-bold text-xs shadow-lg active:scale-95"
              >
                กระโดด
              </button>
            </div>
          ) : (
            <div className="w-1" />
          )}
        </div>
      </div>
    </div>
  );
};
