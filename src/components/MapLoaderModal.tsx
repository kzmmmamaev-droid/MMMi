import React, { useRef, useState } from 'react';
import {
  Compass,
  FolderUp,
  Globe,
  Layers,
  Loader2,
  RotateCcw,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { detectMapFormat, ENVIRONMENT_PRESETS } from '../game/mapLoader';
import {
  CustomMapConfig,
  CustomMapMetrics,
  EnvironmentPresetId,
} from '../game/types';

interface MapLoaderModalProps {
  inGame: boolean;
  config: CustomMapConfig | null;
  metrics: CustomMapMetrics | null;
  envPreset: EnvironmentPresetId;
  fogDensity: number;
  exposure: number;
  onClose: () => void;
  onLoadMap: (nextConfig: CustomMapConfig, fileBlob?: Blob) => Promise<void>;
  onUpdateTransform: (
    patch: Partial<
      Pick<CustomMapConfig, 'autoFit' | 'scale' | 'offsetY' | 'rotationDeg' | 'collisionMode'>
    >
  ) => void;
  onUpdateEnvironment: (
    preset: EnvironmentPresetId,
    fogDensity: number,
    exposure: number
  ) => void;
  onLoadEnvMap: (url: string, name: string, ext: 'hdr' | 'exr', fileBlob?: Blob) => Promise<void>;
  onClearEnvMap: () => void;
  onResetMap: () => void;
  onRecenterHero?: () => void;
}

const PRESET_ORDER: EnvironmentPresetId[] = [
  'crypt',
  'ashen_day',
  'twilight_ruins',
  'inferno',
];

export const MapLoaderModal: React.FC<MapLoaderModalProps> = ({
  inGame,
  config,
  metrics,
  envPreset,
  fogDensity,
  exposure,
  onClose,
  onLoadMap,
  onUpdateTransform,
  onUpdateEnvironment,
  onLoadEnvMap,
  onClearEnvMap,
  onResetMap,
  onRecenterHero,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hdrInputRef = useRef<HTMLInputElement | null>(null);

  const [urlInput, setUrlInput] = useState(
    config?.sourceType === 'url' ? config.url : ''
  );
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeAutoFit = config?.autoFit ?? true;
  const activeScale = config?.scale ?? 1;
  const activeOffsetY = config?.offsetY ?? 0;
  const activeRot = config?.rotationDeg ?? 0;
  const activeCollision = config?.collisionMode ?? 'auto';

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    const fmt = detectMapFormat(file.name);
    if (!fmt) {
      setErrorMsg(
        'Неподдерживаемый формат. Используйте .glb (рекомендуется), .gltf, .fbx или .obj.'
      );
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const nextConfig: CustomMapConfig = {
      id: `map_${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      sourceType: 'file',
      url: objectUrl,
      format: fmt,
      autoFit: activeAutoFit,
      scale: activeScale,
      offsetY: activeOffsetY,
      rotationDeg: activeRot,
      collisionMode: activeCollision,
      envPreset,
      fogDensity,
      exposure,
      envMapUrl: config?.envMapUrl,
      envMapName: config?.envMapName,
      envMapExt: config?.envMapExt,
    };

    setLoading(true);
    try {
      await onLoadMap(nextConfig, file);
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      const msg = err instanceof Error ? err.message : 'Ошибка чтения 3D-модели.';
      setErrorMsg(
        fmt === 'gltf'
          ? `${msg} Совет: для загрузки с диска экспортируйте сцену в один файл .glb со встроенными текстурами.`
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLoadUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setErrorMsg(null);

    const fmt = detectMapFormat(trimmed) ?? 'glb';
    const cleanName = trimmed.split('/').pop()?.split('?')[0] || 'Внешняя карта';
    const nextConfig: CustomMapConfig = {
      id: `map_${Date.now()}`,
      name: cleanName.replace(/\.[^.]+$/, ''),
      sourceType: 'url',
      url: trimmed,
      format: fmt,
      autoFit: activeAutoFit,
      scale: activeScale,
      offsetY: activeOffsetY,
      rotationDeg: activeRot,
      collisionMode: activeCollision,
      envPreset,
      fogDensity,
      exposure,
      envMapUrl: config?.envMapUrl,
      envMapName: config?.envMapName,
      envMapExt: config?.envMapExt,
    };

    setLoading(true);
    try {
      await onLoadMap(nextConfig);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось загрузить модель по ссылке.';
      setErrorMsg(`${msg} Проверьте, что ссылка прямая и сервер разрешает CORS.`);
    } finally {
      setLoading(false);
    }
  };

  const handleHdrFile = async (file: File) => {
    setErrorMsg(null);
    const lower = file.name.toLowerCase();
    const ext: 'hdr' | 'exr' | null = lower.endsWith('.hdr')
      ? 'hdr'
      : lower.endsWith('.exr')
      ? 'exr'
      : null;
    if (!ext) {
      setErrorMsg('Для карты окружения поддерживаются файлы .hdr и .exr.');
      return;
    }
    const url = URL.createObjectURL(file);
    setLoading(true);
    try {
      await onLoadEnvMap(url, file.name, ext, file);
    } catch {
      URL.revokeObjectURL(url);
      setErrorMsg('Не удалось загрузить HDR/EXR карту освещения.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(6, 5, 9, 0.85)' }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-[#14101a] border border-stone-700/80 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-800">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-stone-100">
              Карта и окружение
            </h2>
            <p className="text-xs text-stone-400">
              Загрузите собственную 3D-локацию (.glb, .gltf, .fbx, .obj) и настройте свет
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-stone-700 flex items-center justify-center text-stone-300 hover:text-white hover:border-stone-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto dungeon-scroll p-4 sm:p-6 flex flex-col gap-6">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-950/70 border border-red-700/70 text-xs sm:text-sm text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Section 1: 3D Map Upload */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-stone-200 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" />
                3D-модель карты
              </h3>
              {config && (
                <button
                  type="button"
                  onClick={onResetMap}
                  className="text-xs text-stone-400 hover:text-amber-300 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Вернуть встроенное подземелье
                </button>
              )}
            </div>

            {/* Drag & Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleFile(file);
              }}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                dragging
                  ? 'border-amber-500 bg-amber-950/20'
                  : 'border-stone-700/80 bg-[#0d0a12]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf,.fbx,.obj"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = '';
                }}
              />
              <div className="flex flex-col items-center gap-2.5">
                {loading ? (
                  <Loader2 className="w-7 h-7 text-amber-400 animate-spin" />
                ) : (
                  <FolderUp className="w-7 h-7 text-amber-400/90" />
                )}
                <div className="text-sm text-stone-200 font-medium">
                  Перетащите файл карты сюда или выберите на устройстве
                </div>
                <div className="text-xs text-stone-400">
                  Лучший формат — <span className="text-stone-200">.glb</span> (текстуры внутри файла). Также поддерживаются .gltf, .fbx, .obj.
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-stone-950 text-xs font-semibold flex items-center gap-2 min-h-[40px] whitespace-nowrap"
                >
                  <Upload className="w-4 h-4" />
                  Выбрать файл карты
                </button>
              </div>
            </div>

            {/* URL Loader */}
            <form onSubmit={handleLoadUrl} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Globe className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Или вставьте прямую ссылку на .glb / .gltf / .fbx / .obj"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#0d0a12] border border-stone-800 text-xs sm:text-sm text-stone-200 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/70"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !urlInput.trim()}
                className="px-4 py-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 disabled:opacity-45 text-stone-100 text-xs font-semibold min-h-[40px] whitespace-nowrap shrink-0"
              >
                Загрузить по ссылке
              </button>
            </form>

            {/* Loaded Map Summary + Transform Controls */}
            {config && (
              <div className="rounded-xl bg-[#0e0b13] border border-stone-800 p-4 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-800/80">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-amber-300 truncate">
                      {config.name}
                    </div>
                    {metrics ? (
                      <div className="text-xs font-mono-num text-stone-400 mt-0.5">
                        Размер: {metrics.width} × {metrics.depth} × {metrics.height} м · Меши:{' '}
                        {metrics.meshCount} · Треугольники: {metrics.triCount.toLocaleString('ru-RU')}
                      </div>
                    ) : (
                      <div className="text-xs text-stone-400 mt-0.5">
                        Сохранена как стандартная карта для запуска и перезагрузок
                      </div>
                    )}
                  </div>
                  {inGame && onRecenterHero && (
                    <button
                      type="button"
                      onClick={onRecenterHero}
                      className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Compass className="w-3.5 h-3.5 text-amber-400" />
                      Вернуть героя в центр
                    </button>
                  )}
                </div>

                {/* Transform Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#14101a] border border-stone-800/80 cursor-pointer">
                    <span className="text-stone-200">Авто-масштаб под арену (~78 м)</span>
                    <input
                      type="checkbox"
                      checked={activeAutoFit}
                      onChange={(e) => onUpdateTransform({ autoFit: e.target.checked })}
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>

                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#14101a] border border-stone-800/80">
                    <span className="text-stone-300 shrink-0">Поворот</span>
                    <div className="flex items-center gap-1">
                      {[0, 90, 180, 270].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          onClick={() => onUpdateTransform({ rotationDeg: deg })}
                          className={`px-2 py-1 rounded text-[11px] font-mono-num transition-colors ${
                            activeRot === deg
                              ? 'bg-amber-600 text-stone-950 font-bold'
                              : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                          }`}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-stone-300 font-mono-num">
                      <span>Множитель масштаба</span>
                      <span>{activeScale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={4.0}
                      step={0.05}
                      value={activeScale}
                      onChange={(e) => onUpdateTransform({ scale: Number(e.target.value) })}
                      className="w-full accent-amber-500"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-stone-300 font-mono-num">
                      <span>Сдвиг пола по высоте (Y)</span>
                      <span>{activeOffsetY.toFixed(1)} м</span>
                    </div>
                    <input
                      type="range"
                      min={-6}
                      max={6}
                      step={0.1}
                      value={activeOffsetY}
                      onChange={(e) => onUpdateTransform({ offsetY: Number(e.target.value) })}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>

                {/* Collision Mode */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-stone-300">Коллизии объектов на карте:</span>
                  <div className="flex items-center gap-1.5 bg-[#14101a] p-1 rounded-lg border border-stone-800">
                    <button
                      type="button"
                      onClick={() => onUpdateTransform({ collisionMode: 'auto' })}
                      className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                        activeCollision === 'auto'
                          ? 'bg-amber-600 text-stone-950 font-semibold'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      Авто (стены и укрытия)
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTransform({ collisionMode: 'bounds_only' })}
                      className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                        activeCollision === 'bounds_only'
                          ? 'bg-amber-600 text-stone-950 font-semibold'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      Только границы арены
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Section 2: Atmosphere & Lighting */}
          <section className="flex flex-col gap-3 pt-2 border-t border-stone-800">
            <h3 className="text-sm font-semibold text-stone-200 flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-400" />
              Окружение, туман и свет
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {PRESET_ORDER.map((id) => {
                const p = ENVIRONMENT_PRESETS[id];
                const active = envPreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      onUpdateEnvironment(id, p.defaultFog, p.defaultExposure)
                    }
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      active
                        ? 'bg-[#1d1724] border-amber-500/80 text-stone-100'
                        : 'bg-[#0e0b13] border-stone-800 text-stone-300 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-sm border border-white/20 shrink-0"
                        style={{
                          backgroundColor: `#${p.bgHex.toString(16).padStart(6, '0')}`,
                        }}
                      />
                      <span className="text-xs font-semibold truncate">{p.label}</span>
                    </div>
                    <p className="text-[11px] text-stone-400 mt-1 line-clamp-2 leading-snug">
                      {p.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mt-1">
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-stone-300 font-mono-num">
                  <span>Плотность тумана</span>
                  <span>{fogDensity.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.035}
                  step={0.001}
                  value={fogDensity}
                  onChange={(e) =>
                    onUpdateEnvironment(envPreset, Number(e.target.value), exposure)
                  }
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-stone-300 font-mono-num">
                  <span>Яркость (Exposure)</span>
                  <span>{exposure.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={3.0}
                  step={0.05}
                  value={exposure}
                  onChange={(e) =>
                    onUpdateEnvironment(envPreset, fogDensity, Number(e.target.value))
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            {/* Optional HDR/EXR Environment IBL */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#0e0b13] border border-stone-800 text-xs">
              <div className="min-w-0">
                <div className="text-stone-200 font-medium">
                  HDR / EXR освещение (необязательно)
                </div>
                <div className="text-stone-400 truncate mt-0.5">
                  {config?.envMapName
                    ? `Активно: ${config.envMapName}`
                    : 'Используется встроенная студийная карта отражений'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={hdrInputRef}
                  type="file"
                  accept=".hdr,.exr"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleHdrFile(file);
                    e.target.value = '';
                  }}
                />
                {config?.envMapName && (
                  <button
                    type="button"
                    onClick={onClearEnvMap}
                    className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 whitespace-nowrap"
                  >
                    Сбросить
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => hdrInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-100 font-medium whitespace-nowrap min-h-[38px]"
                >
                  Загрузить .hdr / .exr
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-stone-800 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-sm min-h-[42px]"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
