import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useSceneTextures } from '../../utils/useSceneTextures';

export interface PalmTreeProps {
  position: [number, number, number];
  height?: number;
  trunkRadius?: number;
  leanX?: number;
  leanZ?: number;
  variant?: 'feathery' | 'fan' | 'dry' | 'young';
  frondCount?: number;
  seed?: number;
}

/**
 * Construye una penca 3D sólida (sin alphaTest ni tarjetas planas):
 * raquis central ahusado + pares de foliolos 3D plegados en V a lo largo de la curva.
 */
function createSolidFeatherFrondGeometry(
  width: number,
  length: number,
  droop: number,
  pairs = 18
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number]
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    indices.push(vertOffset, vertOffset + 1, vertOffset + 2);
    vertOffset += 3;
  };

  const getSpinePoint = (t: number): [number, number, number] => {
    const z = t * length;
    const y = Math.sin(t * Math.PI * 0.72) * (length * 0.11) - Math.pow(t, 2.15) * droop;
    return [0, y, z];
  };

  // Raquis central sólido de sección triangular
  const spineSegs = 12;
  for (let i = 0; i < spineSegs; i++) {
    const t0 = i / spineSegs;
    const t1 = (i + 1) / spineSegs;
    const [x0, y0, z0] = getSpinePoint(t0);
    const [x1, y1, z1] = getSpinePoint(t1);
    const r0 = 0.024 * (1 - t0 * 0.72);
    const r1 = 0.024 * (1 - t1 * 0.72);

    const l0: [number, number, number] = [x0 - r0, y0, z0];
    const rgt0: [number, number, number] = [x0 + r0, y0, z0];
    const top0: [number, number, number] = [x0, y0 + r0 * 1.1, z0];

    const l1: [number, number, number] = [x1 - r1, y1, z1];
    const rgt1: [number, number, number] = [x1 + r1, y1, z1];
    const top1: [number, number, number] = [x1, y1 + r1 * 1.1, z1];

    pushTri(l0, top0, l1);
    pushTri(top0, top1, l1);
    pushTri(top0, rgt0, rgt1);
    pushTri(top0, rgt1, top1);
    pushTri(rgt0, l0, l1);
    pushTri(rgt0, l1, rgt1);
  }

  // Foliolos 3D plegados en V a ambos lados del raquis
  for (let i = 1; i <= pairs; i++) {
    const t = i / (pairs + 1);
    const [sx, sy, sz] = getSpinePoint(t);
    const envelope = Math.sin(Math.pow(t, 0.65) * Math.PI);
    const span = (width * 0.5) * (0.22 + 0.78 * envelope);
    const bladeHalfW = (length / pairs) * 0.44;
    const droopTip = span * 0.28 + t * 0.14;
    const sweepZ = span * 0.34;

    for (const dir of [-1, 1]) {
      const baseA: [number, number, number] = [sx, sy + 0.005, sz - bladeHalfW];
      const baseB: [number, number, number] = [sx, sy + 0.005, sz + bladeHalfW];
      const midPt: [number, number, number] = [
        sx + dir * span * 0.52,
        sy + span * 0.06,
        sz + sweepZ * 0.45,
      ];
      const tip: [number, number, number] = [
        sx + dir * span,
        sy - droopTip,
        sz + sweepZ,
      ];

      if (dir === 1) {
        pushTri(baseA, midPt, baseB);
        pushTri(baseB, midPt, tip);
        pushTri(baseA, tip, midPt);
      } else {
        pushTri(baseA, baseB, midPt);
        pushTri(baseB, tip, midPt);
        pushTri(baseA, midPt, tip);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Construye una hoja 3D plegada radialmente en abanico (sin alphaTest) */
function createSolidFanFrondGeometry(
  width: number,
  length: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number]
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    indices.push(vertOffset, vertOffset + 1, vertOffset + 2);
    vertOffset += 3;
  };

  // Peciolo sólido desde origen hasta el centro del abanico
  const petioleLen = length * 0.42;
  const pBaseL: [number, number, number] = [-0.018, 0, 0];
  const pBaseR: [number, number, number] = [0.018, 0, 0];
  const pTip: [number, number, number] = [0, 0.06, petioleLen];
  pushTri(pBaseL, pTip, pBaseR);

  // 10 pliegues radiales en abanico
  const folds = 10;
  const fanSpan = Math.PI * 0.85;
  for (let i = 0; i < folds; i++) {
    const t0 = i / folds - 0.5;
    const t1 = (i + 1) / folds - 0.5;
    const tm = (t0 + t1) * 0.5;

    const a0 = t0 * fanSpan;
    const a1 = t1 * fanSpan;
    const am = tm * fanSpan;

    const r0 = width * 0.55 * (1 - Math.abs(t0) * 0.28);
    const r1 = width * 0.55 * (1 - Math.abs(t1) * 0.28);
    const rm = width * 0.60 * (1 - Math.abs(tm) * 0.25);

    const v0: [number, number, number] = [
      Math.sin(a0) * r0,
      0.02 - Math.abs(t0) * 0.14,
      petioleLen + Math.cos(a0) * r0,
    ];
    const v1: [number, number, number] = [
      Math.sin(a1) * r1,
      0.02 - Math.abs(t1) * 0.14,
      petioleLen + Math.cos(a1) * r1,
    ];
    const vm: [number, number, number] = [
      Math.sin(am) * rm,
      0.08 - Math.abs(tm) * 0.12,
      petioleLen + Math.cos(am) * rm,
    ];

    pushTri(pTip, v0, vm);
    pushTri(pTip, vm, v1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

let sharedFeatherGeo: THREE.BufferGeometry | null = null;
let sharedFanGeo: THREE.BufferGeometry | null = null;
let sharedDryGeo: THREE.BufferGeometry | null = null;
let sharedYoungGeo: THREE.BufferGeometry | null = null;

function getFrondGeometry(variant: PalmTreeProps['variant']) {
  if (variant === 'fan') {
    if (!sharedFanGeo) sharedFanGeo = createSolidFanFrondGeometry(1.45, 1.75);
    return sharedFanGeo;
  }
  if (variant === 'dry') {
    if (!sharedDryGeo) sharedDryGeo = createSolidFeatherFrondGeometry(0.95, 1.55, 1.05, 14);
    return sharedDryGeo;
  }
  if (variant === 'young') {
    if (!sharedYoungGeo) sharedYoungGeo = createSolidFeatherFrondGeometry(0.75, 1.05, 0.28, 12);
    return sharedYoungGeo;
  }
  if (!sharedFeatherGeo) sharedFeatherGeo = createSolidFeatherFrondGeometry(1.45, 2.55, 0.72, 18);
  return sharedFeatherGeo;
}

/**
 * Palmera orgánica con tronco curvo anillado (TubeGeometry) y pencas 3D sólidas
 * instanciadas mediante InstancedMesh en 3 coronas escalonadas (cero alphaTest).
 */
export function PalmTree({
  position,
  height = 8.0,
  trunkRadius = 0.18,
  leanX = 0,
  leanZ = 0,
  variant = 'feathery',
  frondCount = 15,
  seed = 1,
}: PalmTreeProps) {
  const textures = useSceneTextures();
  const instRef = useRef<THREE.InstancedMesh | null>(null);

  const { trunkGeo, crownPos, frondTransforms, frondColors } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanX * 0.22, height * 0.34, leanZ * 0.22),
      new THREE.Vector3(leanX * 0.62, height * 0.7, leanZ * 0.62),
      new THREE.Vector3(leanX, height, leanZ),
    ]);

    const tGeo = new THREE.TubeGeometry(curve, 14, trunkRadius, 8, false);
    const pos = tGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const t = Math.max(0, Math.min(1, v.y / height));
      const center = curve.getPoint(t);
      const taper = 1 - t * 0.42;
      v.sub(center).multiplyScalar(taper).add(center);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    tGeo.computeVertexNormals();

    const cPos: [number, number, number] = [leanX, height, leanZ];

    const dummy = new THREE.Object3D();
    const matrices: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];

    for (let i = 0; i < frondCount; i++) {
      const tier = i % 3; // 0: corona superior, 1: media, 2: baja
      const yaw =
        ((i + seed * 0.43) / frondCount) * Math.PI * 2 + tier * 0.42;
      const pitch =
        variant === 'dry'
          ? 0.48 + tier * 0.28 + ((i * 7) % 5) * 0.06
          : variant === 'young'
            ? -0.35 + tier * 0.22
            : -0.40 + tier * 0.26;
      const yOffset = (2 - tier) * (variant === 'young' ? 0.05 : 0.14);
      const scale =
        variant === 'young'
          ? 0.92 + (i % 3) * 0.08
          : 0.88 + (i % 3) * 0.1;

      dummy.position.set(0, yOffset, 0);
      dummy.rotation.set(pitch, yaw, (i % 2 === 0 ? 1 : -1) * 0.07, 'YXZ');
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());

      if (variant === 'dry') {
        const dryShades = ['#8d7552', '#7a6344', '#695742'];
        colors.push(new THREE.Color(dryShades[tier]));
      } else {
        const greenShades = ['#6da044', '#568534', '#436928'];
        colors.push(new THREE.Color(greenShades[tier]));
      }
    }

    return {
      trunkGeo: tGeo,
      crownPos: cPos,
      frondTransforms: matrices,
      frondColors: colors,
    };
  }, [height, trunkRadius, leanX, leanZ, variant, frondCount, seed]);

  useEffect(() => {
    return () => {
      trunkGeo.dispose();
    };
  }, [trunkGeo]);

  useEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    frondTransforms.forEach((mat, i) => {
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, frondColors[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [frondTransforms, frondColors]);

  const frondGeo = getFrondGeometry(variant);

  return (
    <group position={position}>
      {/* Tronco orgánico anillado */}
      <mesh geometry={trunkGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.palmTrunk.map}
          bumpMap={textures.palmTrunk.bumpMap}
          bumpScale={0.03}
          roughness={0.92}
        />
      </mesh>

      {/* Capitel / corona limpia donde nacen todas las pencas */}
      <group position={crownPos}>
        <mesh castShadow>
          <cylinderGeometry args={[trunkRadius * 0.65, trunkRadius * 0.85, trunkRadius * 1.4, 10]} />
          <meshStandardMaterial
            color={variant === 'dry' ? '#5c4732' : '#4a5d2e'}
            roughness={0.88}
          />
        </mesh>
        <mesh position={[0, trunkRadius * 0.7, 0]} castShadow>
          <sphereGeometry args={[trunkRadius * 0.75, 10, 8]} />
          <meshStandardMaterial
            color={variant === 'dry' ? '#5c4732' : '#536835'}
            roughness={0.88}
          />
        </mesh>

        {/* Pencas 3D sólidas instanciadas */}
        <instancedMesh
          ref={instRef}
          args={[frondGeo, undefined, frondCount]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            side={THREE.DoubleSide}
            roughness={0.72}
            metalness={0.02}
          />
        </instancedMesh>
      </group>
    </group>
  );
}
