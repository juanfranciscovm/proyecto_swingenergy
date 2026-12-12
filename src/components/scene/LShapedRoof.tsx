import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent } from '@react-three/fiber';
import {
  BUILDING_CONFIG,
  computeRoofSlopes,
  RoofSlopeSpec,
  SlopeId,
} from '../../config/buildingConfig';
import { useSceneTextures } from '../../utils/useSceneTextures';

export type LayerVisibility = 'visible' | 'translucent' | 'hidden';

interface LShapedRoofProps {
  visibility: LayerVisibility;
  opacity: number;
  selectedSlope: SlopeId | null;
  hoveredSlope: SlopeId | null;
  onSelectSlope: (slope: RoofSlopeSpec) => void;
  onHoverSlope: (id: SlopeId | null) => void;
}

/**
 * Construye una geometría de vertiente con grosor real (cara superior, cara inferior y bordes)
 * a partir de 4 vértices coplanares exactos, con UVs proyectadas en metros.
 */
function buildSlopeGeometries(slope: RoofSlopeSpec, thickness: number) {
  const [p0, p1, p2, p3] = slope.corners.map((c) => new THREE.Vector3(c.x, c.y, c.z));

  const edgeA = new THREE.Vector3().subVectors(p1, p0);
  const edgeB = new THREE.Vector3().subVectors(p3, p0);
  const normal = new THREE.Vector3().crossVectors(edgeA, edgeB).normalize();
  if (normal.y < 0) normal.negate();

  const offset = new THREE.Vector3(0, -thickness, 0);
  const b0 = p0.clone().add(offset);
  const b1 = p1.clone().add(offset);
  const b2 = p2.clone().add(offset);
  const b3 = p3.clone().add(offset);

  const uAxis = edgeA.clone().normalize();
  const vAxis = new THREE.Vector3().crossVectors(normal, uAxis).normalize();
  const projectUV = (v: THREE.Vector3): [number, number] => [
    v.dot(uAxis) * 0.14,
    v.dot(vAxis) * 0.18,
  ];

  const topGeo = new THREE.BufferGeometry();
  const topPositions = new Float32Array([
    p0.x, p0.y, p0.z,
    p1.x, p1.y, p1.z,
    p2.x, p2.y, p2.z,
    p0.x, p0.y, p0.z,
    p2.x, p2.y, p2.z,
    p3.x, p3.y, p3.z,
  ]);
  const uv0 = projectUV(p0);
  const uv1 = projectUV(p1);
  const uv2 = projectUV(p2);
  const uv3 = projectUV(p3);
  const topUvs = new Float32Array([
    uv0[0], uv0[1],
    uv1[0], uv1[1],
    uv2[0], uv2[1],
    uv0[0], uv0[1],
    uv2[0], uv2[1],
    uv3[0], uv3[1],
  ]);
  topGeo.setAttribute('position', new THREE.BufferAttribute(topPositions, 3));
  topGeo.setAttribute('uv', new THREE.BufferAttribute(topUvs, 2));
  topGeo.computeVertexNormals();

  const bottomGeo = new THREE.BufferGeometry();
  const botPositions = new Float32Array([
    b0.x, b0.y, b0.z,
    b2.x, b2.y, b2.z,
    b1.x, b1.y, b1.z,
    b0.x, b0.y, b0.z,
    b3.x, b3.y, b3.z,
    b2.x, b2.y, b2.z,
  ]);
  bottomGeo.setAttribute('position', new THREE.BufferAttribute(botPositions, 3));
  bottomGeo.setAttribute('uv', new THREE.BufferAttribute(topUvs, 2));
  bottomGeo.computeVertexNormals();

  const sideGeo = new THREE.BufferGeometry();
  const sideVerts: number[] = [];
  const pushQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    sideVerts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    sideVerts.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
  };
  pushQuad(p0, b0, b1, p1);
  pushQuad(p1, b1, b2, p2);
  pushQuad(p2, b2, b3, p3);
  pushQuad(p3, b3, b0, p0);

  sideGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sideVerts), 3));
  sideGeo.computeVertexNormals();

  return { topGeo, bottomGeo, sideGeo };
}

/** Calcula matrices de caballetes semicirculares a lo largo de segmentos de cumbrera y limatesa */
function computeRidgeTileMatrices(): THREE.Matrix4[] {
  const { horizontalWing, verticalWing, heights, roof } = BUILDING_CONFIG;
  const ov = roof.overhang;
  const xWest = horizontalWing.xMin - ov;
  const xEast = horizontalWing.xMax + ov;
  const zSouth = horizontalWing.zMax + ov;
  const zNorthVert = verticalWing.zMin - ov;
  const rx = roof.ridgeX;
  const rz = roof.ridgeZ;
  const ey = heights.eaveY + 0.03;
  const ry = heights.ridgeY + 0.03;

  const segments: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(xWest, ry, rz), new THREE.Vector3(rx, ry, rz)], // Cumbrera horizontal
    [new THREE.Vector3(rx, ry, zNorthVert), new THREE.Vector3(rx, ry, rz)], // Cumbrera vertical
    [new THREE.Vector3(xEast, ey, zSouth), new THREE.Vector3(rx, ry, rz)], // Limatesa SE
  ];

  const matrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const step = 0.34;

  segments.forEach(([start, end]) => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const count = Math.max(2, Math.floor(len / step));
    const unit = dir.clone().normalize();
    const qAlign = new THREE.Quaternion().setFromUnitVectors(up, unit);

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      dummy.position.lerpVectors(start, end, t);
      dummy.quaternion.copy(qAlign);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }
  });

  return matrices;
}

/** Calcula matrices de canecillos/vigas discretas bajo el alero */
function computeRafterMatrices(): THREE.Matrix4[] {
  const { horizontalWing, verticalWing, heights, roof } = BUILDING_CONFIG;
  const ov = roof.overhang;
  const y = heights.eaveY - heights.roofThickness - 0.035;
  const matrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  // Alero norte horizontal (z = horizontalWing.zMin - 0.25)
  for (let x = horizontalWing.xMin + 0.4; x <= verticalWing.xMin - 0.4; x += 0.85) {
    dummy.position.set(x, y, horizontalWing.zMin - ov * 0.48);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
  }
  // Alero sur horizontal (z = horizontalWing.zMax + 0.25)
  for (let x = horizontalWing.xMin + 0.4; x <= horizontalWing.xMax - 0.4; x += 0.85) {
    dummy.position.set(x, y, horizontalWing.zMax + ov * 0.48);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
  }
  // Alero este vertical (x = verticalWing.xMax + 0.25)
  for (let z = verticalWing.zMin + 0.4; z <= verticalWing.zMax - 0.4; z += 0.85) {
    dummy.position.set(verticalWing.xMax + ov * 0.48, y, z);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
  }
  // Alero oeste vertical (x = verticalWing.xMin - 0.25)
  for (let z = verticalWing.zMin + 0.4; z <= horizontalWing.zMin - 0.4; z += 0.85) {
    dummy.position.set(verticalWing.xMin - ov * 0.48, y, z);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
  }

  return matrices;
}

export function LShapedRoof({
  visibility,
  opacity,
  selectedSlope,
  hoveredSlope,
  onSelectSlope,
  onHoverSlope,
}: LShapedRoofProps) {
  const textures = useSceneTextures();
  const slopes = useMemo(() => computeRoofSlopes(), []);
  const ridgeInstRef = useRef<THREE.InstancedMesh | null>(null);
  const rafterInstRef = useRef<THREE.InstancedMesh | null>(null);

  const slopeGeos = useMemo(
    () =>
      slopes.map((s) => ({
        spec: s,
        ...buildSlopeGeometries(s, BUILDING_CONFIG.heights.roofThickness),
      })),
    [slopes]
  );

  const ridgeMatrices = useMemo(() => computeRidgeTileMatrices(), []);
  const rafterMatrices = useMemo(() => computeRafterMatrices(), []);

  const ridgeTileGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.115, 0.128, 0.36, 10, 1, false);
    return g;
  }, []);

  const rafterGeo = useMemo(() => new THREE.BoxGeometry(0.08, 0.09, 0.48), []);

  useEffect(() => {
    return () => {
      slopeGeos.forEach(({ topGeo, bottomGeo, sideGeo }) => {
        topGeo.dispose();
        bottomGeo.dispose();
        sideGeo.dispose();
      });
      ridgeTileGeo.dispose();
      rafterGeo.dispose();
    };
  }, [slopeGeos, ridgeTileGeo, rafterGeo]);

  useEffect(() => {
    if (ridgeInstRef.current) {
      ridgeMatrices.forEach((m, i) => ridgeInstRef.current!.setMatrixAt(i, m));
      ridgeInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (rafterInstRef.current) {
      rafterMatrices.forEach((m, i) => rafterInstRef.current!.setMatrixAt(i, m));
      rafterInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [ridgeMatrices, rafterMatrices, visibility]);

  if (visibility === 'hidden') return null;

  const effectiveOpacity = visibility === 'translucent' ? Math.min(opacity, 0.45) : opacity;
  const isTransparent = effectiveOpacity < 0.99;

  return (
    <group name="l-shaped-roof">
      {slopeGeos.map(({ spec, topGeo, bottomGeo, sideGeo }) => {
        const isSelected = selectedSlope === spec.id;
        const isHovered = hoveredSlope === spec.id;
        const emissive = isSelected ? '#f59e0b' : isHovered ? '#fbbf24' : '#000000';
        const emissiveIntensity = isSelected ? 0.28 : isHovered ? 0.16 : 0;

        const handleClick = (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onSelectSlope(spec);
        };
        const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHoverSlope(spec.id);
        };
        const handlePointerOut = () => {
          document.body.style.cursor = 'auto';
          onHoverSlope(null);
        };

        return (
          <group key={spec.id} name={spec.id}>
            {/* Cara superior: teja criolla terracota */}
            <mesh
              geometry={topGeo}
              castShadow
              receiveShadow
              onClick={handleClick}
              onPointerOver={handlePointerOver}
              onPointerOut={handlePointerOut}
            >
              <meshStandardMaterial
                map={textures.roofTile.map}
                bumpMap={textures.roofTile.bumpMap}
                bumpScale={0.04}
                roughness={0.78}
                metalness={0.05}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
                transparent={isTransparent}
                opacity={effectiveOpacity}
                depthWrite={!isTransparent}
              />
            </mesh>

            {/* Cara inferior: sofito madera machihembrada marrón oscuro */}
            <mesh geometry={bottomGeo} receiveShadow>
              <meshStandardMaterial
                map={textures.woodSoffit.map}
                bumpMap={textures.woodSoffit.bumpMap}
                bumpScale={0.02}
                roughness={0.85}
                transparent={isTransparent}
                opacity={effectiveOpacity}
                depthWrite={!isTransparent}
              />
            </mesh>

            {/* Cantos / cenefa */}
            <mesh geometry={sideGeo} castShadow>
              <meshStandardMaterial
                color="#4d2c19"
                roughness={0.85}
                transparent={isTransparent}
                opacity={effectiveOpacity}
                depthWrite={!isTransparent}
              />
            </mesh>
          </group>
        );
      })}

      {/* Caballetes semicirculares de teja instanciados en cumbreras y limatesa */}
      <instancedMesh
        ref={ridgeInstRef}
        args={[ridgeTileGeo, undefined, ridgeMatrices.length]}
        castShadow
      >
        <meshStandardMaterial
          color="#a84925"
          roughness={0.75}
          transparent={isTransparent}
          opacity={effectiveOpacity}
          depthWrite={!isTransparent}
        />
      </instancedMesh>

      {/* Canecillos / vigas discretas bajo el alero marrón oscuro */}
      <instancedMesh
        ref={rafterInstRef}
        args={[rafterGeo, undefined, rafterMatrices.length]}
        castShadow
      >
        <meshStandardMaterial
          color="#3d2213"
          roughness={0.85}
          transparent={isTransparent}
          opacity={effectiveOpacity}
          depthWrite={!isTransparent}
        />
      </instancedMesh>
    </group>
  );
}
