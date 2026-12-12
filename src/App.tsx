import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RoofSlopeSpec, SlopeId, BUILDING_CONFIG } from './config/buildingConfig';
import { CAMERA_PRESETS, CameraPresetId } from './config/cameraPresets';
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
    } else if (id === 'roof-solar' || id === 'aerial' || id === 'pedestrian') {
      setRoofVisibility('visible');
      setRoofOpacity(1.0);
      setUpperVisibility('visible');
    }
  };

  const handleResetView = () => {
    handleSelectPreset('aerial');
  };

  const handleAmbientPresetChange = (preset: AmbientPreset) => {
    setAmbientPreset(preset);
    if (preset === 'sunny') {
      setSolarHour(10.5);
    } else if (preset === 'sunset') {
      setSolarHour(17.25);
    }
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <SceneCanvas
        theme={theme}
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
      />

      <HudPanel
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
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
    </div>
  );
}

export default App;
