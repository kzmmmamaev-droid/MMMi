import React, { useMemo, useState } from 'react';
import { Plus, Shield, Sparkles, Sword, Wand2, X } from 'lucide-react';
import { getHandDrawnItemIcon } from '../game/itemIcons';
import { EQUIP_SLOT_LABELS, MATERIAL_META, RARITY_META, SLOT_LABELS } from '../game/loot';
import {
  EquipSlotKey,
  HERO_CLASSES, PASSIVES, magicAttacksPerSecond, canLearnSkill, type PassiveKey,
  HeroAttributes,
  HeroClassId,
  HudSnapshot,
  ItemStats,
  LootItem,
  SkillKey,
} from '../game/types';

interface InventoryModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onEquip: (itemId: string, preferredSlot?: EquipSlotKey) => void;
  onUnequip: (slot: EquipSlotKey) => void;
  onSalvage: (itemId: string) => void;
  onSpendStat: (stat: keyof HeroAttributes) => void;
  onLearn: (key:PassiveKey)=>void;
  onUpgradeSkill: (slot: SkillKey) => void;
}

const STAT_META: { key: keyof HeroAttributes; label: string; desc: string }[] = [
  { key: 'strength', label: 'Сила', desc: '+Физ. урон (кроме вора) и защита броней' },
  { key: 'agility', label: 'Ловкость', desc: '+Урон охотника и шанс крита' },
  { key: 'vitality', label: 'Живучесть', desc: '+12 к максимальному здоровью' },
  { key: 'wisdom', label: 'Мудрость', desc: '+Маг. урон, мана и её регенерация' },
];

type ItemStatKey = keyof ItemStats;

const ITEM_STAT_INFO: {
  key: ItemStatKey;
  label: string;
  unit: string;
  desc: string;
}[] = [
  {
    key: 'magicDamage',
    label: 'Магический урон',
    unit: '',
    desc: 'Усиливает заклинания, залпы хаоса и урон призванных скелетов.',
  },
  {
    key: 'damage',
    label: 'Физический урон',
    unit: '',
    desc: 'Увеличивает базовый урон оружия и физических умений.',
  },
  {
    key: 'armor',
    label: 'Броня',
    unit: '',
    desc: 'Снижает получаемый урон от всех вражеских атак.',
  },
  {
    key: 'maxHp',
    label: 'Запас здоровья',
    unit: ' ОЗ',
    desc: 'Повышает максимальное здоровье героя.',
  },
  {key:'maxMana',label:'Запас маны',unit:' ОМ',desc:'Повышает максимальный запас маны.'},
  {key:'critDamage',label:'Критический урон',unit:'%',desc:'Прибавляется к множителю критического удара. Например, +10% повышает урон с 185% до 195%.'},
  {
    key: 'critChance',
    label: 'Шанс крита',
    unit: '%',
    desc: 'Вероятность нанести критический удар с повышенным множителем.',
  },
  {
    key: 'lifeSteal',
    label: 'Вампиризм',
    unit: '%',
    desc: 'Возвращает часть снятого у врага здоровья. От вещей до 3%, с умениями до 10%.',
  },
  {
    key: 'moveSpeed',
    label: 'Скорость бега',
    unit: '%',
    desc: 'Ускоряет перемещение и помогает уклоняться от ударов.',
  },
];

interface StatComparisonRow {
  key: ItemStatKey;
  label: string;
  desc: string;
  unit: string;
  candidateVal: number;
  equippedVal: number;
  delta: number;
}

function buildComparisonRows(
  candidate: LootItem,
  equippedItem: LootItem | null
): StatComparisonRow[] {
  const rows: StatComparisonRow[] = [];
  for (const info of ITEM_STAT_INFO) {
    const candidateVal = candidate.stats[info.key] ?? 0;
    const equippedVal = equippedItem?.stats[info.key] ?? 0;
    if (candidateVal === 0 && equippedVal === 0) continue;
    rows.push({
      key: info.key,
      label: info.label,
      desc: info.desc,
      unit: info.unit,
      candidateVal,
      equippedVal,
      delta: candidateVal - equippedVal,
    });
  }
  return rows;
}

function getTargetCompareSlot(
  item: LootItem,
  equipped: HudSnapshot['equipped'],
  overrideRingSlot?: 'ring1' | 'ring2'
): EquipSlotKey {
  if (item.slot !== 'ring') return item.slot;
  if (overrideRingSlot) return overrideRingSlot;
  if (!equipped.ring1) return 'ring1';
  if (!equipped.ring2) return 'ring2';
  return equipped.ring2.value <= equipped.ring1.value ? 'ring2' : 'ring1';
}

interface PaperDollSlotPos {
  key: EquipSlotKey;
  shortLabel: string;
  topPct: number;
  leftPct: number;
}

const PAPER_DOLL_SLOTS: PaperDollSlotPos[] = [
  { key: 'helmet', shortLabel: 'Шлем', topPct: 11, leftPct: 50 },
  { key: 'amulet', shortLabel: 'Амулет', topPct: 23, leftPct: 82 },
  { key: 'weapon', shortLabel: 'Оружие', topPct: 37, leftPct: 17 },
  { key: 'shield', shortLabel: 'Щит', topPct: 40, leftPct: 83 },
  { key: 'armor', shortLabel: 'Кираса', topPct: 34, leftPct: 50 },
  { key: 'belt', shortLabel: 'Пояс', topPct: 52, leftPct: 50 },
  { key: 'ring1', shortLabel: 'Кольцо I', topPct: 57, leftPct: 17 },
  { key: 'ring2', shortLabel: 'Кольцо II', topPct: 57, leftPct: 83 },
  { key: 'greaves', shortLabel: 'Поножи', topPct: 70, leftPct: 50 },
  { key: 'boots', shortLabel: 'Сапоги', topPct: 88, leftPct: 50 },
];

function getRarityShadow(rarity: LootItem['rarity']): string | undefined {
  if (rarity === 'legendary') return '0 0 18px rgba(249, 115, 22, 0.55)';
  if (rarity === 'rare') return '0 0 13px rgba(234, 179, 8, 0.4)';
  if (rarity === 'magic') return '0 0 10px rgba(59, 130, 246, 0.35)';
  return undefined;
}

const HandDrawnIcon: React.FC<{ item: LootItem; className?: string }> = ({
  item,
  className = 'w-12 h-12',
}) => {
  const src = useMemo(
    () => getHandDrawnItemIcon(item.iconId, item.material, item.rarity),
    [item.iconId, item.material, item.rarity]
  );
  const meta = RARITY_META[item.rarity];
  return (
    <img
      src={src}
      alt={item.name}
      draggable={false}
      referrerPolicy="no-referrer"
      style={{ borderColor: meta.border }}
      className={`${className} rounded-lg object-cover select-none block border bg-[#181818]`}
    />
  );
};

const HeroPaperDollArt: React.FC<{ heroClass: HeroClassId }> = ({ heroClass }) => {
  const palette =
    heroClass === 'warrior'
      ? { body: '#2c2934', trim: '#9a7138', cloak: '#561b1e', accent: '#ea580c' }
      : heroClass === 'rogue'
      ? { body: '#1c2623', trim: '#5f7382', cloak: '#143c2f', accent: '#10b981' }
      : heroClass === 'necromancer'
      ? { body: '#1a2025', trim: '#8fa39d', cloak: '#103533', accent: '#2dd4bf' }
      : { body: '#241c33', trim: '#8750bc', cloak: '#351452', accent: '#a855f7' };

  return (
    <svg
      viewBox="0 0 280 420"
      className="w-full h-full pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="dollAura" cx="50%" cy="42%" r="48%">
          <stop offset="0%" stopColor={palette.accent} stopOpacity="0.2" />
          <stop offset="65%" stopColor={palette.cloak} stopOpacity="0.08" />
          <stop offset="100%" stopColor="#09070d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="armorGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.body} />
          <stop offset="100%" stopColor="#110e17" />
        </linearGradient>
      </defs>

      <ellipse cx="140" cy="185" rx="112" ry="175" fill="url(#dollAura)" />
      <circle
        cx="140"
        cy="170"
        r="92"
        fill="none"
        stroke={palette.trim}
        strokeOpacity="0.16"
        strokeWidth="1"
        strokeDasharray="5 6"
      />
      <ellipse cx="140" cy="390" rx="68" ry="11" fill="#050408" opacity="0.75" />

      <g stroke={palette.trim} strokeOpacity="0.32" strokeWidth="1.2" strokeDasharray="3 3">
        <line x1="154" y1="92" x2="210" y2="96" />
        <line x1="88" y1="154" x2="62" y2="154" />
        <line x1="76" y1="226" x2="58" y2="238" />
        <line x1="204" y1="226" x2="222" y2="238" />
      </g>

      <path
        d="M112 232 L134 232 L130 336 L104 336 Z"
        fill="url(#armorGrad)"
        stroke="#0a070f"
        strokeWidth="2.4"
      />
      <path
        d="M146 232 L168 232 L176 336 L150 336 Z"
        fill="url(#armorGrad)"
        stroke="#0a070f"
        strokeWidth="2.4"
      />

      <path
        d="M103 334 L131 334 L131 382 L90 388 L93 366 Z"
        fill="#1a1722"
        stroke={palette.trim}
        strokeWidth="1.8"
      />
      <path
        d="M149 334 L177 334 L187 366 L190 388 L149 382 Z"
        fill="#1a1722"
        stroke={palette.trim}
        strokeWidth="1.8"
      />

      <path
        d="M84 114 L64 186 L74 232 L92 224 L98 164 Z"
        fill="url(#armorGrad)"
        stroke="#0a070f"
        strokeWidth="2.4"
      />
      <path
        d="M196 114 L216 186 L206 232 L188 224 L182 164 Z"
        fill="url(#armorGrad)"
        stroke="#0a070f"
        strokeWidth="2.4"
      />

      <path
        d="M72 114 Q92 94 114 112 L106 138 L70 132 Z"
        fill="url(#armorGrad)"
        stroke={palette.trim}
        strokeWidth="2"
      />
      <path
        d="M208 114 Q188 94 166 112 L174 138 L210 132 Z"
        fill="url(#armorGrad)"
        stroke={palette.trim}
        strokeWidth="2"
      />

      <path
        d="M104 104 L140 116 L176 104 L184 162 L166 214 L140 226 L114 214 L96 162 Z"
        fill="url(#armorGrad)"
        stroke={palette.trim}
        strokeWidth="2.2"
      />
      <path
        d="M140 116 L140 224"
        stroke={palette.trim}
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />

      <rect
        x="110"
        y="206"
        width="60"
        height="18"
        rx="3"
        fill="#17131d"
        stroke={palette.trim}
        strokeWidth="2"
      />
      <rect
        x="133"
        y="204"
        width="14"
        height="22"
        rx="2"
        fill={palette.trim}
        stroke="#0a070f"
        strokeWidth="1.5"
      />

      <path
        d="M124 88 L156 88 L150 108 L130 108 Z"
        fill="#191620"
        stroke={palette.trim}
        strokeWidth="1.5"
      />

      {heroClass === 'warrior' ? (
        <>
          <path d="M114 48 Q98 34 102 18 Q112 28 122 36 Z" fill="#b8ad99" stroke="#0a070f" strokeWidth="1.8" />
          <path d="M166 48 Q182 34 178 18 Q168 28 158 36 Z" fill="#b8ad99" stroke="#0a070f" strokeWidth="1.8" />
          <path
            d="M116 42 Q140 24 164 42 L166 84 L140 94 L114 84 Z"
            fill="url(#armorGrad)"
            stroke={palette.trim}
            strokeWidth="2.2"
          />
          <rect x="124" y="56" width="32" height="5" fill="#09070d" />
          <circle cx="132" cy="58.5" r="2" fill={palette.accent} />
          <circle cx="148" cy="58.5" r="2" fill={palette.accent} />
        </>
      ) : heroClass === 'necromancer' ? (
        <>
          <path
            d="M140 20 L168 48 L164 88 L140 96 L116 88 L112 48 Z"
            fill="url(#armorGrad)"
            stroke={palette.trim}
            strokeWidth="2"
          />
          <path d="M126 52 L154 52 L150 82 L130 82 Z" fill="#cec5b2" stroke="#0a070f" strokeWidth="1.6" />
          <circle cx="134" cy="64" r="3" fill={palette.accent} />
          <circle cx="146" cy="64" r="3" fill={palette.accent} />
        </>
      ) : (
        <>
          <path
            d="M140 22 Q168 38 166 84 L140 94 L114 84 Q112 38 140 22 Z"
            fill={palette.cloak}
            stroke={palette.trim}
            strokeWidth="2"
          />
          <circle cx="132" cy="58" r="2.6" fill={palette.accent} />
          <circle cx="148" cy="58" r="2.6" fill={palette.accent} />
        </>
      )}
    </svg>
  );
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  hud,
  onClose,
  onEquip,
  onUnequip,
  onSalvage,
  onSpendStat,
  onUpgradeSkill,onLearn,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<EquipSlotKey>('weapon');
  const [compareRingTarget, setCompareRingTarget] = useState<'ring1' | 'ring2'>('ring2');
  const heroCfg = HERO_CLASSES[hud.heroClass];
  const inspectedItem = hud.equipped[selectedSlot];
  const inspectedMeta = inspectedItem ? RARITY_META[inspectedItem.rarity] : null;
  const inspectedMaterial = inspectedItem ? MATERIAL_META[inspectedItem.material] : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5"
      style={{ backgroundColor: 'rgba(6, 5, 9, 0.84)' }}
    >
      <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl bg-[#14101a] border border-stone-700/80 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-800">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-stone-100">
              Снаряжение и характеристики · {heroCfg.name}
            </h2>
            <p className="text-xs text-stone-400 font-mono-num">
              Уровень {hud.level} · Убито врагов: {hud.kills} · Золото: {hud.gold}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-stone-700 flex items-center justify-center text-stone-300 hover:text-white hover:border-stone-500"
            aria-label="Закрыть инвентарь"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto dungeon-scroll p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Combat Summary & Attributes */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 text-xs font-mono-num">
              <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400 flex items-center gap-1.5">
                  <Sword className="w-3.5 h-3.5 text-red-400" /> Физ. урон
                </span>
                <span className="text-stone-100 font-bold">{hud.totalDamage}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400 flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-violet-400" /> Маг. урон
                </span>
                <span className="text-violet-200 font-bold">{hud.totalMagicDamage}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400" /> Броня
                </span>
                <span className="text-stone-100 font-bold">{hud.totalArmor}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Крит
                </span>
                <span className="text-stone-100 font-bold">{hud.critChance}%</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400">Вампиризм{hud.heroClass==='necromancer'?' (база 2%)':''}</span>
                <span className="text-emerald-300 font-bold">{hud.lifeSteal}%</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400">Макс. ОЗ</span>
                <span className="text-stone-100 font-bold">{hud.maxHp}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400">Урон крита</span>
                <span className="text-amber-300 font-bold">{Math.round(hud.critDamageMult*100)}%</span>
              </div>
              {hud.heroClass === 'warrior' && (
                <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between col-span-2 lg:col-span-1">
                  <span className="text-stone-400">Оглушение (удар)</span>
                  <span className="text-amber-300 font-bold">{hud.stunChance}%</span>
                </div>
              )}
              <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between">
                <span className="text-stone-400">Макс. мана</span>
                <span className="text-sky-300 font-bold">{hud.maxMana}</span>
              </div>
              {(hud.heroClass === 'mage' || hud.heroClass === 'necromancer') && (
                <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between col-span-2 lg:col-span-1">
                  <span className="text-stone-400">Маг. атак/сек.</span>
                  <span className="text-violet-300 font-bold">{magicAttacksPerSecond(hud.attributes.wisdom).toFixed(2)}</span>
                </div>
              )}
              {hud.heroClass === 'mage' && (
                <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between col-span-2 lg:col-span-1">
                  <span className="text-stone-400">Область закл.</span>
                  <span className="text-violet-300 font-bold">+{hud.aoeBonusPct}%</span>
                </div>
              )}
              {hud.heroClass === 'necromancer' && (
                <div className="p-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 flex items-center justify-between col-span-2 lg:col-span-1">
                  <span className="text-stone-400">Лимит скелетов</span>
                  <span className="text-teal-300 font-bold">
                    {hud.minionCount} / {hud.maxSkeletons}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#0e0b13] border border-stone-800 p-3.5">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-sm font-semibold text-stone-200">Характеристики</span>
                {hud.statPoints > 0 && (
                  <span className="text-xs font-mono-num font-bold text-amber-400">
                    Очков: {hud.statPoints}
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-2">
                {STAT_META.map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between gap-2 py-1.5 border-b border-stone-800/60 last:border-none"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-stone-200">{s.label}</div>
                      <div className="text-[11px] text-stone-500">{s.desc}{s.key === 'wisdom' && (hud.heroClass === 'mage' || hud.heroClass === 'necromancer') ? ', +1% скорости обычных атак (до +25%)' : ''}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-sm font-bold text-stone-100">
                        {hud.attributes[s.key]}
                      </span>
                      {hud.statPoints > 0 && (
                        <button
                          type="button"
                          onClick={() => onSpendStat(s.key)}
                          className="w-8 h-8 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 flex items-center justify-center"
                          title={`Увеличить ${s.label}`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Skills Upgrade Panel */}
            <div className="rounded-xl bg-[#0e0b13] border border-stone-800 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-stone-200">Умения героя</span>
                {hud.skillPoints > 0 ? (
                  <span className="text-xs font-mono-num font-bold text-amber-400">
                    Очков: {hud.skillPoints}
                  </span>
                ) : (
                  <span className="text-[10px] text-stone-500">+1 на 2, 4 ур. и каждые 3 ур.</span>
                )}
              </div>
              <div className="flex flex-col gap-2">
                {hud.cooldowns
                  .filter((cd): cd is typeof cd & { id: SkillKey } => cd.id !== 'jump')
                  .map((cd) => {
                    const canUpgrade = canLearnSkill(hud.heroClass,cd.id,hud.level,cd.level,hud.skillPoints);
                    return (
                      <div
                        key={cd.id}
                        className="flex items-center justify-between gap-2 py-1.5 border-b border-stone-800/60 last:border-none"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-stone-200 truncate">
                            [{cd.keyHint}] {cd.name}
                          </div>
                          <div className="text-[10px] text-stone-400 leading-snug">
                            {cd.desc}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono-num text-[11px] font-bold text-amber-300">
                            {cd.level===0 ? (hud.level<cd.unlockLevel?`С ${cd.unlockLevel} ур.`:'Не изучено') : `Ур. ${cd.level}/${cd.maxLevel}`}
                          </span>
                          {canUpgrade && (
                            <button
                              type="button"
                              onClick={() => onUpgradeSkill(cd.id)}
                              className="w-7 h-7 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 flex items-center justify-center"
                              title={`${cd.level===0?'Изучить':'Улучшить'} ${cd.name}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
            <div className="rounded-xl bg-[#0e0b13] border border-teal-900 p-3.5">
              <h3 className="text-sm font-bold text-teal-200">Пассивные умения</h3>
              <p className="text-xs text-stone-400 mb-2">Каждый ранг стоит 1 очко умения. Бонус действует постоянно.</p>
              {(['offense','defense'] as const).map(key=>{
                const [name,desc]=PASSIVES[hud.heroClass][key],rank=hud.passives[key];
                return <div key={key} className="flex items-center gap-2 py-2 border-t border-teal-950">
                  <div className="flex-1"><div className="text-xs text-stone-100">{name} · {rank}/3</div>
                    <div className="text-xs text-teal-300">{desc} за ранг</div></div>
                  <button disabled={!hud.skillPoints||rank>=3} title={'Изучить '+name}
                    onClick={()=>onLearn(key)} className="p-3 bg-teal-800 text-white rounded-lg disabled:opacity-30"><Plus size={16}/></button>
                </div>;
              })}
            </div>
          </div>

          {/* Center Column: Dark-Fantasy Character Paper-Doll & Detailed Slot Inspector */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="relative w-full h-[430px] rounded-xl bg-[#0b0810] border border-stone-800 overflow-hidden">
              <HeroPaperDollArt heroClass={hud.heroClass} />

              {PAPER_DOLL_SLOTS.map((slotPos) => {
                const item = hud.equipped[slotPos.key];
                const meta = item ? RARITY_META[item.rarity] : null;
                const isSelected = selectedSlot === slotPos.key;
                return (
                  <button
                    key={slotPos.key}
                    type="button"
                    onClick={() => setSelectedSlot(slotPos.key)}
                    style={{
                      top: `${slotPos.topPct}%`,
                      left: `${slotPos.leftPct}%`,
                      backgroundColor: meta ? 'rgba(13, 10, 18, 0.92)' : 'rgba(13, 10, 18, 0.78)',
                      borderColor: isSelected
                        ? '#f59e0b'
                        : meta
                        ? meta.border
                        : 'rgba(87, 83, 78, 0.55)',
                      boxShadow: item ? getRarityShadow(item.rarity) : undefined,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-[60px] h-[60px] rounded-xl border-2 flex items-center justify-center transition-transform hover:scale-105 ${
                      isSelected ? 'ring-2 ring-amber-400/50' : ''
                    }`}
                    title={
                      item
                        ? `${EQUIP_SLOT_LABELS[slotPos.key]}: ${item.name}`
                        : EQUIP_SLOT_LABELS[slotPos.key]
                    }
                  >
                    {item ? (
                      <>
                        <HandDrawnIcon item={item} className="w-[50px] h-[50px]" />
                        <span className="absolute bottom-0.5 right-1 px-1 rounded bg-black/80 text-[10px] font-mono-num text-stone-200 leading-tight">
                          {item.level}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] leading-tight text-center text-stone-500 px-1 font-medium">
                        {slotPos.shortLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Paper-Doll Slot Detailed Inspector */}
            <div
              className="rounded-xl border p-3.5 min-h-[168px] flex flex-col justify-between"
              style={{
                backgroundColor: inspectedMeta ? inspectedMeta.bg : 'rgba(13, 10, 18, 0.9)',
                borderColor: inspectedMeta ? inspectedMeta.border : 'rgba(68, 64, 60, 0.5)',
              }}
            >
              {inspectedItem && inspectedMeta && inspectedMaterial ? (
                <>
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <HandDrawnIcon item={inspectedItem} className="w-12 h-12 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-stone-300 truncate">
                          {EQUIP_SLOT_LABELS[selectedSlot]} · {inspectedMeta.label} · Ур.{' '}
                          {inspectedItem.level}
                        </div>
                        <div
                          className="font-semibold text-sm truncate"
                          style={{ color: inspectedMeta.color }}
                        >
                          {inspectedItem.name}
                        </div>
                        <div className="text-[11px] text-stone-400 truncate">
                          Материал: {inspectedMaterial.label} · Ценность: {inspectedItem.value} з.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUnequip(selectedSlot)}
                      className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium min-h-[36px] shrink-0"
                    >
                      Снять
                    </button>
                  </div>

                  {/* Detailed stat lines with explanations */}
                  <div className="mt-2.5 pt-2 border-t border-stone-800/70 flex flex-col gap-1.5">
                    {ITEM_STAT_INFO.filter((info) => (inspectedItem.stats[info.key] ?? 0) > 0).map(
                      (info) => {
                        const val = inspectedItem.stats[info.key] ?? 0;
                        return (
                          <div key={info.key} className="text-[11px] leading-snug">
                            <div className="flex items-center justify-between text-stone-100 font-medium">
                              <span>{info.label}</span>
                              <span className="font-mono-num text-amber-300 font-bold">
                                +{val}
                                {info.unit}
                              </span>
                            </div>
                            <div className="text-stone-400 text-[10px]">{info.desc}</div>
                          </div>
                        );
                      }
                    )}
                  </div>

                  <div className="mt-2 text-[11px] text-stone-400 italic">
                    {inspectedItem.flavor}
                  </div>
                </>
              ) : (
                <div className="my-auto text-xs text-stone-500 text-center">
                  Слот «{EQUIP_SLOT_LABELS[selectedSlot]}» пуст. Нажмите на предмет в рюкзаке справа, чтобы надеть или сравнить его.
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Backpack with Detailed Descriptions & Red/Green Comparisons */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-stone-200">
                Рюкзак ({hud.inventory.length})
              </span>
              {hud.equipped.ring1 && hud.equipped.ring2 ? (
                <div className="flex items-center gap-1 bg-[#0d0a12] border border-stone-800 p-0.5 rounded-lg text-[11px]">
                  <span className="text-stone-400 px-1.5">Сравн. колец:</span>
                  <button
                    type="button"
                    onClick={() => setCompareRingTarget('ring1')}
                    className={`px-2 py-1 rounded-md transition-colors ${
                      compareRingTarget === 'ring1'
                        ? 'bg-amber-600 text-stone-950 font-semibold'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    К. I
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareRingTarget('ring2')}
                    className={`px-2 py-1 rounded-md transition-colors ${
                      compareRingTarget === 'ring2'
                        ? 'bg-amber-600 text-stone-950 font-semibold'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    К. II
                  </button>
                </div>
              ) : (
                <span className="text-xs text-stone-400">
                  Подбирайте добычу клавишей E
                </span>
              )}
            </div>

            {hud.inventory.length === 0 ? (
              <div className="flex-1 min-h-[260px] rounded-xl border border-dashed border-stone-800 flex items-center justify-center text-sm text-stone-500 p-6 text-center">
                Рюкзак пуст. Побеждайте элитных врагов и боссов, чтобы добыть новое снаряжение.
              </div>
            ) : (
              <div className="flex flex-col gap-3 max-h-[615px] overflow-y-auto dungeon-scroll pr-1">
                {hud.inventory.map((item) => {
                  const meta = RARITY_META[item.rarity];
                  const mat = MATERIAL_META[item.material];
                  const isRing = item.slot === 'ring';
                  const bothRingsFull = Boolean(hud.equipped.ring1 && hud.equipped.ring2);
                  const compareSlot = getTargetCompareSlot(
                    item,
                    hud.equipped,
                    isRing && bothRingsFull ? compareRingTarget : undefined
                  );
                  const equippedTarget = hud.equipped[compareSlot];
                  const compareRows = buildComparisonRows(item, equippedTarget);

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border flex flex-col gap-2.5"
                      style={{
                        backgroundColor: meta.bg,
                        borderColor: meta.border,
                        boxShadow: getRarityShadow(item.rarity),
                      }}
                    >
                      {/* Top Header Row: Icon + Title + Actions */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <HandDrawnIcon item={item} className="w-14 h-14 shrink-0" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-stone-300">
                              <span>{SLOT_LABELS[item.slot]}</span>
                              <span>·</span>
                              <span>{mat.label}</span>
                              <span>·</span>
                              <span>{meta.label}</span>
                              <span>·</span>
                              <span className="font-mono-num">Ур. {item.level}</span>
                            </div>
                            <div
                              className="font-semibold text-sm sm:text-base mt-0.5 truncate"
                              style={{ color: meta.color }}
                            >
                              {item.name}
                            </div>
                            <div className="text-[11px] text-stone-400 truncate">
                              {equippedTarget
                                ? `Сравнение с «${equippedTarget.name}» (${EQUIP_SLOT_LABELS[compareSlot]})`
                                : `Слот «${EQUIP_SLOT_LABELS[compareSlot]}» сейчас пуст`}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isRing && bothRingsFull ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onEquip(item.id, 'ring1')}
                                className="px-2.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs min-h-[40px] whitespace-nowrap"
                                title="Надеть в слот Кольцо I"
                              >
                                К. I
                              </button>
                              <button
                                type="button"
                                onClick={() => onEquip(item.id, 'ring2')}
                                className="px-2.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs min-h-[40px] whitespace-nowrap"
                                title="Надеть в слот Кольцо II"
                              >
                                К. II
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onEquip(item.id)}
                              className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs min-h-[40px] whitespace-nowrap"
                            >
                              Надеть
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSalvage(item.id)}
                            className="px-2.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-mono-num min-h-[40px] whitespace-nowrap"
                          >
                            +{item.value} з.
                          </button>
                        </div>
                      </div>

                      {/* Detailed Stat Breakdown + Red/Green Comparison */}
                      <div className="pt-2 border-t border-stone-800/70 flex flex-col gap-1.5">
                        {compareRows.map((row) => {
                          const isGain = row.delta > 0;
                          const isLoss = row.delta < 0;
                          return (
                            <div key={row.key} className="flex flex-col gap-0.5">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-stone-200 font-medium">{row.label}</span>
                                <div className="flex items-center gap-2 font-mono-num shrink-0">
                                  <span
                                    className={
                                      row.candidateVal > 0 ? 'text-stone-100 font-semibold' : 'text-stone-500'
                                    }
                                  >
                                    {row.candidateVal > 0 ? `+${row.candidateVal}${row.unit}` : `0${row.unit}`}
                                  </span>
                                  <span
                                    className={
                                      isGain
                                        ? 'text-emerald-400 font-bold'
                                        : isLoss
                                        ? 'text-rose-400 font-bold'
                                        : 'text-stone-400'
                                    }
                                  >
                                    {isGain
                                      ? `(▲ +${row.delta}${row.unit})`
                                      : isLoss
                                      ? `(▼ ${row.delta}${row.unit})`
                                      : '(= 0)'}
                                  </span>
                                </div>
                              </div>
                              <div className="text-[11px] text-stone-400 leading-snug">
                                {row.desc}
                              </div>
                            </div>
                          );
                        })}
                        <div className="text-[11px] text-stone-500 italic mt-0.5">
                          {item.flavor}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
