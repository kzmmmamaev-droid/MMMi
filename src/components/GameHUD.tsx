import {highRoad,branch,bellPath,villageRoads,tribalRoads,tribalVillages,graveyard,storySites,cellar,trails,forestRadius,hunt,villageName,storyCombatStage,storyCompleteStage} from '../game/camp';
import React, { useEffect,useRef,useState } from 'react';
import {clampMapZoom,MINIMAP_MAX_ZOOM,minimapView,minimapWheelFactor,minimapDragFactor} from '../game/minimapZoom';
import {houseSites,houseAccessRoads} from '../game/houses';
import {
  Backpack, EyeOff, PawPrint, Gem, Lock, Biohazard,
  Camera,
  Coins,
  MessageCircle,
  Flame,
  FlaskConical,
  Hand,
  Hammer,
  Pause,
  Play,
  Shield,
  Snowflake,
  Sparkles,
  Sword,
  Volume2,
  VolumeX,
  ArrowUpFromLine,
  Zap,
} from 'lucide-react';
import { RARITY_META } from '../game/loot';
import { FloatingDamageEvent, HERO_CLASSES, HeroClassId, HudSnapshot, SkillKey } from '../game/types';

interface GameHUDProps {
  heroClass: HeroClassId;
  hud: HudSnapshot;
  floatingDamages: FloatingDamageEvent[];
  muted: boolean;
  onMove: (x: number, y: number) => void;
  onAttackHoldChange: (held: boolean) => void;
  onSkill: (slot: SkillKey) => void;
  onJump: () => void;
  onPotion: () => void;
  onPickup: () => void;
  onDescend: () => void;
  onToggleInventory: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  heroClass,
  hud,
  floatingDamages,
  muted,
  onMove,
  onAttackHoldChange,
  onSkill,
  onJump,
  onPotion,
  onPickup,
  onDescend,
  onToggleInventory,
  onToggleCamera,
  onToggleMute,
  onTogglePause,
}) => {
  const cls = HERO_CLASSES[heroClass];

  // Virtual Analog Stick State (multi-touch safe via pointerId)
  const joyRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const maxRadius = 42;

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxRadius, dy / maxRadius);
  };

  const resetJoystick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const manaPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));

  const jumpCd = hud.cooldowns.find((c) => c.id === 'jump');
  const activeSkillList = hud.cooldowns.filter(
    (c): c is typeof c & { id: SkillKey } => c.id !== 'jump'
  );
  const skillIcons: Record<SkillKey, typeof Flame> = {
    skill1: heroClass === 'mage' ? Zap : heroClass === 'warrior' ? Hammer : heroClass==='necromancer'?Sparkles:Flame,
    skill2: heroClass==='rogue'?EyeOff:Zap,
    skill3: heroClass==='mage'?Gem:Sparkles,
    skill6: Biohazard,
    skill5: heroClass==='rogue'?Sword:heroClass==='mage'?Sparkles:Flame,
    skill4: heroClass==='rogue'?PawPrint:heroClass==='mage'?Snowflake:heroClass==='necromancer'?Flame:Shield,
  };
  const floorRects = hud.minimapWalls.filter((w) => w.kind === 'floor');
  const passageRects = hud.minimapWalls.filter((w) => w.kind === 'passage');
  const wallRects = hud.minimapWalls.filter((w) => w.kind !== 'passage' && w.kind !== 'floor');

  const forest = hud.floorInfo.floor === 0;
  const zone=forest?'forest':'dungeon';
  const [mapZooms,setMapZooms]=useState({forest:1,dungeon:1});
  const zoom=mapZooms[zone],view=minimapView(zoom,hud.playerNormPos.x,hud.playerNormPos.z);
  const marker=(size:number)=>size/zoom;
  const mapRef=useRef<HTMLDivElement>(null);
  const mapDrag=useRef<{id:number;y:number}|null>(null);
  const zoomBy=(factor:number)=>setMapZooms(z=>({...z,[zone]:clampMapZoom(z[zone]*factor,zone)}));
  useEffect(()=>{
    const el=mapRef.current;if(!el)return;
    const wheel=(e:WheelEvent)=>{e.preventDefault();e.stopPropagation();zoomBy(minimapWheelFactor(e.deltaY,e.deltaMode));};
    el.addEventListener('wheel',wheel,{passive:false});
    return()=>el.removeEventListener('wheel',wheel);
  },[zone]);
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Floating Damage Numbers */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-20">
        {floatingDamages.map((d) => (
          <div
            key={d.id}
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
            className={`absolute animate-float-damage font-mono-num font-bold whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
              d.kind === 'plague' ? 'text-lime-400 text-base sm:text-lg' : d.kind === 'crit'
                ? 'text-amber-300 text-xl sm:text-2xl'
                : d.kind === 'player_hit'
                ? 'text-red-500 text-base sm:text-lg'
                : d.kind === 'heal'
                ? 'text-emerald-400 text-sm sm:text-base'
                : d.kind === 'gold'
                ? 'text-yellow-300 text-xs sm:text-sm'
                : d.kind === 'loot'
                ? 'text-orange-300 text-xs sm:text-sm'
                : 'text-stone-100 text-sm sm:text-base'
            }`}
          >
            {d.text}
          </div>
        ))}
      </div>

      {/* TOP BAR: Hero Status (Left), Transient Banner (Center), Minimap + Actions (Right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Hero Bars */}
        <div
          className="pointer-events-auto shrink-0 rounded-xl border border-stone-700/60 px-3 py-2.5 w-[210px] sm:w-[250px]"
          style={{ backgroundColor: 'rgba(14, 11, 18, 0.88)' }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-md bg-amber-600/25 border border-amber-500/60 flex items-center justify-center font-mono-num text-xs font-bold text-amber-300 shrink-0">
                {hud.level}
              </span>
              <span className="font-display text-xs sm:text-sm font-bold text-stone-100 truncate">
                {cls.name}
              </span>
            </div>
            <div className="flex items-center gap-1 font-mono-num text-xs text-amber-300 shrink-0">
              <Coins className="w-3.5 h-3.5" />
              <span>{hud.gold}</span>
            </div>
          </div>

          {/* HP Bar */}
          <div className="relative h-3.5 rounded bg-stone-900 border border-stone-700/70 overflow-hidden mb-1">
            <div
              className="h-full bg-gradient-to-r from-red-800 to-red-500 transition-[width] duration-150"
              style={{ width: `${hpPct}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-center text-[10px] font-mono-num font-bold text-white drop-shadow">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>

          {/* Mana Bar */}
          <div className="relative h-2.5 rounded bg-stone-900 border border-stone-700/70 overflow-hidden mb-1.5">
            <div
              className="h-full bg-gradient-to-r from-indigo-800 to-sky-500 transition-[width] duration-150"
              style={{ width: `${manaPct}%` }}
            />
          </div>

          {/* XP Hairline + Floor Metadata */}
          <div className="h-1 rounded-full bg-stone-800 overflow-hidden mb-1.5">
            <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
          </div>
          <div className="flex items-center justify-between text-[11px] text-stone-400 font-mono-num">
            <span className="truncate">
              {hud.inCatacombs ? (hud.floorInfo.floor>1?(hud.floorInfo.floor-1)+'/2 · ':'') : hud.floorInfo.floor ? hud.floorInfo.floor + '/3 · ' : ''}{hud.floorInfo.zoneName}
            </span>
            <span className="shrink-0 ml-1 text-stone-300">
              {hud.shieldBuffRemaining > 0 && (
                <span className="text-amber-300 mr-1.5">
                  Броня ×3 ({Math.ceil(hud.shieldBuffRemaining)}с)
                </span>
              )}
              {hud.rogueCritBuffRemaining>0&&<span className="text-emerald-300 mr-1.5">Крит +30 п.п. · ×3 ({Math.ceil(hud.rogueCritBuffRemaining/60)} мин.)</span>}
              {hud.furyBuffRemaining>0&&<span className="text-orange-300 mr-1.5">Урон ×{hud.furyDamageMultiplier} ({Math.ceil(hud.furyBuffRemaining/60)} мин.)</span>}
              {hud.minionCount > 0 && !hud.companionName && (
                <span className="text-teal-400 mr-1.5">Скел: {hud.minionCount}</span>
              )}
              Враги: {hud.floorInfo.enemiesRemaining}
            </span>
          </div>
          {(hud.stealthRemaining>0||hud.companionName)&&<div className="text-xs text-teal-200 pt-1">
            {hud.stealthRemaining>0&&<span className="mr-2">В тенях · {Math.ceil(hud.stealthRemaining)} с</span>}
            {hud.companionName&&<span>◆ {hud.companionName}</span>}
          </div>}
          {forest&&hud.bellStage<storyCompleteStage&&<div className="text-xs text-amber-300 pt-1">
            {hud.bellStage===0?villageName+' · дневник в северном доме ↗':hud.bellStage===storyCombatStage?
              <>{storySites[hud.bellStage].goal} · {hud.floorInfo.bossHp}/{hud.floorInfo.bossMaxHp}</>:storySites[hud.bellStage].goal}
          </div>}
          {hud.bellStage===storyCompleteStage&&!hud.catacombsCleared&&<div className="text-xs text-amber-300 pt-1">
            {hud.inCatacombs?(hud.floorInfo.floor===1?(hud.floorInfo.portalOpen?'Пройдите в катакомбы через пролом':'Осмотрите шатающуюся стену в погребе'):'Исследуйте катакомбы Рейвенвуда'):'Рейвенвуд · Исследуйте погреб'}
          </div>}
          {hud.expedition!=='available' &&<div className="text-xs text-teal-200 pt-1">
            {hud.expedition==='return'?'Из глубин · к Радану':forest||hud.inCatacombs?'Из глубин · войдите в склеп':'Из глубин · этаж '+hud.floorInfo.floor+'/3'}
          </div>}
          {hud.huntKills!==null&&<div className="text-xs text-amber-200 pt-1">
            {hud.huntKills===hunt.goal?'Вернитесь к Радану':'Охота · '+hud.huntKills+'/'+hunt.goal}
          </div>}
        </div>

        {/* Top-Center: Transient Banner */}
        {hud.bannerMessage && !hud.forestAction && (
          <div className="hidden md:flex flex-col items-center gap-2 flex-1 max-w-sm mx-auto">
            <div
              className="px-4 py-1.5 rounded-lg border border-amber-500/40 text-xs sm:text-sm font-display font-semibold text-amber-200 text-center"
              style={{ backgroundColor: 'rgba(14, 11, 18, 0.88)' }}
            >
              {hud.bannerMessage}
            </div>
          </div>
        )}

        {/* Top-Right: Minimap & Compact Action Buttons */}
        <div className="pointer-events-auto flex items-start gap-2 shrink-0">
          {/* Action Icon Stack */}
          <div className="flex flex-col sm:flex-row gap-1.5">
            <button
              type="button"
              onClick={onToggleInventory}
              title="Инвентарь и характеристики (I)"
              className="relative min-w-[44px] min-h-[44px] rounded-xl border border-stone-700/70 flex items-center justify-center text-stone-200 hover:border-amber-500/70 transition-colors"
              style={{ backgroundColor: 'rgba(14, 11, 18, 0.88)' }}
            >
              <Backpack className="w-5 h-5" />
              {(hud.inventory.length > 0 || hud.statPoints > 0 || hud.skillPoints > 0) && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-stone-950 font-mono-num text-[10px] font-bold flex items-center justify-center">
                  {hud.statPoints + hud.skillPoints > 0
                    ? `+${hud.statPoints + hud.skillPoints}`
                    : hud.inventory.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleCamera}
              title={
                hud.cameraMode === 'third_person'
                  ? 'Камера: От третьего лица (ПКМ/свайп — вращение, колёсико/два пальца — масштаб)'
                  : 'Камера: Изометрия (ПКМ/свайп — вращение, колёсико/два пальца — масштаб)'
              }
              className="min-w-[44px] min-h-[44px] rounded-xl border border-stone-700/70 flex items-center justify-center text-stone-200 hover:border-amber-500/70 transition-colors"
              style={{ backgroundColor: 'rgba(14, 11, 18, 0.88)' }}
            >
              <Camera className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Включить звук' : 'Выключить звук'}
              className="min-w-[44px] min-h-[44px] rounded-xl border border-stone-700/70 flex items-center justify-center text-stone-200 hover:border-amber-500/70 transition-colors"
              style={{ backgroundColor: 'rgba(14, 11, 18, 0.88)' }}
            >
              {muted ? <VolumeX className="w-5 h-5 text-stone-400" /> : <Volume2 className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              title="Пауза"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-stone-700/70 flex items-center justify-center text-stone-200 hover:border-amber-500/70 transition-colors"
              style={{ backgroundColor: 'rgba(14, 11, 18, 0.88)' }}
            >
              {hud.isPaused ? <Play className="w-5 h-5 text-amber-400" /> : <Pause className="w-5 h-5" />}
            </button>
          </div>

          {/* Minimap Radar */}
          <div
            ref={mapRef}
            className="max-sm:absolute max-sm:top-32 max-sm:left-3 max-sm:w-24 max-sm:h-24 w-32 h-32 md:w-36 md:h-36 lg:w-40 lg:h-40 shrink-0 rounded-xl border border-stone-700/70 p-1.5 relative overflow-hidden cursor-ns-resize touch-zone"
            style={{ backgroundColor: 'rgba(12, 10, 16, 0.88)',touchAction:'none' }}
            title="Масштаб карты: колёсико или движение пальцем вверх/вниз"
            tabIndex={0} role="slider" aria-label="Масштаб мини-карты" aria-valuemin={1} aria-valuemax={MINIMAP_MAX_ZOOM[zone]} aria-valuenow={Number(zoom.toFixed(1))}
            onKeyDown={e=>{if(['+','=','-','_','ArrowUp','ArrowDown','Home'].includes(e.key)){e.preventDefault();e.stopPropagation();if(e.key==='Home')setMapZooms(z=>({...z,[zone]:1}));else zoomBy(['-','_','ArrowDown'].includes(e.key)?1/1.3:1.3);}}}
            onPointerDown={e=>{if(mapDrag.current)return;e.preventDefault();e.stopPropagation();mapDrag.current={id:e.pointerId,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}
            onPointerMove={e=>{const drag=mapDrag.current;if(drag?.id!==e.pointerId)return;zoomBy(minimapDragFactor(e.clientY-drag.y));drag.y=e.clientY;}}
            onPointerUp={e=>{if(mapDrag.current?.id===e.pointerId)mapDrag.current=null;}}
            onPointerCancel={()=>{mapDrag.current=null;}}
            onLostPointerCapture={()=>{mapDrag.current=null;}}
          >
            <svg viewBox={`${view.x} ${view.z} ${view.size} ${view.size}`} className="w-full h-full pointer-events-none">
              <rect
                x="-1"
                y="-1"
                width="2"
                height="2"
                fill="rgba(28, 22, 34, 0.72)"
                stroke="rgba(168, 162, 158, 0.28)"
                strokeWidth={marker(.04)}
              />
              {forest && <circle cx="0" cy=".01" r={42/forestRadius} fill="none" stroke="#997a55" strokeWidth={marker(.018)} strokeDasharray={`${marker(.04)} ${marker(.04)}`} />}
              {forest && trails.map(g=><polyline key={g.floor} fill="none"
                points={g.road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}
                stroke={'#'+g.color.toString(16)} strokeWidth={Math.max(.004,marker(.031))} strokeDasharray={`${marker(.055)} ${marker(.03)}`} />)}
              {floorRects.map((w, idx) => (
                <rect
                  key={`mf_${idx}`}
                  x={w.x - w.w / 2}
                  y={w.z - w.d / 2}
                  width={w.w}
                  height={w.d}
                  fill="rgba(96, 84, 72, 0.56)"
                />
              ))}
              {passageRects.map((w, idx) => (
                <rect
                  key={`mp_${idx}`}
                  x={w.x - w.w / 2}
                  y={w.z - w.d / 2}
                  width={w.w}
                  height={w.d}
                  fill="rgba(245, 158, 11, 0.45)"
                />
              ))}
              {wallRects.map((w, idx) => (
                <rect
                  key={`mw_${idx}`}
                  x={w.x - w.w / 2}
                  y={w.z - w.d / 2}
                  width={w.w}
                  height={w.d}
                  fill="rgba(168, 162, 158, 0.78)"
                />
              ))}
              {forest&&zoom>=3&&houseSites.map((h,i)=><g key={'house'+i} transform={`translate(${h.x/forestRadius} ${h.z/forestRadius}) rotate(${(h.turn??0)*-90})`}>
                <rect x={-h.w/2/forestRadius} y={-h.d/2/forestRadius} width={h.w/forestRadius} height={h.d/forestRadius} fill="#b9a489" stroke="#352a20" strokeWidth={marker(.006)}/>
              </g>)}
              {forest&&zoom>=3&&houseAccessRoads.map((road,i)=><polyline key={'access'+i} fill="none" stroke="#9e8a65" strokeWidth={Math.max(.001,marker(.006))} points={road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}/>)}
              {hud.minimap.map((dot, idx) =>
                dot.kind === 'chest' ? (
                  <rect
                    key={idx}
                    x={dot.x - marker(.06)}
                    y={dot.z - marker(.06)}
                    width={marker(.12)}
                    height={marker(.12)}
                    rx={marker(.02)}
                    fill="#fb923c"
                  />
                ) : (
                  <circle
                    key={idx}
                    cx={dot.x}
                    cy={dot.z}
                    r={marker(
                      dot.kind === 'boss'
                        ? 0.12
                        : dot.kind === 'miniboss'
                        ? 0.095
                        : dot.kind === 'exit'
                        ? 0.10
                        : dot.kind === 'portal'
                        ? (forest ? 0.074 : 0.11)
                        : forest && dot.kind === 'enemy' ? 0.032 : 0.062
                    )}
                    fill={
                      dot.kind === 'boss'
                        ? '#f97316'
                        : dot.kind === 'miniboss'
                        ? '#f43f5e'
                        : dot.kind === 'elite'
                        ? '#facc15'
                        : dot.kind === 'loot'
                        ? '#fbbf24'
                        : dot.kind === 'exit'
                        ? '#84ffb3'
                        : dot.kind === 'portal'
                        ? forest ? (dot.x < 0 ? '#62f5d0' : dot.x > 0 ? '#d09aff' : '#ff9948') : '#38bdf8'
                        : dot.kind === 'ally'
                        ? '#2dd4bf'
                        : '#ef4444'
                    }
                  />
                )
              )}
              {forest&&<circle cx="0" cy="0" r=".99" fill="none" stroke="#7f9a77" strokeWidth={marker(.018)}/>}
              {forest&&tribalRoads.map((road,i)=><polyline key={'tribal-road'+i} fill="none" stroke="#a39373" strokeWidth={Math.max(.003,marker(.019))} points={road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}/>)}
              {forest&&villageRoads.map((road,i)=><polyline key={'vroad'+i} fill="none" stroke="#ad9171" strokeWidth={Math.max(.0017,marker(.009))} points={road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}/>)}
              {forest&&<rect x={(graveyard.x-graveyard.halfWidth)/forestRadius} y={(graveyard.z-graveyard.halfDepth)/forestRadius} width={graveyard.halfWidth*2/forestRadius} height={graveyard.halfDepth*2/forestRadius} rx=".006" fill="#6e76644c" stroke="#8e9885" strokeWidth={Math.max(.001,marker(.008))}/>}
              {forest&&[highRoad,branch,...(hud.bellStage>0?[bellPath]:[])].map((road,i)=>
                <polyline key={'road'+i} fill="none" stroke={i?'#ffcd61':'#c3a683'} strokeWidth={Math.max(.004,marker(.026))}
                  points={road.map(([x,z])=>[x/forestRadius,z/forestRadius].join(',')).join(' ')}/>)}
              {forest&&hud.bellStage===storyCompleteStage&&!hud.catacombsCleared&&<circle cx={cellar.x/forestRadius} cy={cellar.z/forestRadius} r={marker(.035)} fill="none" stroke="#f8c46b" strokeWidth={marker(.012)} />}
              {forest&&hud.bellStage<storyCompleteStage&&<circle cx={storySites[hud.bellStage].x/forestRadius} cy={storySites[hud.bellStage].z/forestRadius}
                r={marker(.056)} fill="#ffca52" stroke="#382014" strokeWidth={marker(.018)}/>}
              {forest&&tribalVillages.map(v=><g key={v.id} transform={`translate(${v.x/forestRadius} ${v.z/forestRadius}) scale(${1/zoom})`}>
                <title>{v.name}</title>
                <rect x="-.065" y="-.065" width=".13" height=".13" rx=".024" fill={'#'+v.color.toString(16)} stroke="#2d201a" strokeWidth=".015"/>
                <text x="0" y=".031" textAnchor="middle" fontSize=".092" fontWeight="bold" fill="#211e17">{v.id==='goblin'?'Г':'О'}</text>
              </g>)}
              {/* Player Indicator */}
              <g transform={`translate(${hud.playerNormPos.x} ${hud.playerNormPos.z}) rotate(${hud.playerNormPos.cameraHeading*180/Math.PI}) scale(${marker(forest ? .078 : .12)})`}>
                <path d="M 0 -1 L .68 .68 L -.68 .68 Z" fill="#ffffff" stroke="#181319" strokeWidth=".15" strokeLinejoin="round" />
              </g>
            </svg>
            <span className="pointer-events-none absolute bottom-0.5 right-1 px-1 rounded bg-black/70 text-[9px] text-amber-100 font-mono-num">×{zoom.toFixed(zoom<10?1:0)}</span>
          </div>
        </div>
      </div>

      {/* Mobile Transient Banner */}
      {hud.bannerMessage && !hud.forestAction && (
        <div className="md:hidden absolute top-[26%] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 my-1">
          <div
            className="px-3 py-1 rounded-lg border border-amber-500/40 text-xs font-display text-amber-200 text-center"
            style={{ backgroundColor: 'rgba(14, 11, 18, 0.88)' }}
          >
            {hud.bannerMessage}
          </div>
        </div>
      )}

      {/* CONTEXTUAL LOOT / CHEST / ALTAR / PORTAL PROMPT */}
      {(hud.nearbyLoot || hud.nearbyChest || hud.nearbyAltar || hud.nearPortal || hud.forestAction) && (
        <div className={`pointer-events-auto absolute left-1/2 -translate-x-1/2 w-max [&_span]:whitespace-normal [&_button]:max-w-[88vw] sm:[&_button]:max-w-[42vw] ${hud.forestAction?'bottom-[17%]':'bottom-[38%] max-sm:bottom-[40%]'}`}>
          {hud.forestAction ? (
            <button type="button" onClick={onPickup} className="rounded-xl border border-amber-400/70 bg-stone-950/95 px-4 py-3 text-sm text-amber-100 font-bold shadow-lg">
              {hud.forestAction} <span className="opacity-60">(E)</span>
            </button>
          ) : hud.nearbyLoot ? (
            <button
              type="button"
              onClick={onPickup}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-lg active:scale-95 transition-transform min-h-[44px]"
              style={{
                backgroundColor: 'rgba(14, 11, 18, 0.94)',
                borderColor: RARITY_META[hud.nearbyLoot.rarity].border,
                color: RARITY_META[hud.nearbyLoot.rarity].color,
              }}
            >
              <Hand className="w-4 h-4 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                Подобрать: {hud.nearbyLoot.name} (E)
              </span>
            </button>
          ) : hud.nearbyChest ? (
            <button
              type="button"
              onClick={onPickup}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-lg active:scale-95 transition-transform min-h-[44px] ${
                hud.nearbyChest.locked
                  ? 'border-rose-500/70 text-rose-200'
                  : 'border-amber-400/80 text-amber-200'
              }`}
              style={{ backgroundColor: 'rgba(18, 13, 12, 0.94)' }}
            >
              <Hand className="w-4 h-4 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                {hud.nearbyChest.locked
                  ? `${hud.nearbyChest.name}: одолейте стража комнаты`
                  : `Открыть: ${hud.nearbyChest.name} (E)`}
              </span>
            </button>
          ) : hud.nearbyAltar ? (
            <button
              type="button"
              onClick={onPickup}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-teal-400/70 text-teal-200 shadow-lg active:scale-95 transition-transform min-h-[44px]"
              style={{ backgroundColor: 'rgba(10, 20, 22, 0.94)' }}
            >
              <Sparkles className="w-4 h-4 shrink-0 text-teal-400" />
              <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                Активировать: {hud.nearbyAltar.name} (E)
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onDescend}
              className="flex items-center gap-2.5 px-5 py-2.5 rounded-xl border border-sky-400/70 text-sky-200 shadow-lg active:scale-95 transition-transform min-h-[44px]"
              style={{ backgroundColor: 'rgba(12, 20, 32, 0.94)' }}
            >
              <Sparkles className="w-4 h-4 shrink-0 text-sky-400" />
              <span className="text-xs sm:text-sm font-display font-bold whitespace-nowrap">
                {hud.floorInfo.floor === 3 ? (hud.inCatacombs?'По лестнице в деревню':'По лестнице в лес') : 'Лестница · Этаж '+(hud.inCatacombs?hud.floorInfo.floor:hud.floorInfo.floor + 1)}
              </span>
            </button>
          )}
        </div>
      )}

      {/* BOTTOM THUMB ZONE: Virtual Joystick (Left) & Diablo Skill Cluster (Right) */}
      <div className="flex items-end justify-between gap-4 pb-1">
        {/* Bottom-Left: Touch Analog Stick */}
        <div className="pointer-events-auto touch-zone flex flex-col items-start gap-1">
          <div
            ref={joyRef}
            onPointerDown={(e) => {
              if(activePointerId.current!==null)return;
              e.preventDefault();e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              activePointerId.current = e.pointerId;
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (activePointerId.current === e.pointerId) {
                updateJoystick(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (activePointerId.current === e.pointerId) {
                resetJoystick();
              }
            }}
            onPointerCancel={e=>{if(activePointerId.current===e.pointerId)resetJoystick();}}
            onLostPointerCapture={e=>{if(activePointerId.current===e.pointerId)resetJoystick();}}
            className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full border border-stone-600/50 flex items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'rgba(16, 13, 21, 0.58)',touchAction:'none' }}
          >
            <div className="w-14 h-14 rounded-full border border-stone-600/30 pointer-events-none" />
            <div
              className="absolute w-12 h-12 rounded-full border border-amber-500/70 shadow-md pointer-events-none"
              style={{
                backgroundColor: 'rgba(42, 33, 48, 0.92)',
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
          </div>
        </div>

        {/* Bottom-Right: Diablo Mobile Skill Cluster */}
        <div className="pointer-events-auto touch-zone flex items-end gap-2.5 sm:gap-3 max-sm:flex-col-reverse">
          {/* Health Potion + Jump Column */}
          <div className="flex flex-col items-center gap-2.5 max-sm:flex-row">
            <button
              type="button"
              onClick={onPotion}
              disabled={hud.potions <= 0 || hud.potionCooldown > 0}
              className="relative w-12 h-12 sm:w-13 sm:h-13 rounded-full border border-red-600/70 flex items-center justify-center text-red-300 active:scale-90 transition-transform disabled:opacity-45"
              style={{ backgroundColor: 'rgba(26, 12, 16, 0.9)' }}
              title="Зелье здоровья (Q)"
            >
              <FlaskConical className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-red-600 text-white font-mono-num text-[10px] font-bold flex items-center justify-center">
                {hud.potions}
              </span>
            </button>

            <button
              type="button"
              onPointerDown={e=>{
                if(e.pointerType==='mouse'&&e.button!==0)return;
                e.preventDefault();e.stopPropagation();
                onJump();
              }}
              onClick={e=>{if(e.detail===0)onJump();}}
              className="relative w-12 h-12 sm:w-13 sm:h-13 rounded-full border border-stone-500/70 flex items-center justify-center text-stone-200 active:scale-90 transition-transform overflow-hidden"
              style={{ backgroundColor: 'rgba(18, 16, 24, 0.9)' }}
              title="Прыжок (Пробел / Shift)"
              aria-label="Прыжок"
              disabled={Boolean(jumpCd&&jumpCd.remaining>0)}
            >
              <ArrowUpFromLine className="w-5 h-5" />
              {jumpCd && jumpCd.remaining > 0 && (
                <div
                  className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold text-white"
                  style={{ backgroundColor: 'rgba(0,0,0,0.68)' }}
                >
                  {jumpCd.remaining.toFixed(1)}
                </div>
              )}
            </button>
          </div>

          {/* Active Skills + Primary Attack Button */}
          <div className="relative flex flex-col items-end gap-2">
            {/* Skill Arc Row */}
            <div className="flex items-center gap-2 max-sm:grid max-sm:grid-cols-2">
              {activeSkillList.map((cd) => {
                const Icon = skillIcons[cd.id];
                const lowMana = hud.mana < cd.manaCost;
                const locked = cd.level===0 || hud.level<cd.unlockLevel;
                const lockLabel = hud.level<cd.unlockLevel ? `С ${cd.unlockLevel} ур.` : "Изучить";
                const isShieldActive = (cd.id === 'skill4' && hud.shieldBuffRemaining > 0)||(cd.id==='skill3'&&hud.furyBuffRemaining>0)||(cd.id==='skill5'&&hud.rogueCritBuffRemaining>0);
                return (
                  <button
                    key={cd.id}
                    type="button"
                    onClick={() => onSkill(cd.id)}
                    disabled={locked}
                    title={`${cd.name} (${cd.keyHint}) · ${locked?lockLabel+" в меню персонажа":"Ур. "+cd.level}`}
                    className={`relative w-13 h-13 sm:w-14 sm:h-14 rounded-full border flex flex-col items-center justify-center active:scale-90 transition-transform overflow-hidden ${
                      locked ? 'border-stone-700 text-stone-500 opacity-65' : isShieldActive
                        ? 'border-amber-400 text-amber-200 ring-2 ring-amber-400/50'
                        : lowMana
                        ? 'border-stone-700 text-stone-500'
                        : 'border-amber-500/70 text-amber-200 hover:border-amber-400'
                    }`}
                    style={{ backgroundColor: 'rgba(20, 15, 25, 0.92)' }}
                  >
                    {locked ? <Lock className="w-4 h-4" /> : <Icon className={cd.id==='skill6'?'w-5 h-5 text-lime-400':'w-5 h-5'} />}
                    <span className={`text-[9px] font-mono-num mt-0.5 ${locked?'text-stone-400':'text-sky-300'}`}>
                      {locked?lockLabel:cd.manaCost}
                    </span>
                    {cd.level > 1 && (
                      <span className="absolute top-0.5 right-1.5 text-[9px] font-mono-num font-bold text-amber-300">
                        {cd.level}
                      </span>
                    )}
                    {cd.remaining > 0 && (
                      <div
                        className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold text-white"
                        style={{ backgroundColor: 'rgba(0,0,0,0.72)' }}
                      >
                        {cd.remaining.toFixed(1)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Large Primary Attack Button */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                onAttackHoldChange(true);
              }}
              onPointerUp={() => onAttackHoldChange(false)}
              onPointerCancel={() => onAttackHoldChange(false)}
              title={hud.canTalk?'Поговорить':'Основная атака (удерживайте ЛКМ)'}
              className="w-18 h-18 sm:w-20 sm:h-20 rounded-full border-2 border-red-500/80 text-white flex flex-col items-center justify-center shadow-lg shadow-red-950/60 active:scale-92 transition-transform"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #dc2626 0%, #7f1d1d 100%)',
              }}
            >
              {hud.canTalk?<MessageCircle className="w-7 h-7"/>:<Sword className="w-7 h-7 sm:w-8 sm:h-8" />}
              <span className="text-[10px] font-semibold mt-0.5">{hud.canTalk?'Диалог':'Атака'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
