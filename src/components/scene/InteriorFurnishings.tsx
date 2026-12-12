import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BUILDING_CONFIG } from '../../config/buildingConfig';

interface InteriorFurnishingsProps {
  waitingLightsOn: boolean;
  clinicLightsOn: boolean;
}

/** Textura radial suave para sombras de contacto estáticas (sin costo por frame) */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crea forma ovalada/gota para la base o almohada */
function createOvalShape(rx: number, rz: number, taperFront = 1.0): THREE.Shape {
  const shape = new THREE.Shape();
  const pts = 32;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    const widthScale = sinA < 0 ? 1 - (1 - taperFront) * (-sinA) : 1;
    const x = cosA * rx * widthScale;
    const y = sinA * rz;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function CeilingLedPanel({
  position,
  isOn,
}: {
  position: [number, number, number];
  isOn: boolean;
}) {
  return (
    <group position={position}>
      {/* Marco fino de aluminio */}
      <mesh>
        <boxGeometry args={[1.18, 0.028, 0.58]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.55} />
      </mesh>
      {/* Difusor LED empotrado */}
      <mesh position={[0, -0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.11, 0.51]} />
        <meshStandardMaterial
          color={isOn ? '#fffef7' : '#cbd5e1'}
          emissive={isOn ? '#fff6d6' : '#000000'}
          emissiveIntensity={isOn ? 1.85 : 0}
          roughness={0.28}
        />
      </mesh>
    </group>
  );
}

/** Silla individual de sala de espera con perfil ergonómico biselado y apoyabrazos finos */
function WaitingRoomChair({
  position,
  geometries,
  materials,
  shadowTex,
}: {
  position: [number, number, number];
  geometries: {
    seat: THREE.BufferGeometry;
    back: THREE.BufferGeometry;
    arm: THREE.BufferGeometry;
  };
  materials: {
    upholstery: THREE.Material;
    frame: THREE.Material;
    rubber: THREE.Material;
  };
  shadowTex: THREE.Texture;
}) {
  return (
    <group position={position}>
      {/* Sombra de contacto estática */}
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.72, 0.72]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* Patas metálicas estilizadas con topes de goma */}
      {[
        [-0.21, -0.19],
        [0.21, -0.19],
        [-0.21, 0.19],
        [0.21, 0.19],
      ].map(([lx, lz], idx) => (
        <group key={idx} position={[lx, 0, lz]}>
          <mesh position={[0, 0.22, 0]} material={materials.frame} castShadow>
            <cylinderGeometry args={[0.014, 0.012, 0.43, 10]} />
          </mesh>
          <mesh position={[0, 0.01, 0]} material={materials.rubber}>
            <cylinderGeometry args={[0.017, 0.019, 0.02, 10]} />
          </mesh>
        </group>
      ))}

      {/* Travesaño inferior */}
      <mesh position={[0, 0.41, 0]} material={materials.frame}>
        <boxGeometry args={[0.42, 0.022, 0.36]} />
      </mesh>

      {/* Asiento ergonómico biselado */}
      <mesh
        position={[0, 0.45, 0.02]}
        geometry={geometries.seat}
        material={materials.upholstery}
        castShadow
        receiveShadow
      />

      {/* Respaldo ergonómico curvo (hacia -Z / Norte) */}
      <mesh
        position={[0, 0.72, -0.19]}
        rotation={[-0.12, 0, 0]}
        geometry={geometries.back}
        material={materials.upholstery}
        castShadow
        receiveShadow
      />

      {/* Apoyabrazos finos */}
      {[-0.245, 0.245].map((ax, i) => (
        <group key={i} position={[ax, 0.56, 0.01]}>
          <mesh position={[0, -0.07, -0.06]} material={materials.frame}>
            <cylinderGeometry args={[0.011, 0.011, 0.14, 8]} />
          </mesh>
          <mesh
            geometry={geometries.arm}
            material={materials.rubber}
            castShadow
          />
        </group>
      ))}
    </group>
  );
}

/** Crea slab trapezoidal biselado y centrado en (0, 0, 0): y=+hl -> -Z (pBack), y=-hl -> +Z (pFront) */
function buildTaperedSlab(
  backWidth: number,
  frontWidth: number,
  length: number,
  thickness: number,
  radius = 0.055,
  bevel = 0.012
): THREE.ExtrudeGeometry {
  const bw = Math.max(backWidth / 2 - bevel, 0.01);
  const fw = Math.max(frontWidth / 2 - bevel, 0.01);
  const hl = Math.max(length / 2 - bevel, 0.01);
  const r = Math.min(radius, bw * 0.5, fw * 0.5, hl * 0.5);
  const depth = Math.max(thickness - bevel * 2, 0.004);

  const s = new THREE.Shape();
  s.moveTo(-bw + r, hl);
  s.quadraticCurveTo(-bw, hl, -bw, hl - r);
  s.lineTo(-fw, -hl + r);
  s.quadraticCurveTo(-fw, -hl, -fw + r, -hl);
  s.lineTo(fw - r, -hl);
  s.quadraticCurveTo(fw, -hl, fw, -hl + r);
  s.lineTo(bw, hl - r);
  s.quadraticCurveTo(bw, hl, bw - r, hl);
  s.closePath();

  const geom = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 12,
  });

  geom.rotateX(-Math.PI / 2);
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

function computeSectionTransform(pBack: THREE.Vector3, pFront: THREE.Vector3) {
  const midpoint = pBack.clone().add(pFront).multiplyScalar(0.5);
  const length = pBack.distanceTo(pFront);
  const tangent = pFront.clone().sub(pBack).normalize();
  const worldX = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3().crossVectors(worldX, tangent).normalize();
  if (up.y < 0) up.negate();
  const right = new THREE.Vector3().crossVectors(up, tangent).normalize();
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(right, up, tangent)
  );
  return { midpoint, length, quaternion, up, tangent };
}

/** Segmento cilíndrico punto a punto (sin ángulos Euler a ojo) */
function ArmSegment({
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
    <mesh
      position={midpoint}
      quaternion={quaternion}
      material={material}
      castShadow
    >
      <cylinderGeometry args={[radius, radius, length, 20]} />
    </mesh>
  );
}

/**
 * Silla odontológica plateada con almohada/cabezal naranja.
 * Jerarquía padre-hijo estricta: cada tramo nace exactamente del extremo anterior,
 * rematado en rótulas cromadas. CERO postes sueltos o cortados en el aire.
 */
function DentalChair({
  position,
  shadowTex,
}: {
  position: [number, number, number];
  shadowTex: THREE.Texture;
}) {
  // Cadena ergonómica continua del sillón en x = 0 (cabezal hacia +Z -> S = 1)
  const chairBody = useMemo(() => {
    const S = 1;
    const DEG = Math.PI / 180;
    const pedestalTopY = 0.48;
    const hipY = pedestalTopY + 0.01;
    const zOffset = 0.0775; // centra el asiento sobre el eje Z del pedestal (-0.02)

    const J_hip = new THREE.Vector3(0, hipY, 0.14 * S + zOffset);
    const J_shoulder = new THREE.Vector3(
      0,
      hipY + 0.66 * Math.sin(34 * DEG),
      (0.14 + 0.66 * Math.cos(34 * DEG)) * S + zOffset
    );
    const J_knee = new THREE.Vector3(
      0,
      hipY + 0.48 * Math.sin(8 * DEG),
      (0.14 - 0.48 * Math.cos(8 * DEG)) * S + zOffset
    );
    const J_foot = new THREE.Vector3(
      0,
      J_knee.y - 0.45 * Math.sin(32 * DEG),
      J_knee.z - 0.45 * Math.cos(32 * DEG) * S
    );

    const backrest = computeSectionTransform(J_shoulder, J_hip);
    const seat = computeSectionTransform(J_hip, J_knee);
    const legrest = computeSectionTransform(J_knee, J_foot);

    const dirHead = backrest.tangent.clone().negate();
    const J_head = J_shoulder
      .clone()
      .addScaledVector(dirHead, 0.12)
      .addScaledVector(backrest.up, 0.02);
    const pillowPos = J_head.clone().addScaledVector(dirHead, 0.05);

    const seatMid = J_hip.clone().add(J_knee).multiplyScalar(0.5);

    return {
      S,
      J_hip,
      J_shoulder,
      J_knee,
      J_foot,
      J_head,
      pillowPos,
      seatMid,
      backrest,
      seat,
      legrest,
    };
  }, []);

  const { geos, mats } = useMemo(() => {
    // 1. Base moldeada en gota/óvalo biselada + junta goma
    const baseShape = createOvalShape(0.29, 0.49, 0.88);
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.015,
      bevelSegments: 5,
    });
    baseGeo.rotateX(-Math.PI / 2);
    baseGeo.translate(0, 0.016, 0);

    const gasketShape = createOvalShape(0.298, 0.498, 0.88);
    const gasketGeo = new THREE.ExtrudeGeometry(gasketShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.004,
      bevelSegments: 3,
    });
    gasketGeo.rotateX(-Math.PI / 2);

    // 2. Tres secciones continuas del sillón (carcasa rígida + cojín tapizado)
    const backShellGeo = buildTaperedSlab(
      0.348,
      0.508,
      chairBody.backrest.length - 0.01,
      0.024,
      0.055,
      0.008
    );
    const backCushionGeo = buildTaperedSlab(
      0.36,
      0.52,
      chairBody.backrest.length + 0.01,
      0.05,
      0.055,
      0.016
    );

    const seatShellGeo = buildTaperedSlab(
      0.508,
      0.488,
      chairBody.seat.length - 0.01,
      0.024,
      0.055,
      0.008
    );
    const seatCushionGeo = buildTaperedSlab(
      0.52,
      0.5,
      chairBody.seat.length + 0.01,
      0.05,
      0.055,
      0.016
    );

    const legShellGeo = buildTaperedSlab(
      0.488,
      0.388,
      chairBody.legrest.length - 0.01,
      0.024,
      0.055,
      0.008
    );
    const legCushionGeo = buildTaperedSlab(
      0.5,
      0.4,
      chairBody.legrest.length + 0.01,
      0.05,
      0.055,
      0.016
    );

    // 3. Almohada / cabezal naranja contorneada
    const headrestGeo = buildTaperedSlab(0.22, 0.24, 0.145, 0.068, 0.045, 0.022);

    // 4. Apoyabrazos simétricos (tubos curvos + almohadilla nivelada)
    const armX = 0.295;
    const { seatMid, S } = chairBody;
    const armLeftTubeGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.21, seatMid.y - 0.02, seatMid.z),
        new THREE.Vector3(-armX, seatMid.y - 0.01, seatMid.z + 0.04 * S),
        new THREE.Vector3(-armX, seatMid.y + 0.17, seatMid.z),
      ]),
      18,
      0.014,
      10,
      false
    );
    const armRightTubeGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.21, seatMid.y - 0.02, seatMid.z),
        new THREE.Vector3(armX, seatMid.y - 0.01, seatMid.z + 0.04 * S),
        new THREE.Vector3(armX, seatMid.y + 0.17, seatMid.z),
      ]),
      18,
      0.014,
      10,
      false
    );
    const armPadGeo = buildTaperedSlab(0.072, 0.072, 0.34, 0.032, 0.022, 0.01);

    // 5. Unidad lateral (escupidera) + tazón LatheGeometry + grifo
    const cuspidorBoxGeo = new RoundedBoxGeometry(0.24, 0.54, 0.34, 5, 0.045);
    const bowlProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.06, 0.01),
      new THREE.Vector2(0.12, 0.045),
      new THREE.Vector2(0.135, 0.085),
      new THREE.Vector2(0.118, 0.085),
      new THREE.Vector2(0.095, 0.048),
      new THREE.Vector2(0.025, 0.015),
      new THREE.Vector2(0.0, 0.015),
    ];
    const bowlGeo = new THREE.LatheGeometry(bowlProfile, 24);
    const faucetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.11),
      new THREE.Vector3(0, 0.11, -0.11),
      new THREE.Vector3(0, 0.14, -0.05),
      new THREE.Vector3(0, 0.09, -0.02),
    ]);
    const faucetGeo = new THREE.TubeGeometry(faucetCurve, 14, 0.008, 8, false);

    // 6. Bandeja porta-instrumentos + mangueras colgantes
    const trayGeo = new RoundedBoxGeometry(0.42, 0.028, 0.28, 4, 0.012);
    const hoseCurves = [-0.11, -0.035, 0.04, 0.115].map((hx) =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(hx, -0.01, 0.13),
        new THREE.Vector3(hx, -0.18, 0.18),
        new THREE.Vector3(hx * 0.7, -0.28, 0.10),
        new THREE.Vector3(hx * 0.4, -0.15, 0.02),
      ])
    );
    const hoseGeos = hoseCurves.map(
      (c) => new THREE.TubeGeometry(c, 16, 0.0065, 6, false)
    );

    // 7. Horquilla en U invertida, cabezal estilizado delgado y asas laterales
    const yokeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.165, -0.16, 0),
      new THREE.Vector3(-0.165, -0.05, 0),
      new THREE.Vector3(-0.11, 0.0, 0),
      new THREE.Vector3(0, 0.015, 0),
      new THREE.Vector3(0.11, 0.0, 0),
      new THREE.Vector3(0.165, -0.05, 0),
      new THREE.Vector3(0.165, -0.16, 0),
    ]);
    const lampYokeGeo = new THREE.TubeGeometry(yokeCurve, 24, 0.011, 10, false);
    const lampShellGeo = new RoundedBoxGeometry(0.28, 0.17, 0.075, 4, 0.026);
    const lampHandleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.052, 0.01),
      new THREE.Vector3(0.024, 0.032, 0.032),
      new THREE.Vector3(0.024, -0.032, 0.032),
      new THREE.Vector3(0, -0.052, 0.01),
    ]);
    const lampHandleGeo = new THREE.TubeGeometry(
      lampHandleCurve,
      14,
      0.006,
      8,
      false
    );

    // 8. Pedal de pie + cable curvo al suelo
    const pedalShape = createOvalShape(0.09, 0.11, 0.92);
    const pedalGeo = new THREE.ExtrudeGeometry(pedalShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 4,
    });
    pedalGeo.rotateX(-Math.PI / 2);

    const pedalCableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.012, 0.46),
      new THREE.Vector3(0.06, 0.008, 0.58),
      new THREE.Vector3(0.02, 0.008, 0.70),
    ]);
    const pedalCableGeo = new THREE.TubeGeometry(
      pedalCableCurve,
      14,
      0.007,
      6,
      false
    );

    // Materiales calibrados
    const silverMat = new THREE.MeshStandardMaterial({
      color: '#d5dbe1',
      metalness: 0.68,
      roughness: 0.25,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#e8edf2',
      metalness: 0.9,
      roughness: 0.12,
    });
    const vinylMat = new THREE.MeshStandardMaterial({
      color: '#cfd6de',
      metalness: 0.12,
      roughness: 0.36,
    });
    const pipingMat = new THREE.MeshStandardMaterial({
      color: '#98a2ae',
      metalness: 0.15,
      roughness: 0.45,
    });
    const orangeMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      metalness: 0.04,
      roughness: 0.42,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: '#2f353d',
      metalness: 0.05,
      roughness: 0.85,
    });
    const bowlMat = new THREE.MeshPhysicalMaterial({
      color: '#f1f5f9',
      roughness: 0.15,
      metalness: 0.05,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
    });
    const lampLensMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#f8fafc',
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });

    return {
      geos: {
        baseGeo,
        gasketGeo,
        seatShellGeo,
        seatCushionGeo,
        legShellGeo,
        legCushionGeo,
        backShellGeo,
        backCushionGeo,
        headrestGeo,
        armLeftTubeGeo,
        armRightTubeGeo,
        armPadGeo,
        cuspidorBoxGeo,
        bowlGeo,
        faucetGeo,
        trayGeo,
        hoseGeos,
        lampYokeGeo,
        lampShellGeo,
        lampHandleGeo,
        pedalGeo,
        pedalCableGeo,
      },
      mats: {
        silverMat,
        chromeMat,
        vinylMat,
        pipingMat,
        orangeMat,
        rubberMat,
        bowlMat,
        lampLensMat,
      },
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => {
        if (Array.isArray(g)) g.forEach((item) => item.dispose());
        else g.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [geos, mats]);

  // Puntos y orientación exacta del brazo y cabezal de lámpara en espacio local de la silla
  const lampRig = useMemo(() => {
    // Tope exacto del mástil vertical: chasis [0,0.48,-0.02] + unidad [-0.45,0.04,-0.10] + mástil [0,0.33,-0.10] + tubo 1.00
    const P0 = new THREE.Vector3(-0.45, 1.85, -0.22);
    const P1 = new THREE.Vector3(-0.225, 2.1, 0.03);
    const P2 = new THREE.Vector3(0, 2.01, 0.28);
    const P_yokeTop = new THREE.Vector3(0, 1.92, 0.28);
    const P_head = new THREE.Vector3(0, 1.76, 0.28);
    const target = new THREE.Vector3(0, 0.56, 0.08);
    const dirToTarget = target.clone().sub(P_head).normalize();
    const headQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      dirToTarget
    );
    return { P0, P1, P2, P_yokeTop, P_head, headQuat };
  }, []);

  return (
    <group position={position} name="dental-chair">
      {/* Sombra de contacto estática bajo la base */}
      <mesh position={[0, 0.003, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.05, 1.35]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* 1. Base moldeada plateada + junta de goma */}
      <mesh
        position={[0, 0, 0.04]}
        geometry={geos.gasketGeo}
        material={mats.rubberMat}
        receiveShadow
      />
      <mesh
        position={[0, 0, 0.04]}
        geometry={geos.baseGeo}
        material={mats.silverMat}
        castShadow
        receiveShadow
      />

      {/* 2. Pedestal pantográfico esculpido (nace del centro de la base) */}
      <group position={[0, 0.06, 0.05]}>
        {/* Rótula inferior */}
        <mesh rotation={[0, 0, Math.PI / 2]} material={mats.chromeMat}>
          <cylinderGeometry args={[0.045, 0.045, 0.16, 14]} />
        </mesh>
        {/* Columna pantográfica inclinada */}
        <group rotation={[-0.22, 0, 0]}>
          <mesh position={[0, 0.21, 0]} material={mats.silverMat} castShadow>
            <cylinderGeometry args={[0.085, 0.11, 0.42, 16]} />
          </mesh>
          {/* Tapas laterales redondeadas */}
          {[-0.085, 0.085].map((tx, i) => (
            <mesh
              key={i}
              position={[tx, 0.21, 0]}
              rotation={[0, 0, Math.PI / 2]}
              material={mats.chromeMat}
            >
              <cylinderGeometry args={[0.042, 0.042, 0.02, 12]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 3. Sillón ergonómico punto a punto: Respaldo -> Asiento -> Piernera */}
      <group name="chair-upholstery-body">
        {/* Rótula superior del pedestal */}
        <mesh
          position={[0, 0.45, -0.02]}
          rotation={[0, 0, Math.PI / 2]}
          material={mats.chromeMat}
        >
          <cylinderGeometry args={[0.05, 0.05, 0.2, 14]} />
        </mesh>

        {/* Sección 1: Respaldo (J_shoulder -> J_hip) */}
        <group
          position={chairBody.backrest.midpoint}
          quaternion={chairBody.backrest.quaternion}
        >
          <mesh
            position={[0, -0.02, 0]}
            geometry={geos.backShellGeo}
            material={mats.silverMat}
            castShadow
          />
          <mesh
            position={[0, 0.016, 0]}
            geometry={geos.backCushionGeo}
            material={mats.vinylMat}
            castShadow
            receiveShadow
          />
        </group>

        {/* Sección 2: Asiento (J_hip -> J_knee) */}
        <group
          position={chairBody.seat.midpoint}
          quaternion={chairBody.seat.quaternion}
        >
          <mesh
            position={[0, -0.02, 0]}
            geometry={geos.seatShellGeo}
            material={mats.silverMat}
            castShadow
          />
          <mesh
            position={[0, 0.016, 0]}
            geometry={geos.seatCushionGeo}
            material={mats.vinylMat}
            castShadow
            receiveShadow
          />
        </group>

        {/* Sección 3: Piernera (J_knee -> J_foot) + protector oscuro de pies */}
        <group
          position={chairBody.legrest.midpoint}
          quaternion={chairBody.legrest.quaternion}
        >
          <mesh
            position={[0, -0.02, 0]}
            geometry={geos.legShellGeo}
            material={mats.silverMat}
            castShadow
          />
          <mesh
            position={[0, 0.016, 0]}
            geometry={geos.legCushionGeo}
            material={mats.vinylMat}
            castShadow
            receiveShadow
          />
          <mesh
            position={[0, 0.018, chairBody.legrest.length / 2 - 0.05]}
            material={mats.rubberMat}
          >
            <boxGeometry args={[0.41, 0.056, 0.095]} />
          </mesh>
        </group>

        {/* 2 cilindros horizontales de unión en J_hip y J_knee */}
        {[chairBody.J_hip, chairBody.J_knee].map((joint, idx) => (
          <mesh
            key={idx}
            position={joint}
            rotation={[0, 0, Math.PI / 2]}
            material={mats.pipingMat}
          >
            <cylinderGeometry args={[0.029, 0.029, 0.49, 20]} />
          </mesh>
        ))}

        {/* Cabezal naranja articulado desde J_shoulder */}
        <ArmSegment
          from={chairBody.J_shoulder}
          to={chairBody.J_head}
          radius={0.012}
          material={mats.chromeMat}
        />
        <mesh
          position={chairBody.pillowPos}
          quaternion={chairBody.backrest.quaternion}
          geometry={geos.headrestGeo}
          material={mats.orangeMat}
          castShadow
        />

        {/* Dos apoyabrazos simétricos */}
        <mesh
          geometry={geos.armLeftTubeGeo}
          material={mats.chromeMat}
          castShadow
        />
        <mesh
          geometry={geos.armRightTubeGeo}
          material={mats.chromeMat}
          castShadow
        />
        {[-0.295, 0.295].map((ax, i) => (
          <mesh
            key={i}
            position={[
              ax,
              chairBody.seatMid.y + 0.185,
              chairBody.seatMid.z - 0.01 * chairBody.S,
            ]}
            geometry={geos.armPadGeo}
            material={mats.vinylMat}
            castShadow
            receiveShadow
          />
        ))}
      </group>

      {/* 6. Unidad lateral (escupidera) en el lado oeste (-X), unida al chasis */}
      <group position={[0, 0.48, -0.02]}>
        <group position={[-0.45, 0.04, -0.10]}>
          {/* Brazo horizontal corto de unión al chasis */}
          <mesh
            position={[0.16, -0.06, 0]}
            rotation={[0, 0, Math.PI / 2]}
            material={mats.silverMat}
            castShadow
          >
            <cylinderGeometry args={[0.036, 0.04, 0.30, 12]} />
          </mesh>
          {/* Carcasa vertical compacta redondeada */}
          <mesh
            position={[0, 0.06, 0]}
            geometry={geos.cuspidorBoxGeo}
            material={mats.silverMat}
            castShadow
            receiveShadow
          />
          {/* Tazón circular rebajado (LatheGeometry) + grifo curvo */}
          <group position={[0, 0.33, 0.04]}>
            <mesh geometry={geos.bowlGeo} material={mats.bowlMat} castShadow />
            <mesh geometry={geos.faucetGeo} material={mats.chromeMat} />
          </group>

          {/* 7. ÚNICO mástil principal (nace desde el tope de la unidad lateral -X) */}
          <group position={[0, 0.33, -0.10]}>
            {/* Base/collarín del mástil */}
            <mesh position={[0, 0.02, 0]} material={mats.chromeMat}>
              <cylinderGeometry args={[0.038, 0.042, 0.04, 14]} />
            </mesh>
            {/* Tubo vertical único (y_local 0 a 1.00 -> y_mundo ~0.85 a 1.85 m) */}
            <mesh position={[0, 0.50, 0]} material={mats.silverMat} castShadow>
              <cylinderGeometry args={[0.024, 0.028, 1.00, 14]} />
            </mesh>

            {/* Collarín intermedio -> Brazo y bandeja porta-instrumentos */}
            <group position={[0, 0.16, 0]}>
              <mesh material={mats.chromeMat}>
                <cylinderGeometry args={[0.032, 0.032, 0.05, 12]} />
              </mesh>
              {/* Segmento 1 hacia -X/-Z */}
              <group rotation={[0, 0.55, 0]}>
                <mesh
                  position={[-0.16, 0.04, 0]}
                  rotation={[0, 0, Math.PI / 2 - 0.25]}
                  material={mats.silverMat}
                  castShadow
                >
                  <cylinderGeometry args={[0.015, 0.015, 0.34, 10]} />
                </mesh>
                {/* Codo cromado + Segmento 2 + Bandeja */}
                <group position={[-0.32, 0.08, 0]} rotation={[0, -0.75, 0]}>
                  <mesh material={mats.chromeMat}>
                    <sphereGeometry args={[0.022, 12, 12]} />
                  </mesh>
                  <mesh
                    position={[0.14, 0.02, 0]}
                    rotation={[0, 0, Math.PI / 2]}
                    material={mats.silverMat}
                  >
                    <cylinderGeometry args={[0.014, 0.014, 0.28, 10]} />
                  </mesh>
                  {/* Bandeja porta-instrumentos */}
                  <group position={[0.28, 0.04, 0.08]}>
                    <mesh
                      geometry={geos.trayGeo}
                      material={mats.silverMat}
                      castShadow
                    />
                    {/* Tapete gris claro */}
                    <mesh position={[0, 0.015, 0]}>
                      <boxGeometry args={[0.36, 0.004, 0.22]} />
                      <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
                    </mesh>
                    {/* 4 piezas de mano cromadas + mangueras */}
                    {[-0.11, -0.035, 0.04, 0.115].map((hx, idx) => (
                      <mesh
                        key={idx}
                        position={[hx, 0.022, 0.125]}
                        rotation={[Math.PI / 2 - 0.3, 0, 0]}
                        material={mats.chromeMat}
                      >
                        <cylinderGeometry args={[0.009, 0.007, 0.11, 8]} />
                      </mesh>
                    ))}
                    {geos.hoseGeos.map((hg, idx) => (
                      <mesh
                        key={idx}
                        geometry={hg}
                        material={mats.rubberMat}
                      />
                    ))}
                  </group>
                </group>
              </group>
            </group>

            {/* Tope exacto del mástil cerrado con rótula cromada */}
            <mesh position={[0, 1.00, 0]} material={mats.chromeMat}>
              <sphereGeometry args={[0.025, 14, 14]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* 7b. Brazo y cabezal de la lámpara odontológica (punto a punto desde P0) */}
      <group name="dental-lamp">
        {/* Collarines/rótulas cromadas en P0, P1 y P2 */}
        <mesh position={lampRig.P0} material={mats.chromeMat}>
          <sphereGeometry args={[0.024, 14, 14]} />
        </mesh>
        <ArmSegment
          from={lampRig.P0}
          to={lampRig.P1}
          radius={0.017}
          material={mats.silverMat}
        />
        <mesh position={lampRig.P1} material={mats.chromeMat}>
          <sphereGeometry args={[0.023, 14, 14]} />
        </mesh>
        <ArmSegment
          from={lampRig.P1}
          to={lampRig.P2}
          radius={0.014}
          material={mats.silverMat}
        />
        <mesh position={lampRig.P2} material={mats.chromeMat}>
          <sphereGeometry args={[0.02, 14, 14]} />
        </mesh>

        {/* Vástago vertical recto P2 -> P_yokeTop */}
        <mesh
          position={[lampRig.P2.x, lampRig.P2.y - 0.045, lampRig.P2.z]}
          material={mats.chromeMat}
          castShadow
        >
          <cylinderGeometry args={[0.012, 0.012, 0.09, 14]} />
        </mesh>

        {/* Horquilla en U invertida desde P_yokeTop abrazando el cabezal */}
        <group position={lampRig.P_yokeTop}>
          <mesh geometry={geos.lampYokeGeo} material={mats.chromeMat} castShadow />
          {[-0.165, 0.165].map((kx, idx) => (
            <mesh
              key={idx}
              position={[kx, -0.16, 0]}
              rotation={[0, 0, Math.PI / 2]}
              material={mats.chromeMat}
            >
              <cylinderGeometry args={[0.016, 0.016, 0.024, 12]} />
            </mesh>
          ))}
        </group>

        {/* Cabezal estilizado pivoteado en P_head mirando hacia el centro del sillón (+Z local) */}
        <group position={lampRig.P_head} quaternion={lampRig.headQuat}>
          <mesh
            geometry={geos.lampShellGeo}
            material={mats.silverMat}
            castShadow
          />
          {/* Marco frontal fino */}
          <mesh position={[0, 0, 0.036]} material={mats.chromeMat}>
            <boxGeometry args={[0.23, 0.125, 0.008]} />
          </mesh>
          {/* Lente difusora blanca emisiva suave */}
          <mesh position={[0, 0, 0.041]} material={mats.lampLensMat}>
            <planeGeometry args={[0.21, 0.105]} />
          </mesh>
          {/* Dos asas laterales curvas delgadas ancladas al cabezal */}
          <mesh
            position={[0.142, 0, 0]}
            geometry={geos.lampHandleGeo}
            material={mats.chromeMat}
          />
          <mesh
            position={[-0.142, 0, 0]}
            rotation={[0, 0, Math.PI]}
            geometry={geos.lampHandleGeo}
            material={mats.chromeMat}
          />
        </group>
      </group>

      {/* 8. Pedal de pie compacto + cable curvo al suelo */}
      <mesh
        position={[0.02, 0.008, 0.70]}
        geometry={geos.pedalGeo}
        material={mats.silverMat}
        castShadow
      />
      <mesh
        position={[0.02, 0.036, 0.70]}
        material={mats.rubberMat}
      >
        <cylinderGeometry args={[0.055, 0.06, 0.01, 16]} />
      </mesh>
      <mesh geometry={geos.pedalCableGeo} material={mats.rubberMat} />
    </group>
  );
}

/** Gabinetes odontológicos grises con zócalo remetido, juntas finas, tiradores cepillados y salpicadero */
function DentalCabinets({ shadowTex }: { shadowTex: THREE.Texture }) {
  const { xMin, xMax, zMin, zMax } = BUILDING_CONFIG.furniture.cabinets;
  const depth = xMax - xMin; // 0.55
  const length = zMax - zMin; // 2.50
  const cx = (xMin + xMax) / 2;
  const cz = (zMin + zMax) / 2;
  const floorY = BUILDING_CONFIG.heights.interiorSlabY;

  const { geos, mats } = useMemo(() => {
    const counterGeo = new RoundedBoxGeometry(
      depth + 0.03,
      0.042,
      length + 0.02,
      3,
      0.01
    );
    const doorGeo = new RoundedBoxGeometry(0.018, 0.70, 0.58, 2, 0.004);
    const upperDoorGeo = new RoundedBoxGeometry(0.018, 0.63, 0.58, 2, 0.004);
    const faucetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.18, 0),
      new THREE.Vector3(0.06, 0.22, 0),
      new THREE.Vector3(0.11, 0.16, 0),
    ]);
    const faucetGeo = new THREE.TubeGeometry(faucetCurve, 14, 0.009, 8, false);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#7d848d',
      roughness: 0.55,
      metalness: 0.14,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      color: '#949ba3',
      roughness: 0.48,
      metalness: 0.16,
    });
    const counterMat = new THREE.MeshStandardMaterial({
      color: '#5c626b',
      roughness: 0.36,
      metalness: 0.22,
    });
    const toeKickMat = new THREE.MeshStandardMaterial({
      color: '#343940',
      roughness: 0.75,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#dce2e8',
      metalness: 0.85,
      roughness: 0.2,
    });

    return {
      geos: { counterGeo, doorGeo, upperDoorGeo, faucetGeo },
      mats: { bodyMat, doorMat, counterMat, toeKickMat, steelMat },
    };
  }, [depth, length]);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [geos, mats]);

  return (
    <group name="dental-cabinets">
      {/* Sombra de contacto */}
      <mesh
        position={[cx + 0.05, floorY + 0.003, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[depth + 0.25, length + 0.2]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* Zócalo inferior remetido (toe-kick) */}
      <mesh position={[cx - 0.03, floorY + 0.05, cz]} material={mats.toeKickMat}>
        <boxGeometry args={[depth - 0.06, 0.10, length - 0.02]} />
      </mesh>

      {/* Cuerpo muebles bajos grises */}
      <mesh
        position={[cx, floorY + 0.46, cz]}
        material={mats.bodyMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[depth, 0.72, length]} />
      </mesh>

      {/* Encimera gris satinada con canto biselado */}
      <mesh
        position={[cx + 0.01, floorY + 0.84, cz]}
        geometry={geos.counterGeo}
        material={mats.counterMat}
        castShadow
        receiveShadow
      />
      {/* Salpicadero (backsplash) contra muro oeste */}
      <mesh
        position={[xMin + 0.015, floorY + 0.91, cz]}
        material={mats.counterMat}
      >
        <boxGeometry args={[0.025, 0.10, length + 0.01]} />
      </mesh>

      {/* Lavamanos metálico empotrado + llave cuello de cisne */}
      <mesh
        position={[cx + 0.02, floorY + 0.862, cz - 0.55]}
        material={mats.steelMat}
      >
        <boxGeometry args={[0.36, 0.012, 0.44]} />
      </mesh>
      <mesh
        position={[cx - 0.14, floorY + 0.865, cz - 0.55]}
        geometry={geos.faucetGeo}
        material={mats.steelMat}
      />

      {/* Frentes de puertas con separación fina oscura + tiradores barra acero cepillado */}
      {[-0.93, -0.31, 0.31, 0.93].map((dz, idx) => (
        <group key={idx} position={[xMax + 0.008, floorY + 0.46, cz + dz]}>
          <mesh geometry={geos.doorGeo} material={mats.doorMat} />
          <mesh position={[0.014, 0.22, 0]} material={mats.steelMat}>
            <cylinderGeometry args={[0.007, 0.007, 0.16, 8]} />
          </mesh>
        </group>
      ))}

      {/* Muebles altos colgantes grises alineados */}
      <mesh
        position={[xMin + 0.18, 2.02, cz]}
        material={mats.bodyMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.34, 0.68, length]} />
      </mesh>
      {[-0.93, -0.31, 0.31, 0.93].map((dz, idx) => (
        <group key={idx} position={[xMin + 0.358, 2.02, cz + dz]}>
          <mesh geometry={geos.upperDoorGeo} material={mats.doorMat} />
          <mesh position={[0.014, -0.20, 0]} material={mats.steelMat}>
            <cylinderGeometry args={[0.007, 0.007, 0.14, 8]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Escritorio plateado con cantos biselados, faldón discreto, niveladores y pasacables */
function SilverDesk({ shadowTex }: { shadowTex: THREE.Texture }) {
  const { xMin, xMax, zMin, zMax, height } = BUILDING_CONFIG.furniture.desk;
  const w = xMax - xMin;
  const d = zMax - zMin;
  const cx = (xMin + xMax) / 2;
  const cz = (zMin + zMax) / 2;
  const yBase = BUILDING_CONFIG.heights.interiorSlabY;

  const { topGeo, topMat, legMat, darkMat } = useMemo(() => {
    const tGeo = new RoundedBoxGeometry(w, 0.036, d, 3, 0.01);
    const tMat = new THREE.MeshStandardMaterial({
      color: '#cfd5dd',
      metalness: 0.52,
      roughness: 0.3,
    });
    const lMat = new THREE.MeshStandardMaterial({
      color: '#b4bcc6',
      metalness: 0.78,
      roughness: 0.24,
    });
    const dMat = new THREE.MeshStandardMaterial({
      color: '#2d333b',
      roughness: 0.75,
    });
    return { topGeo: tGeo, topMat: tMat, legMat: lMat, darkMat: dMat };
  }, [w, d]);

  useEffect(() => {
    return () => {
      topGeo.dispose();
      topMat.dispose();
      legMat.dispose();
      darkMat.dispose();
    };
  }, [topGeo, topMat, legMat, darkMat]);

  return (
    <group name="silver-desk">
      <mesh
        position={[cx, yBase + 0.003, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[w + 0.25, d + 0.25]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* Cubierta biselada + pasacables circular */}
      <mesh
        position={[cx, yBase + height - 0.018, cz]}
        geometry={topGeo}
        material={topMat}
        castShadow
        receiveShadow
      />
      <mesh
        position={[cx - 0.16, yBase + height + 0.001, cz - 0.45]}
        material={darkMat}
      >
        <cylinderGeometry args={[0.028, 0.028, 0.004, 14]} />
      </mesh>

      {/* Faldón frontal discreto */}
      <mesh
        position={[xMin + 0.06, yBase + height - 0.18, cz]}
        material={legMat}
        castShadow
      >
        <boxGeometry args={[0.018, 0.28, d - 0.14]} />
      </mesh>

      {/* Patas metálicas estilizadas + niveladores oscuros */}
      {[
        [xMin + 0.045, zMin + 0.045],
        [xMax - 0.045, zMin + 0.045],
        [xMin + 0.045, zMax - 0.045],
        [xMax - 0.045, zMax - 0.045],
      ].map(([lx, lz], i) => (
        <group key={i} position={[lx, yBase, lz]}>
          <mesh position={[0, (height - 0.036) / 2, 0]} material={legMat} castShadow>
            <cylinderGeometry args={[0.021, 0.019, height - 0.036, 12]} />
          </mesh>
          <mesh position={[0, 0.008, 0]} material={darkMat}>
            <cylinderGeometry args={[0.023, 0.025, 0.016, 12]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Silla de escritorio negra ergonómica con base estrella de 5 radios y ruedas */
function BlackOfficeChair({
  position,
  shadowTex,
}: {
  position: [number, number, number];
  shadowTex: THREE.Texture;
}) {
  const { geos, blackMat, chromeMat } = useMemo(() => {
    const seatGeo = new RoundedBoxGeometry(0.47, 0.07, 0.45, 4, 0.025);
    const backGeo = new RoundedBoxGeometry(0.42, 0.48, 0.055, 4, 0.022);
    const armGeo = new RoundedBoxGeometry(0.045, 0.03, 0.26, 3, 0.012);
    const bMat = new THREE.MeshStandardMaterial({
      color: '#17191d',
      roughness: 0.68,
      metalness: 0.08,
    });
    const cMat = new THREE.MeshStandardMaterial({
      color: '#2b2f36',
      roughness: 0.35,
      metalness: 0.6,
    });
    return { geos: { seatGeo, backGeo, armGeo }, blackMat: bMat, chromeMat: cMat };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
      blackMat.dispose();
      chromeMat.dispose();
    };
  }, [geos, blackMat, chromeMat]);

  return (
    <group position={position} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.65, 0.65]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* Base estrella 5 radios + ruedas dobles */}
      {[0, 1, 2, 3, 4].map((i) => {
        const ang = (i / 5) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0, 0.065, 0.14]} rotation={[0.12, 0, 0]} material={blackMat}>
              <boxGeometry args={[0.034, 0.026, 0.28]} />
            </mesh>
            <mesh
              position={[0, 0.025, 0.27]}
              rotation={[0, 0, Math.PI / 2]}
              material={blackMat}
            >
              <cylinderGeometry args={[0.024, 0.024, 0.036, 10]} />
            </mesh>
          </group>
        );
      })}

      {/* Pistón neumático + mecanismo */}
      <mesh position={[0, 0.23, 0]} material={chromeMat}>
        <cylinderGeometry args={[0.024, 0.028, 0.33, 12]} />
      </mesh>
      <mesh position={[0, 0.40, 0]} material={blackMat}>
        <boxGeometry args={[0.18, 0.03, 0.20]} />
      </mesh>

      {/* Asiento acolchado biselado */}
      <mesh position={[0, 0.44, 0]} geometry={geos.seatGeo} material={blackMat} castShadow />

      {/* Soporte + respaldo ergonómico */}
      <mesh position={[0, 0.56, -0.20]} rotation={[-0.1, 0, 0]} material={blackMat}>
        <boxGeometry args={[0.06, 0.24, 0.025]} />
      </mesh>
      <mesh
        position={[0, 0.72, -0.21]}
        rotation={[-0.08, 0, 0]}
        geometry={geos.backGeo}
        material={blackMat}
        castShadow
      />

      {/* Apoyabrazos */}
      {[-0.245, 0.245].map((ax, idx) => (
        <group key={idx} position={[ax, 0.56, -0.02]}>
          <mesh position={[0, -0.06, 0]} material={blackMat}>
            <cylinderGeometry args={[0.012, 0.012, 0.12, 8]} />
          </mesh>
          <mesh geometry={geos.armGeo} material={blackMat} />
        </group>
      ))}
    </group>
  );
}

export function InteriorFurnishings({
  waitingLightsOn,
  clinicLightsOn,
}: InteriorFurnishingsProps) {
  const { furniture, heights } = BUILDING_CONFIG;
  const floorY = heights.interiorSlabY;

  const shadowTex = useMemo(() => createContactShadowTexture(), []);

  // Geometrías y materiales compartidos para las 5 sillas de espera
  const waitingChairShared = useMemo(() => {
    const geometries = {
      seat: new RoundedBoxGeometry(0.48, 0.055, 0.45, 4, 0.022),
      back: new RoundedBoxGeometry(0.46, 0.46, 0.05, 4, 0.02),
      arm: new RoundedBoxGeometry(0.038, 0.026, 0.28, 3, 0.01),
    };
    const materials = {
      upholstery: new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.62,
      }),
      frame: new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        metalness: 0.75,
        roughness: 0.28,
      }),
      rubber: new THREE.MeshStandardMaterial({
        color: '#1e293b',
        roughness: 0.85,
      }),
    };
    return { geometries, materials };
  }, []);

  useEffect(() => {
    return () => {
      shadowTex.dispose();
      Object.values(waitingChairShared.geometries).forEach((g) => g.dispose());
      Object.values(waitingChairShared.materials).forEach((m) => m.dispose());
    };
  }, [shadowTex, waitingChairShared]);

  // 5 sillas de espera exactas
  const chairStep =
    (furniture.waitingChairs.xEnd - furniture.waitingChairs.xStart) /
    (furniture.waitingChairs.count - 1);
  const waitingChairXs = Array.from(
    { length: furniture.waitingChairs.count },
    (_, i) => furniture.waitingChairs.xStart + i * chairStep
  );

  return (
    <group name="interior-furnishings">
      {/* === SALA DE ESPERA: 5 sillas + 2 luminarias (EXACTAMENTE 7 objetos) === */}
      {waitingChairXs.map((cx, i) => (
        <WaitingRoomChair
          key={`waiting-chair-${i}`}
          position={[cx, floorY, furniture.waitingChairs.z]}
          geometries={waitingChairShared.geometries}
          materials={waitingChairShared.materials}
          shadowTex={shadowTex}
        />
      ))}
      {furniture.waitingLights.map((pos, i) => (
        <CeilingLedPanel
          key={`waiting-light-${i}`}
          position={[pos.x, pos.y, pos.z]}
          isOn={waitingLightsOn}
        />
      ))}
      {waitingLightsOn && (
        <pointLight
          position={[-1.2, 2.65, 2.35]}
          color="#fff4d6"
          intensity={3.6}
          distance={7.5}
          decay={1.8}
        />
      )}

      {/* === CONSULTORIO ODONTOLÓGICO: 4 luminarias + silla dental + gabinetes + escritorio + silla negra === */}
      {furniture.clinicLights.map((pos, i) => (
        <CeilingLedPanel
          key={`clinic-light-${i}`}
          position={[pos.x, pos.y, pos.z]}
          isOn={clinicLightsOn}
        />
      ))}
      {clinicLightsOn && (
        <>
          <pointLight
            position={[-1.4, 2.65, 5.2]}
            color="#fff8e8"
            intensity={4.2}
            distance={8.0}
            decay={1.8}
          />
          <pointLight
            position={[-1.4, 2.65, 6.8]}
            color="#fff8e8"
            intensity={4.2}
            distance={8.0}
            decay={1.8}
          />
        </>
      )}

      <DentalChair
        position={[furniture.dentalChair.x, floorY, furniture.dentalChair.z]}
        shadowTex={shadowTex}
      />
      <DentalCabinets shadowTex={shadowTex} />
      <SilverDesk shadowTex={shadowTex} />
      <BlackOfficeChair
        position={[furniture.deskChair.x, floorY, furniture.deskChair.z]}
        shadowTex={shadowTex}
      />
    </group>
  );
}
