import {useEffect,useState,type CSSProperties,type ReactNode} from 'react';
import {ArrowLeft,DoorOpen,Flame,FolderOpen,Play,Save,Settings,Skull,Sword,Zap,Volume2,VolumeX,Check,Plus} from 'lucide-react';
import type {CameraMode,HeroClassId} from '../game/types';
import {SAVE_CLASS_NAMES,type GameSave,type GameSettings} from '../game/gameSave';

type Page='main'|'play'|'class'|'settings'|'confirm-exit'|'closed'|'save'|'load';
type Props={
 paused?:boolean;saves:(GameSave|null)[];settings:GameSettings;
 onNew:(hero:HeroClassId)=>void;onLoad:(slot:number)=>void;onSave?:(slot:number)=>void;
 onResume?:()=>void;onExit?:()=>void;onMute:()=>void;onCamera:(mode:CameraMode)=>void;
};
const classes=[{id:'warrior',icon:Sword},{id:'rogue',icon:Zap},{id:'mage',icon:Flame},{id:'necromancer',icon:Skull}] as const;
// Resolve from the game document, not the bundled stylesheet. Relative
// custom-property URLs are resolved by CSS against the stylesheet location,
// which otherwise produces assets/assets/ (or runtime/assets/).
const menuTexture=(file:string)=>`url("${new URL('./assets/'+file,document.baseURI).href}")`;
const textures=()=>({
 '--menu-bg':menuTexture('menu-v1/background.webp'),
 '--menu-button':menuTexture('menu-v1/button.webp'),
 '--menu-wood':menuTexture('wild-materials-v1/timber-grey.webp'),
 '--menu-stone':menuTexture('wild-materials-v1/stone-granite.webp'),
} as CSSProperties);
function MenuButton({children,icon,primary=false,disabled=false,onClick}:{children:ReactNode;icon?:ReactNode;primary?:boolean;disabled?:boolean;onClick:()=>void}){
 return <button type="button" className={'rpg-menu-button'+(primary?' rpg-menu-primary':'')} disabled={disabled} onClick={onClick}>
   <span className="rpg-menu-icon">{icon}</span><span>{children}</span><span aria-hidden="true" className="rpg-menu-end"/>
 </button>;
}
export function GameMenu({paused=false,saves,settings,onNew,onLoad,onSave,onResume,onExit,onMute,onCamera}:Props){
 const [page,setPage]=useState<Page>('main');
 const [selected,setSelected]=useState<HeroClassId>('warrior');
 const [notice,setNotice]=useState('');
 const [slot,setSlot]=useState<number|null>(null);
 function navigate(p:Page){setNotice('');setPage(p);if(p==='save'||p==='load')setSlot(null);}
 function back(){navigate(page==='class'||page==='save'||page==='load'?'play':'main');}
 useEffect(()=>{
   function key(e:KeyboardEvent){
     if(e.code!=='Escape'||e.repeat)return;
     if(page!=='main'){e.preventDefault();e.stopPropagation();back();}
   }
   window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);
 },[page]);
 function start(hero?:HeroClassId){
   setNotice('');
   // Probe at the title screen only. The paused game already has a working context.
   if(!paused){
     const gl=document.createElement('canvas').getContext('webgl2');
     if(!gl){setNotice('Для игры необходим WebGL 2. Проверьте аппаратное ускорение браузера.');return;}
     gl.getExtension('WEBGL_lose_context')?.loseContext();
   }
   try{if(hero)onNew(hero);else if(slot!==null)onLoad(slot);}catch(e){setNotice(e instanceof Error?e.message:'Не удалось запустить игру');}
 }
 const title=page==='save'?'Сохранить игру':page==='load'?'Загрузить игру':page==='class'?'Выбор героя':page==='settings'?'Настройки':page==='play'?'Играть':page==='confirm-exit'?'Выход':page==='closed'?'Игра завершена':paused?'Пауза':'Тёмный Предел';
 return <div className={'rpg-menu '+(paused?'rpg-menu-paused':'rpg-menu-title')} style={textures()}>
   <div className={"rpg-menu-frame"+(page==='save'||page==='load'?' rpg-menu-slots-frame':'')} role={paused?'dialog':undefined} aria-modal={paused||undefined} aria-label={title}>
     <i className="rpg-corner tl"/><i className="rpg-corner tr"/><i className="rpg-corner bl"/><i className="rpg-corner br"/>
     <header className="rpg-menu-header">
       {!paused&&page==='main'?<h1>{title}</h1>:<h2>{title}</h2>}
       <div className="rpg-menu-rule" aria-hidden="true"><i/></div>
     </header>
     <div className="rpg-menu-content">
       {page==='main'&&<>
         {paused&&<MenuButton icon={<Play/>} primary onClick={()=>onResume?.()}>Продолжить</MenuButton>}
         <MenuButton icon={<Sword/>} primary={!paused} onClick={()=>navigate('play')}>Играть</MenuButton>
         <MenuButton icon={<Settings/>} onClick={()=>navigate('settings')}>Настройки</MenuButton>
         <MenuButton icon={<DoorOpen/>} onClick={()=>navigate('confirm-exit')}>Выход</MenuButton>
       </>}
       {page==='play'&&<>
         <MenuButton icon={<Plus/>} primary onClick={()=>navigate('class')}>Новая игра</MenuButton>
         <MenuButton icon={<Save/>} disabled={!onSave} onClick={()=>navigate('save')}>Сохранить</MenuButton>
         <MenuButton icon={<FolderOpen/>} onClick={()=>navigate('load')}>Загрузить</MenuButton>
         <MenuButton icon={<ArrowLeft/>} onClick={back}>Назад</MenuButton>
       </>}
       {(page==='save'||page==='load')&&<>
         <div className="rpg-save-list" role="group" aria-label="Слоты сохранения">
           {saves.map((save,i)=><button type="button" className={'rpg-save-slot'+(slot===i?' rpg-save-selected':'')} key={i}
             aria-pressed={slot===i} disabled={page==='load'&&!save} onClick={()=>{setSlot(i);setNotice('');}}>
             <span className="rpg-save-number">{i+1}</span>
             <span className="rpg-save-info">
               <strong>{save?SAVE_CLASS_NAMES[save.heroClass]+' · '+save.level+' ур.':'Пустой слот'}</strong>
               {save&&<small>{new Date(save.savedAt).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})}{save.floor?' · Этаж '+save.floor:' · Лес'}</small>}
             </span>
             {slot===i&&<Check className="rpg-save-check"/>}
           </button>)}
         </div>
         <MenuButton icon={page==='save'?<Save/>:<FolderOpen/>} primary disabled={slot===null||(page==='load'&&!saves[slot])}
           onClick={()=>{if(slot===null)return;if(page==='load')start();else try{onSave?.(slot);setNotice('Игра сохранена в слот '+(slot+1)+'.');}catch(e){setNotice(e instanceof Error?e.message:'Не удалось сохранить игру.');}}}>
           {page==='load'?'Загрузить':slot!==null&&saves[slot]?'Перезаписать':'Сохранить'}
         </MenuButton>
         <MenuButton icon={<ArrowLeft/>} onClick={back}>Назад</MenuButton>
       </>}
       {page==='class'&&<>
         <div className="rpg-classes" role="group" aria-label="Класс героя">
           {classes.map(({id,icon:Icon})=><button type="button" key={id} onClick={()=>setSelected(id)} aria-pressed={selected===id} className={'rpg-class'+(selected===id?' rpg-class-active':'')}>
             <Icon className="rpg-class-symbol" strokeWidth={1.5}/><span>{SAVE_CLASS_NAMES[id]}</span>{selected===id&&<Check className="rpg-class-check" aria-hidden="true"/>}
           </button>)}
         </div>
         <MenuButton icon={<Sword/>} primary onClick={()=>start(selected)}>Начать игру</MenuButton>
         <MenuButton icon={<ArrowLeft/>} onClick={back}>Назад</MenuButton>
       </>}
       {page==='settings'&&<>
         <div className="rpg-setting"><span>Звук</span><button type="button" aria-pressed={!settings.muted} className="rpg-setting-control" onClick={onMute}>{settings.muted?<VolumeX/>:<Volume2/>}{settings.muted?'Выкл.':'Вкл.'}</button></div>
         <div className="rpg-setting"><span>Камера</span><div className="rpg-setting-choice">
           <button type="button" aria-pressed={settings.cameraMode==='third_person'} onClick={()=>onCamera('third_person')}>За героем</button>
           <button type="button" aria-pressed={settings.cameraMode==='isometric'} onClick={()=>onCamera('isometric')}>Изометрия</button>
         </div></div>
         <MenuButton icon={<ArrowLeft/>} onClick={back}>Назад</MenuButton>
       </>}
       {page==='confirm-exit'&&<>
         <p className="rpg-menu-note">{paused?'Выйти в главное меню? Несохранённые изменения будут потеряны.':'Завершить игру?'}</p>
         <MenuButton icon={<DoorOpen/>} primary onClick={()=>{if(paused)onExit?.();else navigate('closed');}}>Выход</MenuButton>
         <MenuButton icon={<ArrowLeft/>} onClick={back}>Назад</MenuButton>
       </>}
       {page==='closed'&&<>
         <p className="rpg-menu-note">Можно закрыть вкладку браузера.</p>
         <MenuButton icon={<ArrowLeft/>} onClick={()=>navigate('main')}>В главное меню</MenuButton>
       </>}
       {notice&&<p role="status" className="rpg-menu-notice">{notice}</p>}
     </div>
   </div>
 </div>;
}
