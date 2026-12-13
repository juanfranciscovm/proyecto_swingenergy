import { useState } from 'react';
import {
  Activity,
  Camera,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Layers,
  Lightbulb,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Sunset,
  Trees,
  Tag,
  Zap,
} from 'lucide-react';
import { CAMERA_PRESETS, CameraPresetId } from '../../config/cameraPresets';
import { AppTab, PitCoverMode, PvTiltMode } from '../../config/pvConfig';
import { MONTHS_ES, SolarPosition } from '../../utils/solarCalc';
import { LayerVisibility } from '../scene/LShapedRoof';
import { AmbientPreset, QualityMode } from '../scene/SceneCanvas';

interface HudPanelProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  activeTab: AppTab;
  qualityMode: QualityMode;
  onQualityModeChange: (q: QualityMode) => void;
  roofVisibility: LayerVisibility;
  onRoofVisibilityChange: (v: LayerVisibility) => void;
  roofOpacity: number;
  onRoofOpacityChange: (v: number) => void;
  upperVisibility: LayerVisibility;
  onUpperVisibilityChange: (v: LayerVisibility) => void;
  showVegetation: boolean;
  onToggleVegetation: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  activePresetId: CameraPresetId | null;
  onSelectPreset: (id: CameraPresetId) => void;
  onResetView: () => void;
  solarHour: number;
  onSolarHourChange: (h: number) => void;
  solarMonth: number;
  onSolarMonthChange: (m: number) => void;
  solar: SolarPosition;
  ambientPreset: AmbientPreset;
  onAmbientPresetChange: (p: AmbientPreset) => void;
  waitingLightsOn: boolean;
  onToggleWaitingLights: () => void;
  clinicLightsOn: boolean;
  onToggleClinicLights: () => void;
  pvTiltMode: PvTiltMode;
  onPvTiltModeChange: (m: PvTiltMode) => void;
  pitCoverMode: PitCoverMode;
  onPitCoverModeChange: (m: PitCoverMode) => void;
  colorStrings: boolean;
  onToggleColorStrings: () => void;
  showEnergyFlow: boolean;
  onToggleEnergyFlow: () => void;
  showPvLabels: boolean;
  onTogglePvLabels: () => void;
}

function formatHour(h: number): string {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function HudPanel(props: HudPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const isDark = props.theme === 'dark';

  const activeLightsCount =
    (props.waitingLightsOn ? 2 : 0) + (props.clinicLightsOn ? 4 : 0);

  const panelBase = isDark
    ? 'border-slate-700/80 bg-slate-900/90 text-slate-100'
    : 'border-slate-200 bg-white/92 text-slate-800';

  const sectionBg = isDark
    ? 'bg-slate-800/65 border-slate-700/60'
    : 'bg-slate-50/90 border-slate-200/80';

  const btnInactive = isDark
    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-700'
    : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200';

  const btnActive =
    'bg-amber-500 text-slate-950 font-semibold border-amber-500 shadow-sm';

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className={`fixed top-4 left-4 z-20 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur-md transition ${panelBase}`}
      >
        <ChevronRight className="h-4 w-4" />
        <span>Panel 3D</span>
      </button>
    );
  }

  return (
    <aside
      className={`fixed top-3 left-3 z-20 flex max-h-[calc(100vh-1.5rem)] w-80 max-w-[calc(100vw-1.5rem)] flex-col rounded-2xl border shadow-2xl backdrop-blur-md transition-colors ${panelBase}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-current/10 px-3.5 py-2.5">
        <div>
          <h1 className="text-sm font-bold leading-tight">
            Visor 3D — Edificio en L
          </h1>
          <p className="text-[11px] opacity-70">
            Base Estudio Fotovoltaico · 11° N
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={props.onToggleTheme}
            className="rounded-lg p-1.5 hover:bg-current/10"
            title={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            aria-label="Cambiar tema claro u oscuro"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="rounded-lg p-1.5 hover:bg-current/10"
            title="Colapsar panel"
            aria-label="Colapsar panel"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        {/* 1. Capas estructurales */}
        <section className={`rounded-xl border p-2.5 ${sectionBg}`}>
          <div className="mb-2 flex items-center gap-1.5 font-semibold">
            <Layers className="h-3.5 w-3.5 text-amber-500" />
            <span>Capas Estructurales</span>
          </div>

          {/* Techo */}
          <div className="mb-2">
            <div className="mb-1 flex items-center justify-between text-[11px] opacity-80">
              <span>Techo (4 vertientes)</span>
              <span>{Math.round(props.roofOpacity * 100)}%</span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['visible', 'Visible'],
                  ['translucent', 'Semitransp.'],
                  ['hidden', 'Oculto'],
                ] as [LayerVisibility, string][]
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => props.onRoofVisibilityChange(val)}
                  className={`rounded-lg border px-1.5 py-1 text-[11px] transition ${
                    props.roofVisibility === val ? btnActive : btnInactive
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {props.roofVisibility !== 'hidden' && (
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={props.roofOpacity}
                onChange={(e) => props.onRoofOpacityChange(Number(e.target.value))}
                className="mt-1.5 h-1.5 w-full cursor-pointer accent-amber-500"
              />
            )}
          </div>

          {/* Planta alta */}
          <div className="mb-2">
            <div className="mb-1 text-[11px] opacity-80">
              Planta alta y losa intermedia
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['visible', 'Visible'],
                  ['translucent', 'Semitransp.'],
                  ['hidden', 'Oculta'],
                ] as [LayerVisibility, string][]
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => props.onUpperVisibilityChange(val)}
                  className={`rounded-lg border px-1.5 py-1 text-[11px] transition ${
                    props.upperVisibility === val ? btnActive : btnInactive
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles Vegetación y Etiquetas */}
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={props.onToggleVegetation}
              className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] transition ${
                props.showVegetation ? btnActive : btnInactive
              }`}
            >
              <Trees className="h-3.5 w-3.5" />
              <span>Palmeras</span>
            </button>
            <button
              type="button"
              onClick={props.onToggleLabels}
              className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] transition ${
                props.showLabels ? btnActive : btnInactive
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Etiquetas 3D</span>
            </button>
          </div>
        </section>

        {/* 2. Vistas rápidas de cámara */}
        <section className={`rounded-xl border p-2.5 ${sectionBg}`}>
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold">
              <Camera className="h-3.5 w-3.5 text-amber-500" />
              <span>Vistas Rápidas</span>
            </div>
            <button
              type="button"
              onClick={props.onResetView}
              className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] opacity-75 transition hover:bg-current/10 hover:opacity-100"
              title="Resetear vista aérea"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Resetear</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {CAMERA_PRESETS.filter((p) => !p.id.startsWith('pv-')).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => props.onSelectPreset(preset.id)}
                className={`rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                  props.activePresetId === preset.id ? btnActive : btnInactive
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>

        {/* 2b. Sección Respaldo Fotovoltaico (solo en pestaña PV) */}
        {props.activeTab === 'pv' && (
          <section className={`rounded-xl border p-2.5 ${sectionBg}`}>
            <div className="mb-2 flex items-center gap-1.5 font-semibold">
              <Zap className="h-3.5 w-3.5 text-amber-500" />
              <span>Respaldo Fotovoltaico</span>
            </div>

            <div className="mb-2 space-y-0.5 rounded-lg bg-current/5 p-2 text-[10px] leading-relaxed">
              <div>
                <strong>Generación:</strong> 15 × 700 W = 10.5 kWp (5P3S)
              </div>
              <div>
                <strong>Inversor:</strong> Híbrido 12 kW
              </div>
              <div>
                <strong>Banco:</strong> 4 × 12 V 300 Ah = 14.4 kWh (48 V · 4S)
              </div>
            </div>

            <div className="mb-2 grid grid-cols-2 gap-1.5">
              {CAMERA_PRESETS.filter((p) => p.id.startsWith('pv-')).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => props.onSelectPreset(preset.id)}
                  className={`rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                    props.activePresetId === preset.id ? btnActive : btnInactive
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Referencia de 3° */}
            <div className="mb-2">
              <div className="mb-1 text-[11px] opacity-80">Referencia de 3°</div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ['horiz-3', '3° horiz. (visera)'],
                    ['vert-3', '3° vert. (fachada)'],
                  ] as [PvTiltMode, string][]
                ).map(([mode, lbl]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => props.onPvTiltModeChange(mode)}
                    className={`rounded-lg border px-1.5 py-1 text-[10px] transition ${
                      props.pvTiltMode === mode ? btnActive : btnInactive
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Tapa de fosa */}
            <div className="mb-2">
              <div className="mb-1 text-[11px] opacity-80">Tapa de fosa</div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['open', 'Abierta'],
                    ['translucent', 'Semitransp.'],
                    ['closed', 'Cerrada'],
                  ] as [PitCoverMode, string][]
                ).map(([mode, lbl]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => props.onPitCoverModeChange(mode)}
                    className={`rounded-lg border px-1.5 py-1 text-[10px] transition ${
                      props.pitCoverMode === mode ? btnActive : btnInactive
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles de inspección PV */}
            <div className="space-y-1.5 pt-0.5">
              <button
                type="button"
                onClick={props.onToggleColorStrings}
                className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-[11px] transition ${
                  props.colorStrings ? btnActive : btnInactive
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5" />
                  Colorear strings (S1–S5)
                </span>
                <span>{props.colorStrings ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={props.onToggleEnergyFlow}
                className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-[11px] transition ${
                  props.showEnergyFlow ? btnActive : btnInactive
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5" />
                  Flujo de energía
                </span>
                <span>{props.showEnergyFlow ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={props.onTogglePvLabels}
                className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-[11px] transition ${
                  props.showPvLabels ? btnActive : btnInactive
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" />
                  Etiquetas PV
                </span>
                <span>{props.showPvLabels ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </section>
        )}

        {/* 3. Inspección solar y de cubierta */}
        <section className={`rounded-xl border p-2.5 ${sectionBg}`}>
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold">
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              <span>Inspección Solar (11° N)</span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-amber-500">
              {formatHour(props.solarHour)}
            </span>
          </div>

          <input
            type="range"
            min={6}
            max={18}
            step={0.25}
            value={props.solarHour}
            onChange={(e) => props.onSolarHourChange(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer accent-amber-500"
          />
          <div className="mt-1 flex justify-between text-[10px] opacity-65">
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <label className="text-[11px] opacity-80" htmlFor="solar-month">
              Mes:
            </label>
            <select
              id="solar-month"
              value={props.solarMonth}
              onChange={(e) => props.onSolarMonthChange(Number(e.target.value))}
              className={`flex-1 rounded-lg border px-2 py-1 text-[11px] ${btnInactive}`}
            >
              {MONTHS_ES.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2 flex items-center justify-between rounded-lg bg-current/5 px-2 py-1 text-[10px]">
            <span>Elevación: {props.solar.elevationDeg}°</span>
            <span>Azimut sol: {props.solar.azimuthDeg}°</span>
          </div>
          <p className="mt-1.5 text-[10px] opacity-70">
            Haz clic en cualquier vertiente del techo para ver su área, inclinación y azimut.
          </p>
        </section>

        {/* 4. Control de las 6 luminarias interiores */}
        <section className={`rounded-xl border p-2.5 ${sectionBg}`}>
          <div className="mb-2 flex items-center gap-1.5 font-semibold">
            <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
            <span>Ambiente y 6 Luminarias</span>
          </div>

          <div className="mb-2 grid grid-cols-3 gap-1">
            {(
              [
                ['sunny', 'Soleado', Sun],
                ['sunset', 'Atardecer', Sunset],
                ['night', 'Noche', Moon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => props.onAmbientPresetChange(id)}
                className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-[11px] transition ${
                  props.ambientPreset === id ? btnActive : btnInactive
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={props.onToggleWaitingLights}
              className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                props.waitingLightsOn ? btnActive : btnInactive
              }`}
            >
              <span>Sala de espera (2 luminarias)</span>
              <span>{props.waitingLightsOn ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={props.onToggleClinicLights}
              className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                props.clinicLightsOn ? btnActive : btnInactive
              }`}
            >
              <span>Consultorio (4 luminarias)</span>
              <span>{props.clinicLightsOn ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </section>

        {/* 5. Calidad de renderizado */}
        <section className={`rounded-xl border p-2.5 ${sectionBg}`}>
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold">
              <Gauge className="h-3.5 w-3.5 text-amber-500" />
              <span>Calidad Visual</span>
            </div>
            <span className="text-[10px] opacity-65">
              {props.qualityMode === 'fluido' ? '60 FPS' : 'Detalle 2K'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['fluido', 'Fluido'],
                ['alto', 'Alto'],
              ] as [QualityMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => props.onQualityModeChange(mode)}
                className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                  props.qualityMode === mode ? btnActive : btnInactive
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Footer resumen fijo */}
      <div className="border-t border-current/10 px-3.5 py-2 text-center text-xs font-semibold">
        Total luminarias activas: <span className="text-amber-500">{activeLightsCount}</span> / 6
      </div>
    </aside>
  );
}
