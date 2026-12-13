import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RoofSlopeSpec, SlopeId, BUILDING_CONFIG } from './config/buildingConfig';
import { CAMERA_PRESETS, CameraPresetId } from './config/cameraPresets';
import {
  AppTab,
  PitCoverMode,
  PvSelection,
  PvTiltMode,
} from './config/pvConfig';
import { calculateSolarPosition } from './utils/solarCalc';
import { LayerVisibility } from './components/scene/LShapedRoof';
import {
  AmbientPreset,
  QualityMode,
  SceneCanvas,
} from './components/scene/SceneCanvas';
import { HudPanel } from './components/hud/HudPanel';
import { CompassRose } from './components/hud/CompassRose';
import { RoofSlopeCard } from './components/hud/RoofSlopeCard';
import { PvInspectionCard } from './components/hud/PvInspectionCard';

const THEME_STORAGE_KEY = 'swingenergy-3d-theme';

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  // Pestaña activa: Modelo Base vs Respaldo Fotovoltaico
  const [activeTab, setActiveTab] = useState<AppTab>('base');

  // Calidad de renderizado (Fluido por defecto)
  const [qualityMode, setQualityMode] = useState<QualityMode>('fluido');

  // Capas estructurales
  const [roofVisibility, setRoofVisibility] = useState<LayerVisibility>('visible');
  const [roofOpacity, setRoofOpacity] = useState<number>(1.0);
  const [upperVisibility, setUpperVisibility] = useState<LayerVisibility>('visible');
  const [showVegetation, setShowVegetation] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(false);

  // Vistas rápidas de cámara
  const [activePresetId, setActivePresetId] = useState<CameraPresetId | null>('aerial');
  const [presetTrigger, setPresetTrigger] = useState<number>(0);

  // Refs directas del DOM para la brújula (0 re-renders en useFrame)
  const compassNeedleRef = useRef<HTMLDivElement | null>(null);
  const compassTextRef = useRef<HTMLSpanElement | null>(null);

  const handleAzimuthDomUpdate = useCallback((deg: number) => {
    if (compassNeedleRef.current) {
      compassNeedleRef.current.style.transform = `rotate(${-deg}deg)`;
    }
    if (compassTextRef.current) {
      compassTextRef.current.textContent = `${deg}°`;
    }
  }, []);

  const handleUserOrbitStart = useCallback(() => {
    setActivePresetId((prev) => (prev !== null ? null : prev));
  }, []);

  // Solar y ambiente
  const [solarHour, setSolarHour] = useState<number>(10.5);
  const [solarMonth, setSolarMonth] = useState<number>(11); // Diciembre
  const [ambientPreset, setAmbientPreset] = useState<AmbientPreset>('sunny');

  // Luminarias interiores (total 6)
  const [waitingLightsOn, setWaitingLightsOn] = useState<boolean>(true);
  const [clinicLightsOn, setClinicLightsOn] = useState<boolean>(true);

  // Inspección de vertientes
  const [selectedSlopeSpec, setSelectedSlopeSpec] = useState<RoofSlopeSpec | null>(null);
  const [hoveredSlope, setHoveredSlope] = useState<SlopeId | null>(null);

  // Estado Respaldo Fotovoltaico
  const [pvTiltMode, setPvTiltMode] = useState<PvTiltMode>('horiz-3');
  const [pitCoverMode, setPitCoverMode] = useState<PitCoverMode>('open');
  const [colorStrings, setColorStrings] = useState<boolean>(false);
  const [showEnergyFlow, setShowEnergyFlow] = useState<boolean>(true);
  const [showPvLabels, setShowPvLabels] = useState<boolean>(false);
  const [pvSelection, setPvSelection] = useState<PvSelection | null>(null);

  const solar = useMemo(
    () =>
      calculateSolarPosition(
        solarHour,
        solarMonth,
        BUILDING_CONFIG.site.latitudeDeg
      ),
    [solarHour, solarMonth]
  );

  const activePreset = useMemo(
    () => CAMERA_PRESETS.find((p) => p.id === activePresetId) ?? null,
    [activePresetId]
  );

  const handleSelectPreset = (id: CameraPresetId) => {
    setActivePresetId(id);
    setPresetTrigger((n) => n + 1);

    if (id === 'ground-cut' || id === 'waiting-room' || id === 'clinic') {
      setRoofVisibility('hidden');
      setUpperVisibility('hidden');
    } else if (
      id === 'roof-solar' ||
      id === 'aerial' ||
      id === 'pedestrian' ||
      id.startsWith('pv-')
    ) {
      setRoofVisibility('visible');
      setRoofOpacity(1.0);
      setUpperVisibility('visible');
    }
  };

  const handleTabChange = (tab: AppTab) => {
    setActiveTab(tab);
    if (tab === 'base') {
      setPvSelection(null);
      if (activePresetId?.startsWith('pv-')) {
        handleSelectPreset('aerial');
      }
    } else {
      setSelectedSlopeSpec(null);
      handleSelectPreset('pv-general');
    }
  };

  const handleResetView = () => {
    handleSelectPreset(activeTab === 'pv' ? 'pv-general' : 'aerial');
  };

  const handleAmbientPresetChange = (preset: AmbientPreset) => {
    setAmbientPreset(preset);
    if (preset === 'sunny') {
      setSolarHour(10.5);
    } else if (preset === 'sunset') {
      setSolarHour(17.25);
    }
  };

  const tabContainerClass =
    theme === 'dark'
      ? 'border-slate-700/80 bg-slate-900/85 text-slate-200'
      : 'border-slate-200/90 bg-white/88 text-slate-700';

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      {/* Barra superior flotante de 2 pestañas */}
      <div
        className={`fixed top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-xl border p-1 shadow-lg backdrop-blur-md transition-colors ${tabContainerClass}`}
      >
        {(
          [
            ['base', 'Modelo Base'],
            ['pv', 'Respaldo Fotovoltaico'],
          ] as [AppTab, string][]
        ).map(([tabId, label]) => {
          const isActive = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => handleTabChange(tabId)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'hover:bg-current/10'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <SceneCanvas
        theme={theme}
        activeTab={activeTab}
        qualityMode={qualityMode}
        roofVisibility={roofVisibility}
        roofOpacity={roofOpacity}
        upperVisibility={upperVisibility}
        showVegetation={showVegetation}
        showLabels={showLabels}
        waitingLightsOn={waitingLightsOn}
        clinicLightsOn={clinicLightsOn}
        ambientPreset={ambientPreset}
        solar={solar}
        selectedSlope={selectedSlopeSpec?.id ?? null}
        hoveredSlope={hoveredSlope}
        onSelectSlope={(spec) => setSelectedSlopeSpec(spec)}
        onHoverSlope={setHoveredSlope}
        activePreset={activePreset}
        presetTrigger={presetTrigger}
        onUserOrbitStart={handleUserOrbitStart}
        onAzimuthDomUpdate={handleAzimuthDomUpdate}
        pvTiltMode={pvTiltMode}
        pitCoverMode={pitCoverMode}
        colorStrings={colorStrings}
        showEnergyFlow={showEnergyFlow}
        showPvLabels={showPvLabels}
        pvSelection={pvSelection}
        onSelectPv={(sel) => {
          setSelectedSlopeSpec(null);
          setPvSelection(sel);
        }}
      />

      <HudPanel
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        activeTab={activeTab}
        qualityMode={qualityMode}
        onQualityModeChange={setQualityMode}
        roofVisibility={roofVisibility}
        onRoofVisibilityChange={(v) => {
          setRoofVisibility(v);
          if (v === 'translucent' && roofOpacity > 0.6) setRoofOpacity(0.45);
          if (v === 'visible' && roofOpacity < 0.6) setRoofOpacity(1.0);
        }}
        roofOpacity={roofOpacity}
        onRoofOpacityChange={(op) => {
          setRoofOpacity(op);
          if (op < 0.95 && roofVisibility === 'visible') {
            setRoofVisibility('translucent');
          } else if (op >= 0.95 && roofVisibility === 'translucent') {
            setRoofVisibility('visible');
          }
        }}
        upperVisibility={upperVisibility}
        onUpperVisibilityChange={setUpperVisibility}
        showVegetation={showVegetation}
        onToggleVegetation={() => setShowVegetation((v) => !v)}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((v) => !v)}
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        onResetView={handleResetView}
        solarHour={solarHour}
        onSolarHourChange={(h) => {
          setSolarHour(h);
          if (ambientPreset === 'night') setAmbientPreset('sunny');
        }}
        solarMonth={solarMonth}
        onSolarMonthChange={setSolarMonth}
        solar={solar}
        ambientPreset={ambientPreset}
        onAmbientPresetChange={handleAmbientPresetChange}
        waitingLightsOn={waitingLightsOn}
        onToggleWaitingLights={() => setWaitingLightsOn((v) => !v)}
        clinicLightsOn={clinicLightsOn}
        onToggleClinicLights={() => setClinicLightsOn((v) => !v)}
        pvTiltMode={pvTiltMode}
        onPvTiltModeChange={setPvTiltMode}
        pitCoverMode={pitCoverMode}
        onPitCoverModeChange={setPitCoverMode}
        colorStrings={colorStrings}
        onToggleColorStrings={() => setColorStrings((v) => !v)}
        showEnergyFlow={showEnergyFlow}
        onToggleEnergyFlow={() => setShowEnergyFlow((v) => !v)}
        showPvLabels={showPvLabels}
        onTogglePvLabels={() => setShowPvLabels((v) => !v)}
      />

      <CompassRose
        needleRef={compassNeedleRef}
        azimuthTextRef={compassTextRef}
        theme={theme}
      />

      {selectedSlopeSpec && (
        <RoofSlopeCard
          slope={selectedSlopeSpec}
          theme={theme}
          onClose={() => setSelectedSlopeSpec(null)}
        />
      )}

      {activeTab === 'pv' && pvSelection && (
        <PvInspectionCard
          selection={pvSelection}
          theme={theme}
          onClose={() => setPvSelection(null)}
        />
      )}
    </div>
  );
}

export default App;
