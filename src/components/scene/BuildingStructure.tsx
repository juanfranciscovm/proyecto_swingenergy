import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BUILDING_CONFIG } from '../../config/buildingConfig';
import { useSceneTextures } from '../../utils/useSceneTextures';
import { LayerVisibility } from './LShapedRoof';

interface BuildingStructureProps {
  upperVisibility: LayerVisibility;
}

interface WallSegmentProps {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
  z1: number;
  z2: number;
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

function BoxBounds({
  x1,
  x2,
  y1,
  y2,
  z1,
  z2,
  material,
  castShadow = true,
  receiveShadow = true,
}: WallSegmentProps) {
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);
  const d = Math.abs(z2 - z1);
  if (w < 0.001 || h < 0.001 || d < 0.001) return null;
  return (
    <mesh
      position={[(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2]}
      material={material}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      <boxGeometry args={[w, h, d]} />
    </mesh>
  );
}

/** Ventana modular con marco de aluminio estilizado, alféizar saliente y vidrio reflectante */
function WindowUnit({
  position,
  rotationY = 0,
  width,
  height,
  panes = 1,
  frameThickness = 0.042,
  depth = 0.13,
  glassColor = '#283c52',
  glassOpacity = 0.72,
  metalness = 0.42,
  roughness = 0.06,
  withSill = true,
}: {
  position: [number, number, number];
  rotationY?: number;
  width: number;
  height: number;
  panes?: number;
  frameThickness?: number;
  depth?: number;
  glassColor?: string;
  glassOpacity?: number;
  metalness?: number;
  roughness?: number;
  withSill?: boolean;
}) {
  const paneWidth = width / panes;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Vidrio retranqueado con reflejo ambiental */}
      <mesh position={[0, 0, -0.012]}>
        <boxGeometry args={[width - frameThickness, height - frameThickness, 0.018]} />
        <meshStandardMaterial
          color={glassColor}
          transparent
          opacity={glassOpacity}
          metalness={metalness}
          roughness={roughness}
          envMapIntensity={1.6}
        />
      </mesh>
      {/* Marco superior e inferior */}
      <mesh position={[0, height / 2 - frameThickness / 2, 0]}>
        <boxGeometry args={[width, frameThickness, depth]} />
        <meshStandardMaterial color="#e2e6eb" roughness={0.28} metalness={0.62} envMapIntensity={1.2} />
      </mesh>
      <mesh position={[0, -height / 2 + frameThickness / 2, 0]}>
        <boxGeometry args={[width, frameThickness, depth]} />
        <meshStandardMaterial color="#e2e6eb" roughness={0.28} metalness={0.62} envMapIntensity={1.2} />
      </mesh>
      {/* Alféizar ligeramente saliente */}
      {withSill && (
        <mesh position={[0, -height / 2 - 0.02, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[width + 0.09, 0.04, depth + 0.14]} />
          <meshStandardMaterial color="#b4b8bc" roughness={0.76} />
        </mesh>
      )}
      {/* Parteluces verticales */}
      {Array.from({ length: panes + 1 }).map((_, idx) => {
        const px = -width / 2 + idx * paneWidth;
        return (
          <mesh key={idx} position={[px, 0, 0]}>
            <boxGeometry args={[frameThickness, height, depth]} />
            <meshStandardMaterial color="#e2e6eb" roughness={0.28} metalness={0.62} envMapIntensity={1.2} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Hastial triangular/pentagonal exacto ajustado bajo la pendiente del techo */
function GableMesh({
  axis,
  coord,
  spanStart,
  spanEnd,
  eaveY,
  ridgeY,
  overhang,
  halfSpan,
  thickness,
  material,
}: {
  axis: 'x' | 'z';
  coord: number;
  spanStart: number;
  spanEnd: number;
  eaveY: number;
  ridgeY: number;
  overhang: number;
  halfSpan: number;
  thickness: number;
  material: THREE.Material;
}) {
  const geo = useMemo(() => {
    const mid = (spanStart + spanEnd) / 2;
    const edgeY = eaveY + (overhang / halfSpan) * (ridgeY - eaveY) - 0.04;
    const shape = new THREE.Shape();
    shape.moveTo(spanStart, eaveY - 0.02);
    shape.lineTo(spanEnd, eaveY - 0.02);
    shape.lineTo(spanEnd, edgeY);
    shape.lineTo(mid, ridgeY - 0.06);
    shape.lineTo(spanStart, edgeY);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
    });
    // Escalar UVs para que coincida con textura de ladrillo
    const uv = extrude.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.18, uv.getY(i) * 0.35);
    }
    return extrude;
  }, [spanStart, spanEnd, eaveY, ridgeY, overhang, halfSpan, thickness]);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  if (axis === 'x') {
    // Plano YZ en x = coord
    return (
      <mesh
        geometry={geo}
        position={[coord, 0, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        material={material}
        castShadow
        receiveShadow
      />
    );
  }
  // Plano XY en z = coord
  return (
    <mesh
      geometry={geo}
      position={[0, 0, coord]}
      material={material}
      castShadow
      receiveShadow
    />
  );
}

export function BuildingStructure({ upperVisibility }: BuildingStructureProps) {
  const textures = useSceneTextures();
  const { horizontalWing, verticalWing, heights, walls, openings, upperRibbonWindow } =
    BUILDING_CONFIG;

  const tExt = walls.exteriorThickness;
  const tInt = walls.interiorThickness;

  const upperOpacity = upperVisibility === 'translucent' ? 0.32 : 1.0;
  const upperTransparent = upperVisibility === 'translucent';

  // Materiales compartidos
  const materials = useMemo(() => {
    const brickMat = new THREE.MeshStandardMaterial({
      map: textures.brick.map,
      bumpMap: textures.brick.bumpMap,
      roughnessMap: textures.brick.roughnessMap,
      bumpScale: 0.018,
      roughness: 0.9,
      metalness: 0.02,
    });

    const upperBrickMat = new THREE.MeshStandardMaterial({
      map: textures.brick.map,
      bumpMap: textures.brick.bumpMap,
      roughnessMap: textures.brick.roughnessMap,
      bumpScale: 0.018,
      roughness: 0.9,
      metalness: 0.02,
      transparent: upperTransparent,
      opacity: upperOpacity,
      depthWrite: !upperTransparent,
    });

    const interiorWallMat = new THREE.MeshStandardMaterial({
      color: '#f2efe9',
      roughness: 0.88,
      metalness: 0.0,
    });

    const baseboardMat = new THREE.MeshStandardMaterial({
      color: '#dcd8cf',
      roughness: 0.55,
      metalness: 0.05,
    });

    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.concrete.map,
      bumpMap: textures.concrete.bumpMap,
      bumpScale: 0.012,
      roughness: 0.85,
    });

    const upperConcreteMat = new THREE.MeshStandardMaterial({
      map: textures.concrete.map,
      bumpMap: textures.concrete.bumpMap,
      bumpScale: 0.012,
      roughness: 0.85,
      transparent: upperTransparent,
      opacity: upperOpacity,
      depthWrite: !upperTransparent,
    });

    const ceramicMat = new THREE.MeshStandardMaterial({
      map: textures.ceramic.map,
      bumpMap: textures.ceramic.bumpMap,
      roughnessMap: textures.ceramic.roughnessMap,
      bumpScale: 0.008,
      roughness: 0.62,
      metalness: 0.06,
      envMapIntensity: 0.8,
    });

    const upperInteriorMat = new THREE.MeshStandardMaterial({
      color: '#f2efe9',
      roughness: 0.88,
      metalness: 0.0,
      transparent: upperTransparent,
      opacity: upperOpacity,
      depthWrite: !upperTransparent,
    });

    return {
      brickMat,
      upperBrickMat,
      interiorWallMat,
      upperInteriorMat,
      baseboardMat,
      concreteMat,
      upperConcreteMat,
      ceramicMat,
    };
  }, [textures, upperOpacity, upperTransparent]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  const gfTop = heights.groundFloorCeilingY; // 2.90
  const ufBot = heights.upperFloorY; // 3.10
  const ufTop = heights.eaveY; // 6.10

  // Muro sólido continuo de fachada sur planta alta con UVs proporcionales (sin estiramiento)
  const upperSouthWallGeo = useMemo(() => {
    const w = horizontalWing.xMax - horizontalWing.xMin; // 19.2
    const h = ufTop - ufBot; // 3.0
    const g = new THREE.BoxGeometry(w, h, tExt);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, uv.getX(i) * 2.4);
    }
    return g;
  }, [horizontalWing.xMax, horizontalWing.xMin, ufTop, ufBot, tExt]);

  useEffect(() => {
    return () => {
      upperSouthWallGeo.dispose();
    };
  }, [upperSouthWallGeo]);

  // Posiciones de columnas del pasillo techado (fachada oeste ala vertical, x = +2.2)
  const walkwayColumnsZ = [-7.8, -5.0, -2.2, 0.4];

  return (
    <group name="building-structure">
      {/* ================= PLANTA BAJA ================= */}
      <group name="ground-floor">
        {/* Piso cerámico interior (Otra habitación, Sala de espera, Consultorio) */}
        <BoxBounds
          x1={horizontalWing.xMin}
          x2={verticalWing.xMin}
          y1={0}
          y2={heights.interiorSlabY}
          z1={horizontalWing.zMin}
          z2={horizontalWing.zMax}
          material={materials.ceramicMat}
        />

        {/* Piso concreto del pasillo techado */}
        <BoxBounds
          x1={verticalWing.xMin}
          x2={verticalWing.xMax}
          y1={0}
          y2={heights.interiorSlabY}
          z1={verticalWing.zMin}
          z2={verticalWing.zMax}
          material={materials.concreteMat}
        />

        {/* Zócalo gris concreto perimetral */}
        <BoxBounds
          x1={horizontalWing.xMin - 0.02}
          x2={verticalWing.xMin + 0.02}
          y1={0}
          y2={heights.plinthHeight}
          z1={horizontalWing.zMin - 0.02}
          z2={horizontalWing.zMin + 0.02}
          material={materials.concreteMat}
        />

        {/* --- Fachada Norte Planta Baja (z = +0.6, x = -9.6 .. +2.2) --- */}
        {/* Tramo oeste ciego [-9.6, -8.7] */}
        <BoxBounds
          x1={-9.6}
          x2={openings.northMediumClosedWindow.xMin}
          y1={0}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />
        {/* Ventana horizontal mediana cerrada [-8.7, -6.6] */}
        <BoxBounds
          x1={openings.northMediumClosedWindow.xMin}
          x2={openings.northMediumClosedWindow.xMax}
          y1={0}
          y2={openings.northMediumClosedWindow.sillY}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />
        <BoxBounds
          x1={openings.northMediumClosedWindow.xMin}
          x2={openings.northMediumClosedWindow.xMax}
          y1={openings.northMediumClosedWindow.sillY + openings.northMediumClosedWindow.height}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />
        <WindowUnit
          position={[
            (openings.northMediumClosedWindow.xMin + openings.northMediumClosedWindow.xMax) / 2,
            openings.northMediumClosedWindow.sillY +
              openings.northMediumClosedWindow.height / 2,
            0.6 + tExt / 2,
          ]}
          width={
            openings.northMediumClosedWindow.xMax - openings.northMediumClosedWindow.xMin
          }
          height={openings.northMediumClosedWindow.height}
          panes={2}
          glassColor="#1e242b"
          glassOpacity={0.94}
        />

        {/* Entre ventanas [-6.6, -5.95] */}
        <BoxBounds
          x1={openings.northMediumClosedWindow.xMax}
          x2={openings.northSmallDoubleWindow.xMin}
          y1={0}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />

        {/* Ventana vertical pequeña doble paño [-5.95, -5.30] */}
        <BoxBounds
          x1={openings.northSmallDoubleWindow.xMin}
          x2={openings.northSmallDoubleWindow.xMax}
          y1={0}
          y2={openings.northSmallDoubleWindow.sillY}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />
        <BoxBounds
          x1={openings.northSmallDoubleWindow.xMin}
          x2={openings.northSmallDoubleWindow.xMax}
          y1={openings.northSmallDoubleWindow.sillY + openings.northSmallDoubleWindow.height}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />
        <WindowUnit
          position={[
            (openings.northSmallDoubleWindow.xMin + openings.northSmallDoubleWindow.xMax) / 2,
            openings.northSmallDoubleWindow.sillY + openings.northSmallDoubleWindow.height / 2,
            0.6 + tExt / 2,
          ]}
          width={openings.northSmallDoubleWindow.xMax - openings.northSmallDoubleWindow.xMin}
          height={openings.northSmallDoubleWindow.height}
          panes={2}
          frameThickness={0.06}
          glassColor="#42586e"
          glassOpacity={0.78}
        />

        {/* Pilar entre ventana pequeña y ventanal sala espera [-5.30, -3.7] */}
        <BoxBounds
          x1={openings.northSmallDoubleWindow.xMax}
          x2={openings.waitingRoomWindow.xMin}
          y1={0}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />

        {/* Ventana amplia sala de espera [-3.7, -0.5] */}
        <BoxBounds
          x1={openings.waitingRoomWindow.xMin}
          x2={openings.waitingRoomWindow.xMax}
          y1={0}
          y2={openings.waitingRoomWindow.sillY}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />
        <BoxBounds
          x1={openings.waitingRoomWindow.xMin}
          x2={openings.waitingRoomWindow.xMax}
          y1={openings.waitingRoomWindow.sillY + openings.waitingRoomWindow.height}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />
        <WindowUnit
          position={[
            (openings.waitingRoomWindow.xMin + openings.waitingRoomWindow.xMax) / 2,
            openings.waitingRoomWindow.sillY + openings.waitingRoomWindow.height / 2,
            0.6 + tExt / 2,
          ]}
          width={openings.waitingRoomWindow.xMax - openings.waitingRoomWindow.xMin}
          height={openings.waitingRoomWindow.height}
          panes={3}
          frameThickness={0.038}
          glassColor="#b8d0e0"
          glassOpacity={0.24}
          metalness={0.1}
          roughness={0.08}
        />

        {/* Pilar entre ventanal y puerta exterior [-0.5, +0.7] */}
        <BoxBounds
          x1={openings.waitingRoomWindow.xMax}
          x2={openings.waitingRoomExtDoor.xMin}
          y1={0}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />

        {/* Entrada exterior sala de espera [+0.7, +1.9] */}
        <BoxBounds
          x1={openings.waitingRoomExtDoor.xMin}
          x2={openings.waitingRoomExtDoor.xMax}
          y1={openings.waitingRoomExtDoor.yMax}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />
        {/* Marco puerta exterior y hoja abierta hacia adentro */}
        <group position={[openings.waitingRoomExtDoor.xMin, 0.1, 0.6 + tExt / 2]}>
          <mesh position={[0.025, 1.1, 0]}>
            <boxGeometry args={[0.05, 2.2, tExt + 0.02]} />
            <meshStandardMaterial color="#d8dce0" roughness={0.4} metalness={0.3} />
          </mesh>
          <mesh position={[1.175, 1.1, 0]}>
            <boxGeometry args={[0.05, 2.2, tExt + 0.02]} />
            <meshStandardMaterial color="#d8dce0" roughness={0.4} metalness={0.3} />
          </mesh>
          <mesh position={[0.6, 2.175, 0]}>
            <boxGeometry args={[1.2, 0.05, tExt + 0.02]} />
            <meshStandardMaterial color="#d8dce0" roughness={0.4} metalness={0.3} />
          </mesh>
          {/* Hoja puerta semiabierta con manilla metálica */}
          <group position={[0.05, 0, 0.04]} rotation={[0, -0.95, 0]}>
            <mesh position={[0.52, 1.08, 0]} castShadow>
              <boxGeometry args={[1.04, 2.16, 0.045]} />
              <meshStandardMaterial color="#e3e6ea" roughness={0.45} metalness={0.25} />
            </mesh>
            <mesh position={[0.92, 1.02, 0.032]}>
              <boxGeometry args={[0.11, 0.022, 0.03]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
            </mesh>
          </group>
        </group>

        {/* Pilar esquina interna [+1.9, +2.2] */}
        <BoxBounds
          x1={openings.waitingRoomExtDoor.xMax}
          x2={2.2}
          y1={0}
          y2={gfTop}
          z1={0.6}
          z2={0.6 + tExt}
          material={materials.brickMat}
        />

        {/* Revestimiento interior blanco hueso en muro norte de sala de espera */}
        <BoxBounds
          x1={-4.82}
          x2={openings.waitingRoomWindow.xMin}
          y1={0.1}
          y2={gfTop}
          z1={0.6 + tExt}
          z2={0.6 + tExt + 0.015}
          material={materials.interiorWallMat}
        />
        <BoxBounds
          x1={openings.waitingRoomWindow.xMin}
          x2={openings.waitingRoomWindow.xMax}
          y1={0.1}
          y2={openings.waitingRoomWindow.sillY}
          z1={0.6 + tExt}
          z2={0.6 + tExt + 0.015}
          material={materials.interiorWallMat}
        />
        <BoxBounds
          x1={openings.waitingRoomWindow.xMax}
          x2={openings.waitingRoomExtDoor.xMin}
          y1={0.1}
          y2={gfTop}
          z1={0.6 + tExt}
          z2={0.6 + tExt + 0.015}
          material={materials.interiorWallMat}
        />

        {/* --- Muros exteriores Oeste, Sur y Este Planta Baja --- */}
        {/* Muro Oeste (x = -9.6) */}
        <BoxBounds
          x1={-9.6}
          x2={-9.6 + tExt}
          y1={0}
          y2={gfTop}
          z1={0.6 + tExt}
          z2={8.0}
          material={materials.brickMat}
        />
        {/* Muro Sur (z = +8.0) */}
        <BoxBounds
          x1={-9.6 + tExt}
          x2={9.6}
          y1={0}
          y2={gfTop}
          z1={8.0 - tExt}
          z2={8.0}
          material={materials.brickMat}
        />
        {/* Revestimiento interior Sur (consultorio) */}
        <BoxBounds
          x1={-4.82}
          x2={2.02}
          y1={0.1}
          y2={gfTop}
          z1={8.0 - tExt - 0.015}
          z2={8.0 - tExt}
          material={materials.interiorWallMat}
        />

        {/* Muro Este (x = +9.6, calle) */}
        <BoxBounds
          x1={9.6 - tExt}
          x2={9.6}
          y1={0}
          y2={gfTop}
          z1={-8.0}
          z2={8.0 - tExt}
          material={materials.brickMat}
        />

        {/* Columnas del pasillo techado (fachada oeste ala vertical, x = +2.2) */}
        {walkwayColumnsZ.map((cz, i) => (
          <BoxBounds
            key={i}
            x1={2.2}
            x2={2.2 + 0.34}
            y1={0}
            y2={gfTop}
            z1={cz - 0.17}
            z2={cz + 0.17}
            material={materials.brickMat}
          />
        ))}

        {/* --- Muros Divisorios Interiores Planta Baja --- */}
        {/* Muro divisorio Otra habitación / Sala-Consultorio (x = -4.9) */}
        <BoxBounds
          x1={-4.9 - tInt / 2}
          x2={-4.9 + tInt / 2}
          y1={0.1}
          y2={gfTop}
          z1={0.6 + tExt}
          z2={8.0 - tExt}
          material={materials.interiorWallMat}
        />

        {/* Muro divisorio Sala de espera / Consultorio (z = +4.1) con puerta interna */}
        <BoxBounds
          x1={-4.9 + tInt / 2}
          x2={openings.clinicInternalDoor.xMin}
          y1={0.1}
          y2={gfTop}
          z1={4.1 - tInt / 2}
          z2={4.1 + tInt / 2}
          material={materials.interiorWallMat}
        />
        <BoxBounds
          x1={openings.clinicInternalDoor.xMin}
          x2={openings.clinicInternalDoor.xMax}
          y1={openings.clinicInternalDoor.yMax}
          y2={gfTop}
          z1={4.1 - tInt / 2}
          z2={4.1 + tInt / 2}
          material={materials.interiorWallMat}
        />
        <BoxBounds
          x1={openings.clinicInternalDoor.xMax}
          x2={2.2 - tExt}
          y1={0.1}
          y2={gfTop}
          z1={4.1 - tInt / 2}
          z2={4.1 + tInt / 2}
          material={materials.interiorWallMat}
        />
        {/* Marco y hoja semiabierta puerta interna hacia consultorio */}
        <group position={[openings.clinicInternalDoor.xMin, 0.1, 4.1]}>
          <mesh position={[0.02, 1.08, 0]}>
            <boxGeometry args={[0.04, 2.15, tInt + 0.02]} />
            <meshStandardMaterial color="#cfd4da" roughness={0.5} />
          </mesh>
          <mesh position={[0.98, 1.08, 0]}>
            <boxGeometry args={[0.04, 2.15, tInt + 0.02]} />
            <meshStandardMaterial color="#cfd4da" roughness={0.5} />
          </mesh>
          <mesh position={[0.5, 2.13, 0]}>
            <boxGeometry args={[1.0, 0.04, tInt + 0.02]} />
            <meshStandardMaterial color="#cfd4da" roughness={0.5} />
          </mesh>
          <group position={[0.04, 0, 0.04]} rotation={[0, -1.15, 0]}>
            <mesh position={[0.45, 1.06, 0]} castShadow>
              <boxGeometry args={[0.9, 2.12, 0.04]} />
              <meshStandardMaterial color="#e8e5de" roughness={0.6} />
            </mesh>
            <mesh position={[0.78, 1.0, 0.028]}>
              <boxGeometry args={[0.1, 0.02, 0.025]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
            </mesh>
          </group>
        </group>

        {/* Rodapié / zócalo cerámico perimetral interior en sala y consultorio */}
        <BoxBounds
          x1={-4.82}
          x2={-4.805}
          y1={0.1}
          y2={0.2}
          z1={0.8}
          z2={7.8}
          material={materials.baseboardMat}
        />
        <BoxBounds
          x1={-4.82}
          x2={2.0}
          y1={0.1}
          y2={0.2}
          z1={7.785}
          z2={7.8}
          material={materials.baseboardMat}
        />
        <BoxBounds
          x1={-4.82}
          x2={openings.clinicInternalDoor.xMin}
          y1={0.1}
          y2={0.2}
          z1={4.175}
          z2={4.19}
          material={materials.baseboardMat}
        />
        <BoxBounds
          x1={openings.clinicInternalDoor.xMax}
          x2={2.0}
          y1={0.1}
          y2={0.2}
          z1={4.175}
          z2={4.19}
          material={materials.baseboardMat}
        />

        {/* Muro divisorio Sala-Consultorio / Pasillo techado (x = +2.2, z = +0.6..+8.0) */}
        <BoxBounds
          x1={2.2 - tExt}
          x2={2.2}
          y1={0.1}
          y2={gfTop}
          z1={0.6 + tExt}
          z2={openings.waitingRoomSideAccess.zMin}
          material={materials.interiorWallMat}
        />
        {/* Lintel acceso lateral */}
        <BoxBounds
          x1={2.2 - tExt}
          x2={2.2}
          y1={openings.waitingRoomSideAccess.yMax}
          y2={gfTop}
          z1={openings.waitingRoomSideAccess.zMin}
          z2={openings.waitingRoomSideAccess.zMax}
          material={materials.interiorWallMat}
        />
        {/* Tramo sur junto al consultorio */}
        <BoxBounds
          x1={2.2 - tExt}
          x2={2.2}
          y1={0.1}
          y2={gfTop}
          z1={openings.waitingRoomSideAccess.zMax}
          z2={8.0 - tExt}
          material={materials.interiorWallMat}
        />
      </group>

      {/* ================= LOSA INTERMEDIA Y PLANTA ALTA ================= */}
      {upperVisibility !== 'hidden' && (
        <group name="upper-floor">
          {/* Losa intermedia (y = 2.90..3.10) en L sin traslapes */}
          <BoxBounds
            x1={horizontalWing.xMin}
            x2={horizontalWing.xMax}
            y1={gfTop}
            y2={ufBot}
            z1={horizontalWing.zMin}
            z2={horizontalWing.zMax}
            material={materials.upperConcreteMat}
          />
          <BoxBounds
            x1={verticalWing.xMin}
            x2={verticalWing.xMax}
            y1={gfTop}
            y2={ufBot}
            z1={verticalWing.zMin}
            z2={horizontalWing.zMin}
            material={materials.upperConcreteMat}
          />

          {/* --- Fachada Norte Planta Alta (z = +0.6, x = -9.6 .. +2.2) --- */}
          {/* Antepecho + dintel + pilares extremos */}
          <BoxBounds
            x1={-9.6}
            x2={2.2}
            y1={ufBot}
            y2={upperRibbonWindow.yMin}
            z1={0.6}
            z2={0.6 + tExt}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={-9.6}
            x2={2.2}
            y1={upperRibbonWindow.yMax}
            y2={ufTop}
            z1={0.6}
            z2={0.6 + tExt}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={-9.6}
            x2={-9.1}
            y1={upperRibbonWindow.yMin}
            y2={upperRibbonWindow.yMax}
            z1={0.6}
            z2={0.6 + tExt}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={1.7}
            x2={2.2}
            y1={upperRibbonWindow.yMin}
            y2={upperRibbonWindow.yMax}
            z1={0.6}
            z2={0.6 + tExt}
            material={materials.upperBrickMat}
          />
          {/* Ventanal corrido norte planta alta */}
          <WindowUnit
            position={[
              (-9.1 + 1.7) / 2,
              (upperRibbonWindow.yMin + upperRibbonWindow.yMax) / 2,
              0.6 + tExt / 2,
            ]}
            width={1.7 - -9.1}
            height={upperRibbonWindow.yMax - upperRibbonWindow.yMin}
            panes={7}
            glassColor="#223b54"
            glassOpacity={upperTransparent ? 0.25 : 0.78}
            metalness={0.45}
            roughness={0.1}
          />

          {/* --- Fachada Oeste Ala Vertical Planta Alta (x = +2.2, z = -8.0 .. +0.6) --- */}
          <BoxBounds
            x1={2.2}
            x2={2.2 + tExt}
            y1={ufBot}
            y2={upperRibbonWindow.yMin}
            z1={-8.0}
            z2={0.6}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={2.2}
            x2={2.2 + tExt}
            y1={upperRibbonWindow.yMax}
            y2={ufTop}
            z1={-8.0}
            z2={0.6}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={2.2}
            x2={2.2 + tExt}
            y1={upperRibbonWindow.yMin}
            y2={upperRibbonWindow.yMax}
            z1={-8.0}
            z2={-7.5}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={2.2}
            x2={2.2 + tExt}
            y1={upperRibbonWindow.yMin}
            y2={upperRibbonWindow.yMax}
            z1={0.1}
            z2={0.6}
            material={materials.upperBrickMat}
          />
          <WindowUnit
            position={[
              2.2 + tExt / 2,
              (upperRibbonWindow.yMin + upperRibbonWindow.yMax) / 2,
              (-7.5 + 0.1) / 2,
            ]}
            rotationY={Math.PI / 2}
            width={0.1 - -7.5}
            height={upperRibbonWindow.yMax - upperRibbonWindow.yMin}
            panes={5}
            glassColor="#223b54"
            glassOpacity={upperTransparent ? 0.25 : 0.78}
            metalness={0.45}
            roughness={0.1}
          />

          {/* --- Fachada Sur Planta Alta (z = +8.0, x = -9.6 .. +9.6): muro ciego sólido continuo --- */}
          <mesh
            position={[
              (horizontalWing.xMin + horizontalWing.xMax) / 2,
              (ufBot + ufTop) / 2,
              8.0 - tExt / 2,
            ]}
            geometry={upperSouthWallGeo}
            material={materials.upperBrickMat}
            castShadow
            receiveShadow
          />
          <BoxBounds
            x1={horizontalWing.xMin + tExt}
            x2={horizontalWing.xMax - tExt}
            y1={ufBot}
            y2={ufTop}
            z1={8.0 - tExt - 0.012}
            z2={8.0 - tExt}
            material={materials.upperInteriorMat}
          />

          {/* --- Fachada Este Planta Alta (x = +9.6, z = -8.0 .. +8.0) --- */}
          <BoxBounds
            x1={9.6 - tExt}
            x2={9.6}
            y1={ufBot}
            y2={upperRibbonWindow.yMin}
            z1={-8.0}
            z2={8.0 - tExt}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={9.6 - tExt}
            x2={9.6}
            y1={upperRibbonWindow.yMax}
            y2={ufTop}
            z1={-8.0}
            z2={8.0 - tExt}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={9.6 - tExt}
            x2={9.6}
            y1={upperRibbonWindow.yMin}
            y2={upperRibbonWindow.yMax}
            z1={-8.0}
            z2={-7.4}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={9.6 - tExt}
            x2={9.6}
            y1={upperRibbonWindow.yMin}
            y2={upperRibbonWindow.yMax}
            z1={7.4}
            z2={8.0 - tExt}
            material={materials.upperBrickMat}
          />
          <WindowUnit
            position={[
              9.6 - tExt / 2,
              (upperRibbonWindow.yMin + upperRibbonWindow.yMax) / 2,
              0,
            ]}
            rotationY={Math.PI / 2}
            width={14.8}
            height={upperRibbonWindow.yMax - upperRibbonWindow.yMin}
            panes={9}
            glassColor="#223b54"
            glassOpacity={upperTransparent ? 0.25 : 0.78}
            metalness={0.45}
            roughness={0.1}
          />

          {/* --- Muros ciegos extremos (Oeste x = -9.6 y Norte ala vertical z = -8.0) --- */}
          <BoxBounds
            x1={-9.6}
            x2={-9.6 + tExt}
            y1={ufBot}
            y2={ufTop}
            z1={0.6 + tExt}
            z2={8.0 - tExt}
            material={materials.upperBrickMat}
          />
          <BoxBounds
            x1={2.2 + tExt}
            x2={9.6 - tExt}
            y1={ufBot}
            y2={ufTop}
            z1={-8.0}
            z2={-8.0 + tExt}
            material={materials.upperBrickMat}
          />

          {/* --- Hastiales triangulares exactos (x = -9.6 y z = -8.0) --- */}
          <GableMesh
            axis="x"
            coord={-9.6 + tExt}
            spanStart={horizontalWing.zMin}
            spanEnd={horizontalWing.zMax}
            eaveY={ufTop}
            ridgeY={heights.ridgeY}
            overhang={BUILDING_CONFIG.roof.overhang}
            halfSpan={BUILDING_CONFIG.roof.halfSpan}
            thickness={tExt}
            material={materials.upperBrickMat}
          />
          <GableMesh
            axis="z"
            coord={-8.0}
            spanStart={verticalWing.xMin}
            spanEnd={verticalWing.xMax}
            eaveY={ufTop}
            ridgeY={heights.ridgeY}
            overhang={BUILDING_CONFIG.roof.overhang}
            halfSpan={BUILDING_CONFIG.roof.halfSpan}
            thickness={tExt}
            material={materials.upperBrickMat}
          />

          {/* --- Detalle exterior: Reflector LED negro bajo alero norte cerca de x = +1.0 --- */}
          <group position={[1.0, 5.95, 0.36]}>
            <mesh position={[0, 0.05, 0.14]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.04, 0.03, 0.26]} />
              <meshStandardMaterial color="#1a1c1f" roughness={0.6} metalness={0.5} />
            </mesh>
            <mesh position={[0, -0.01, -0.02]} rotation={[-0.45, 0, 0]} castShadow>
              <boxGeometry args={[0.24, 0.14, 0.05]} />
              <meshStandardMaterial color="#181a1d" roughness={0.5} metalness={0.6} />
            </mesh>
            <mesh position={[0, -0.02, -0.047]} rotation={[-0.45, 0, 0]}>
              <planeGeometry args={[0.2, 0.1]} />
              <meshStandardMaterial color="#d8e2ec" roughness={0.2} metalness={0.1} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}
