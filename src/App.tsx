import {CampDialog} from './components/CampDialog';
import type {Resident} from './game/camp';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DeathOverlay } from './components/DeathOverlay';
import { GameHUD } from './components/GameHUD';
import { InventoryModal } from './components/InventoryModal';
import { MapLoaderModal } from './components/MapLoaderModal';
import { TitleScreen } from './components/TitleScreen';
import { DungeonEngine } from './game/DungeonEngine';
import { ENVIRONMENT_PRESETS } from './game/mapLoader';
import {
  clearDefaultMapRecord,
  loadDefaultMapRecord,
  saveDefaultMapRecord,
} from './game/mapStorage';
import { soundEngine } from './game/sound';
import {
  CustomMapConfig,
  CustomMapMetrics,
  EnvironmentPresetId,
  FloatingDamageEvent,
  HeroAttributes,
  HeroClassId,
  HudSnapshot,
  SkillKey,
} from './game/types';

export default function App() {
  const [selectedClass, setSelectedClass] = useState<HeroClassId | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [floatingDamages, setFloatingDamages] = useState<FloatingDamageEvent[]>([]);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [npc,setNpc]=useState<Resident>();
  const [manualPause, setManualPause] = useState(false);
  const [muted, setMuted] = useState(false);

  const [customMapConfig, setCustomMapConfig] = useState<CustomMapConfig | null>(null);
  const [customMapMetrics, setCustomMapMetrics] = useState<CustomMapMetrics | null>(null);
  const [envPreset, setEnvPreset] = useState<EnvironmentPresetId>('crypt');
  const [fogDensity, setFogDensity] = useState(ENVIRONMENT_PRESETS.crypt.defaultFog);
  const [exposure, setExposure] = useState(ENVIRONMENT_PRESETS.crypt.defaultExposure);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DungeonEngine | null>(null);
  const keysPressed = useRef<Set<string>>(new Set());
  const joyMove = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const initialMapRef = useRef<CustomMapConfig | null>(null);

  initialMapRef.current = customMapConfig ?? {
    id: 'env_only',
    name: '',
    sourceType: 'url',
    url: '',
    format: 'glb',
    autoFit: true,
    scale: 1,
    offsetY: 0,
    rotationDeg: 0,
    collisionMode: 'auto',
    envPreset,
    fogDensity,
    exposure,
  };

  // Restore user's saved standard map from IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    void loadDefaultMapRecord().then(async (restored) => {
      if (cancelled || !restored) return;
      const { config } = restored;
      setCustomMapConfig(config);
      setEnvPreset(config.envPreset);
      setFogDensity(config.fogDensity);
      setExposure(config.exposure);
      if (engineRef.current && config.url) {
        try {
          const metrics = await engineRef.current.loadCustomMap(config);
          if (!cancelled) setCustomMapMetrics(metrics);
        } catch (err) {
          console.warn('Failed to restore saved custom map into engine:', err);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const syncCombinedMovement = useCallback(() => {
    const keys = keysPressed.current;
    let kx = 0;
    let ky = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;

    const fx = Math.abs(joyMove.current.x) > 0.05 ? joyMove.current.x : kx;
    const fy = Math.abs(joyMove.current.y) > 0.05 ? joyMove.current.y : ky;
    engineRef.current?.setMoveVector(fx, fy);
  }, []);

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
        onFloatingDamage: (evt) => {
          setFloatingDamages((prev) => [...prev.slice(-14), evt]);
          window.setTimeout(() => {
            setFloatingDamages((prev) => prev.filter((item) => item.id !== evt.id));
          }, 860);
        },
      },
      initialMapRef.current
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
      setFloatingDamages([]);
    };
  }, [selectedClass]);

  const interact=useCallback(()=>{
    const resident=engineRef.current?.pickupNearestLoot();
    if(!resident)return;
    keysPressed.current.clear();
    joyMove.current={x:0,y:0};
    syncCombinedMovement();
    setNpc(resident);
  },[syncCombinedMovement]);

  // Pause engine when Inventory, Map loader, or Pause menu is open
  useEffect(() => {
    engineRef.current?.setPaused(!!npc || inventoryOpen || mapModalOpen || manualPause);
  }, [inventoryOpen, mapModalOpen, manualPause,npc]);

  // Desktop keyboard bindings
  useEffect(() => {
    if (!selectedClass) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.code === 'Escape' && mapModalOpen) setMapModalOpen(false);
        return;
      }

      if(npc){
        if(e.code==='Escape')setNpc(undefined);
        return;
      }
      if (e.repeat) {
        return;
      }
      keysPressed.current.add(e.code);
      syncCombinedMovement();

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          engineRef.current?.setAttackHeld(true);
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
        case 'ShiftLeft':
        case 'ShiftRight':
          engineRef.current?.triggerDash();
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
          setMapModalOpen(false);
          setInventoryOpen((v) => !v);
          break;
        case 'KeyM':
          setInventoryOpen(false);
          setMapModalOpen((v) => !v);
          break;
        case 'Escape':
          if (mapModalOpen) setMapModalOpen(false);
          else if (inventoryOpen) setInventoryOpen(false);
          else setManualPause((v) => !v);
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.code);
      if (e.code === 'Space') {
        engineRef.current?.setAttackHeld(false);
      }
      syncCombinedMovement();
    };

    const onPointerMoveGlobal = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        engineRef.current?.setCursorAim(e.clientX, e.clientY);
      }
    };

    const onPointerUpGlobal = () => {
      engineRef.current?.setAttackHeld(false);
    };

    const onBlur = () => {
      keysPressed.current.clear();
      joyMove.current = { x: 0, y: 0 };
      engineRef.current?.setAttackHeld(false);
      syncCombinedMovement();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMoveGlobal);
    window.addEventListener('pointerup', onPointerUpGlobal);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMoveGlobal);
      window.removeEventListener('pointerup', onPointerUpGlobal);
      window.removeEventListener('blur', onBlur);
    };
  }, [selectedClass, inventoryOpen, mapModalOpen, syncCombinedMovement,npc,interact]);

  const handleJoystickMove = useCallback(
    (x: number, y: number) => {
      joyMove.current = { x, y };
      syncCombinedMovement();
    },
    [syncCombinedMovement]
  );

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleLoadMap = useCallback(
    async (nextConfig: CustomMapConfig, fileBlob?: Blob) => {
      if (engineRef.current) {
        const metrics = await engineRef.current.loadCustomMap(nextConfig);
        setCustomMapMetrics(metrics);
      } else {
        setCustomMapMetrics(null);
      }
      if (customMapConfig?.sourceType === 'file' && customMapConfig.url !== nextConfig.url) {
        URL.revokeObjectURL(customMapConfig.url);
      }
      setCustomMapConfig(nextConfig);
      void saveDefaultMapRecord(nextConfig, fileBlob);
    },
    [customMapConfig]
  );

  const handleUpdateTransform = useCallback(
    (
      patch: Partial<
        Pick<CustomMapConfig, 'autoFit' | 'scale' | 'offsetY' | 'rotationDeg' | 'collisionMode'>
      >
    ) => {
      setCustomMapConfig((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, ...patch };
        void saveDefaultMapRecord(updated);
        return updated;
      });
      if (engineRef.current) {
        const metrics = engineRef.current.updateCustomMapTransform(patch);
        if (metrics) setCustomMapMetrics(metrics);
      }
    },
    []
  );

  const handleUpdateEnvironment = useCallback(
    (preset: EnvironmentPresetId, fog: number, exp: number) => {
      setEnvPreset(preset);
      setFogDensity(fog);
      setExposure(exp);
      setCustomMapConfig((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, envPreset: preset, fogDensity: fog, exposure: exp };
        void saveDefaultMapRecord(updated);
        return updated;
      });
      engineRef.current?.setEnvironmentSettings(preset, fog, exp);
    },
    []
  );

  const handleLoadEnvMap = useCallback(
    async (url: string, name: string, ext: 'hdr' | 'exr', fileBlob?: Blob) => {
      if (engineRef.current) {
        await engineRef.current.loadCustomEnvMap(url, ext);
      }
      setCustomMapConfig((prev) => {
        const next: CustomMapConfig = prev
          ? { ...prev, envMapUrl: url, envMapName: name, envMapExt: ext }
          : {
              id: 'env_hdr',
              name: 'Стандартная карта',
              sourceType: 'url',
              url: '',
              format: 'glb',
              autoFit: true,
              scale: 1,
              offsetY: 0,
              rotationDeg: 0,
              collisionMode: 'auto',
              envPreset,
              fogDensity,
              exposure,
              envMapUrl: url,
              envMapName: name,
              envMapExt: ext,
            };
        void saveDefaultMapRecord(next, undefined, fileBlob);
        return next;
      });
    },
    [envPreset, fogDensity, exposure]
  );

  const handleClearEnvMap = useCallback(() => {
    engineRef.current?.clearCustomEnvMap();
    setCustomMapConfig((prev) => {
      if (!prev) return null;
      if (prev.envMapUrl?.startsWith('blob:')) URL.revokeObjectURL(prev.envMapUrl);
      if (!prev.url) {
        void clearDefaultMapRecord();
        return null;
      }
      const next = {
        ...prev,
        envMapUrl: undefined,
        envMapName: undefined,
        envMapExt: undefined,
      };
      void saveDefaultMapRecord(next);
      return next;
    });
  }, []);

  const handleResetMap = useCallback(() => {
    if (customMapConfig?.sourceType === 'file' && customMapConfig.url) {
      URL.revokeObjectURL(customMapConfig.url);
    }
    setCustomMapConfig(null);
    setCustomMapMetrics(null);
    void clearDefaultMapRecord();
    engineRef.current?.clearCustomMap();
  }, [customMapConfig]);

  if (!selectedClass) {
    return (
      <>
        <TitleScreen
          customMapName={customMapConfig?.url ? customMapConfig.name : null}
          onOpenMapLoader={() => setMapModalOpen(true)}
          onStart={(cls) => setSelectedClass(cls)}
        />
        {mapModalOpen && (
          <MapLoaderModal
            inGame={false}
            config={customMapConfig}
            metrics={customMapMetrics}
            envPreset={envPreset}
            fogDensity={fogDensity}
            exposure={exposure}
            onClose={() => setMapModalOpen(false)}
            onLoadMap={handleLoadMap}
            onUpdateTransform={handleUpdateTransform}
            onUpdateEnvironment={handleUpdateEnvironment}
            onLoadEnvMap={handleLoadEnvMap}
            onClearEnvMap={handleClearEnvMap}
            onResetMap={handleResetMap}
          />
        )}
      </>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b090e]">
      {/* Dedicated isolated WebGL mount container */}
      <div
        ref={canvasMountRef}
        onPointerDown={(e) => {
          // Allow mouse click/hold on desktop canvas for cursor-aimed rapid casting & attacks
          if (
            e.pointerType === 'mouse' &&
            e.button === 0 &&
            !inventoryOpen &&
            !mapModalOpen &&
            !manualPause
          ) {
            engineRef.current?.setCursorAim(e.clientX, e.clientY, true);
            engineRef.current?.setAttackHeld(true, true);
          }
        }}
        onPointerUp={() => engineRef.current?.setAttackHeld(false)}
        className="w-full h-full"
      />

      {hud && (
        <GameHUD
          heroClass={selectedClass}
          hud={hud}
          floatingDamages={floatingDamages}
          muted={muted}
          onMove={handleJoystickMove}
          onAttackHoldChange={(held) => engineRef.current?.setAttackHeld(held)}
          onSkill={(slot) => engineRef.current?.triggerSkill(slot)}
          onDash={() => engineRef.current?.triggerDash()}
          onPotion={() => engineRef.current?.usePotion()}
          onPickup={interact}
          onDescend={() => engineRef.current?.descendNextFloor()}
          onToggleInventory={() => {
            setMapModalOpen(false);
            setInventoryOpen((v) => !v);
          }}
          onToggleMapLoader={() => {
            setInventoryOpen(false);
            setMapModalOpen((v) => !v);
          }}
          onToggleCamera={() =>
            engineRef.current?.setCameraMode(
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
          onClose={() => setInventoryOpen(false)}
          onEquip={(id, slot) => engineRef.current?.equipItem(id, slot)}
          onUnequip={(slot) => engineRef.current?.unequipSlot(slot)}
          onSalvage={(id) => engineRef.current?.salvageItem(id)}
          onSpendStat={(stat: keyof HeroAttributes) => engineRef.current?.spendStatPoint(stat)}
          onUpgradeSkill={(slot: SkillKey) => engineRef.current?.upgradeSkill(slot)}
        />
      )}

      {mapModalOpen && (
        <MapLoaderModal
          inGame={true}
          config={customMapConfig}
          metrics={customMapMetrics}
          envPreset={envPreset}
          fogDensity={fogDensity}
          exposure={exposure}
          onClose={() => setMapModalOpen(false)}
          onLoadMap={handleLoadMap}
          onUpdateTransform={handleUpdateTransform}
          onUpdateEnvironment={handleUpdateEnvironment}
          onLoadEnvMap={handleLoadEnvMap}
          onClearEnvMap={handleClearEnvMap}
          onResetMap={handleResetMap}
          onRecenterHero={() => engineRef.current?.recenterHeroOnMap()}
        />
      )}

      {hud && (hud.isDead || (manualPause && !inventoryOpen && !mapModalOpen)) && (
        <DeathOverlay
          hud={hud}
          isPauseOnly={!hud.isDead && manualPause}
          onResume={() => setManualPause(false)}
          onRestart={() => {
            setManualPause(false);
            setInventoryOpen(false);
            engineRef.current?.restartGame();
          }}
          onChangeClass={() => {
            setManualPause(false);
            setInventoryOpen(false);
            setSelectedClass(null);
          }}
        />
      )}
    </div>
  );
}
