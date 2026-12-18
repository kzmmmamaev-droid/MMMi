import React from 'react';
import { RotateCcw, Skull } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface DeathOverlayProps {
  hud: HudSnapshot;
  isPauseOnly: boolean;
  onResume: () => void;
  onRestart: () => void;
  onChangeClass: () => void;
}

export const DeathOverlay: React.FC<DeathOverlayProps> = ({
  hud,
  isPauseOnly,
  onResume,
  onRestart,
  onChangeClass,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 6, 11, 0.86)' }}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#15101b] border border-stone-700/80 p-6 text-center shadow-2xl">
        <div className="w-14 h-14 mx-auto rounded-full bg-red-950/80 border border-red-700/60 flex items-center justify-center text-red-400 mb-4">
          <Skull className="w-7 h-7" />
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-100">
          {isPauseOnly ? 'Пауза' : 'Вы пали в бою'}
        </h2>
        <p className="text-sm text-stone-400 mt-2">
          {isPauseOnly
            ? 'Тьма замерла в ожидании вашего следующего шага.'
            : 'Ваша душа вернулась к вратам Тёмного Предела.'}
        </p>

        <div className="grid grid-cols-3 gap-2 my-5 p-3 rounded-xl bg-[#0e0b12] border border-stone-800 font-mono-num text-xs">
          <div>
            <div className="text-stone-500">{hud.floorInfo.floor ? 'Этаж' : 'Место'}</div>
            <div className="text-base font-bold text-stone-100 mt-0.5">{hud.floorInfo.floor || 'Лес'}</div>
          </div>
          <div>
            <div className="text-stone-500">Уровень</div>
            <div className="text-base font-bold text-amber-400 mt-0.5">{hud.level}</div>
          </div>
          <div>
            <div className="text-stone-500">Враги</div>
            <div className="text-base font-bold text-red-400 mt-0.5">{hud.kills}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {isPauseOnly && (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-sm min-h-[46px]"
            >
              Продолжить игру
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 rounded-xl bg-red-700 hover:bg-red-600 text-white font-semibold text-sm flex items-center justify-center gap-2 min-h-[46px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isPauseOnly ? 'Начать забег заново' : 'Возродиться на 1 этаже'}</span>
          </button>
          <button
            type="button"
            onClick={onChangeClass}
            className="w-full py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-medium text-sm min-h-[44px]"
          >
            Сменить класс героя
          </button>
        </div>
      </div>
    </div>
  );
};
