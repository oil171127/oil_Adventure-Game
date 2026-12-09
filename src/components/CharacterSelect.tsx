import React, { useState } from 'react';
import { ArrowLeft, Check, Shield, Sparkles, Sword, Wind } from 'lucide-react';
import { HERO_CLASSES } from '../data/worldData';
import { HeroClassId } from '../types/game';

interface CharacterSelectProps {
  selectedHero: HeroClassId;
  onSelectHero: (id: HeroClassId) => void;
  onConfirm: () => void;
  onBack: () => void;
}

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  selectedHero,
  onSelectHero,
  onConfirm,
  onBack,
}) => {
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});

  return (
    <div className="w-full h-full overflow-y-auto custom-scroll bg-[#070b14] text-slate-100 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 px-6 md:px-12 py-5 border-b border-slate-800/80">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-medium transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>กลับหน้าหลัก</span>
        </button>

        <div className="text-center">
          <h2 className="font-display text-xl md:text-2xl font-bold text-amber-400">
            เลือกตัวละครนักผจญภัย
          </h2>
          <p className="text-xs text-slate-400">เลือกสายอาชีพที่เหมาะกับสไตล์การต่อสู้ของคุณ</p>
        </div>

        <button
          onClick={onConfirm}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>ถัดไป: เลือกดินแดน</span>
        </button>
      </div>

      {/* 3 Hero Cards */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl w-full">
          {HERO_CLASSES.map((hero) => {
            const isSelected = hero.id === selectedHero;
            return (
              <div
                key={hero.id}
                onClick={() => onSelectHero(hero.id)}
                className={`rounded-2xl overflow-hidden border transition-all cursor-pointer flex flex-col bg-[#0e1628] ${
                  isSelected
                    ? 'border-amber-400 shadow-xl ring-2 ring-amber-400/35 -translate-y-1'
                    : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                {/* Portrait */}
                <div className="relative h-64 bg-slate-900 overflow-hidden">
                  {!failedImgs[hero.id] ? (
                    <img
                      src={hero.portrait}
                      alt={hero.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImgs((prev) => ({ ...prev, [hero.id]: true }))
                      }
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950">
                      <Sword className="w-16 h-16 text-amber-400" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0e1628] to-transparent" />
                  {isSelected && (
                    <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-md">
                      <Check className="w-5 h-5 stroke-[3]" />
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="text-xs text-amber-300 font-medium">{hero.title}</div>
                    <h3 className="font-display text-xl font-bold text-white mt-0.5">
                      {hero.name}
                    </h3>
                    <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                      {hero.description}
                    </p>
                  </div>

                  {/* Stats */}
                  <div className="space-y-2.5 pt-3 border-t border-slate-800 text-xs">
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-emerald-400" /> พลังชีวิต (HP)
                      </span>
                      <span className="font-mono-num font-bold text-white">{hero.baseHp}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${(hero.baseHp / 150) * 100}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <Sword className="w-3.5 h-3.5 text-rose-400" /> พลังโจมตี (ATK)
                      </span>
                      <span className="font-mono-num font-bold text-white">{hero.baseAttack}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-rose-500 rounded-full"
                        style={{ width: `${(hero.baseAttack / 34) * 100}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <Wind className="w-3.5 h-3.5 text-sky-400" /> ความเร็ว & คริติคอล
                      </span>
                      <span className="font-mono-num font-bold text-white">
                        {hero.moveSpeed.toFixed(1)} · {Math.round(hero.critChance * 100)}%
                      </span>
                    </div>

                    <div className="pt-2 flex items-center gap-1.5 text-amber-300">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>อาวุธเริ่มต้น: {hero.weaponName}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
