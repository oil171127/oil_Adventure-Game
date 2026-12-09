import React, { useState } from 'react';
import {
  Award,
  Backpack,
  BookOpen,
  CheckCircle2,
  Compass,
  Map,
  RotateCcw,
  Save,
  ScrollText,
  Settings,
  Skull,
  Sparkles,
  Sword,
  Trophy,
  X,
} from 'lucide-react';
import { ACHIEVEMENTS, NPCS, QUESTS, ZONES } from '../data/worldData';
import {
  GameSettings,
  InventoryItem,
  PlayerRuntimeStats,
  QuestDef,
  QuestState,
  ZoneId,
} from '../types/game';

/* ================= INVENTORY MODAL ================= */
export const InventoryModal: React.FC<{
  inventory: InventoryItem[];
  equippedWeaponId: string;
  onUseItem: (id: string) => void;
  onClose: () => void;
}> = ({ inventory, equippedWeaponId, onUseItem, onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-[#0b1222] border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Backpack className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">คลังเก็บของ (Inventory)</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scroll grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {inventory.filter((i) => i.quantity > 0).length === 0 ? (
            <div className="col-span-full text-center py-12 text-slate-400">
              ยังไม่มีไอเทมในกระเป๋า ลองออกสำรวจเก็บเหรียญหรือเปิดหีบสมบัติ
            </div>
          ) : (
            inventory
              .filter((i) => i.quantity > 0)
              .map((item) => {
                const isEquipped = item.type === 'weapon' && item.id === equippedWeaponId;
                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                      isEquipped
                        ? 'bg-[#13203b] border-amber-400'
                        : 'bg-[#0f172a] border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-sm text-white">{item.name}</h3>
                        <span className="font-mono-num text-xs font-bold text-amber-300">
                          x{item.quantity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    {item.usable && (
                      <button
                        onClick={() => onUseItem(item.id)}
                        disabled={isEquipped}
                        className={`w-full py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-amber-500/20 text-amber-300 cursor-default'
                            : item.type === 'weapon'
                              ? 'bg-sky-600 hover:bg-sky-500 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        {isEquipped
                          ? 'สวมใส่อยู่'
                          : item.type === 'weapon'
                            ? 'สวมใส่อาวุธ'
                            : 'ใช้งานทันที'}
                      </button>
                    )}
                  </div>
                );
              })
          )}
        </div>
      </div>
    </div>
  );
};

/* ================= QUEST & ACHIEVEMENT MODAL ================= */
export const QuestsModal: React.FC<{
  quests: Record<string, QuestState>;
  unlockedAchievements: string[];
  onClose: () => void;
}> = ({ quests, unlockedAchievements, onClose }) => {
  const [tab, setTab] = useState<'quests' | 'achievements'>('quests');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-[#0b1222] border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <ScrollText className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">ภารกิจและความสำเร็จ</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 px-6 pt-3 border-b border-slate-800">
          <button
            onClick={() => setTab('quests')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              tab === 'quests'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            รายการภารกิจ ({QUESTS.length})
          </button>
          <button
            onClick={() => setTab('achievements')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              tab === 'achievements'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            ความสำเร็จ ({unlockedAchievements.length}/{ACHIEVEMENTS.length})
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scroll space-y-3">
          {tab === 'quests' ? (
            QUESTS.map((q) => {
              const st = quests[q.id];
              const status = st?.status || 'available';
              return (
                <div
                  key={q.id}
                  className={`p-4 rounded-xl border ${
                    status === 'completed'
                      ? 'bg-[#0c1a17] border-emerald-700/60'
                      : status === 'active' || status === 'ready_to_turn_in'
                        ? 'bg-[#121c33] border-amber-500/60'
                        : 'bg-[#0f172a] border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-300">
                      {q.isMain ? 'ภารกิจหลัก' : 'ภารกิจเสริม'} · ผู้มอบหมาย: {q.giverName}
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        status === 'completed'
                          ? 'text-emerald-400'
                          : status === 'ready_to_turn_in'
                            ? 'text-amber-300'
                            : status === 'active'
                              ? 'text-sky-300'
                              : 'text-slate-400'
                      }`}
                    >
                      {status === 'completed'
                        ? 'สำเร็จแล้ว'
                        : status === 'ready_to_turn_in'
                          ? 'พร้อมส่งภารกิจ'
                          : status === 'active'
                            ? 'กำลังดำเนินการ'
                            : 'ยังไม่รับภารกิจ (ไปคุยกับ NPC)'}
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-white mt-1">{q.title}</h3>
                  <p className="text-xs text-slate-300 mt-1">{q.description}</p>

                  <div className="mt-3 space-y-1.5">
                    {q.objectives.map((obj) => {
                      const cur = Math.min(obj.required, st?.progress[obj.id] || 0);
                      return (
                        <div key={obj.id} className="flex items-center justify-between text-xs">
                          <span className="text-slate-200">{obj.description}</span>
                          <span className="font-mono-num text-amber-300">
                            {cur} / {obj.required}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                    รางวัล: +{q.rewardExp} EXP · +{q.rewardCoins} เหรียญทอง
                  </div>
                </div>
              );
            })
          ) : (
            ACHIEVEMENTS.map((ach) => {
              const unlocked = unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
                    unlocked
                      ? 'bg-[#12202b] border-amber-400/70'
                      : 'bg-[#0f172a] border-slate-800 opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Award
                      className={`w-6 h-6 shrink-0 ${
                        unlocked ? 'text-amber-400' : 'text-slate-500'
                      }`}
                    />
                    <div>
                      <h3 className="font-bold text-sm text-white">{ach.title}</h3>
                      <p className="text-xs text-slate-400">{ach.description}</p>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                    {unlocked ? 'ปลดล็อกแล้ว' : `+${ach.rewardExp} EXP`}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

/* ================= NPC DIALOGUE MODAL ================= */
export const NpcDialogueModal: React.FC<{
  npcId: string;
  quests: Record<string, QuestState>;
  onAcceptQuest: (questId: string) => void;
  onCompleteQuest: (questId: string) => void;
  onClose: () => void;
}> = ({ npcId, quests, onAcceptQuest, onCompleteQuest, onClose }) => {
  const npc = NPCS.find((n) => n.id === npcId);
  if (!npc) return null;

  const npcQuests: QuestDef[] = QUESTS.filter((q) => q.giverNpcId === npcId);
  const readyQuest = npcQuests.find((q) => quests[q.id]?.status === 'ready_to_turn_in');
  const activeQuest = npcQuests.find((q) => quests[q.id]?.status === 'active');
  const availableQuest = npcQuests.find(
    (q) => !quests[q.id] || quests[q.id].status === 'available'
  );

  const featured = readyQuest || activeQuest || availableQuest;
  const featuredStatus = featured ? quests[featured.id]?.status || 'available' : null;

  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-black/65 p-4">
      <div className="bg-[#0b1222] border border-amber-500/50 rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs text-amber-300 font-semibold">{npc.role}</div>
            <h3 className="font-display text-xl font-bold text-white">{npc.name}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 text-sm text-slate-100 leading-relaxed">
          {featured
            ? featuredStatus === 'ready_to_turn_in'
              ? featured.dialogueComplete
              : featuredStatus === 'active'
                ? featured.dialogueProgress
                : featured.dialogueOffer
            : npc.greeting}
        </div>

        {featured && (
          <div className="text-xs text-slate-300 space-y-1">
            <div className="font-bold text-amber-300">{featured.title}</div>
            <div>
              รางวัล: +{featured.rewardExp} EXP · +{featured.rewardCoins} เหรียญทอง
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm text-slate-200 cursor-pointer"
          >
            ปิดสนทนา
          </button>

          {featured && featuredStatus === 'available' && (
            <button
              onClick={() => onAcceptQuest(featured.id)}
              className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              รับภารกิจ
            </button>
          )}

          {featured && featuredStatus === 'ready_to_turn_in' && (
            <button
              onClick={() => onCompleteQuest(featured.id)}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>ส่งภารกิจและรับรางวัล</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ================= SETTINGS MODAL ================= */
export const SettingsModal: React.FC<{
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
}> = ({ settings, onUpdate, onResetSave, onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-[#0b1222] border border-slate-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">ตั้งค่าระบบเกม</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between">
            <span>เสียงดนตรีประกอบ (Music)</span>
            <button
              onClick={() => onUpdate({ ...settings, musicEnabled: !settings.musicEnabled })}
              className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                settings.musicEnabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.musicEnabled ? 'เปิดอยู่' : 'ปิด'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span>เสียงเอฟเฟกต์ (SFX)</span>
            <button
              onClick={() => onUpdate({ ...settings, sfxEnabled: !settings.sfxEnabled })}
              className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                settings.sfxEnabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.sfxEnabled ? 'เปิดอยู่' : 'ปิด'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <span>ระดับเสียงรวม</span>
              <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) =>
                onUpdate({ ...settings, masterVolume: parseFloat(e.target.value) })
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-xs text-slate-300">ความเร็วกลางวัน-กลางคืน</div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { v: 0, label: 'หยุดเวลา' },
                { v: 1, label: 'ปกติ' },
                { v: 3, label: 'เร็ว 3x' },
              ].map((opt) => (
                <button
                  key={opt.v}
                  onClick={() => onUpdate({ ...settings, dayNightSpeed: opt.v })}
                  className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    settings.dayNightSpeed === opt.v
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-300 pt-1">เปลี่ยนช่วงเวลาทันที</div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { t: 0.27, label: 'เช้า' },
                { t: 0.5, label: 'เที่ยง' },
                { t: 0.74, label: 'เย็น' },
                { t: 0.02, label: 'กลางคืน' },
              ].map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => onUpdate({ ...settings, timeOfDay: opt.t })}
                  className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span>แสดงปุ่มควบคุมบนหน้าจอ (Touch UI)</span>
            <button
              onClick={() =>
                onUpdate({ ...settings, showMobileControls: !settings.showMobileControls })
              }
              className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                settings.showMobileControls
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.showMobileControls ? 'แสดง' : 'ซ่อน'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <button
            onClick={onResetSave}
            className="text-xs text-rose-400 hover:text-rose-300 underline cursor-pointer"
          >
            ล้างข้อมูลเซฟเกม
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            บันทึกและปิด
          </button>
        </div>
      </div>
    </div>
  );
};

/* ================= PAUSE MENU MODAL ================= */
export const PauseModal: React.FC<{
  unlockedZones: ZoneId[];
  onResume: () => void;
  onSave: () => void;
  onTeleportZone: (zoneId: ZoneId) => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onExitToTitle: () => void;
}> = ({
  unlockedZones,
  onResume,
  onSave,
  onTeleportZone,
  onOpenSettings,
  onOpenGuide,
  onExitToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="bg-[#0b1222] border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <h2 className="font-display text-2xl font-bold text-center text-amber-400">
          หยุดเกมชั่วคราว
        </h2>

        <div className="space-y-2.5">
          <button
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            เล่นต่อ
          </button>

          <button
            onClick={onSave}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4 text-amber-400" /> บันทึกความคืบหน้าลงเครื่อง
          </button>

          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
              <Map className="w-3.5 h-3.5" /> เดินทางด่วน (Fast Travel)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ZONES.map((z) => {
                const ok = unlockedZones.includes(z.id);
                return (
                  <button
                    key={z.id}
                    disabled={!ok}
                    onClick={() => onTeleportZone(z.id)}
                    className={`px-2.5 py-1.5 rounded text-xs text-left truncate cursor-pointer ${
                      ok
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                        : 'bg-slate-950 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    {z.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOpenSettings}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              ตั้งค่าระบบ
            </button>
            <button
              onClick={onOpenGuide}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              คู่มือการเล่น
            </button>
          </div>

          <button
            onClick={onExitToTitle}
            className="w-full py-2.5 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-800 text-rose-200 text-xs font-semibold cursor-pointer"
          >
            กลับหน้าหลัก (Start Screen)
          </button>
        </div>
      </div>
    </div>
  );
};

/* ================= GAME OVER / VICTORY MODAL ================= */
export const GameSummaryModal: React.FC<{
  mode: 'victory' | 'gameover';
  stats: PlayerRuntimeStats;
  completedQuestsCount: number;
  onRestart: () => void;
  onRespawnOrContinue: () => void;
  onExitToTitle: () => void;
}> = ({
  mode,
  stats,
  completedQuestsCount,
  onRestart,
  onRespawnOrContinue,
  onExitToTitle,
}) => {
  const isVictory = mode === 'victory';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div
        className={`bg-[#0b1222] border rounded-2xl w-full max-w-lg p-7 shadow-2xl text-center space-y-5 ${
          isVictory ? 'border-amber-400' : 'border-rose-500'
        }`}
      >
        <div className="flex justify-center">
          {isVictory ? (
            <div className="w-16 h-16 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center">
              <Trophy className="w-8 h-8 text-amber-400" />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-full bg-rose-500/20 border border-rose-500 flex items-center justify-center">
              <Skull className="w-8 h-8 text-rose-400" />
            </div>
          )}
        </div>

        <div>
          <h2
            className={`font-display text-3xl font-extrabold ${
              isVictory ? 'text-amber-400' : 'text-rose-400'
            }`}
          >
            {isVictory ? 'ชัยชนะ! The Lost World สงบสุขแล้ว' : 'พ่ายแพ้ในการต่อสู้ (Game Over)'}
          </h2>
          <p className="text-sm text-slate-300 mt-2">
            {isVictory
              ? 'คุณได้โค่นล้มจอมมารแห่งเงาและปลดปล่อยดินแดนทั้ง 7 จากความมืดมิด!'
              : 'พลังชีวิตของคุณหมดลงแล้ว แต่จิตวิญญาณแห่งผู้กล้าย่อมลุกขึ้นสู้ใหม่ได้เสมอ'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-left bg-slate-900/90 border border-slate-800 rounded-xl p-4 text-xs">
          <div>
            <div className="text-slate-400">คะแนนรวม</div>
            <div className="font-mono-num text-lg font-bold text-amber-300">
              {stats.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-slate-400">เลเวลตัวละคร</div>
            <div className="font-mono-num text-lg font-bold text-white">Lv.{stats.level}</div>
          </div>
          <div>
            <div className="text-slate-400">ศัตรูที่กำจัด</div>
            <div className="font-mono-num text-base font-bold text-rose-300">
              {stats.enemiesDefeated}
            </div>
          </div>
          <div>
            <div className="text-slate-400">ภารกิจสำเร็จ / หีบสมบัติ</div>
            <div className="font-mono-num text-base font-bold text-emerald-300">
              {completedQuestsCount} ภารกิจ · {stats.chestsOpened} หีบ
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            onClick={onRespawnOrContinue}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            {isVictory ? 'สำรวจโลกต่ออย่างอิสระ' : 'ฟื้นคืนชีพที่หมู่บ้านเริ่มต้น'}
          </button>
          <button
            onClick={onRestart}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> เริ่มเล่นใหม่
          </button>
          <button
            onClick={onExitToTitle}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm cursor-pointer"
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    </div>
  );
};

/* ================= GUIDE / MANUAL MODAL ================= */
export const GuideModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="bg-[#0b1222] border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">
              คู่มือการเปิดใช้งานและวิธีเล่น (Player Guide)
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scroll space-y-5 text-sm text-slate-300 leading-relaxed">
          <section className="space-y-2">
            <h3 className="font-bold text-amber-300 flex items-center gap-2">
              <Compass className="w-4 h-4" /> การควบคุมบนคอมพิวเตอร์ (PC)
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-900/80 p-3.5 rounded-xl border border-slate-800">
              <li><strong className="text-white">W / A / S / D หรือลูกศร:</strong> เดินหน้า ถอยหลัง ซ้าย ขวา</li>
              <li><strong className="text-white">Shift (ค้าง):</strong> วิ่งเร็ว (ใช้พลังงาน)</li>
              <li><strong className="text-white">Spacebar:</strong> กระโดดข้ามสิ่งกีดขวาง</li>
              <li><strong className="text-white">ลากเมาส์ / ลูกกลิ้ง:</strong> หมุนมุมกล้อง 360° และซูม</li>
              <li><strong className="text-white">คลิกซ้าย หรือ F:</strong> โจมตีศัตรู</li>
              <li><strong className="text-white">คลิกขวา หรือ C:</strong> ยกโล่ / ตั้งการ์ดป้องกัน</li>
              <li><strong className="text-white">E หรือคลิกที่ NPC/หีบ:</strong> พูดคุยรับภารกิจ / เปิดหีบสมบัติ</li>
              <li><strong className="text-white">I / Q / 1 / 2 / Esc:</strong> กระเป๋า / ภารกิจ / ใช้ไอเทม / หยุดเกม</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-sky-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> การควบคุมบนมือถือและแท็บเล็ต
            </h3>
            <p className="text-xs">
              ใช้วงกลม Virtual Joystick มุมซ้ายล่างเพื่อบังคับทิศทาง และกดปุ่ม โจมตี / วิ่ง / กระโดด มุมขวาล่าง
              สามารถลากนิ้วบนพื้นที่ว่างกลางหน้าจอเพื่อหมุนมุมกล้องได้เช่นกัน (เปิด/ปิดปุ่ม Touch UI ได้ในเมนูตั้งค่า)
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-emerald-300 flex items-center gap-2">
              <Sword className="w-4 h-4" /> เป้าหมายของการผจญภัย (7 ดินแดน)
            </h3>
            <ol className="list-decimal list-inside space-y-1 text-xs">
              <li>เริ่มต้นที่ <strong>หมู่บ้านเริ่มต้น</strong> พูดคุยกับผู้เฒ่าอัลเดนและไลร่าเพื่อรับภารกิจ</li>
              <li>ข้ามสะพานหรือเดินไปทางตะวันตกสู่ <strong>ป่าลึกลับ</strong> ช่วยเหลือพรานคาเอล</li>
              <li>สำรวจ <strong>ทะเลสาบเวทมนตร์</strong> และน้ำตกทางตะวันออก เก็บคริสตัลมานา</li>
              <li>ไต่ขึ้น <strong>ภูเขาสูง</strong> ทางเหนือ และเข้าสู่ <strong>ถ้ำสมบัติ</strong> ทางตะวันออกเฉียงเหนือเพื่อหากุญแจ</li>
              <li>ปลดล็อกและสำรวจ <strong>ปราสาทโบราณ</strong> เพื่อรับอาวุธระดับตำนาน</li>
              <li>มุ่งหน้าลงใต้สู่ <strong>ดินแดนศัตรู</strong> และกำจัด <strong>จอมมารแห่งเงา</strong> เพื่อคว้าชัยชนะ!</li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
};
