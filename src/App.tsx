import {storyNotes,storySites,bellReward,villageName,storyTitle} from './game/camp';
import {CampDialog} from './components/CampDialog';
import type {Resident} from './game/camp';
import { useCallback, useEffect, useRef, useState } from 'react';
import {GameMenu} from './components/GameMenu';
import {readGameSave,readSaveSlots,writeGameSave,readSettings,writeSettings,type GameSave} from './game/gameSave';
import { GameHUD } from './components/GameHUD';
import { InventoryModal } from './components/InventoryModal';
import { DungeonEngine } from './game/DungeonEngine';
import { soundEngine } from './game/sound';
import {combinedMovement,mouseTransition} from './game/mouseMovement';
import {
  FloatingDamageEvent,
  HeroAttributes,
  HeroClassId,
  HudSnapshot,
  SkillKey,
  CameraMode,
} from './game/types';

export default function App() {
  const [selectedClass, setSelectedClass] = useState<HeroClassId | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [floatingDamages, setFloatingDamages] = useState<FloatingDamageEvent[]>([]);
  const page=hud?.storyPage??null;
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [npc,setNpc]=useState<Resident>();
  const [manualPause, setManualPause] = useState(false);
  const [settings,setSettings]=useState(readSettings);
  const muted=settings.muted;
  const [saved,setSaved]=useState(readSaveSlots);
  const [session,setSession]=useState(0);
  const pendingSave=useRef<GameSave|undefined>(undefined);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DungeonEngine | null>(null);
  const keysPressed = useRef<Set<string>>(new Set());
  const cameraDrag = useRef<{id:number;x:number;y:number;startX:number;startY:number;moved:boolean;touch:boolean}|null>(null);
  const mouseButtons=useRef(0);
  const cameraTouches = useRef(new Map<number,{x:number;y:number}>());
  const joyMove = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const syncCombinedMovement = useCallback(() => {
    const {x,y}=combinedMovement(keysPressed.current,{x:0,y:0},mouseButtons.current);
    engineRef.current?.setMoveVector(x,y);
    engineRef.current?.setJoystickVector(joyMove.current.x,joyMove.current.y);
  }, []);

  const resetGameplayInput=useCallback(()=>{
    mouseButtons.current=0;
    cameraDrag.current=null;
    cameraTouches.current.clear();
    keysPressed.current.clear();
    joyMove.current={x:0,y:0};
    engineRef.current?.setAttackHeld(false);
    syncCombinedMovement();
  },[syncCombinedMovement]);

  // React PointerDown only fires on the first mouse button. MouseDown/Up
  // report each button, so a right-then-left chord also works without moving.
  const syncMouseButtons=useCallback((buttons:number,pressed=false)=>{
    const state=mouseTransition(mouseButtons.current,buttons,pressed);
    mouseButtons.current=state.buttons;
    if(state.stopAttack)engineRef.current?.setAttackHeld(false);
    if(!state.orbit&&cameraDrag.current&&!cameraDrag.current.touch)cameraDrag.current=null;
    syncCombinedMovement();
    return state;
  },[syncCombinedMovement]);

  // Mount / unmount Three.js engine when a hero class is chosen
  useEffect(() => {
    if (!selectedClass || !canvasMountRef.current) return;

    const engine = new DungeonEngine(
      canvasMountRef.current,
      selectedClass,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onRespawn: () => {
          resetGameplayInput();
          setFloatingDamages([]);
          setNpc(undefined);
        },
        onFloatingDamage: (evt) => {
          setFloatingDamages((prev) => [...prev.slice(-14), evt]);
          window.setTimeout(() => {
            setFloatingDamages((prev) => prev.filter((item) => item.id !== evt.id));
          }, 860);
        },
      },null,pendingSave.current
    );
    pendingSave.current=undefined;
    engineRef.current = engine;
    engine.setCameraMode(settings.cameraMode);
    const mount=canvasMountRef.current;
    const onWheel=(e:WheelEvent)=>{
      e.preventDefault();
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?mount.clientHeight:1);
      engine.zoomCamera(Math.exp(Math.max(-300,Math.min(300,delta))*.0018));
    };
    mount.addEventListener('wheel',onWheel,{passive:false});

    return () => {
      mount.removeEventListener('wheel',onWheel);
      resetGameplayInput();
      engine.dispose();
      engineRef.current = null;
      setHud(null);
      setFloatingDamages([]);
    };
  }, [selectedClass,session,resetGameplayInput]);

  const talk=useCallback((resident:Resident|undefined)=>{
    if(!resident)return;
    resetGameplayInput();
    setNpc(resident);
  },[resetGameplayInput]);

  const interact=useCallback(()=>talk(engineRef.current?.pickupNearestLoot()),[talk]);
  const attack=useCallback((held:boolean,mouse=false)=>{
    talk(engineRef.current?.setAttackHeld(held,mouse));
  },[talk]);

  // Pause engine when inventory, dialogue, or pause menu is open
  const dead=hud?.isDead??false;
  useEffect(() => {
    const paused=page!==null||!!npc||inventoryOpen||manualPause;
    if(paused||dead)resetGameplayInput();
    engineRef.current?.setPaused(paused);
  }, [inventoryOpen,manualPause,npc,page,dead,resetGameplayInput]);

  // Desktop keyboard bindings
  useEffect(() => {
    if (!selectedClass) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if(page!==null){
        if(!e.repeat&&['Escape','KeyE','Enter'].includes(e.code))engineRef.current?.closeStory();
        return;
      }
      if(npc){
        if(e.code==='Escape')setNpc(undefined);
        return;
      }
      if(manualPause){if(e.code==='Escape'&&!e.repeat)setManualPause(false);return;}
      if((inventoryOpen||dead)&&!['Escape','KeyI','Tab'].includes(e.code))return;
      if (e.repeat) {
        return;
      }
      keysPressed.current.add(e.code);
      syncCombinedMovement();

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          engineRef.current?.triggerJump();
          break;
        case 'Digit1':
          engineRef.current?.triggerSkill('skill1');
          break;
        case 'Digit2':
          engineRef.current?.triggerSkill('skill2');
          break;
        case 'Digit3':
          engineRef.current?.triggerSkill('skill3');
          break;
        case 'Digit4':
          engineRef.current?.triggerSkill('skill4');
          break;
        case 'Digit5':
          engineRef.current?.triggerSkill('skill5');
          break;
        case 'Digit6':
          engineRef.current?.triggerSkill('skill6');
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          engineRef.current?.triggerJump();
          break;
        case 'KeyQ':
          engineRef.current?.usePotion();
          break;
        case 'KeyE':
        case 'KeyF':
          interact();
          break;
        case 'KeyI':
        case 'Tab':
          e.preventDefault();
          setInventoryOpen((v) => !v);
          break;
        case 'Escape':
          if (inventoryOpen) setInventoryOpen(false);
          else setManualPause((v) => !v);
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.code);
      syncCombinedMovement();
    };

    const onPointerMoveGlobal = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        engineRef.current?.setCursorAim(e.clientX, e.clientY);
      }
    };

    const onMouseUpGlobal=(e:MouseEvent)=>{
      if(mouseButtons.current)syncMouseButtons(mouseButtons.current&e.buttons);
    };
    const onBlur=()=>resetGameplayInput();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMoveGlobal);
    window.addEventListener('mouseup',onMouseUpGlobal);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMoveGlobal);
      window.removeEventListener('mouseup',onMouseUpGlobal);
      window.removeEventListener('blur', onBlur);
    };
  }, [selectedClass,inventoryOpen,manualPause,dead,syncCombinedMovement,resetGameplayInput,syncMouseButtons,npc,interact,attack,page]);

  const handleJoystickMove = useCallback(
    (x: number, y: number) => {
      joyMove.current = { x, y };
      syncCombinedMovement();
    },
    [syncCombinedMovement]
  );

  useEffect(()=>{soundEngine.setMuted(settings.muted);writeSettings(settings);},[settings]);
  const handleToggleMute=useCallback(()=>setSettings(s=>({...s,muted:!s.muted})),[]);
  const changeCamera=(cameraMode:CameraMode)=>{setSettings(s=>({...s,cameraMode}));engineRef.current?.setCameraMode(cameraMode);};
  function begin(hero:HeroClassId,save?:GameSave){
    resetGameplayInput();pendingSave.current=save?structuredClone(save):undefined;
    setManualPause(false);setInventoryOpen(false);setNpc(undefined);
    setSession(n=>n+1);setSelectedClass(hero);
  }
  function loadSaved(slot:number){
    const save=readGameSave(slot);if(!save)throw Error('Сохранение не найдено или повреждено.');
    begin(save.heroClass,save);
  }
  function saveProgress(slot:number){
    const engine=engineRef.current;if(!engine)throw Error('Сначала начните игру.');
    const save=engine.createGameSave();
    try{writeGameSave(save,slot);}catch{throw Error('Не удалось записать сохранение в браузер.');}
    setSaved(readSaveSlots());
  }
  function exitToTitle(){resetGameplayInput();setManualPause(false);setInventoryOpen(false);setNpc(undefined);setSelectedClass(null);}
  const menuProps={saves:saved,settings,onNew:begin,onLoad:loadSaved,onMute:handleToggleMute,onCamera:changeCamera};

  const finishCameraPointer=(id:number,allowTap=false,x=0,y=0)=>{
    const touches=cameraTouches.current,drag=cameraDrag.current;
    if(touches.delete(id)){
      if(touches.size===1){
        const [remaining,point]=touches.entries().next().value!;
        // Continue one-finger orbit smoothly, but never treat a pinch as a tap.
        cameraDrag.current={id:remaining,x:point.x,y:point.y,startX:point.x,startY:point.y,moved:true,touch:true};
      }else{
        cameraDrag.current=null;
        if(allowTap&&drag?.id===id&&!drag.moved)engineRef.current?.clickClue(x,y);
      }
      return true;
    }
    if(drag?.id===id){cameraDrag.current=null;return true;}
    return false;
  };

  if (!selectedClass) {
    return <GameMenu {...menuProps}/>;
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b090e]">
      {/* Dedicated isolated WebGL mount container */}
      <div
        ref={canvasMountRef}
        onContextMenu={e=>e.preventDefault()}
        onPointerDown={(e) => {
          if(inventoryOpen || manualPause || npc || page!==null || dead)return;
          if(e.pointerType!=='mouse'){
            const touches=cameraTouches.current;
            if(touches.size>=2 || (cameraDrag.current&&!cameraDrag.current.touch))return;
            touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
            if(touches.size===1){
              cameraDrag.current={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,touch:true};
            }else if(cameraDrag.current){
              cameraDrag.current.moved=true;
            }
            e.currentTarget.setPointerCapture(e.pointerId);
            e.preventDefault();
            return;
          }
          // Capture the first mouse pointer until all its buttons are up.
          if(e.button===0||e.button===2)e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onMouseDown={e=>{
          if(inventoryOpen||manualPause||npc||page!==null||dead)return;
          if(e.button!==0&&e.button!==2)return;
          const state=syncMouseButtons(e.buttons,true);
          if(state.orbit&&!cameraDrag.current){
            cameraDrag.current={id:-1,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,touch:false};
          }
          if(state.orbit){e.preventDefault();return;}
          if(state.startAttack){
            if(engineRef.current?.clickClue(e.clientX,e.clientY))return;
            engineRef.current?.setCursorAim(e.clientX,e.clientY,true);
            attack(true,true);
          }
        }}
        onPointerMove={e=>{
          const touches=cameraTouches.current;
          if(touches.has(e.pointerId)){
            if(touches.size===2){
              const [a,b]=touches.values();
              const previous=Math.hypot(a.x-b.x,a.y-b.y);
              touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
              const [c,d]=touches.values();
              const current=Math.hypot(c.x-d.x,c.y-d.y);
              if(previous>8&&current>8)engineRef.current?.zoomCamera(previous/current);
              return;
            }
            touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
          }
          const drag=cameraDrag.current;
          if(!drag||(drag.touch?drag.id!==e.pointerId:e.pointerType!=='mouse'))return;
          if(!drag.moved && Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return;
          drag.moved=true;
          engineRef.current?.rotateCamera(e.clientX-drag.x,e.clientY-drag.y);
          drag.x=e.clientX;drag.y=e.clientY;
        }}
        onPointerUp={e=>{
          if(e.pointerType==='mouse'){syncMouseButtons(e.buttons);return;}
          finishCameraPointer(e.pointerId,true,e.clientX,e.clientY);
        }}
        onPointerCancel={e=>{if(e.pointerType==='mouse')syncMouseButtons(0);else finishCameraPointer(e.pointerId);}}
        onLostPointerCapture={e=>{if(e.pointerType==='mouse')syncMouseButtons(0);else finishCameraPointer(e.pointerId);}}
        className="w-full h-full touch-none"
      />

      {page!==null&&<div className="absolute inset-0 z-[90] grid place-items-center bg-black/60 p-4">
        <section role="dialog" aria-modal="true" className="max-w-md max-h-full overflow-auto bg-stone-950 border border-amber-700 rounded-xl p-5 shadow-2xl text-stone-200">
          <div className="text-xs tracking-widest text-amber-400">{villageName.toUpperCase()} · {storyTitle.toUpperCase()}</div>
          <h2 className="font-display text-xl text-amber-100 my-3">{storyNotes[page][0]}</h2>
          <p className="leading-relaxed text-sm">{storyNotes[page][1]}</p>
          <p className="border-t border-amber-900 pt-3 my-4 text-amber-300 text-sm">{page===3?
            'Задание выполнено · +'+bellReward+' золота. Монстр оставил редкую вещь.':storySites[page+1].goal}</p>
          <button className="rounded-lg bg-amber-700 w-full py-3 font-bold" onClick={()=>engineRef.current?.closeStory()}>Продолжить</button>
        </section>
      </div>}
      {hud && (
        <GameHUD
          heroClass={selectedClass}
          hud={hud}
          floatingDamages={floatingDamages}
          muted={muted}
          onMove={handleJoystickMove}
          onAttackHoldChange={attack}
          onSkill={(slot) => engineRef.current?.triggerSkill(slot)}
          onJump={() => engineRef.current?.triggerJump()}
          onPotion={() => engineRef.current?.usePotion()}
          onPickup={interact}
          onDescend={() => engineRef.current?.descendNextFloor()}
          onToggleInventory={() => setInventoryOpen((v) => !v)}
          onToggleCamera={() =>
            changeCamera(
              hud.cameraMode === 'third_person' ? 'isometric' : 'third_person'
            )
          }
          onToggleMute={handleToggleMute}
          onTogglePause={() => setManualPause((v) => !v)}
        />
      )}

      {hud && npc && <CampDialog npc={npc} hud={hud} close={()=>setNpc(undefined)}
        act={id=>engineRef.current?.campAction(id)??''}/>}
      {hud && inventoryOpen && (
        <InventoryModal
          hud={hud}
          onPotion={() => engineRef.current?.usePotion(true)}
          onClose={() => setInventoryOpen(false)}
          onEquip={(id, slot) => engineRef.current?.equipItem(id, slot)}
          onUnequip={(slot) => engineRef.current?.unequipSlot(slot)}
          onSalvage={(id) => engineRef.current?.salvageItem(id)}
          onSpendStat={(stat: keyof HeroAttributes) => engineRef.current?.spendStatPoint(stat)}
          onLearn={key=>engineRef.current?.learnPassive(key)}
          onUpgradeSkill={(slot: SkillKey) => engineRef.current?.upgradeSkill(slot)}
        />
      )}

      {hud && manualPause && !inventoryOpen && (
        <GameMenu {...menuProps} paused onSave={saveProgress} onResume={()=>setManualPause(false)} onExit={exitToTitle}/>
      )}
    </div>
  );
}
