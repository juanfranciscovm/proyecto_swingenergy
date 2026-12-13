import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Html, Lightformer, OrbitControls, Sky } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  BUILDING_CONFIG,
  computeRoofSlopes,
  RoofSlopeSpec,
  SlopeId,
} from '../../config/buildingConfig';
import { CameraPreset } from '../../config/cameraPresets';
import {
  AppTab,
  PitCoverMode,
  PvSelection,
  PvTiltMode,
} from '../../config/pvConfig';
import { SolarPosition } from '../../utils/solarCalc';
import { BuildingStructure } from './BuildingStructure';
import { InteriorFurnishings } from './InteriorFurnishings';
import { LayerVisibility, LShapedRoof } from './LShapedRoof';
import { SiteEnvironment } from './SiteEnvironment';
import { SolarBackupSystem } from './SolarBackupSystem';

export type AmbientPreset = 'sunny' | 'sunset' | 'night';
export type QualityMode = 'fluido' | 'alto';

interface SceneCanvasProps {
  theme: 'light' | 'dark';
  activeTab: AppTab;
  qualityMode: QualityMode;
  roofVisibility: LayerVisibility;
  roofOpacity: number;
  upperVisibility: LayerVisibility;
  showVegetation: boolean;
  showLabels: boolean;
  waitingLightsOn: boolean;
  clinicLightsOn: boolean;
  ambientPreset: AmbientPreset;
  solar: SolarPosition;
  selectedSlope: SlopeId | null;
  hoveredSlope: SlopeId | null;
  onSelectSlope: (slope: RoofSlopeSpec) => void;
  onHoverSlope: (id: SlopeId | null) => void;
  activePreset: CameraPreset | null;
  presetTrigger: number;
  onUserOrbitStart: () => void;
  onAzimuthDomUpdate: (deg: number) => void;
  pvTiltMode: PvTiltMode;
  pitCoverMode: PitCoverMode;
  colorStrings: boolean;
  showEnergyFlow: boolean;
  showPvLabels: boolean;
  pvSelection: PvSelection | null;
  onSelectPv: (sel: PvSelection) => void;
}

/** Controlador de transición suave de cámara y reporte de azimut directo al DOM (0 setState en useFrame) */
function CameraRig({
  activePreset,
  presetTrigger,
  onUserOrbitStart,
  onAzimuthDomUpdate,
}: {
  activePreset: CameraPreset | null;
  presetTrigger: number;
  onUserOrbitStart: () => void;
  onAzimuthDomUpdate: (deg: number) => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const desiredPos = useRef<THREE.Vector3 | null>(null);
  const desiredTarget = useRef<THREE.Vector3 | null>(null);
  const lastReportedDeg = useRef<number>(-1);
  const tempDir = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (!activePreset) return;
    desiredPos.current = new THREE.Vector3(...activePreset.position);
    desiredTarget.current = new THREE.Vector3(...activePreset.target);
  }, [activePreset, presetTrigger]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (desiredPos.current && desiredTarget.current) {
      const alpha = Math.min(1, delta * 5.2);
      camera.position.lerp(desiredPos.current, alpha);
      controls.target.lerp(desiredTarget.current, alpha);
      controls.update();

      if (
        camera.position.distanceTo(desiredPos.current) < 0.05 &&
        controls.target.distanceTo(desiredTarget.current) < 0.05
      ) {
        desiredPos.current = null;
        desiredTarget.current = null;
      }
    }

    camera.getWorldDirection(tempDir);
    const angleRad = Math.atan2(tempDir.x, -tempDir.z);
    const deg = Math.round(((angleRad * 180) / Math.PI + 360) % 360);
    if (deg !== lastReportedDeg.current) {
      lastReportedDeg.current = deg;
      onAzimuthDomUpdate(deg);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      rotateSpeed={0.75}
      zoomSpeed={0.9}
      panSpeed={0.85}
      screenSpacePanning={false}
      minDistance={1.8}
      maxDistance={52}
      maxPolarAngle={Math.PI / 2 - 0.03}
      onStart={() => {
        desiredPos.current = null;
        desiredTarget.current = null;
        onUserOrbitStart();
      }}
    />
  );
}

/** Etiquetas 3D discretas */
function SceneLabels({
  theme,
  showRoofSlopes,
}: {
  theme: 'light' | 'dark';
  showRoofSlopes: boolean;
}) {
  const { rooms } = BUILDING_CONFIG;
  const slopes = useMemo(() => computeRoofSlopes(), []);
  const labelClass =
    theme === 'dark'
      ? 'bg-slate-900/85 text-slate-100 border-slate-700'
      : 'bg-white/90 text-slate-800 border-slate-300';

  const pill = (text: string, pos: [number, number, number], key: string) => (
    <Html key={key} position={pos} center distanceFactor={18} zIndexRange={[10, 0]}>
      <div
        className={`pointer-events-none whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium shadow-sm backdrop-blur-sm ${labelClass}`}
      >
        {text}
      </div>
    </Html>
  );

  return (
    <group name="scene-labels">
      {pill('Sala de espera', [rooms.salaEspera.labelPos.x, 1.9, rooms.salaEspera.labelPos.z], 'lbl-sala')}
      {pill('Consultorio odontológico', [rooms.consultorio.labelPos.x, 1.9, rooms.consultorio.labelPos.z], 'lbl-cons')}
      {pill('Otra habitación', [rooms.otraHabitacion.labelPos.x, 1.9, rooms.otraHabitacion.labelPos.z], 'lbl-otra')}
      {pill('Pasillo techado', [rooms.pasilloTechado.labelPos.x, 1.9, rooms.pasilloTechado.labelPos.z], 'lbl-pasillo')}
      {pill('Anfiteatro', [-6.5, 1.4, -6.8], 'lbl-anfi')}
      {pill('Calle', [14.8, 0.5, 0], 'lbl-calle')}
      {showRoofSlopes &&
        slopes.map((s) =>
          pill(
            `${s.id === 'vertiente-norte' ? 'N' : s.id === 'vertiente-sur' ? 'S' : s.id === 'vertiente-este' ? 'E' : 'O'} · ${s.name}`,
            [s.center.x, s.center.y + 0.55, s.center.z],
            `lbl-${s.id}`
          )
        )}
    </group>
  );
}

/** Luz solar con frustum calibrado y cambio dinámico de resolución de sombras */
function SolarLightRig({
  solarPosition,
  sunIntensity,
  sunColor,
  shadowMapSize,
}: {
  solarPosition: [number, number, number];
  sunIntensity: number;
  sunColor: string;
  shadowMapSize: number;
}) {
  const lightRef = useRef<THREE.DirectionalLight | null>(null);

  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    if (light.shadow.map) {
      light.shadow.map.dispose();
      light.shadow.map = null;
    }
    light.shadow.needsUpdate = true;
  }, [shadowMapSize]);

  return (
    <directionalLight
      ref={lightRef}
      position={solarPosition}
      intensity={sunIntensity}
      color={sunColor}
      castShadow
      shadow-mapSize-width={shadowMapSize}
      shadow-mapSize-height={shadowMapSize}
      shadow-camera-near={5}
      shadow-camera-far={95}
      shadow-camera-left={-24}
      shadow-camera-right={24}
      shadow-camera-top={24}
      shadow-camera-bottom={-24}
      shadow-bias={-0.00035}
      shadow-normalBias={0.025}
    />
  );
}

export function SceneCanvas(props: SceneCanvasProps) {
  const {
    theme,
    activeTab,
    qualityMode,
    roofVisibility,
    roofOpacity,
    upperVisibility,
    showVegetation,
    showLabels,
    waitingLightsOn,
    clinicLightsOn,
    ambientPreset,
    solar,
    selectedSlope,
    hoveredSlope,
    onSelectSlope,
    onHoverSlope,
    activePreset,
    presetTrigger,
    onUserOrbitStart,
    onAzimuthDomUpdate,
    pvTiltMode,
    pitCoverMode,
    colorStrings,
    showEnergyFlow,
    showPvLabels,
    pvSelection,
    onSelectPv,
  } = props;

  const isNight = ambientPreset === 'night' || !solar.isDaylight;
  const isSunset = ambientPreset === 'sunset' && !isNight;

  const sunIntensity = isNight ? 0.14 : isSunset ? 1.75 : 2.95;
  const sunColor = isNight ? '#7c96c4' : isSunset ? '#ff9d5c' : '#fff7e6';
  const ambientIntensity = isNight ? 0.18 : isSunset ? 0.24 : 0.28;
  const hemiSky = isNight ? '#1e293b' : isSunset ? '#f59e0b' : '#87ceeb';
  const hemiGround = isNight ? '#0f172a' : '#b88456';
  const fogColor = isNight ? '#0b1120' : isSunset ? '#df9f74' : '#b8d7f0';

  const dpr: [number, number] = qualityMode === 'alto' ? [1, 1.75] : [1, 1.25];
  const shadowMapSize = qualityMode === 'alto' ? 2048 : 1024;

  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      camera={{ position: [0, 32, 17], fov: 46, near: 0.2, far: 180 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: isNight ? 0.88 : isSunset ? 0.98 : 1.0,
      }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      {/* Horizonte suave sincronizado con el cielo */}
      <color attach="background" args={[fogColor]} />
      <fog attach="fog" args={[fogColor, 38, 125]} />

      {!isNight && (
        <Sky
          distance={450}
          sunPosition={solar.position}
          turbidity={isSunset ? 9.5 : 3.2}
          rayleigh={isSunset ? 2.6 : 0.85}
          mieCoefficient={0.004}
          mieDirectionalG={0.82}
        />
      )}

      {/* IBL procedural sin HDRI externos */}
      <Environment key={ambientPreset} resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={isNight ? 0.35 : isSunset ? 1.4 : 1.8}
          color={isNight ? '#334155' : isSunset ? '#ffd0a6' : '#cbe6ff'}
          scale={[30, 30, 1]}
          position={[0, 15, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={isNight ? 0.2 : isSunset ? 2.4 : 2.8}
          color={isNight ? '#64748b' : isSunset ? '#ff9d5c' : '#fff8e1'}
          scale={8}
          position={solar.position}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 0.15 : 0.75}
          color={isNight ? '#1e293b' : '#c99c72'}
          scale={[30, 30, 1]}
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Luces ambientales y Sol direccional único con sombras */}
      <ambientLight intensity={ambientIntensity} color={isNight ? '#94a3b8' : '#ffffff'} />
      <hemisphereLight args={[hemiSky, hemiGround, isNight ? 0.22 : 0.55]} />
      <SolarLightRig
        solarPosition={solar.position}
        sunIntensity={sunIntensity}
        sunColor={sunColor}
        shadowMapSize={shadowMapSize}
      />

      {/* Escena arquitectónica */}
      <group>
        <BuildingStructure upperVisibility={upperVisibility} />
        <LShapedRoof
          visibility={roofVisibility}
          opacity={roofOpacity}
          selectedSlope={selectedSlope}
          hoveredSlope={hoveredSlope}
          onSelectSlope={onSelectSlope}
          onHoverSlope={onHoverSlope}
        />
        <InteriorFurnishings
          waitingLightsOn={waitingLightsOn}
          clinicLightsOn={clinicLightsOn}
        />
        <SiteEnvironment
          showVegetation={showVegetation}
          showBatteryPitHole={activeTab === 'pv'}
        />
        {activeTab === 'pv' && (
          <SolarBackupSystem
            tiltMode={pvTiltMode}
            pitCoverMode={pitCoverMode}
            colorStrings={colorStrings}
            showEnergyFlow={showEnergyFlow}
            showPvLabels={showPvLabels}
            isNight={isNight}
            anyLightsOn={waitingLightsOn || clinicLightsOn}
            selection={pvSelection}
            onSelect={onSelectPv}
            theme={theme}
          />
        )}
        {showLabels && (
          <SceneLabels
            theme={theme}
            showRoofSlopes={roofVisibility !== 'hidden'}
          />
        )}
      </group>

      <CameraRig
        activePreset={activePreset}
        presetTrigger={presetTrigger}
        onUserOrbitStart={onUserOrbitStart}
        onAzimuthDomUpdate={onAzimuthDomUpdate}
      />
    </Canvas>
  );
}
