import React,{useState,useEffect} from 'react';
import {Coins,FlaskConical,Hammer,ScrollText,Shell,X} from 'lucide-react';
import {offers,hunt,expeditionReward,type Offer,type Resident} from '../game/camp';
import {questForResident,tribalQuests} from '../game/tribalQuests';
import {menuTextures,loadMenuFont} from './GameMenu';
import type {HudSnapshot} from '../game/types';

export function CampDialog({npc,hud,act,close}:{
  npc:Resident;hud:HudSnapshot;act:(id:Offer)=>string;close:()=>void;
}){
  const [ring,setRing]=useState<Offer>('ring');
  const [message,setMessage]=useState('');
  const [question,setQuestion]=useState<number|null>(null);
  const [storyOpen,setStoryOpen]=useState(false);
  const questId=questForResident(npc.id);
  const quest=questId?tribalQuests[questId]:undefined;
  const questStage=questId?hud.tribalQuests[questId]:undefined;
  useEffect(()=>{loadMenuFont()},[]);
  return <div className="rpg-dialog-overlay" style={menuTextures()} onPointerDown={e=>{if(e.target===e.currentTarget)close()}}>
    <section role="dialog" aria-modal="true" aria-label={npc.role} onClick={e=>e.stopPropagation()}
      className="rpg-dialog-panel dungeon-scroll">
      <header className="flex items-center gap-3 mb-3">
        <div className="flex-1"><small className="text-amber-500 uppercase tracking-widest">{npc.role}</small>
          <h2 className="rpg-dialog-name">{npc.name}</h2></div>
        <span className="flex items-center gap-2 text-amber-300"><Coins size={18}/>{hud.gold}</span>
        <button aria-label="Закрыть" onClick={close} className="p-3"><X size={20}/></button>
      </header>
      {npc.id==='hunter'&&<p className="rpg-dialog-greeting">Путник, у меня есть для тебя несколько дел.</p>}
      {quest&&<><p className="rpg-dialog-greeting">{questStage==='complete'?quest.thanks:quest.greeting}</p>
        <article className="rpg-dialog-choice">
          <h3 className="flex items-center gap-2"><ScrollText size={18}/>{quest.title}</h3>
          <p className="my-2 text-sm text-stone-300">{questStage==='available'?'Поговорить о задании':questStage==='active'?'Цель: '+quest.target+' · '+quest.direction:questStage==='return'?'Враг повержен. Пришло время забрать награду.':'Задание выполнено'}</p>
          <button type="button" className="rpg-dialog-action" aria-expanded={storyOpen} onClick={()=>{setStoryOpen(v=>!v);setQuestion(null)}}>{storyOpen?'Свернуть историю':'Выслушать историю'}</button>
          {storyOpen&&<p className="rpg-dialog-greeting pt-3">{quest.story}</p>}
          <p className="text-sm my-3" style={{color:'#ffd275'}}>Легендарная награда · {quest.reward.name}</p>
          <button type="button" disabled={questStage==='active'||questStage==='complete'} className="rpg-dialog-action" onClick={()=>{if(questStage==='available'&&!storyOpen){setStoryOpen(true);return;}setMessage(act(quest.offer))}}>
            {questStage==='available'?(storyOpen?'Взять задание':'Подробнее о задании'):questStage==='active'?'Задание принято':questStage==='return'?'Забрать награду':'Награда получена'}
          </button>
        </article>
        {quest.questions.map((q,i)=><article className="rpg-dialog-choice" key={q.question}>
          <button type="button" className="rpg-dialog-action" aria-expanded={question===i} onClick={()=>setQuestion(question===i?null:i)}>{q.question}</button>
          {question===i&&<p className="rpg-dialog-greeting pt-3">{q.answer}</p>}
        </article>)}
      </>}
      {!quest&&(Object.keys(offers) as Offer[]).filter(k=>offers[k].npc===npc.id).map(k=>{
        if('stats' in offers[k] && k!=='ring')return null;
        const id=k==='ring'?ring:k;
        const item=offers[id],Icon=k==='potion'?FlaskConical:k==='forge'?Hammer:(k==='quest'||k==='expedition'||k==='ravenwood')?ScrollText:Shell;
        const full=k==='potion'&&hud.potions>=hud.maxPotions;
        const weapon=hud.equipped.weapon;
        const ready=hud.huntKills===hunt.goal;
        const label=k==='ravenwood'?(hud.bellStage<0?'Взять задание':hud.bellStage===4?'Жители спасены':'Задание принято'):k==='expedition'?(hud.expedition==='available'?'Взять задание':hud.expedition==='return'?'Забрать награду':'В пути'):
          k==='quest'?(hud.huntKills===null?'Взять задание':ready?'Забрать награду':'Охота продолжается'):
          full?'Пояс заполнен':k==='forge'?(!weapon?'Наденьте оружие':weapon.tempered?'Уже закалено':'Закалить'):'Купить';
        const disabled=(k==='ravenwood'&&hud.bellStage>=0)||(k==='expedition'&&hud.expedition==='active')||full||hud.gold<item.cost||(k==='forge'&&(!weapon||weapon.tempered))||
          (k==='quest'&&hud.huntKills!==null&&!ready);
        return <article key={k} className="rpg-dialog-choice">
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
            className="rpg-dialog-action">
            {label}{item.cost>0&&<span className="flex items-center gap-1"><Coins size={16}/>{item.cost}</span>}
          </button>
        </article>;
      })}
      <div role="status" className="rpg-dialog-message">{message}</div>
      <button type="button" className="rpg-dialog-action rpg-dialog-exit" onClick={close}>Закончить разговор</button>
    </section>
  </div>;
}
