import React, { useEffect, useState } from 'react';
import { Plus, X, ScrollText, Backpack, Sparkles, Map, FlaskConical, Shield, Skull, Sword, Coins, Minus } from 'lucide-react';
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
  onPotion: () => void;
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

import {menuTextures,loadMenuFont} from './GameMenu';
import {SkillArt} from './SkillArt';
import {WorldMap} from './WorldMap';
import {clampMapZoom} from '../game/minimapZoom';
import {tribalQuestIds,tribalQuests} from '../game/tribalQuests';
import {hunt,storyCompleteStage,storySites,storyTitle,storyNotes} from '../game/camp';

const TABS = [
 {id:'quests',label:'Квесты',icon:ScrollText},
 {id:'inventory',label:'Инвентарь',icon:Backpack},
 {id:'skills',label:'Скиллы',icon:Sparkles},
 {id:'map',label:'Карта',icon:Map},
] as const;
type Tab = typeof TABS[number]['id'];
type Selection = {kind:'item';id:string}|{kind:'slot';slot:EquipSlotKey}|{kind:'potion'}|null;
const equipSlots=Object.keys(EQUIP_SLOT_LABELS) as EquipSlotKey[];
function ItemIcon({item}:{item:LootItem}){
 return <img draggable={false} src={getHandDrawnItemIcon(item.iconId,item.material,item.rarity)} alt="" className="rpg-item-icon"/>;
}
function Action({children,onClick,disabled=false}:{children:React.ReactNode;onClick:()=>void;disabled?:boolean}){
 return <button type="button" className="rpg-inv-action" onClick={onClick} disabled={disabled}>{children}</button>;
}
function Bar({value,max,color,label}:{value:number;max:number;color:string;label:string}){
 return <div className="rpg-inv-bar" aria-label={label+' '+value+'/'+max}><div style={{width:Math.max(0,Math.min(100,value/Math.max(1,max)*100))+'%',background:color}}/><span>{label} {Math.ceil(value)}/{max}</span></div>;
}
export const InventoryModal: React.FC<InventoryModalProps> = ({hud,onClose,onPotion,onEquip,onUnequip,onSalvage,onSpendStat,onUpgradeSkill,onLearn})=>{
 const [tab,setTab]=useState<Tab>('inventory');
 const [selection,setSelection]=useState<Selection>(null);
 const [ringTarget,setRingTarget]=useState<'ring1'|'ring2'>('ring2');
 const [confirmSale,setConfirmSale]=useState(false);
 const [zoom,setZoom]=useState(1);
 useEffect(()=>{loadMenuFont()},[]);
 const hero=HERO_CLASSES[hud.heroClass];
 const equippedSlot=selection?.kind==='slot'?selection.slot:null;
 const selectedItem=selection?.kind==='item'?hud.inventory.find(i=>i.id===selection.id):equippedSlot?hud.equipped[equippedSlot]:null;
 const meta=selectedItem?RARITY_META[selectedItem.rarity]:null;
 const compareSlot=selectedItem?getTargetCompareSlot(selectedItem,hud.equipped,hud.equipped.ring1&&hud.equipped.ring2?ringTarget:undefined):null;
 const comparison=selectedItem?buildComparisonRows(selectedItem,equippedSlot?null:compareSlot?hud.equipped[compareSlot]:null):[];
 const isPotion=selection?.kind==='potion';
 const select=(s:Selection)=>{setSelection(s);setConfirmSale(false);if(s&&window.matchMedia('(max-width:610px) and (orientation:portrait)').matches)requestAnimationFrame(()=>document.querySelector('.rpg-inspector')?.scrollIntoView({block:'nearest',behavior:'smooth'}))};
 const slotCount=Math.max(24,Math.ceil((hud.inventory.length+1)/6)*6);
 const changeZoom=(factor:number)=>setZoom(z=>clampMapZoom(z*factor,hud.floorInfo.floor===0?'forest':'dungeon'));
 const info=[['Физ. урон',hud.totalDamage],['Маг. урон',hud.totalMagicDamage],['Броня',hud.totalArmor],['Шанс крита',hud.critChance+'%'],['Урон крита',Math.round(hud.critDamageMult*100)+'%'],['Вампиризм',hud.lifeSteal+'%'],...(hud.heroClass==='warrior'?[['Оглушение',hud.stunChance+'%']]:[]),...(hud.heroClass==='mage'?[['Область заклинаний','+'+hud.aoeBonusPct+'%']]:[]),...(hud.heroClass==='mage'||hud.heroClass==='necromancer'?[['Атак/сек.',magicAttacksPerSecond(hud.attributes.wisdom).toFixed(2)]]:[]),...(hud.heroClass==='necromancer'?[['Скелеты',hud.minionCount+'/'+hud.maxSkeletons]]:[])];
 const questComplete=hud.bellStage>=storyCompleteStage;
 const currentStory=storySites[hud.bellStage];
 return <div className="rpg-inventory-overlay" style={menuTextures()} role="dialog" aria-modal="true" aria-label="Меню персонажа">
  <div className="rpg-inventory-shell">
   <nav className="rpg-inv-tabs" aria-label="Разделы персонажа">
    {TABS.map(({id,label,icon:Icon})=><button type="button" key={id} aria-pressed={tab===id} className={'rpg-inv-tab '+(tab===id?'active':'')} onClick={()=>setTab(id)}><Icon aria-hidden="true"/><span>{label}</span>{id==='skills'&&hud.skillPoints>0&&<b>{hud.skillPoints}</b>}</button>)}
    <button type="button" className="rpg-inv-close" onClick={onClose} aria-label="Закрыть меню"><X size={25}/></button>
   </nav>
   <div className={'rpg-inv-body dungeon-scroll '+(tab==='inventory'?'inventory-body':'')}>
   {tab==='inventory'&&<>
    <aside className="rpg-inv-sidebar">
     <section className="rpg-inv-panel rpg-hero-status">
      <div className="rpg-hero-heading"><div className="rpg-hero-emblem">{hud.heroClass==='necromancer'?<Skull/>:hud.heroClass==='mage'?<Sparkles/>:hud.heroClass==='rogue'?<Sword/>:<Shield/>}</div><div><h2>{hero.name}</h2><p>Уровень {hud.level}</p></div></div>
      <Bar value={hud.hp} max={hud.maxHp} color="linear-gradient(#c9503d,#791b13)" label="ОЗ"/>
      <Bar value={hud.mana} max={hud.maxMana} color="linear-gradient(#4bc8e8,#165b99)" label="ОМ"/>
      <Bar value={hud.xp} max={hud.xpToNext} color="linear-gradient(#d2ae52,#82602b)" label="Опыт"/>
      <div className="rpg-gold"><Coins size={16}/> {hud.gold} золота</div>
     </section>
     <section className="rpg-inv-panel"><h3>Снаряжение</h3><div className="rpg-equipped-grid">
      {equipSlots.map(slot=>{const item=hud.equipped[slot];return <button key={slot} type="button" className={'rpg-item-cell '+(equippedSlot===slot?'selected':'')} title={item?.name||EQUIP_SLOT_LABELS[slot]} aria-label={EQUIP_SLOT_LABELS[slot]+': '+(item?.name||'пусто')} style={item?{'--rarity':RARITY_META[item.rarity].border} as React.CSSProperties:undefined} onClick={()=>select({kind:'slot',slot})}>{item?<ItemIcon item={item}/>:<span>{EQUIP_SLOT_LABELS[slot]}</span>}</button>})}
     </div></section>
    </aside>
    <section className="rpg-inv-panel rpg-backpack">
     <div className="rpg-panel-title"><h2>Инвентарь</h2><span>{hud.inventory.length} предметов</span></div>
     <div className="rpg-backpack-grid">
      <button type="button" aria-label={'Зелье здоровья: '+hud.potions} onClick={()=>select({kind:'potion'})} className={'rpg-item-cell rpg-potion-cell '+(isPotion?'selected':'')}><FlaskConical/><span className="rpg-cell-count">{hud.potions}</span></button>
      {hud.inventory.map(item=><button type="button" title={item.name} aria-label={item.name} key={item.id} onClick={()=>select({kind:'item',id:item.id})} className={'rpg-item-cell '+(selection?.kind==='item'&&selection.id===item.id?'selected':'')} style={{'--rarity':RARITY_META[item.rarity].border} as React.CSSProperties}><ItemIcon item={item}/><span className="rpg-cell-count">{item.level}</span></button>)}
      {Array.from({length:slotCount-hud.inventory.length-1},(_,i)=><div className="rpg-item-cell empty" key={'empty'+i} aria-hidden="true"/>)}
     </div>
    </section>
    <section className="rpg-inv-panel rpg-inspector" aria-live="polite">
     <h2>Предмет</h2>
     {isPotion?<><div className="rpg-inspector-head"><FlaskConical className="rpg-potion-large"/><div><h3>Зелье здоровья</h3><p>В наличии: {hud.potions}/{hud.maxPotions}</p></div></div><p>Восстанавливает 45% максимального здоровья.</p><Action disabled={!hud.potions||hud.hp>=hud.maxHp||hud.potionCooldown>0} onClick={onPotion}>Выпить</Action>{hud.potionCooldown>0&&<p>Перезарядка: {hud.potionCooldown.toFixed(1)} сек. (после выхода из меню)</p>}</>:
     selectedItem&&meta?<><div className="rpg-inspector-head"><ItemIcon item={selectedItem}/><div><h3 style={{color:meta.color}}>{selectedItem.name}</h3><p>{SLOT_LABELS[selectedItem.slot]} · {meta.label}</p><p>Уровень {selectedItem.level} · {MATERIAL_META[selectedItem.material].label}</p></div></div>
      <p className="rpg-item-flavor">{selectedItem.flavor}</p>
      {!equippedSlot&&compareSlot&&<p className="rpg-compare-title">{hud.equipped[compareSlot]?'Сравнение: '+hud.equipped[compareSlot]?.name:'Свободный слот: '+EQUIP_SLOT_LABELS[compareSlot]}</p>}
      {!equippedSlot&&selectedItem.slot==='ring'&&hud.equipped.ring1&&hud.equipped.ring2&&<div className="rpg-action-row">{(['ring1','ring2'] as const).map(s=><button type="button" key={s} aria-pressed={ringTarget===s} className="rpg-ring-choice" onClick={()=>setRingTarget(s)}>{EQUIP_SLOT_LABELS[s]}</button>)}</div>}
      <div className="rpg-item-stats">{comparison.map(row=><div key={row.key} title={row.desc}><span>{row.label}</span><strong>+{row.candidateVal}{row.unit}{!equippedSlot&&row.delta!==0&&<em className={row.delta>0?'gain':'loss'}> {row.delta>0?'+':''}{row.delta}{row.unit}</em>}</strong></div>)}</div>
      <p className="rpg-gold"><Coins size={16}/> Ценность: {selectedItem.value} з.</p>
      {equippedSlot?<Action onClick={()=>{onUnequip(equippedSlot);select({kind:'item',id:selectedItem.id})}}>Снять</Action>:<><Action onClick={()=>{onEquip(selectedItem.id,compareSlot??undefined);if(compareSlot)select({kind:'slot',slot:compareSlot})}}>Надеть</Action>
       {confirmSale?<div className="rpg-action-row"><Action onClick={()=>{onSalvage(selectedItem.id);select(null)}}>Да, разобрать</Action><Action onClick={()=>setConfirmSale(false)}>Отмена</Action></div>:<Action onClick={()=>setConfirmSale(true)}>Разобрать · {selectedItem.value} з.</Action>}</>}
     </>:<p className="rpg-inv-hint">{equippedSlot?'Слот «'+EQUIP_SLOT_LABELS[equippedSlot]+'» пуст.':'Выберите предмет, чтобы посмотреть его описание и свойства.'}</p>}
     <details className="rpg-combat-details"><summary>Характеристики героя</summary>{info.map(([label,value])=><div key={label}>{label}<strong>{value}</strong></div>)}</details>
    </section>
   </>}
   {tab==='skills'&&<div className="rpg-skill-layout">
    <section className="rpg-inv-panel"><div className="rpg-panel-title"><h2>Умения {hero.name.toLowerCase()}</h2><span>Очков: {hud.skillPoints}</span></div>
     <div className="rpg-skill-grid">{hud.cooldowns.filter((cd):cd is typeof cd&{id:SkillKey}=>cd.id!=='jump').map(cd=><article key={cd.id} className="rpg-skill-card"><SkillArt hero={hud.heroClass} skill={cd.id}/><div className="rpg-skill-info"><h3>{cd.name}</h3><p>{cd.desc}</p><p className="rpg-skill-meta">{cd.manaCost} ОМ · {cd.cooldown} сек. · [{cd.keyHint}]</p><p>{cd.level?('Ранг '+cd.level+'/'+cd.maxLevel):('Доступно с '+cd.unlockLevel+' ур.')}</p><Action disabled={!canLearnSkill(hud.heroClass,cd.id,hud.level,cd.level,hud.skillPoints)} onClick={()=>onUpgradeSkill(cd.id)}>{cd.level===0?'Изучить':cd.level>=cd.maxLevel?'Максимум':'Улучшить'}</Action></div></article>)}</div>
    </section>
    <aside className="rpg-inv-sidebar"><section className="rpg-inv-panel"><h2>Характеристики</h2><p>Очков: {hud.statPoints}</p>{STAT_META.map(s=><div className="rpg-attribute" key={s.key}><div><strong>{s.label} · {hud.attributes[s.key]}</strong><p>{s.desc}</p></div><button type="button" className="rpg-small-action" aria-label={'Увеличить '+s.label} disabled={!hud.statPoints} onClick={()=>onSpendStat(s.key)}><Plus/></button></div>)}</section>
    <section className="rpg-inv-panel"><h2>Пассивные умения</h2>{(['offense','defense'] as const).map(key=>{const [name,desc]=PASSIVES[hud.heroClass][key];return <div className="rpg-attribute" key={key}><div><strong>{name} · {hud.passives[key]}/3</strong><p>{desc} за ранг</p></div><button type="button" className="rpg-small-action" disabled={!hud.skillPoints||hud.passives[key]>=3} onClick={()=>onLearn(key)} aria-label={'Изучить '+name}><Plus/></button></div>})}</section></aside>
   </div>}
   {tab==='quests'&&<section className="rpg-inv-panel rpg-quest-list"><h2>Журнал заданий</h2><article><ScrollText/><div><h3>{storyTitle}</h3><p>{questComplete?'Жители спасены.':hud.bellStage<0?'Поговорите со следопытом Раданом у костра.':currentStory?.goal}</p>{hud.bellStage>0&&<p>{storyNotes[Math.min(hud.bellStage-1,storyNotes.length-1)][1]}</p>}<span>{questComplete?'Выполнено':hud.bellStage<0?'Не принято':'В процессе'}</span></div></article>
    {questComplete&&<article><ScrollText/><div><h3>Катакомбы Рейвенвуда</h3><p>{hud.catacombsCleared?'Катакомбы исследованы.':hud.inCatacombs?(hud.floorInfo.floor===1?(hud.floorInfo.portalOpen?'Пройдите в катакомбы через пролом':'Осмотрите шатающуюся стену в погребе'):'Исследуйте катакомбы Рейвенвуда'):'Спуститесь в погреб и осмотрите шатающуюся стену.'}</p></div></article>}
    {questComplete&&tribalQuestIds.filter(id=>hud.tribalQuests[id]!=='available').map(id=>{const q=tribalQuests[id],stage=hud.tribalQuests[id];return <article key={id}><ScrollText/><div><h3>{q.title}</h3><p>{stage==='active'?'Победите: '+q.target+' · '+q.direction+'.':stage==='return'?'Вернитесь за наградой к жителю: '+q.npc.name+'.':'Награда получена.'}</p><p style={{color:'#ffd275'}}>Награда: {q.reward.name}</p><span>{stage==='active'?'В процессе':stage==='return'?'Можно сдать':'Выполнено'}</span></div></article>})}
    <article><ScrollText/><div><h3>Очистить тропы</h3><p>{hud.huntKills===null?'Поговорите со следопытом Раданом.':hud.huntKills>=hunt.goal?'Вернитесь к Радану за наградой.':'Побеждено врагов: '+hud.huntKills+'/'+hunt.goal}</p></div></article>
    <article><ScrollText/><div><h3>Из глубин</h3><p>{hud.expedition==='available'?'Поговорите с Раданом.':hud.expedition==='return'?'Вернитесь к Радану.':hud.floorInfo.floor===0||hud.inCatacombs?'Войдите в склеп.':'Этаж '+hud.floorInfo.floor+'/3'}</p></div></article>
   </section>}
   {tab==='map'&&<section className="rpg-inv-panel rpg-map-panel"><div className="rpg-panel-title"><h2>{hud.floorInfo.zoneName}</h2><div className="rpg-action-row"><button type="button" className="rpg-small-action" onClick={()=>changeZoom(1/1.5)} aria-label="Уменьшить карту"><Minus/></button><button type="button" className="rpg-small-action" onClick={()=>setZoom(1)} aria-label="Сбросить масштаб">×{zoom.toFixed(1)}</button><button type="button" className="rpg-small-action" onClick={()=>changeZoom(1.5)} aria-label="Увеличить карту"><Plus/></button></div></div><div className="rpg-map-view"><WorldMap hud={hud} zoom={zoom}/></div><p className="rpg-map-legend">△ Герой · красный — враги · золотой — добыча · голубой — союзники и порталы</p></section>}
   </div>
  </div>
 </div>;
};
