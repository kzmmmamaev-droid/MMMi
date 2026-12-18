import React,{useState} from 'react';
import {Coins,FlaskConical,Hammer,ScrollText,Shell,X} from 'lucide-react';
import {offers,hunt,expeditionReward,type Offer,type Resident} from '../game/camp';
import type {HudSnapshot} from '../game/types';

export function CampDialog({npc,hud,act,close}:{
  npc:Resident;hud:HudSnapshot;act:(id:Offer)=>string;close:()=>void;
}){
  const [ring,setRing]=useState<Offer>('ring');
  const [message,setMessage]=useState('');
  return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-3" onPointerDown={e=>{if(e.target===e.currentTarget)close()}}>
    <section role="dialog" aria-modal="true" aria-label={npc.role} onClick={e=>e.stopPropagation()}
      className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-2xl border border-amber-500/45 bg-stone-950 p-4 text-stone-200 shadow-2xl">
      <header className="flex items-center gap-3 mb-3">
        <div className="flex-1"><small className="text-amber-500 uppercase tracking-widest">{npc.role}</small>
          <h2 className="font-serif text-2xl text-orange-100">{npc.name}</h2></div>
        <span className="flex items-center gap-2 text-amber-300"><Coins size={18}/>{hud.gold}</span>
        <button aria-label="Закрыть" onClick={close} className="p-3"><X size={20}/></button>
      </header>
      {(Object.keys(offers) as Offer[]).filter(k=>offers[k].npc===npc.id).map(k=>{
        if('stats' in offers[k] && k!=='ring')return null;
        const id=k==='ring'?ring:k;
        const item=offers[id],Icon=k==='potion'?FlaskConical:k==='forge'?Hammer:(k==='quest'||k==='expedition')?ScrollText:Shell;
        const full=k==='potion'&&hud.potions>=hud.maxPotions;
        const weapon=hud.equipped.weapon;
        const ready=hud.huntKills===hunt.goal;
        const label=k==='expedition'?(hud.expedition==='available'?'Взять задание':hud.expedition==='return'?'Забрать награду':'В пути'):
          k==='quest'?(hud.huntKills===null?'Взять задание':ready?'Забрать награду':'Охота продолжается'):
          full?'Пояс заполнен':k==='forge'?(!weapon?'Наденьте оружие':weapon.tempered?'Уже закалено':'Закалить'):'Купить';
        const disabled=(k==='expedition'&&hud.expedition==='active')||full||hud.gold<item.cost||(k==='forge'&&(!weapon||weapon.tempered))||
          (k==='quest'&&hud.huntKills!==null&&!ready);
        return <article key={k} className="border-t border-stone-700 py-3">
          {k==='ring'&&<>
            <p className="text-sm text-amber-200 mb-2">Кольца · можно носить два</p>
            <div className="grid grid-cols-2 gap-1.5 mb-3">
              {(Object.keys(offers) as Offer[]).map(key=>{
                const r=offers[key];
                if(!('stats' in r))return null;
                return <button key={key} aria-pressed={key===ring} onClick={()=>{setRing(key);setMessage('')}}
                  className={'text-left text-xs p-2 rounded-lg border '+(key===ring?'border-amber-400 bg-amber-900/45 text-amber-100':'border-stone-700 text-stone-300')}>
                  {r.detail} <span className="text-amber-400">{r.cost} з.</span>
                </button>;
              })}
            </div>
          </>}
          <h3 className="flex items-center gap-2 font-semibold text-amber-100"><Icon size={18}/>{item.title}</h3>
          <p className="my-2 text-sm text-stone-300">{item.detail} {k==='potion'&&hud.potions+'/'+hud.maxPotions}
            {k==='forge'&&weapon&&' '+weapon.name}</p>
          {k==='expedition'&&<p className="text-sm mb-3 text-amber-300">Награда {expeditionReward} золота</p>}
          {k==='quest'&&<p className="text-sm mb-3 text-amber-300">Монстры {hud.huntKills??0}/{hunt.goal} · Награда {hunt.reward} золота</p>}
          <button disabled={disabled} onClick={()=>setMessage(act(id))}
            className="flex w-full items-center justify-between rounded-lg border border-amber-600/70 bg-amber-900/45 px-4 py-3 font-semibold text-amber-100 disabled:opacity-55">
            {label}{item.cost>0&&<span className="flex items-center gap-1"><Coins size={16}/>{item.cost}</span>}
          </button>
        </article>;
      })}
      <div role="status" className="text-sm text-teal-200">{message}</div>
    </section>
  </div>;
}
