import React,{useState} from 'react';
import {Coins,FlaskConical,Hammer,ScrollText,Shell,X} from 'lucide-react';
import {offers,hunt,type Offer,type Resident} from '../game/camp';
import type {HudSnapshot} from '../game/types';

export function CampDialog({npc,hud,act,close}:{
  npc:Resident;hud:HudSnapshot;act:(id:Offer)=>string;close:()=>void;
}){
  const [message,setMessage]=useState('');
  return <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-3" onClick={close}>
    <section role="dialog" aria-modal="true" aria-label={npc.role} onClick={e=>e.stopPropagation()}
      className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-2xl border border-amber-500/45 bg-stone-950 p-4 text-stone-200 shadow-2xl">
      <header className="flex items-center gap-3 mb-3">
        <div className="flex-1"><small className="text-amber-500 uppercase tracking-widest">{npc.role}</small>
          <h2 className="font-serif text-2xl text-orange-100">{npc.name}</h2></div>
        <span className="flex items-center gap-2 text-amber-300"><Coins size={18}/>{hud.gold}</span>
        <button aria-label="Закрыть" onClick={close} className="p-3"><X size={20}/></button>
      </header>
      {(Object.keys(offers) as Offer[]).filter(k=>offers[k].npc===npc.id).map(k=>{
        const item=offers[k],Icon={potion:FlaskConical,ring:Shell,quest:ScrollText,forge:Hammer}[k];
        const full=k==='potion'&&hud.potions>=hud.maxPotions;
        const weapon=hud.equipped.weapon;
        const ready=hud.huntKills===hunt.goal;
        const label=k==='quest'?(hud.huntKills===null?'Взять задание':ready?'Забрать награду':'Охота продолжается'):
          full?'Пояс заполнен':k==='forge'?(!weapon?'Наденьте оружие':weapon.tempered?'Уже закалено':'Закалить'):'Купить';
        const disabled=full||hud.gold<item.cost||(k==='forge'&&(!weapon||weapon.tempered))||
          (k==='quest'&&hud.huntKills!==null&&!ready);
        return <article key={k} className="border-t border-stone-700 py-3">
          <h3 className="flex items-center gap-2 font-semibold text-amber-100"><Icon size={18}/>{item.title}</h3>
          <p className="my-2 text-sm text-stone-300">{item.detail} {k==='potion'&&hud.potions+'/'+hud.maxPotions}
            {k==='forge'&&weapon&&' '+weapon.name}</p>
          {k==='quest'&&<p className="text-sm mb-3 text-amber-300">Монстры {hud.huntKills??0}/{hunt.goal} · Награда {hunt.reward} золота</p>}
          <button disabled={disabled} onClick={()=>setMessage(act(k))}
            className="flex w-full items-center justify-between rounded-lg border border-amber-600/70 bg-amber-900/45 px-4 py-3 font-semibold text-amber-100 disabled:opacity-55">
            {label}{item.cost>0&&<span className="flex items-center gap-1"><Coins size={16}/>{item.cost}</span>}
          </button>
        </article>;
      })}
      <div role="status" className="text-sm text-teal-200">{message}</div>
    </section>
  </div>;
}
