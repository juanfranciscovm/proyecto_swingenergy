import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  PitCoverMode,
  PV_CONFIG,
  PvSelection,
  PvTiltMode,
  STRING_COLORS,
} from '../../config/pvConfig';
import { useSceneTextures } from '../../utils/useSceneTextures';

interface SolarBackupSystemProps {
  tiltMode: PvTiltMode;
  pitCoverMode: PitCoverMode;
  colorStrings: boolean;
  showEnergyFlow: boolean;
  showPvLabels: boolean;
  isNight: boolean;
  anyLightsOn: boolean;
  selection: PvSelection | null;
  onSelect: (sel: PvSelection) => void;
  theme: 'light' | 'dark';
}

/** Segmento recto punto a punto con quaternion (sin ángulos Euler a ojo) */
function BeamSegment({
  from,
  to,
  radius,
  material,
}: {
  from: THREE.Vector3;
  to: THREE.Vector3;
  radius: number;
  material: THREE.Material;
}) {
  const { midpoint, length, quaternion } = useMemo(() => {
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const len = from.distanceTo(to);
    const dir = to.clone().sub(from).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir
    );
    return { midpoint: mid, length: len, quaternion: quat };
  }, [from, to]);

  return (
    <mesh position={midpoint} quaternion={quaternion} material={material} castShadow>
      <cylinderGeometry args={[radius, radius, length, 8]} />
    </mesh>
  );
}

export function SolarBackupSystem({
  tiltMode,
  pitCoverMode,
  colorStrings,
  showEnergyFlow,
  showPvLabels,
  isNight,
  anyLightsOn,
  selection,
  onSelect,
  theme,
}: SolarBackupSystemProps) {
  const textures = useSceneTextures();
  const clampsRef = useRef<THREE.InstancedMesh | null>(null);
  const pulseInstRef = useRef<THREE.InstancedMesh | null>(null);
  const tempMatrix = useMemo(() => new THREE.Matrix4(), []);
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const tempScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);

  const { panels, inverter, combiner, breaker, batteryPit, westWallX, southWallZ } =
    PV_CONFIG;

  const tiltDeg =
    tiltMode === 'horiz-3' ? panels.defaultTiltDeg : panels.verticalTiltDeg;

  // Geometría y posiciones exactas de los 15 paneles, rieles, ménsulas y cables
  const pvLayout = useMemo(() => {
    const theta = (tiltDeg * Math.PI) / 180;
    const dirSlope = new THREE.Vector3(0, -Math.sin(theta), Math.cos(theta));
    const dirNormal = new THREE.Vector3(0, Math.cos(theta), Math.sin(theta));
    const worldX = new THREE.Vector3(1, 0, 0);
    const panelQuat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(worldX, dirNormal, dirSlope)
    );

    const hingeOrigin = new THREE.Vector3(0, panels.hingeY, panels.hingeZ);
    const xStart = -panels.totalRowWidth / 2 + panels.width / 2;
    const stepX = panels.width + panels.gap;

    const panelItems = Array.from({ length: panels.count }, (_, idx) => {
      const px = xStart + idx * stepX;
      const center = new THREE.Vector3(px, panels.hingeY, panels.hingeZ).addScaledVector(
        dirSlope,
        panels.length / 2
      );
      const jBoxPos = center
        .clone()
        .addScaledVector(dirSlope, -0.25)
        .addScaledVector(dirNormal, -0.032);
      const stringIndex = Math.floor(idx / panels.panelsPerString);
      return { idx, px, center, jBoxPos, stringIndex };
    });

    const sBack = 0.18 * panels.length;
    const sFront = 0.72 * panels.length;
    const rBackBase = hingeOrigin
      .clone()
      .addScaledVector(dirSlope, sBack)
      .addScaledVector(dirNormal, -0.045);
    const rFrontBase = hingeOrigin
      .clone()
      .addScaledVector(dirSlope, sFront)
      .addScaledVector(dirNormal, -0.045);

    // Abrazaderas (14 mid-clamps + 2 end-clamps en cada riel = 32)
    const clampMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const clampXs: number[] = [
      xStart - panels.width / 2 - 0.015,
      ...Array.from(
        { length: panels.count - 1 },
        (_, i) => xStart + (i + 0.5) * stepX
      ),
      xStart + (panels.count - 1) * stepX + panels.width / 2 + 0.015,
    ];
    clampXs.forEach((cx) => {
      [sBack, sFront].forEach((s) => {
        const p = new THREE.Vector3(cx, panels.hingeY, panels.hingeZ)
          .addScaledVector(dirSlope, s)
          .addScaledVector(dirNormal, 0.01);
        dummy.position.copy(p);
        dummy.quaternion.copy(panelQuat);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        clampMatrices.push(dummy.matrix.clone());
      });
    });

    // 7 ménsulas triangulares punto a punto en la fachada sur
    const bracketXs = [-9.4, -6.25, -3.1, 0.0, 3.1, 6.25, 9.4];
    const brackets = bracketXs.map((bx) => {
      const aTop = new THREE.Vector3(bx, panels.hingeY - 0.04, southWallZ + 0.01);
      const rBack = new THREE.Vector3(bx, rBackBase.y, rBackBase.z);
      const rFront = new THREE.Vector3(bx, rFrontBase.y, rFrontBase.z);
      const aLowY = Math.min(rFront.y - 0.08, panels.hingeY - 1.65);
      const aLow = new THREE.Vector3(bx, aLowY, southWallZ + 0.01);
      const aMid = new THREE.Vector3(bx, (aTop.y + aLow.y) * 0.5, southWallZ + 0.01);
      return { bx, aTop, aLow, aMid, rBack, rFront };
    });

    // Puentes en serie dentro de cada string (10 puentes cortos bajo paneles)
    const seriesJumperCurves: THREE.CatmullRomCurve3[] = [];
    for (let s = 0; s < panels.strings; s++) {
      const baseIdx = s * panels.panelsPerString;
      for (let k = 0; k < panels.panelsPerString - 1; k++) {
        const a = panelItems[baseIdx + k].jBoxPos;
        const b = panelItems[baseIdx + k + 1].jBoxPos;
        const mid = a
          .clone()
          .add(b)
          .multiplyScalar(0.5)
          .addScaledVector(dirNormal, -0.05);
        seriesJumperCurves.push(new THREE.CatmullRomCurve3([a, mid, b]));
      }
    }

    // 5 pares de cables de strings (5P) hacia Combiner DC 5P rodeando esquina SO
    const trayY = panels.hingeY - 0.14;
    const trayZ = southWallZ + 0.14;
    const swCornerX = westWallX - 0.045;
    const swCornerZ = southWallZ + 0.045;

    const stringCablePairs = Array.from({ length: panels.strings }, (_, s) => {
      const firstPanel = panelItems[s * panels.panelsPerString];
      const lastPanel = panelItems[s * panels.panelsPerString + panels.panelsPerString - 1];
      const zOff = (s - 2) * 0.018;
      const yOff = (s - 2) * 0.025;
      const combEntryZ = combiner.z - 0.08 + s * 0.04;

      const buildPairCurve = (startPt: THREE.Vector3, polarityOffset: number) =>
        new THREE.CatmullRomCurve3([
          startPt,
          new THREE.Vector3(startPt.x, trayY + polarityOffset, trayZ + zOff),
          new THREE.Vector3(westWallX + 0.25, trayY + polarityOffset, trayZ + zOff),
          new THREE.Vector3(swCornerX, trayY + yOff + polarityOffset, swCornerZ),
          new THREE.Vector3(swCornerX, 3.6 + yOff, swCornerZ - 0.55),
          new THREE.Vector3(swCornerX, 2.35 + yOff, combEntryZ + 0.35),
          new THREE.Vector3(westWallX - 0.06, combiner.y - 0.15, combEntryZ),
        ]);

      return {
        stringIndex: s,
        posCurve: buildPairCurve(firstPanel.jBoxPos, 0.012),
        negCurve: buildPairCurve(lastPanel.jBoxPos, -0.012),
      };
    });

    // Cables Combiner -> Inversor (PV IN)
    const pvMainPosCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(westWallX - 0.06, combiner.y - 0.17, combiner.z - 0.03),
      new THREE.Vector3(westWallX - 0.055, combiner.y - 0.32, combiner.z - 0.18),
      new THREE.Vector3(westWallX - 0.07, inverter.y - 0.25, inverter.z + 0.18),
      new THREE.Vector3(westWallX - 0.1, inverter.y - 0.36, inverter.z + 0.14),
    ]);
    const pvMainNegCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(westWallX - 0.06, combiner.y - 0.17, combiner.z + 0.03),
      new THREE.Vector3(westWallX - 0.055, combiner.y - 0.35, combiner.z - 0.12),
      new THREE.Vector3(westWallX - 0.07, inverter.y - 0.28, inverter.z + 0.12),
      new THREE.Vector3(westWallX - 0.1, inverter.y - 0.36, inverter.z + 0.08),
    ]);

    return {
      dirNormal,
      panelQuat,
      panelItems,
      rBackBase,
      rFrontBase,
      clampMatrices,
      brackets,
      seriesJumperCurves,
      stringCablePairs,
      pvMainPosCurve,
      pvMainNegCurve,
    };
  }, [tiltDeg, panels, southWallZ, westWallX, combiner, inverter]);

  // Baterías 4S y cables DC de banco al inversor
  const batteryData = useMemo(() => {
    const { pitX, pitZ, batterySize } = batteryPit;
    const baseY = batteryPit.platformTopY; // -0.50
    const topY = baseY + batterySize.y; // -0.22
    const lugY = topY + 0.035; // -0.185

    const defs = [
      { id: 1, dx: 0.28, dz: 0.4, posZ: 0.24, negZ: 0.56 },
      { id: 2, dx: -0.28, dz: 0.4, posZ: 0.56, negZ: 0.24 },
      { id: 3, dx: -0.28, dz: -0.4, posZ: -0.24, negZ: -0.56 },
      { id: 4, dx: 0.28, dz: -0.4, posZ: -0.56, negZ: -0.24 },
    ];

    const batteries = defs.map((d) => ({
      id: d.id,
      pos: [pitX + d.dx, baseY + batterySize.y / 2, pitZ + d.dz] as [
        number,
        number,
        number,
      ],
      labelPos: [pitX + d.dx, topY + 0.002, pitZ + d.dz] as [
        number,
        number,
        number,
      ],
      posTerm: new THREE.Vector3(pitX + d.dx, lugY, pitZ + d.posZ),
      negTerm: new THREE.Vector3(pitX + d.dx, lugY, pitZ + d.negZ),
    }));

    // 3 puentes serie 4S: B1(-)->B2(+), B2(-)->B3(+), B3(-)->B4(+)
    const makeJumper = (a: THREE.Vector3, b: THREE.Vector3) =>
      new THREE.CatmullRomCurve3([
        a,
        new THREE.Vector3(a.x, a.y + 0.04, a.z),
        new THREE.Vector3((a.x + b.x) * 0.5, a.y + 0.06, (a.z + b.z) * 0.5),
        new THREE.Vector3(b.x, b.y + 0.04, b.z),
        b,
      ]);

    const seriesJumpers = [
      makeJumper(batteries[0].negTerm, batteries[1].posTerm),
      makeJumper(batteries[1].negTerm, batteries[2].posTerm),
      makeJumper(batteries[2].negTerm, batteries[3].posTerm),
    ];

    // Cables principales DC desde B1(+) y B4(-) -> pasa-muro -> ducto -> Breaker DC -> Inversor BAT(+/-)
    const wallX = westWallX - 0.045;
    const pitEastWall = pitX + batteryPit.innerX / 2;

    const mainPosCurve = new THREE.CatmullRomCurve3([
      batteries[0].posTerm,
      new THREE.Vector3(batteries[0].posTerm.x + 0.14, lugY + 0.03, pitZ + 0.14),
      new THREE.Vector3(pitEastWall, -0.14, pitZ + 0.14),
      new THREE.Vector3(wallX, -0.02, pitZ + 0.06),
      new THREE.Vector3(wallX, breaker.y - 0.12, breaker.z + 0.04),
      new THREE.Vector3(wallX - 0.04, breaker.y + 0.12, breaker.z + 0.04),
      new THREE.Vector3(westWallX - 0.1, inverter.y - 0.36, inverter.z - 0.04),
    ]);

    const mainNegCurve = new THREE.CatmullRomCurve3([
      batteries[3].negTerm,
      new THREE.Vector3(batteries[3].negTerm.x + 0.14, lugY + 0.03, pitZ - 0.14),
      new THREE.Vector3(pitEastWall, -0.14, pitZ - 0.14),
      new THREE.Vector3(wallX, -0.02, pitZ - 0.06),
      new THREE.Vector3(wallX, breaker.y - 0.12, breaker.z - 0.04),
      new THREE.Vector3(wallX - 0.04, breaker.y + 0.12, breaker.z - 0.04),
      new THREE.Vector3(westWallX - 0.1, inverter.y - 0.36, inverter.z - 0.1),
    ]);

    // Salida AC hacia el edificio (acometida simbólica al muro oeste)
    const acOutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(westWallX - 0.1, inverter.y - 0.36, inverter.z - 0.18),
      new THREE.Vector3(westWallX - 0.08, inverter.y - 0.52, inverter.z - 0.28),
      new THREE.Vector3(westWallX - 0.03, inverter.y - 0.52, inverter.z - 0.45),
    ]);

    return {
      batteries,
      seriesJumpers,
      mainPosCurve,
      mainNegCurve,
      acOutCurve,
    };
  }, [batteryPit, westWallX, breaker, inverter]);

  // Geometrías memorizadas y limpieza (dispose)
  const geos = useMemo(() => {
    const panelFrameGeo = new RoundedBoxGeometry(
      panels.width,
      panels.thickness,
      panels.length,
      2,
      0.008
    );
    const clampGeo = new THREE.BoxGeometry(0.032, 0.025, 0.045);
    const batteryBodyGeo = new RoundedBoxGeometry(
      batteryPit.batterySize.x,
      batteryPit.batterySize.y - 0.03,
      batteryPit.batterySize.z,
      3,
      0.015
    );
    const batteryLidGeo = new RoundedBoxGeometry(
      batteryPit.batterySize.x + 0.006,
      0.036,
      batteryPit.batterySize.z + 0.006,
      3,
      0.012
    );
    const inverterBodyGeo = new RoundedBoxGeometry(
      inverter.depth,
      inverter.height,
      inverter.width,
      4,
      0.022
    );

    const seriesJumperGeos = pvLayout.seriesJumperCurves.map(
      (c) => new THREE.TubeGeometry(c, 12, 0.006, 6, false)
    );
    const stringTubeGeos = pvLayout.stringCablePairs.map((pair) => ({
      stringIndex: pair.stringIndex,
      posGeo: new THREE.TubeGeometry(pair.posCurve, 34, 0.0055, 6, false),
      negGeo: new THREE.TubeGeometry(pair.negCurve, 34, 0.0055, 6, false),
    }));
    const pvMainPosGeo = new THREE.TubeGeometry(
      pvLayout.pvMainPosCurve,
      20,
      0.009,
      8,
      false
    );
    const pvMainNegGeo = new THREE.TubeGeometry(
      pvLayout.pvMainNegCurve,
      20,
      0.009,
      8,
      false
    );
    const batJumperGeos = batteryData.seriesJumpers.map(
      (c) => new THREE.TubeGeometry(c, 18, 0.013, 8, false)
    );
    const batMainPosGeo = new THREE.TubeGeometry(
      batteryData.mainPosCurve,
      32,
      0.015,
      8,
      false
    );
    const batMainNegGeo = new THREE.TubeGeometry(
      batteryData.mainNegCurve,
      32,
      0.015,
      8,
      false
    );
    const acOutGeo = new THREE.TubeGeometry(
      batteryData.acOutCurve,
      16,
      0.014,
      8,
      false
    );

    const pulseGeo = new THREE.SphereGeometry(0.024, 10, 10);

    return {
      panelFrameGeo,
      clampGeo,
      batteryBodyGeo,
      batteryLidGeo,
      inverterBodyGeo,
      seriesJumperGeos,
      stringTubeGeos,
      pvMainPosGeo,
      pvMainNegGeo,
      batJumperGeos,
      batMainPosGeo,
      batMainNegGeo,
      acOutGeo,
      pulseGeo,
    };
  }, [panels, batteryPit, inverter, pvLayout, batteryData]);

  const mats = useMemo(() => {
    const aluminumMat = new THREE.MeshStandardMaterial({
      color: '#cfd5dc',
      metalness: 0.78,
      roughness: 0.28,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#9aa3ad',
      metalness: 0.75,
      roughness: 0.35,
    });
    const clampMat = new THREE.MeshStandardMaterial({
      color: '#2b3038',
      metalness: 0.55,
      roughness: 0.4,
    });
    const redWireMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      roughness: 0.55,
    });
    const blackWireMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.65,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.concrete.map,
      bumpMap: textures.concrete.bumpMap,
      bumpScale: 0.012,
      color: '#aeb4bc',
      roughness: 0.88,
    });
    const batteryBodyMat = new THREE.MeshStandardMaterial({
      color: '#242a32',
      roughness: 0.65,
      metalness: 0.1,
    });
    const batteryLidMat = new THREE.MeshStandardMaterial({
      color: '#343c46',
      roughness: 0.55,
      metalness: 0.15,
    });
    const copperLugMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      metalness: 0.85,
      roughness: 0.25,
    });
    const pulseMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });

    return {
      aluminumMat,
      steelMat,
      clampMat,
      redWireMat,
      blackWireMat,
      concreteMat,
      batteryBodyMat,
      batteryLidMat,
      copperLugMat,
      pulseMat,
    };
  }, [textures.concrete]);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => {
        if (Array.isArray(g)) {
          g.forEach((item) => {
            if ('dispose' in item) item.dispose();
            else {
              item.posGeo.dispose();
              item.negGeo.dispose();
            }
          });
        } else g.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [geos, mats]);

  // Actualizar InstancedMesh de abrazaderas
  useEffect(() => {
    const mesh = clampsRef.current;
    if (!mesh) return;
    pvLayout.clampMatrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [pvLayout.clampMatrices]);

  // Flujo de energía ligero sin setState en useFrame
  const flowPaths = useMemo(() => {
    const dayCurves = [
      pvLayout.stringCablePairs[0].posCurve,
      pvLayout.stringCablePairs[2].posCurve,
      pvLayout.stringCablePairs[4].posCurve,
      pvLayout.pvMainPosCurve,
      batteryData.mainPosCurve,
      batteryData.acOutCurve,
    ];
    const nightCurves = [
      batteryData.mainPosCurve,
      batteryData.mainNegCurve,
      batteryData.acOutCurve,
    ];
    return { dayCurves, nightCurves };
  }, [pvLayout, batteryData]);

  const pulseCount = 18;
  useFrame((state) => {
    const inst = pulseInstRef.current;
    if (!inst || !showEnergyFlow) return;

    const nightDischarge = isNight && anyLightsOn;
    if (isNight && !anyLightsOn) {
      tempScale.set(0, 0, 0);
      for (let i = 0; i < pulseCount; i++) {
        tempMatrix.compose(tempPos, tempQuat, tempScale);
        inst.setMatrixAt(i, tempMatrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      return;
    }

    const curves = nightDischarge ? flowPaths.nightCurves : flowPaths.dayCurves;
    const tBase = state.clock.elapsedTime * 0.35;
    tempScale.set(1, 1, 1);

    for (let i = 0; i < pulseCount; i++) {
      const curve = curves[i % curves.length];
      let t = (tBase + i / pulseCount) % 1;
      // De día hacia las baterías el flujo entra al banco (invertido respecto a B1->Inversor)
      if (!nightDischarge && curve === batteryData.mainPosCurve) {
        t = 1 - t;
      }
      curve.getPointAt(t, tempPos);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      inst.setMatrixAt(i, tempMatrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  const labelClass =
    theme === 'dark'
      ? 'bg-slate-900/90 text-slate-100 border-amber-500/40'
      : 'bg-white/95 text-slate-800 border-amber-500/50';

  const pitWallH = batteryPit.depth + batteryPit.curbHeight + 0.05; // 0.68 m (-0.60 a +0.08)
  const pitWallCenterY = -0.6 + pitWallH / 2;

  return (
    <group name="solar-backup-system">
      {/* ================= 1. 15 PANELES DE 700 W EN FACHADA SUR (5P3S) ================= */}
      <group name="pv-south-array">
        {pvLayout.panelItems.map((p) => {
          const isSelected =
            selection?.kind === 'string' && selection.stringIndex === p.stringIndex;
          const highlightColor = colorStrings
            ? STRING_COLORS[p.stringIndex]
            : isSelected
              ? '#f59e0b'
              : null;

          const handleClick = (e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            onSelect({ kind: 'string', stringIndex: p.stringIndex });
          };

          return (
            <group
              key={p.idx}
              position={p.center}
              quaternion={pvLayout.panelQuat}
              onClick={handleClick}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto';
              }}
            >
              {/* Marco de aluminio */}
              <mesh geometry={geos.panelFrameGeo} castShadow receiveShadow>
                <meshStandardMaterial
                  color={highlightColor ?? '#cfd5dc'}
                  metalness={highlightColor ? 0.35 : 0.78}
                  roughness={0.28}
                  emissive={highlightColor ?? '#000000'}
                  emissiveIntensity={highlightColor ? 0.28 : 0}
                />
              </mesh>
              {/* Cara superior monocristalina half-cut 700 W */}
              <mesh
                position={[0, panels.thickness / 2 + 0.001, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <planeGeometry args={[panels.width - 0.04, panels.length - 0.04]} />
                <meshStandardMaterial
                  map={textures.solarPanel}
                  roughness={0.12}
                  metalness={0.15}
                  envMapIntensity={1.25}
                />
              </mesh>
              {/* Cara inferior backsheet */}
              <mesh
                position={[0, -panels.thickness / 2 - 0.001, 0]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <planeGeometry args={[panels.width - 0.04, panels.length - 0.04]} />
                <meshStandardMaterial map={textures.solarBacksheet} roughness={0.65} />
              </mesh>
              {/* Caja de conexiones IP68 inferior */}
              <mesh position={[0, -panels.thickness / 2 - 0.012, -0.25]}>
                <boxGeometry args={[0.12, 0.024, 0.14]} />
                <meshStandardMaterial color="#18181b" roughness={0.6} />
              </mesh>
            </group>
          );
        })}

        {/* 2 Rieles continuos de aluminio extruido por debajo de los paneles */}
        <mesh
          position={[0, pvLayout.rBackBase.y, pvLayout.rBackBase.z]}
          rotation={[0, 0, Math.PI / 2]}
          material={mats.aluminumMat}
          castShadow
        >
          <cylinderGeometry args={[0.02, 0.02, panels.totalRowWidth + 0.08, 8]} />
        </mesh>
        <mesh
          position={[0, pvLayout.rFrontBase.y, pvLayout.rFrontBase.z]}
          rotation={[0, 0, Math.PI / 2]}
          material={mats.aluminumMat}
          castShadow
        >
          <cylinderGeometry args={[0.02, 0.02, panels.totalRowWidth + 0.08, 8]} />
        </mesh>

        {/* Abrazaderas instanciadas */}
        <instancedMesh
          ref={clampsRef}
          args={[geos.clampGeo, mats.clampMat, pvLayout.clampMatrices.length]}
        />

        {/* 7 Ménsulas triangulares punto a punto en la fachada sur */}
        {pvLayout.brackets.map((b, idx) => (
          <group key={idx} name={`pv-bracket-${idx}`}>
            {/* Placas base con pernos */}
            <mesh position={b.aTop} material={mats.steelMat}>
              <boxGeometry args={[0.1, 0.14, 0.02]} />
            </mesh>
            <mesh position={b.aLow} material={mats.steelMat}>
              <boxGeometry args={[0.1, 0.14, 0.02]} />
            </mesh>
            {tiltMode === 'horiz-3' ? (
              <>
                <BeamSegment
                  from={b.aTop}
                  to={b.rFront}
                  radius={0.018}
                  material={mats.steelMat}
                />
                <BeamSegment
                  from={b.aLow}
                  to={b.rFront}
                  radius={0.016}
                  material={mats.steelMat}
                />
                <BeamSegment
                  from={b.aMid}
                  to={b.rBack}
                  radius={0.014}
                  material={mats.steelMat}
                />
              </>
            ) : (
              <>
                <BeamSegment
                  from={b.aTop}
                  to={b.rBack}
                  radius={0.016}
                  material={mats.steelMat}
                />
                <BeamSegment
                  from={b.aLow}
                  to={b.rFront}
                  radius={0.016}
                  material={mats.steelMat}
                />
                <BeamSegment
                  from={b.rBack}
                  to={b.rFront}
                  radius={0.018}
                  material={mats.steelMat}
                />
              </>
            )}
          </group>
        ))}

        {/* Bandeja portacables trasera */}
        <mesh
          position={[0, panels.hingeY - 0.14, southWallZ + 0.14]}
          material={mats.steelMat}
        >
          <boxGeometry args={[panels.totalRowWidth - 0.2, 0.025, 0.09]} />
        </mesh>

        {/* Puentes en serie internos (10) */}
        {geos.seriesJumperGeos.map((g, i) => (
          <mesh key={`sj-${i}`} geometry={g} material={mats.blackWireMat} />
        ))}

        {/* 5 pares de cables (5P) hacia Combiner DC */}
        {geos.stringTubeGeos.map(({ stringIndex, posGeo, negGeo }) => (
          <group key={`str-cables-${stringIndex}`}>
            <mesh geometry={posGeo}>
              <meshStandardMaterial
                color={colorStrings ? STRING_COLORS[stringIndex] : '#dc2626'}
                roughness={0.55}
              />
            </mesh>
            <mesh geometry={negGeo}>
              <meshStandardMaterial
                color={colorStrings ? STRING_COLORS[stringIndex] : '#18181b'}
                roughness={0.65}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================= 2. INVERSOR 12 kW + COMBINER + BREAKER EN FACHADA OESTE ================= */}
      <group name="pv-west-equipment">
        {/* Inversor híbrido 12 kW mirando a -X */}
        <group
          position={[westWallX - 0.02 - inverter.depth / 2, inverter.y, inverter.z]}
          onClick={(e) => {
            e.stopPropagation();
            onSelect({ kind: 'inverter' });
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <mesh geometry={geos.inverterBodyGeo} castShadow receiveShadow>
            <meshStandardMaterial
              color={selection?.kind === 'inverter' ? '#fef3c7' : '#eef1f4'}
              roughness={0.35}
              metalness={0.18}
            />
          </mesh>
          {/* Disipador trasero */}
          <mesh position={[inverter.depth / 2 - 0.015, 0, 0]}>
            <boxGeometry args={[0.04, inverter.height - 0.08, inverter.width - 0.04]} />
            <meshStandardMaterial color="#333a42" metalness={0.65} roughness={0.4} />
          </mesh>
          {/* Marco LCD frontal + pantalla retroiluminada mirando a -X */}
          <mesh position={[-inverter.depth / 2 - 0.002, 0.1, 0]}>
            <boxGeometry args={[0.01, 0.24, 0.32]} />
            <meshStandardMaterial color="#1e242b" roughness={0.5} />
          </mesh>
          <mesh
            position={[-inverter.depth / 2 - 0.008, 0.1, 0]}
            rotation={[0, -Math.PI / 2, 0]}
          >
            <planeGeometry args={[0.28, 0.21]} />
            <meshStandardMaterial
              map={textures.inverterLcd}
              emissive="#0ea5e9"
              emissiveIntensity={0.28}
              roughness={0.25}
            />
          </mesh>
          {/* 3 LEDs de estado */}
          {[-0.06, 0, 0.06].map((lz, i) => (
            <mesh
              key={i}
              position={[-inverter.depth / 2 - 0.008, -0.06, lz]}
            >
              <sphereGeometry args={[0.009, 8, 8]} />
              <meshStandardMaterial
                color={i === 2 ? '#38bdf8' : '#22c55e'}
                emissive={i === 2 ? '#38bdf8' : '#22c55e'}
                emissiveIntensity={1.5}
              />
            </mesh>
          ))}
          {/* Prensaestopas inferiores */}
          {[0.14, 0.08, -0.04, -0.1, -0.18].map((gz, i) => (
            <mesh
              key={i}
              position={[0.02, -inverter.height / 2 - 0.018, gz]}
              material={mats.clampMat}
            >
              <cylinderGeometry args={[0.014, 0.014, 0.036, 8]} />
            </mesh>
          ))}
        </group>

        {/* Combiner DC 5P */}
        <group position={[westWallX - 0.02 - combiner.depth / 2, combiner.y, combiner.z]}>
          <mesh castShadow>
            <boxGeometry args={[combiner.depth, combiner.height, combiner.width]} />
            <meshStandardMaterial color="#9ca3af" roughness={0.55} metalness={0.2} />
          </mesh>
          {/* Seccionador rotativo rojo/amarillo frontal */}
          <mesh position={[-combiner.depth / 2 - 0.008, 0.02, 0]}>
            <boxGeometry args={[0.016, 0.06, 0.06]} />
            <meshStandardMaterial color="#eab308" roughness={0.4} />
          </mesh>
          <mesh position={[-combiner.depth / 2 - 0.018, 0.02, 0]}>
            <boxGeometry args={[0.014, 0.045, 0.018]} />
            <meshStandardMaterial color="#dc2626" roughness={0.4} />
          </mesh>
        </group>

        {/* Breaker DC principal 250 A */}
        <group position={[westWallX - 0.02 - breaker.depth / 2, breaker.y, breaker.z]}>
          <mesh castShadow>
            <boxGeometry args={[breaker.depth, breaker.height, breaker.width]} />
            <meshStandardMaterial color="#64748b" roughness={0.5} metalness={0.25} />
          </mesh>
          <mesh position={[-breaker.depth / 2 - 0.01, 0, 0]}>
            <boxGeometry args={[0.02, 0.055, 0.035]} />
            <meshStandardMaterial color="#18181b" roughness={0.5} />
          </mesh>
        </group>

        {/* Caja de paso AC + Conduit */}
        <mesh position={[westWallX - 0.03, inverter.y - 0.52, inverter.z - 0.45]}>
          <boxGeometry args={[0.06, 0.1, 0.1]} />
          <meshStandardMaterial color="#64748b" roughness={0.5} />
        </mesh>
        <mesh geometry={geos.acOutGeo} material={mats.steelMat} />

        {/* Cables PV Combiner -> Inversor */}
        <mesh geometry={geos.pvMainPosGeo} material={mats.redWireMat} />
        <mesh geometry={geos.pvMainNegGeo} material={mats.blackWireMat} />
      </group>

      {/* ================= 3. FOSA DE CONCRETO + 4 BATERÍAS 4S ================= */}
      <group
        name="pv-battery-pit"
        onClick={(e) => {
          e.stopPropagation();
          onSelect({ kind: 'battery-bank' });
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Piso de concreto y plataforma dieléctrica */}
        <mesh
          position={[batteryPit.pitX, -batteryPit.depth - 0.03, batteryPit.pitZ]}
          material={mats.concreteMat}
          receiveShadow
        >
          <boxGeometry
            args={[
              batteryPit.innerX + batteryPit.wallThickness * 2,
              0.06,
              batteryPit.innerZ + batteryPit.wallThickness * 2,
            ]}
          />
        </mesh>
        <mesh
          position={[batteryPit.pitX, -batteryPit.depth + 0.025, batteryPit.pitZ]}
        >
          <boxGeometry args={[batteryPit.innerX - 0.1, 0.05, batteryPit.innerZ - 0.1]} />
          <meshStandardMaterial color="#333942" roughness={0.85} />
        </mesh>

        {/* 4 Muros perimetrales de concreto con brocal elevado (+0.08 m) */}
        {/* Norte y Sur */}
        {[-1, 1].map((sz) => (
          <mesh
            key={`pit-ns-${sz}`}
            position={[
              batteryPit.pitX,
              pitWallCenterY,
              batteryPit.pitZ +
                sz * (batteryPit.innerZ / 2 + batteryPit.wallThickness / 2),
            ]}
            material={mats.concreteMat}
            castShadow
            receiveShadow
          >
            <boxGeometry
              args={[
                batteryPit.innerX + batteryPit.wallThickness * 2,
                pitWallH,
                batteryPit.wallThickness,
              ]}
            />
          </mesh>
        ))}
        {/* Oeste y Este */}
        {[-1, 1].map((sx) => (
          <mesh
            key={`pit-we-${sx}`}
            position={[
              batteryPit.pitX +
                sx * (batteryPit.innerX / 2 + batteryPit.wallThickness / 2),
              pitWallCenterY,
              batteryPit.pitZ,
            ]}
            material={mats.concreteMat}
            castShadow
            receiveShadow
          >
            <boxGeometry
              args={[batteryPit.wallThickness, pitWallH, batteryPit.innerZ]}
            />
          </mesh>
        ))}

        {/* Ducto rígido protector entre fosa y muro oeste */}
        <mesh
          position={[
            (batteryPit.pitX + batteryPit.innerX / 2 + westWallX) / 2,
            -0.06,
            batteryPit.pitZ,
          ]}
          material={mats.steelMat}
          receiveShadow
        >
          <boxGeometry args={[0.85, 0.05, 0.36]} />
        </mesh>

        {/* 4 Baterías LiFePO4 12V 300Ah en 2x2 */}
        {batteryData.batteries.map((bat, idx) => (
          <group key={bat.id}>
            <mesh
              position={bat.pos}
              geometry={geos.batteryBodyGeo}
              material={mats.batteryBodyMat}
              castShadow
              receiveShadow
            />
            <mesh
              position={[bat.pos[0], bat.pos[1] + 0.125, bat.pos[2]]}
              geometry={geos.batteryLidGeo}
              material={mats.batteryLidMat}
              castShadow
            />
            {/* Etiqueta superior */}
            <mesh
              position={bat.labelPos}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.22, 0.16]} />
              <meshStandardMaterial map={textures.batteryLabels[idx]} roughness={0.4} />
            </mesh>
            {/* Bornes M8 rojo (+) y negro (-) */}
            <mesh position={bat.posTerm} material={mats.copperLugMat}>
              <cylinderGeometry args={[0.015, 0.015, 0.032, 10]} />
            </mesh>
            <mesh
              position={[bat.posTerm.x, bat.posTerm.y - 0.012, bat.posTerm.z]}
              material={mats.redWireMat}
            >
              <cylinderGeometry args={[0.024, 0.024, 0.012, 10]} />
            </mesh>
            <mesh position={bat.negTerm} material={mats.copperLugMat}>
              <cylinderGeometry args={[0.015, 0.015, 0.032, 10]} />
            </mesh>
            <mesh
              position={[bat.negTerm.x, bat.negTerm.y - 0.012, bat.negTerm.z]}
              material={mats.blackWireMat}
            >
              <cylinderGeometry args={[0.024, 0.024, 0.012, 10]} />
            </mesh>
          </group>
        ))}

        {/* 3 Puentes serie 4S entre baterías */}
        {geos.batJumperGeos.map((g, idx) => (
          <mesh key={`bj-${idx}`} geometry={g} material={mats.blackWireMat} />
        ))}

        {/* Cables principales DC del banco al inversor */}
        <mesh geometry={geos.batMainPosGeo} material={mats.redWireMat} castShadow />
        <mesh geometry={geos.batMainNegGeo} material={mats.blackWireMat} castShadow />

        {/* Tapa metálica ventilada opcional */}
        {pitCoverMode !== 'open' && (
          <mesh
            position={[batteryPit.pitX, batteryPit.curbHeight + 0.015, batteryPit.pitZ]}
            receiveShadow
          >
            <boxGeometry
              args={[
                batteryPit.innerX + batteryPit.wallThickness * 1.8,
                0.025,
                batteryPit.innerZ + batteryPit.wallThickness * 1.8,
              ]}
            />
            <meshStandardMaterial
              color="#94a3b8"
              metalness={0.7}
              roughness={0.35}
              transparent={pitCoverMode === 'translucent'}
              opacity={pitCoverMode === 'translucent' ? 0.35 : 1}
              depthWrite={pitCoverMode !== 'translucent'}
            />
          </mesh>
        )}
      </group>

      {/* ================= 4. PULSOS DE FLUJO DE ENERGÍA (InstancedMesh) ================= */}
      {showEnergyFlow && (
        <instancedMesh
          ref={pulseInstRef}
          args={[geos.pulseGeo, mats.pulseMat, pulseCount]}
        />
      )}

      {/* ================= 5. ETIQUETAS PV OPCIONALES ================= */}
      {showPvLabels && (
        <group name="pv-labels">
          {[0, 1, 2, 3, 4].map((s) => {
            const p = pvLayout.panelItems[s * 3 + 1];
            return (
              <Html
                key={`lbl-s-${s}`}
                position={[p.center.x, p.center.y + 0.35, p.center.z + 0.3]}
                center
                distanceFactor={18}
              >
                <div
                  className={`pointer-events-none whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold shadow-sm backdrop-blur-sm ${labelClass}`}
                >
                  S{s + 1} (3S · 2.1 kWp)
                </div>
              </Html>
            );
          })}
          <Html
            position={[westWallX - 0.35, combiner.y + 0.3, combiner.z]}
            center
            distanceFactor={14}
          >
            <div
              className={`pointer-events-none whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold shadow-sm backdrop-blur-sm ${labelClass}`}
            >
              Combiner DC 5P
            </div>
          </Html>
          <Html
            position={[westWallX - 0.45, inverter.y + 0.5, inverter.z]}
            center
            distanceFactor={14}
          >
            <div
              className={`pointer-events-none whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold shadow-sm backdrop-blur-sm ${labelClass}`}
            >
              Inversor 12 kW
            </div>
          </Html>
          <Html
            position={[westWallX - 0.35, breaker.y, breaker.z]}
            center
            distanceFactor={14}
          >
            <div
              className={`pointer-events-none whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold shadow-sm backdrop-blur-sm ${labelClass}`}
            >
              Breaker DC 250A
            </div>
          </Html>
          <Html
            position={[batteryPit.pitX, 0.35, batteryPit.pitZ]}
            center
            distanceFactor={14}
          >
            <div
              className={`pointer-events-none whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold shadow-sm backdrop-blur-sm ${labelClass}`}
            >
              B1..B4 (4S · 48V · 14.4 kWh)
            </div>
          </Html>
        </group>
      )}
    </group>
  );
}
