import React, { useState } from 'react';
import { Flame, Shield, Skull, Sparkles, Sword, Zap } from 'lucide-react';
import { HERO_CLASSES, HeroClassId, SKILL_KEYS, skillUnlockLevel } from '../game/types';

interface TitleScreenProps {
  onStart: (heroClass: HeroClassId) => void;
}

const CLASS_ORDER: HeroClassId[] = ['warrior', 'rogue', 'mage', 'necromancer'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
}) => {
  const [selected, setSelected] = useState<HeroClassId>('warrior');
  const active = HERO_CLASSES[selected];
  const [unavailable,setUnavailable] = useState(false);
  function enterWorld(){
    const gl=document.createElement('canvas').getContext('webgl2');
    if(!gl){setUnavailable(true);return;}
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    onStart(selected);
  }

  return (
    <div className="relative w-full h-full bg-[#0b090e] text-stone-100 overflow-y-auto dungeon-scroll flex flex-col justify-between p-4 sm:p-8 lg:p-12">
      {/* Subtle atmospheric radial glow behind focal area */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(153, 27, 27, 0.22) 0%, rgba(11, 9, 14, 0.96) 62%)',
        }}
      />

      <div className="relative z-10 max-w-6xl w-full mx-auto flex-1 flex flex-col justify-center gap-6 sm:gap-8">
        {/* Header */}
        <header className="text-center max-w-2xl mx-auto">
          <p className="text-xs sm:text-sm font-medium tracking-wider text-amber-500/90 mb-2">
            Тёмное фэнтези · Action RPG от третьего лица
          </p>
          <h1
            className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-wide text-stone-100 leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Тёмный Предел
          </h1>
          <p className="mt-3 text-sm sm:text-base text-stone-400 leading-relaxed">
            Возьмите задание у следопыта и соберитесь в путь. Зелёная тропа для новичков, янтарная для опытных, лиловая для самых смелых.
          </p>
          <a href="?monsters=1" className="inline-block mt-3 text-sm text-amber-400 underline underline-offset-4 hover:text-amber-200">Посмотреть новые модели монстров</a>
        </header>

        {unavailable && <div role="alert" className="fixed top-3 left-3 right-3 z-50 p-4 bg-stone-950 border border-amber-500 rounded-xl text-amber-100 text-center">
          Для 3D нужен WebGL 2. Проверьте аппаратное ускорение или откройте игру в другом браузере.
          <button className="ml-3 underline" onClick={()=>setUnavailable(false)}>Закрыть</button>
        </div>}
        {/* Class Selection + Details Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Class Cards */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {CLASS_ORDER.map((id) => {
              const cls = HERO_CLASSES[id];
              const isSelected = id === selected;
              const Icon =
                id === 'warrior' ? Sword : id === 'rogue' ? Zap : id === 'mage' ? Flame : Skull;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelected(id)}
                  className={`w-full text-left p-4 rounded-xl border transition-all duration-150 flex items-center gap-4 min-h-[72px] ${
                    isSelected
                      ? 'bg-[#1a141d] border-amber-500/70 shadow-lg shadow-black/40'
                      : 'bg-[#120f17] border-stone-800/80 hover:border-stone-700'
                  }`}
                >
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${cls.accentColor}22`,
                      borderColor: `${cls.accentColor}66`,
                      color: cls.accentColor,
                    }}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base sm:text-lg font-bold text-stone-100 truncate">
                        {cls.name}
                      </span>
                      <span className="text-xs text-stone-400 shrink-0">{cls.title}</span>
                    </div>
                    <p className="text-xs text-stone-400 mt-1 line-clamp-1">{cls.description}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Class Dossier */}
          <div className="lg:col-span-7 bg-[#141019] border border-stone-800/90 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-800/80 pb-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-100">
                    {active.name}
                  </h2>
                  <p className="text-sm text-amber-500/90 mt-0.5">{active.title}</p>
                </div>
                <div className="flex items-center gap-4 text-xs sm:text-sm font-mono-num text-stone-300">
                  <span className="flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-red-400" />
                    ОЗ {active.baseHp}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    Мана {active.baseMana}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Skull className="w-4 h-4 text-amber-400" />
                    {active.isRanged ? 'Маг. урон' : 'Урон'} {active.baseDamage}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-sm text-stone-300 leading-relaxed">{active.description}</p>
              <p className="mt-2 px-3 py-2 rounded-lg bg-[#0e0b12] border border-amber-500/30 text-xs text-amber-300/90 leading-snug">
                {active.levelBonusSummary} · +1 очко умения на 2-м, 4-м и каждом 3-м уровне
              </p>

              {/* Skills Grid */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: 'Атака', ...active.skills.basic },
                  ...SKILL_KEYS.flatMap(slot=>{
                    const spec=active.skills[slot];
                    const level=skillUnlockLevel(selected,slot);
                    return spec?[{label:level>1?`С ${level} ур.`:`Навык ${slot.slice(-1)}`,...spec}]:[];
                  }),
                ].map((sk) => (
                  <div
                    key={sk.name}
                    className="p-3 rounded-lg bg-[#0e0b12] border border-stone-800/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-stone-100 truncate">
                        {sk.name}
                      </span>
                      <span className="text-xs text-stone-500 shrink-0">{sk.label}</span>
                    </div>
                    <p className="text-xs text-stone-400 mt-1 leading-snug">{sk.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-3 border-t border-stone-800/80">
              <div className="text-xs text-stone-400 leading-relaxed">
                Сенсорное управление: джойстик слева, навыки справа, свайп по миру — камера, два пальца — масштаб.
                <br className="hidden sm:block" /> На ПК: WASD — движение, Пробел / ЛКМ — удар, Shift — прыжок, 1–4 — навыки, E — взаимодействие, ПКМ + движение мыши — камера, ПКМ + ЛКМ — бег вперёд, колёсико — масштаб.
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={enterWorld}
                  className="px-7 py-3.5 rounded-xl bg-red-700 hover:bg-red-600 active:scale-[0.98] text-white font-display font-bold text-base tracking-wide transition-all shadow-lg shadow-red-950/50 whitespace-nowrap shrink-0 min-h-[48px]"
                >
                  Войти в Мрачный лес
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
