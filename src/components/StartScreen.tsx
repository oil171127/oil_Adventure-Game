import React, { useState } from 'react';
import { BookOpen, Compass, Map, Play, RotateCcw, Shield, Sparkles } from 'lucide-react';
import { SaveGameData } from '../types/game';

interface StartScreenProps {
  savedGame: SaveGameData | null;
  onNewGame: () => void;
  onContinueGame: () => void;
  onOpenZoneSelect: () => void;
  onOpenGuide: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  savedGame,
  onNewGame,
  onContinueGame,
  onOpenZoneSelect,
  onOpenGuide,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-[#070b14]">
      {/* Hero Background Image with Fallback */}
      {!imgError ? (
        <img
          src="/src/assets/images/lost_world_hero_bg_1796793060300.jpg"
          alt="The Lost World Fantasy Landscape"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 70% 25%, rgba(59,130,246,0.28), transparent 45%), radial-gradient(circle at 25% 75%, rgba(16,185,129,0.22), transparent 50%), linear-gradient(180deg, #091224 0%, #070b14 100%)',
          }}
        />
      )}

      {/* Measured Scrim for 4.5:1 Contrast */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#060a14]/95 via-[#060a14]/75 to-[#060a14]/45" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#060a14] via-transparent to-[#060a14]/60" />

      {/* Top Bar (Clean 3-Zone Contract) */}
      <header className="relative z-10 flex items-center justify-between gap-8 px-6 md:px-12 py-5 border-b border-white/10">
        <span className="font-display text-lg md:text-xl font-bold tracking-wider text-amber-400 whitespace-nowrap shrink-0">
          THE LOST WORLD
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
          <button
            onClick={onOpenZoneSelect}
            className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            แผนที่ 7 ดินแดน
          </button>
          <button
            onClick={onOpenGuide}
            className="hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            คู่มือการเล่น
          </button>
        </nav>
        <button
          onClick={onNewGame}
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          เริ่มผจญภัย
        </button>
      </header>

      {/* Main Hero Section */}
      <main className="relative z-10 flex-1 flex items-center px-6 md:px-12 py-8 max-w-6xl">
        <div className="max-w-2xl space-y-6">
          <div className="text-xs md:text-sm font-medium text-amber-300/90 tracking-wide">
            Open World 3D RPG · 7 ดินแดนแห่งการสำรวจ · ระบบกลางวันและกลางคืน
          </div>

          <h1 className="font-display text-4xl md:text-6xl font-extrabold text-white leading-tight [text-wrap:balance]">
            Interactive 3D Adventure: The Lost World
          </h1>

          <p className="text-base md:text-lg text-slate-200 leading-relaxed max-w-xl">
            ก้าวเข้าสู่โลกแฟนตาซี 3 มิติไร้รอยต่อ สำรวจหมู่บ้านเริ่มต้น ป่าลึกลับ ทะเลสาบเวทมนตร์ ภูเขาสูง
            ถ้ำสมบัติ ปราสาทโบราณ และท้าทายจอมมารแห่งเงาเพื่อคืนแสงสว่างสู่แผ่นดิน
          </p>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {savedGame && (
              <button
                onClick={onContinueGame}
                className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-base shadow-lg transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>เล่นต่อจากเดิม (Lv.{savedGame.level})</span>
              </button>
            )}

            <button
              onClick={onNewGame}
              className={`flex items-center gap-2.5 px-6 py-3.5 rounded-xl font-bold text-base shadow-lg transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                savedGame
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {savedGame ? <RotateCcw className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
              <span>{savedGame ? 'เริ่มการผจญภัยใหม่' : 'เข้าสู่โลกผจญภัย'}</span>
            </button>

            <button
              onClick={onOpenZoneSelect}
              className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Map className="w-4 h-4 text-sky-400" />
              <span>เลือกพื้นที่เริ่มต้น</span>
            </button>

            <button
              onClick={onOpenGuide}
              className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-violet-400" />
              <span>คู่มือและปุ่มควบคุม</span>
            </button>
          </div>

          {/* Saved Progress Summary if available */}
          {savedGame && (
            <div className="pt-2 text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>บันทึกอัตโนมัติล่าสุด: เลเวล {savedGame.level}</span>
              <span aria-hidden="true">·</span>
              <span>เหรียญทอง {savedGame.coins}</span>
              <span aria-hidden="true">·</span>
              <span>พื้นที่ที่ค้นพบ {savedGame.visitedZones.length}/7</span>
              <span aria-hidden="true">·</span>
              <span>คะแนน {savedGame.score.toLocaleString()}</span>
            </div>
          )}
        </div>
      </main>

      {/* Quiet Bottom Highlights */}
      <footer className="relative z-10 px-6 md:px-12 py-4 border-t border-white/10 bg-[#070b14]/85 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-6">
          <span className="flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-sky-400" />
            7 พื้นที่ 3 มิติพร้อมระบบฟิสิกส์และน้ำตก
          </span>
          <span className="flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-amber-400" />
            3 สายอาชีพ · ภารกิจหลัก/เสริม · ระบบต่อสู้
          </span>
        </div>
        <span className="text-slate-400">PC (WASD + Mouse) & Mobile Touch Ready</span>
      </footer>
    </div>
  );
};
