import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BUILDING_CONFIG } from '../../config/buildingConfig';
import { PV_CONFIG } from '../../config/pvConfig';
import { useSceneTextures } from '../../utils/useSceneTextures';
import { PalmTree } from './PalmTree';

interface SiteEnvironmentProps {
  showVegetation: boolean;
  showBatteryPitHole?: boolean;
}

/**
 * Devuelve el contorno del foso del anfiteatro en coordenadas de mundo (wx, wz)
 * para recortar cualquier plano de suelo horizontal que pase por debajo.
 */
function buildAmphitheaterPitPoints(
  cx: number,
  cz: number,
  amphYaw: number
): { wx: number; wz: number }[] {
  const localPts: [number, number][] = [];
  const segs = 40;
  const rPit = 4.25;

  // Semicircunferencia frontal local z >= 0 (a: 0 -> PI)
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    localPts.push([Math.cos(a) * rPit, Math.sin(a) * rPit]);
  }
  // Cierre trasero bajo la concha acústica
  localPts.push([-1.7, 0]);
  localPts.push([-1.7, -1.55]);
  localPts.push([1.7, -1.55]);
  localPts.push([1.7, 0]);

  const cosY = Math.cos(amphYaw);
  const sinY = Math.sin(amphYaw);

  return localPts.map(([lx, lz]) => ({
    wx: cx + lx * cosY + lz * sinY,
    wz: cz - lx * sinY + lz * cosY,
  }));
}

function makePitHolePath(pitPoints: { wx: number; wz: number }[]): THREE.Path {
  const hole = new THREE.Path();
  pitPoints.forEach((pt, idx) => {
    // Al rotar -PI/2 en X, (x, y) del Shape pasa a (x, 0, -y) en mundo
    if (idx === 0) hole.moveTo(pt.wx, -pt.wz);
    else hole.lineTo(pt.wx, -pt.wz);
  });
  hole.closePath();
  return hole;
}

/** Crea un anillo semicircular en Shape 2D usando (lx, -lz) para extrudir en +Y */
function makeArcRingShape(
  rInner: number,
  rOuter: number,
  aStart: number,
  aEnd: number,
  segs = 36
): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = aStart + (i / segs) * (aEnd - aStart);
    const x = Math.cos(a) * rOuter;
    const y = -Math.sin(a) * rOuter;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = aStart + (i / segs) * (aEnd - aStart);
    s.lineTo(Math.cos(a) * rInner, -Math.sin(a) * rInner);
  }
  s.closePath();
  return s;
}

function makeBatteryPitHolePath(): THREE.Path {
  const { pitX, pitZ, innerX, innerZ } = PV_CONFIG.batteryPit;
  const x0 = pitX - innerX / 2;
  const x1 = pitX + innerX / 2;
  const y0 = -(pitZ + innerZ / 2);
  const y1 = -(pitZ - innerZ / 2);

  // Winding CW en Shape 2D (opuesto al contorno exterior CCW)
  const hole = new THREE.Path();
  hole.moveTo(x0, y0);
  hole.lineTo(x0, y1);
  hole.lineTo(x1, y1);
  hole.lineTo(x1, y0);
  hole.closePath();
  return hole;
}

/**
 * Terreno de tierra ocre rojizo y plano periférico extendido.
 * Memoriza dos geometrías (Base vs PV con fosa de baterías) para cambio instantáneo sin Z-fighting.
 */
function PatioEarthGround({
  earthTextures,
  showBatteryPitHole,
}: {
  earthTextures: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  showBatteryPitHole: boolean;
}) {
  const { amphitheater, groundWidth, groundDepth } = BUILDING_CONFIG.site;

  const { patioBase, patioPv, horizonBase, horizonPv } = useMemo(() => {
    const pitPts = buildAmphitheaterPitPoints(
      amphitheater.centerX,
      amphitheater.centerZ,
      amphitheater.yaw
    );

    const buildRectWithHoles = (w: number, d: number, withBatteryPit: boolean) => {
      const hw = w / 2;
      const hd = d / 2;
      const shape = new THREE.Shape();
      shape.moveTo(-hw, -hd);
      shape.lineTo(hw, -hd);
      shape.lineTo(hw, hd);
      shape.lineTo(-hw, hd);
      shape.closePath();
      shape.holes.push(makePitHolePath(pitPts));
      if (withBatteryPit) {
        shape.holes.push(makeBatteryPitHolePath());
      }
      return new THREE.ShapeGeometry(shape, 36);
    };

    const scalePatioUvs = (g: THREE.ShapeGeometry) => {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * 0.08, uv.getY(i) * 0.08);
      }
      return g;
    };

    return {
      patioBase: scalePatioUvs(buildRectWithHoles(groundWidth, groundDepth, false)),
      patioPv: scalePatioUvs(buildRectWithHoles(groundWidth, groundDepth, true)),
      horizonBase: buildRectWithHoles(240, 240, false),
      horizonPv: buildRectWithHoles(240, 240, true),
    };
  }, [
    amphitheater.centerX,
    amphitheater.centerZ,
    amphitheater.yaw,
    groundWidth,
    groundDepth,
  ]);

  useEffect(() => {
    return () => {
      patioBase.dispose();
      patioPv.dispose();
      horizonBase.dispose();
      horizonPv.dispose();
    };
  }, [patioBase, patioPv, horizonBase, horizonPv]);

  return (
    <group>
      {/* Plano periférico amplio con el mismo hueco */}
      <mesh
        geometry={showBatteryPitHole ? horizonPv : horizonBase}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.025, 0]}
        receiveShadow
      >
        <meshStandardMaterial color="#9b6b43" roughness={0.96} metalness={0.0} />
      </mesh>
      <mesh
        geometry={showBatteryPitHole ? patioPv : patioBase}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          map={earthTextures.map}
          bumpMap={earthTextures.bumpMap}
          bumpScale={0.03}
          roughness={0.95}
          metalness={0.0}
        />
      </mesh>
    </group>
  );
}

/**
 * Anfiteatro semicircular hundido reconstruido con geometría sólida extruida:
 * foso, escenario, 6 gradas bicolores, escalera radial, concha acústica abovedada cerrada,
 * muro perimetral sólido con albardilla, pasamanos bajo y reja/puerta lateral izquierda.
 */
function SunkenAmphitheater({
  concreteTextures,
}: {
  concreteTextures: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
}) {
  const { centerX, centerZ, yaw, radius, innerRadius, wallHeight } =
    BUILDING_CONFIG.site.amphitheater;

  const aGate = 2.22; // ~127°, cuadrante local -X, +Z

  const { geos, mats, handrails, posts } = useMemo(() => {
    const rOut = radius; // 4.40
    const rIn = innerRadius; // 4.20
    const gapHalfAngle = 1.18 / 2 / ((rOut + rIn) / 2); // ~0.137 rad
    const aGateStart = aGate - gapHalfAngle;
    const aGateEnd = aGate + gapHalfAngle;

    const extrudeGroundUp = (
      shape: THREE.Shape,
      bottomY: number,
      topY: number,
      bevel = false
    ) => {
      const depth = Math.max(0.02, topY - bottomY);
      const g = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel,
        bevelSize: bevel ? 0.008 : 0,
        bevelThickness: bevel ? 0.008 : 0,
        bevelSegments: bevel ? 1 : 1,
        curveSegments: 32,
      });
      g.rotateX(-Math.PI / 2);
      g.translate(0, bottomY, 0);
      g.computeVertexNormals();
      return g;
    };

    // 1. Piso del foso (aisle inferior z >= 0, r = 0..1.95, top = -1.44)
    const pitFloorShape = new THREE.Shape();
    pitFloorShape.moveTo(1.95, 0);
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI;
      pitFloorShape.lineTo(Math.cos(a) * 1.95, -Math.sin(a) * 1.95);
    }
    pitFloorShape.closePath();
    const pitFloorGeo = extrudeGroundUp(pitFloorShape, -1.6, -1.44);

    // 2. Escenario semicircular sólido (top = -1.32, interior bajo concha + frente r = 1.58)
    const stageShape = new THREE.Shape();
    stageShape.moveTo(-1.72, 1.62); // local z = -1.62
    stageShape.lineTo(1.72, 1.62);
    stageShape.lineTo(1.72, 0);
    stageShape.lineTo(1.58, 0);
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI;
      stageShape.lineTo(Math.cos(a) * 1.58, -Math.sin(a) * 1.58);
    }
    stageShape.lineTo(-1.72, 0);
    stageShape.closePath();
    const stageGeo = extrudeGroundUp(stageShape, -1.44, -1.32);

    // 3. 6 gradas concéntricas sólidas (r = 1.92..4.20, ancho 0.38)
    const tierTops = [-1.2, -0.96, -0.72, -0.48, -0.24, -0.02];
    const tierGeos = tierTops.map((topY, idx) => {
      const ri = 1.92 + idx * 0.38;
      const ro = ri + 0.38;
      return extrudeGroundUp(makeArcRingShape(ri, ro, 0, Math.PI, 40), -1.52, topY, true);
    });

    // 4. Muro curvo frontal en 2 arcos sólidos (y = -0.10..1.05) + albardilla
    const wallArc1Geo = extrudeGroundUp(
      makeArcRingShape(rIn, rOut, 0, aGateStart, 28),
      -0.1,
      wallHeight
    );
    const wallArc2Geo = extrudeGroundUp(
      makeArcRingShape(rIn, rOut, aGateEnd, Math.PI, 18),
      -0.1,
      wallHeight
    );
    const copingArc1Geo = extrudeGroundUp(
      makeArcRingShape(rIn - 0.02, rOut + 0.02, 0, aGateStart, 28),
      wallHeight,
      wallHeight + 0.05
    );
    const copingArc2Geo = extrudeGroundUp(
      makeArcRingShape(rIn - 0.02, rOut + 0.02, aGateEnd, Math.PI, 18),
      wallHeight,
      wallHeight + 0.05
    );

    // 5. Pasamanos bajo (y = 1.23) + postes cortos (0.18 m)
    const buildRailTube = (a0: number, a1: number, segs: number) => {
      const pts: THREE.Vector3[] = [];
      const rMid = (rIn + rOut) / 2;
      for (let i = 0; i <= segs; i++) {
        const a = a0 + (i / segs) * (a1 - a0);
        pts.push(new THREE.Vector3(Math.cos(a) * rMid, wallHeight + 0.18, Math.sin(a) * rMid));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, 0.018, 8, false);
    };
    const rail1Geo = buildRailTube(0.02, aGateStart - 0.02, 24);
    const rail2Geo = buildRailTube(aGateEnd + 0.02, Math.PI - 0.02, 16);

    const postList: [number, number, number][] = [];
    const rMid = (rIn + rOut) / 2;
    const addPosts = (a0: number, a1: number) => {
      const arcLen = (a1 - a0) * rMid;
      const count = Math.max(2, Math.round(arcLen / 1.4) + 1);
      for (let i = 0; i < count; i++) {
        const a = a0 + (i / (count - 1)) * (a1 - a0);
        postList.push([Math.cos(a) * rMid, wallHeight + 0.09, Math.sin(a) * rMid]);
      }
    };
    addPosts(0.04, aGateStart - 0.03);
    addPosts(aGateEnd + 0.03, Math.PI - 0.04);

    // 6. Concha acústica abovedada (boca hacia +Z, espalda cerrada hacia -Z)
    const makeArchShape = (rxOut: number, rxIn: number, yBot: number) => {
      const s = new THREE.Shape();
      const ySpring = 0.42;
      s.moveTo(-rxOut, yBot);
      s.lineTo(-rxOut, ySpring);
      s.absarc(0, ySpring, rxOut, Math.PI, 0, true);
      s.lineTo(rxOut, yBot);
      s.lineTo(rxIn, yBot);
      s.lineTo(rxIn, ySpring);
      s.absarc(0, ySpring, rxIn, 0, Math.PI, false);
      s.lineTo(-rxIn, yBot);
      s.closePath();
      return s;
    };

    const makeSolidArchShape = (rx: number, yBot: number) => {
      const s = new THREE.Shape();
      const ySpring = 0.42;
      s.moveTo(-rx, yBot);
      s.lineTo(-rx, ySpring);
      s.absarc(0, ySpring, rx, Math.PI, 0, true);
      s.lineTo(rx, yBot);
      s.closePath();
      return s;
    };

    const shellFrameGeo = new THREE.ExtrudeGeometry(makeArchShape(1.78, 1.56, -1.32), {
      depth: 0.28,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2,
      curveSegments: 32,
    });
    shellFrameGeo.translate(0, 0, -0.08);
    shellFrameGeo.computeVertexNormals();

    const shellVaultGeo = new THREE.ExtrudeGeometry(makeArchShape(1.77, 1.56, -1.48), {
      depth: 1.5,
      bevelEnabled: false,
      curveSegments: 32,
    });
    shellVaultGeo.translate(0, 0, -1.45);
    shellVaultGeo.computeVertexNormals();

    // Cúpula posterior cerrada (vista noroeste trasera limpia y cerrada)
    const shellRearDomeGeo = new THREE.ExtrudeGeometry(makeSolidArchShape(1.76, -1.48), {
      depth: 0.14,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.14,
      bevelSegments: 4,
      curveSegments: 32,
    });
    shellRearDomeGeo.translate(0, 0, -1.56);
    shellRearDomeGeo.computeVertexNormals();

    // Intradós (techo interior cóncavo y pared interna del fondo en marrón tierra oscuro)
    const shellInnerLiningGeo = new THREE.ExtrudeGeometry(
      makeArchShape(1.57, 1.53, -1.32),
      {
        depth: 1.46,
        bevelEnabled: false,
        curveSegments: 32,
      }
    );
    shellInnerLiningGeo.translate(0, 0, -1.42);
    shellInnerLiningGeo.computeVertexNormals();

    const shellInnerBackGeo = new THREE.ExtrudeGeometry(
      makeSolidArchShape(1.56, -1.32),
      {
        depth: 0.08,
        bevelEnabled: false,
        curveSegments: 32,
      }
    );
    shellInnerBackGeo.translate(0, 0, -1.44);
    shellInnerBackGeo.computeVertexNormals();

    // Materiales calibrados
    const pitFloorMat = new THREE.MeshStandardMaterial({
      map: concreteTextures.map,
      color: '#b9bec4',
      roughness: 0.88,
    });
    const stageMat = new THREE.MeshStandardMaterial({
      map: concreteTextures.map,
      color: '#d2d6da',
      roughness: 0.84,
    });
    const treadMat = new THREE.MeshStandardMaterial({
      map: concreteTextures.map,
      color: '#ccd0d4',
      roughness: 0.86,
    });
    const riserMat = new THREE.MeshStandardMaterial({
      color: '#8d939a',
      roughness: 0.9,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: concreteTextures.map,
      bumpMap: concreteTextures.bumpMap,
      bumpScale: 0.01,
      color: '#9ea4aa',
      roughness: 0.86,
    });
    const copingMat = new THREE.MeshStandardMaterial({
      color: '#bfc4c9',
      roughness: 0.8,
    });
    const metalDarkMat = new THREE.MeshStandardMaterial({
      color: '#2f353d',
      metalness: 0.55,
      roughness: 0.45,
    });
    const shellFrameMat = new THREE.MeshStandardMaterial({
      color: '#d0d4d8',
      roughness: 0.82,
    });
    const shellVaultMat = new THREE.MeshStandardMaterial({
      map: concreteTextures.bumpMap,
      color: '#5c3d2f',
      roughness: 0.9,
    });
    const shellInnerMat = new THREE.MeshStandardMaterial({
      color: '#4a2f24',
      roughness: 0.94,
    });

    return {
      geos: {
        pitFloorGeo,
        stageGeo,
        tierGeos,
        wallArc1Geo,
        wallArc2Geo,
        copingArc1Geo,
        copingArc2Geo,
        shellFrameGeo,
        shellVaultGeo,
        shellRearDomeGeo,
        shellInnerLiningGeo,
        shellInnerBackGeo,
      },
      mats: {
        pitFloorMat,
        stageMat,
        treadMat,
        riserMat,
        wallMat,
        copingMat,
        metalDarkMat,
        shellFrameMat,
        shellVaultMat,
        shellInnerMat,
      },
      handrails: [rail1Geo, rail2Geo],
      posts: postList,
    };
  }, [concreteTextures, innerRadius, radius, wallHeight]);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => {
        if (Array.isArray(g)) g.forEach((item) => item.dispose());
        else g.dispose();
      });
      handrails.forEach((r) => r.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [geos, handrails, mats]);

  return (
    <group
      position={[centerX, 0, centerZ]}
      rotation={[0, yaw, 0]}
      name="amphitheater"
    >
      {/* Foso inferior y escenario */}
      <mesh geometry={geos.pitFloorGeo} material={mats.pitFloorMat} receiveShadow />
      <mesh
        geometry={geos.stageGeo}
        material={mats.stageMat}
        castShadow
        receiveShadow
      />

      {/* 6 gradas concéntricas sólidas con huella clara y contrahuella más oscura */}
      {geos.tierGeos.map((tGeo, idx) => (
        <mesh
          key={idx}
          geometry={tGeo}
          material={[mats.treadMat, mats.riserMat]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Escalera radial de acceso (12 escalones en aGate = 2.22 rad) */}
      <group rotation={[0, Math.PI / 2 - aGate, 0]}>
        {Array.from({ length: 12 }).map((_, k) => {
          const stepDepth = (4.2 - 1.92) / 12; // 0.19 m
          const rCenter = 4.2 - (k + 0.5) * stepDepth;
          const topY = -k * 0.12;
          const h = topY - -1.52;
          return (
            <mesh
              key={k}
              position={[0, -1.52 + h / 2, rCenter]}
              material={k % 2 === 0 ? mats.treadMat : mats.copingMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[1.05, h, stepDepth + 0.01]} />
            </mesh>
          );
        })}

        {/* Puerta/reja metálica lateral izquierda de barrotes verticales */}
        <group position={[-0.56, 0.48, 4.3]} rotation={[0, -0.45, 0]}>
          <mesh position={[0.48, 0.44, 0]} material={mats.metalDarkMat}>
            <boxGeometry args={[0.96, 0.035, 0.035]} />
          </mesh>
          <mesh position={[0.48, -0.4, 0]} material={mats.metalDarkMat}>
            <boxGeometry args={[0.96, 0.035, 0.035]} />
          </mesh>
          {Array.from({ length: 8 }).map((_, b) => (
            <mesh
              key={b}
              position={[0.04 + b * 0.125, 0.02, 0]}
              material={mats.metalDarkMat}
              castShadow
            >
              <cylinderGeometry args={[0.012, 0.012, 0.92, 8]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Muro curvo frontal sólido en 2 arcos + albardilla */}
      <mesh
        geometry={geos.wallArc1Geo}
        material={mats.wallMat}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.wallArc2Geo}
        material={mats.wallMat}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.copingArc1Geo}
        material={mats.copingMat}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.copingArc2Geo}
        material={mats.copingMat}
        castShadow
        receiveShadow
      />

      {/* Muros rectos traseros de cierre (z = 0, conectando x = ±4.40 con concha x = ±1.74) */}
      {[-1, 1].map((side) => {
        const w = 4.4 - 1.74; // 2.66
        const xMid = side * (1.74 + w / 2);
        const h = wallHeight + 1.52;
        return (
          <group key={side}>
            <mesh
              position={[xMid, -1.52 + h / 2, 0]}
              material={mats.wallMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[w, h, 0.2]} />
            </mesh>
            <mesh
              position={[xMid, wallHeight + 0.025, 0]}
              material={mats.copingMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[w + 0.04, 0.05, 0.24]} />
            </mesh>
          </group>
        );
      })}

      {/* Pasamanos metálico bajo sobre los 2 arcos curvos */}
      {handrails.map((rGeo, idx) => (
        <mesh key={idx} geometry={rGeo} material={mats.metalDarkMat} castShadow />
      ))}
      {posts.map((pos, idx) => (
        <mesh key={idx} position={pos} material={mats.metalDarkMat} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 0.18, 8]} />
        </mesh>
      ))}

      {/* Concha acústica abovedada (3 piezas sólidas cerradas) */}
      <mesh
        geometry={geos.shellFrameGeo}
        material={mats.shellFrameMat}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.shellVaultGeo}
        material={mats.shellVaultMat}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.shellRearDomeGeo}
        material={mats.shellVaultMat}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={geos.shellInnerLiningGeo}
        material={mats.shellInnerMat}
        receiveShadow
      />
      <mesh
        geometry={geos.shellInnerBackGeo}
        material={mats.shellInnerMat}
        receiveShadow
      />
    </group>
  );
}

/** Caminería curva exterior al anfiteatro y tramo recto recortado exactamente en r = 5.40 m */
function ExteriorWalkways({
  pebbleTextures,
  concreteMap,
}: {
  pebbleTextures: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  concreteMap: THREE.CanvasTexture;
}) {
  const { centerX, centerZ, yaw } = BUILDING_CONFIG.site.amphitheater;

  const { curvedWalkGeo, straightWalkTransform } = useMemo(() => {
    const shape = makeArcRingShape(4.4, 5.45, 0, Math.PI, 40);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 0.035,
      bevelEnabled: false,
      curveSegments: 36,
    });
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.25, uv.getY(i) * 0.25);
    }

    // Tramo recto desde entrada/esquina del edificio (1.1, 0.2) hasta r = 5.40 m de (cx, cz)
    const start = new THREE.Vector2(1.1, 0.2);
    const center = new THREE.Vector2(centerX, centerZ);
    const toCenter = center.clone().sub(start);
    const totalDist = toCenter.length();
    const stopDist = Math.max(1.0, totalDist - 5.4);
    const dir = toCenter.normalize();
    const end = start.clone().addScaledVector(dir, stopDist);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const angleY = Math.atan2(dir.x, dir.y);

    return {
      curvedWalkGeo: g,
      straightWalkTransform: {
        pos: [mid.x, 0.018, mid.y] as [number, number, number],
        rotY: angleY,
        length: stopDist,
      },
    };
  }, [centerX, centerZ]);

  useEffect(() => {
    return () => {
      curvedWalkGeo.dispose();
    };
  }, [curvedWalkGeo]);

  return (
    <group name="exterior-walkways">
      {/* Caminería perimetral curva exterior (r = 4.40..5.45) */}
      <mesh
        position={[centerX, 0.002, centerZ]}
        rotation={[0, yaw, 0]}
        geometry={curvedWalkGeo}
        receiveShadow
      >
        <meshStandardMaterial
          map={pebbleTextures.map}
          bumpMap={pebbleTextures.bumpMap}
          bumpScale={0.02}
          roughness={0.88}
        />
      </mesh>

      {/* Caminería recta principal recortada en r = 5.40 m */}
      <mesh
        position={straightWalkTransform.pos}
        rotation={[0, straightWalkTransform.rotY, 0]}
        receiveShadow
      >
        <boxGeometry args={[1.55, 0.036, straightWalkTransform.length]} />
        <meshStandardMaterial
          map={pebbleTextures.map}
          bumpMap={pebbleTextures.bumpMap}
          bumpScale={0.02}
          roughness={0.88}
        />
      </mesh>

      {/* Franja estrecha de acera bajo el borde oeste del pasillo techado */}
      <mesh position={[1.85, 0.02, -3.7]} receiveShadow>
        <boxGeometry args={[0.7, 0.04, 8.6]} />
        <meshStandardMaterial map={concreteMap} roughness={0.86} />
      </mesh>
    </group>
  );
}

/** Muro perimetral norte: paños amarillo pastel y blanco con marcos rosa coral y cerca de ciclón */
function NorthPerimeterWall({
  chainLinkTex,
}: {
  chainLinkTex: THREE.CanvasTexture;
}) {
  const { z, xMin, xMax, wallHeight, fenceHeight } =
    BUILDING_CONFIG.site.northPerimeterWall;
  const totalLen = xMax - xMin;
  const panelCount = 9;
  const panelW = totalLen / panelCount;

  return (
    <group position={[0, 0, z]} name="north-perimeter-wall">
      {/* Franja inferior rosa coral */}
      <mesh position={[(xMin + xMax) / 2, 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[totalLen, 0.3, 0.22]} />
        <meshStandardMaterial color="#cf6e6b" roughness={0.85} />
      </mesh>
      {/* Franja superior rosa coral */}
      <mesh
        position={[(xMin + xMax) / 2, wallHeight - 0.12, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[totalLen, 0.24, 0.22]} />
        <meshStandardMaterial color="#cf6e6b" roughness={0.85} />
      </mesh>

      {/* Paños alternados amarillo pastel y blanco + pilastras coral */}
      {Array.from({ length: panelCount }).map((_, i) => {
        const px = xMin + (i + 0.5) * panelW;
        const isYellow = i % 2 === 0;
        return (
          <group key={i}>
            <mesh position={[px, wallHeight / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[panelW - 0.22, wallHeight - 0.45, 0.16]} />
              <meshStandardMaterial
                color={isYellow ? '#e5cc80' : '#eceae4'}
                roughness={0.88}
              />
            </mesh>
            {/* Pilastra rosa coral */}
            <mesh
              position={[xMin + i * panelW, wallHeight / 2, 0]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.24, wallHeight + 0.05, 0.24]} />
              <meshStandardMaterial color="#cf6e6b" roughness={0.84} />
            </mesh>
          </group>
        );
      })}

      {/* Albardilla continua sobre el muro */}
      <mesh
        position={[(xMin + xMax) / 2, wallHeight + 0.03, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[totalLen + 0.12, 0.06, 0.3]} />
        <meshStandardMaterial color="#d47b78" roughness={0.82} />
      </mesh>

      {/* Cerca de ciclón metálica superior + travesaños horizontales galvanizados */}
      <mesh position={[(xMin + xMax) / 2, wallHeight + fenceHeight / 2, 0]}>
        <planeGeometry args={[totalLen, fenceHeight]} />
        <meshStandardMaterial
          map={chainLinkTex}
          transparent
          alphaTest={0.25}
          side={THREE.DoubleSide}
          roughness={0.5}
          metalness={0.4}
        />
      </mesh>
      {[wallHeight + 0.08, wallHeight + fenceHeight].map((ry, idx) => (
        <mesh
          key={`rail-${idx}`}
          position={[(xMin + xMax) / 2, ry, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.02, 0.02, totalLen, 8]} />
          <meshStandardMaterial color="#9aa3ad" metalness={0.72} roughness={0.32} />
        </mesh>
      ))}
      {/* Tubos verticales de cerca de ciclón */}
      {Array.from({ length: panelCount + 1 }).map((_, i) => (
        <mesh
          key={`post-${i}`}
          position={[xMin + i * panelW, wallHeight + fenceHeight / 2, 0]}
        >
          <cylinderGeometry args={[0.025, 0.025, fenceHeight, 6]} />
          <meshStandardMaterial color="#9aa3ad" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

/** Arbusto bajo verde oscuro con racimos orgánicos irregulares de volúmenes sólidos suavizados */
function LowShrub({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  const clusters: {
    pos: [number, number, number];
    s: [number, number, number];
    rot: [number, number, number];
    color: string;
  }[] = [
    { pos: [0, 0.24, 0], s: [1.15, 0.85, 1.05], rot: [0.1, 0.3, 0.05], color: '#2a4820' },
    { pos: [0.24, 0.19, 0.14], s: [0.78, 0.65, 0.72], rot: [0.2, 1.1, -0.1], color: '#345728' },
    { pos: [-0.21, 0.18, -0.12], s: [0.72, 0.62, 0.8], rot: [-0.15, 0.7, 0.2], color: '#233e1a' },
    { pos: [-0.08, 0.29, 0.18], s: [0.64, 0.58, 0.62], rot: [0.3, -0.5, 0.1], color: '#3d632e' },
    { pos: [0.14, 0.15, -0.2], s: [0.6, 0.5, 0.65], rot: [0.05, 1.8, -0.15], color: '#2e5023' },
  ];

  return (
    <group position={position} scale={scale}>
      {clusters.map((c, idx) => (
        <mesh
          key={idx}
          position={c.pos}
          scale={c.s}
          rotation={c.rot}
          castShadow
          receiveShadow
        >
          <icosahedronGeometry args={[0.34, 1]} />
          <meshStandardMaterial color={c.color} roughness={0.88} flatShading={false} />
        </mesh>
      ))}
    </group>
  );
}

export function SiteEnvironment({
  showVegetation,
  showBatteryPitHole = false,
}: SiteEnvironmentProps) {
  const textures = useSceneTextures();
  const { street, flagpoles } = BUILDING_CONFIG.site;

  return (
    <group name="site-environment">
      {/* 1. Tierra seca compactada ocre rojizo (con hueco para anfiteatro y fosa PV opcional) */}
      <PatioEarthGround
        earthTextures={textures.earth}
        showBatteryPitHole={showBatteryPitHole}
      />

      {/* 2. Caminería exterior curva + tramo recto recortado en r = 5.40 m */}
      <ExteriorWalkways
        pebbleTextures={textures.pebble}
        concreteMap={textures.concrete.map}
      />

      {/* 3. Anfiteatro semicircular hundido */}
      <SunkenAmphitheater concreteTextures={textures.concrete} />

      {/* 4. Muro perimetral norte */}
      <NorthPerimeterWall chainLinkTex={textures.chainLink} />

      {/* 5. Dos astas blancas con bandera de Venezuela + base cónica de canto rodado */}
      <group position={[flagpoles.x, 0, flagpoles.z]} name="flagpoles-and-cairn">
        <mesh position={[0, flagpoles.height / 2, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.055, flagpoles.height, 10]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[0.78, flagpoles.height - 0.55, 0]} castShadow>
          <planeGeometry args={[1.5, 0.96]} />
          <meshStandardMaterial
            map={textures.flag}
            side={THREE.DoubleSide}
            roughness={0.7}
          />
        </mesh>

        <mesh position={[1.1, (flagpoles.height - 0.4) / 2, -0.3]} castShadow>
          <cylinderGeometry args={[0.038, 0.05, flagpoles.height - 0.4, 10]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.4} metalness={0.2} />
        </mesh>

        <group position={[-0.65, 0, 0.45]}>
          <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
            <coneGeometry args={[0.68, 1.1, 10]} />
            <meshStandardMaterial color="#8c8478" roughness={0.92} />
          </mesh>
          {Array.from({ length: 14 }).map((_, i) => {
            const ang = (i / 14) * Math.PI * 2;
            const h = (i % 3) * 0.28 + 0.16;
            const r = 0.58 - h * 0.45;
            return (
              <mesh
                key={i}
                position={[Math.cos(ang) * r, h, Math.sin(ang) * r]}
                castShadow
              >
                <dodecahedronGeometry args={[0.14, 0]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? '#a1988b' : '#736c62'}
                  roughness={0.9}
                />
              </mesh>
            );
          })}
        </group>
      </group>

      {/* 6. Grupo de 4 cauchos reciclados pintados rojo ladrillo (fuera del foso, en tierra ocre) */}
      <group position={[-0.1, 0, -6.2]} name="painted-tires">
        {[
          [0, 0.13, 0],
          [0.05, 0.38, -0.04],
          [0.68, 0.13, 0.12],
          [-0.55, 0.13, 0.32],
        ].map((pos, i) => (
          <mesh
            key={i}
            position={pos as [number, number, number]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            receiveShadow
          >
            <torusGeometry args={[0.28, 0.12, 10, 18]} />
            <meshStandardMaterial color="#9c3b30" roughness={0.78} />
          </mesh>
        ))}
      </group>

      {/* 7. Poste delgado metálico gris de alumbrado exterior */}
      <group position={[0.45, 0, -9.2]} name="patio-light-pole">
        <mesh position={[0, 2.3, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.055, 4.6, 10]} />
          <meshStandardMaterial color="#8d949c" metalness={0.65} roughness={0.4} />
        </mesh>
        <mesh position={[0, 4.6, 0.15]} castShadow>
          <boxGeometry args={[0.22, 0.06, 0.42]} />
          <meshStandardMaterial color="#4b5563" metalness={0.5} roughness={0.4} />
        </mesh>
      </group>

      {/* 8. Calle Este (x > +10.4) con acera/brocal biselado y línea discontinua */}
      <group name="east-street">
        <mesh position={[10.0, 0.04, 0]} receiveShadow>
          <boxGeometry args={[0.78, 0.08, street.zMax - street.zMin]} />
          <meshStandardMaterial map={textures.concrete.map} roughness={0.85} />
        </mesh>
        <mesh position={[10.39, 0.045, 0]} receiveShadow>
          <boxGeometry args={[0.12, 0.09, street.zMax - street.zMin]} />
          <meshStandardMaterial color="#a8acb0" roughness={0.8} />
        </mesh>
        <mesh
          position={[street.xStart + street.width / 2, 0.005, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[street.width, street.zMax - street.zMin]} />
          <meshStandardMaterial map={textures.asphalt} roughness={0.92} />
        </mesh>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh
            key={i}
            position={[street.xStart + street.width / 2, 0.015, -18 + i * 3.3]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[0.14, 1.7]} />
            <meshStandardMaterial color="#e5e7eb" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* 9. Vegetación / Palmeras y Arbustos (todos >= 5.55 m del centro del anfiteatro) */}
      {showVegetation && (
        <group name="vegetation">
          {/* Palma alta gruesa anillada pegada a fachada norte */}
          <PalmTree
            position={[-0.1, 0, 0.0]}
            height={9.8}
            trunkRadius={0.23}
            leanX={0.35}
            leanZ={-0.4}
            frondCount={15}
            seed={1}
          />

          {/* Grupo de 5 palmeras muy delgadas curvadas inclinándose desde fachada norte */}
          <PalmTree
            position={[-4.2, 0, 0.1]}
            height={5.8}
            trunkRadius={0.075}
            leanX={1.1}
            leanZ={-1.4}
            frondCount={10}
            seed={2}
          />
          <PalmTree
            position={[-4.45, 0, 0.15]}
            height={6.2}
            trunkRadius={0.07}
            leanX={0.8}
            leanZ={-1.6}
            frondCount={10}
            seed={3}
          />
          <PalmTree
            position={[-4.65, 0, 0.08]}
            height={5.5}
            trunkRadius={0.065}
            leanX={0.5}
            leanZ={-1.2}
            frondCount={9}
            seed={4}
          />
          <PalmTree
            position={[-4.85, 0, 0.12]}
            height={6.0}
            trunkRadius={0.07}
            leanX={0.25}
            leanZ={-1.5}
            frondCount={10}
            seed={5}
          />
          <PalmTree
            position={[-5.1, 0, 0.1]}
            height={5.3}
            trunkRadius={0.065}
            leanX={-0.1}
            leanZ={-1.1}
            frondCount={9}
            seed={6}
          />

          {/* 2 palmeras medianas cerca de esquina noroeste */}
          <PalmTree
            position={[-9.8, 0, -0.9]}
            height={5.0}
            trunkRadius={0.14}
            variant="fan"
            frondCount={12}
            seed={7}
          />
          <PalmTree
            position={[-10.2, 0, -1.6]}
            height={6.4}
            trunkRadius={0.15}
            leanX={-0.3}
            leanZ={-0.4}
            frondCount={12}
            seed={8}
          />

          {/* 1 palma muy alta, delgada y recta con copa seca afuera al este-sureste del anfiteatro */}
          <PalmTree
            position={[-1.4, 0, -5.6]}
            height={11.0}
            trunkRadius={0.13}
            leanX={-0.15}
            leanZ={0.1}
            variant="dry"
            frondCount={10}
            seed={9}
          />

          {/* 1 palma grande gruesa muy frondosa detrás de astas de bandera */}
          <PalmTree
            position={[0.8, 0, -10.2]}
            height={8.6}
            trunkRadius={0.24}
            leanX={0.2}
            leanZ={0.2}
            frondCount={20}
            seed={10}
          />

          {/* 2 palmas grandes frondosas detrás del muro perimetral norte */}
          <PalmTree
            position={[-7.8, 0, -14.5]}
            height={8.8}
            trunkRadius={0.24}
            frondCount={20}
            seed={11}
          />
          <PalmTree
            position={[-4.5, 0, -14.5]}
            height={8.2}
            trunkRadius={0.22}
            frondCount={18}
            seed={12}
          />

          {/* 2 palmeras jóvenes muy bajas (~1.2 m) en la tierra ocre */}
          <PalmTree
            position={[-3.6, 0, -2.2]}
            height={1.2}
            trunkRadius={0.05}
            variant="young"
            frondCount={8}
            seed={13}
          />
          <PalmTree
            position={[-0.7, 0, -5.8]}
            height={1.25}
            trunkRadius={0.05}
            variant="young"
            frondCount={8}
            seed={14}
          />

          {/* 4 arbustos bajos verde oscuro dispersos */}
          <LowShrub position={[-1.4, 0, -3.8]} scale={0.9} />
          <LowShrub position={[0.1, 0, -6.2]} scale={1.15} />
          <LowShrub position={[-3.1, 0, -1.2]} scale={0.85} />
          <LowShrub position={[1.9, 0, -8.5]} scale={0.9} />
        </group>
      )}
    </group>
  );
}
