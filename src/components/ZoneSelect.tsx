import React from 'react';
import { ArrowLeft, Compass, Lock, MapPin, Play } from 'lucide-react';
import { ZONES } from '../data/worldData';
import { ZoneId } from '../types/game';

interface ZoneSelectProps {
  selectedZone: ZoneId;
  unlockedZones: ZoneId[];
  onSelectZone: (id: ZoneId) => void;
  onLaunch: (zoneId: ZoneId) => void;
  onBack: () => void;
}

export const ZoneSelect: React.FC<ZoneSelectProps> = ({
  selectedZone,
  unlockedZones,
  onSelectZone,
  onLaunch,
  onBack,
}) => {
  return (
    <div className="w-full h-full overflow-y-auto custom-scroll bg-[#070b14] text-slate-100 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 px-6 md:px-12 py-5 border-b border-slate-800/80">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-medium transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>ย้อนกลับ</span>
        </button>

        <div className="text-center">
          <h2 className="font-display text-xl md:text-2xl font-bold text-amber-400">
            เลือกด่านและดินแดนใน The Lost World
          </h2>
          <p className="text-xs text-slate-400">
            ดินแดนทั้ง 7 เชื่อมต่อกันในโลก Open World — ปลดล็อกจุดวาร์ปเพิ่มเติมเมื่อทำภารกิจสำเร็จ
          </p>
        </div>

        <button
          onClick={() => onLaunch(selectedZone)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>เข้าสู่โลก 3 มิติ</span>
        </button>
      </div>

      {/* Zone Grid */}
      <div className="flex-1 p-6 md:p-10 max-w-6xl mx-auto w-full">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {ZONES.map((zone, idx) => {
            const unlocked = unlockedZones.includes(zone.id);
            const active = selectedZone === zone.id;
            return (
              <div
                key={zone.id}
                onClick={() => unlocked && onSelectZone(zone.id)}
                className={`rounded-xl p-5 border transition-all flex flex-col justify-between gap-4 ${
                  !unlocked
                    ? 'bg-[#0b101d] border-slate-800/70 opacity-75 cursor-not-allowed'
                    : active
                      ? 'bg-[#111c33] border-amber-400 shadow-lg ring-2 ring-amber-400/30 cursor-pointer'
                      : 'bg-[#0e1628] border-slate-800 hover:border-slate-600 cursor-pointer'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                    <span className="font-mono-num">
                      0{idx + 1}. {zone.englishName}
                    </span>
                    <span>แนะนำ Lv.{zone.recommendedLevel}</span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: zone.themeColor }}
                    />
                    <h3 className="font-display text-lg font-bold text-white">{zone.name}</h3>
                  </div>

                  <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">
                    {zone.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  {unlocked ? (
                    <>
                      <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                        <MapPin className="w-3.5 h-3.5" />
                        ปลดล็อกจุดเริ่มต้นแล้ว
                      </span>
                      {active && (
                        <span className="flex items-center gap-1 text-amber-400 font-semibold">
                          <Compass className="w-3.5 h-3.5" />
                          กำลังเลือก
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Lock className="w-3.5 h-3.5 text-amber-500" />
                      {zone.unlockRequirement || 'เดินเท้าสำรวจหรือทำภารกิจเพื่อปลดล็อก'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
