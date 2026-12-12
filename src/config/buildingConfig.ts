export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export type SlopeId =
  | 'vertiente-sur'
  | 'vertiente-norte'
  | 'vertiente-este'
  | 'vertiente-oeste';

export interface RoofSlopeSpec {
  id: SlopeId;
  name: string;
  azimuthDeg: number;
  orientationLabel: string;
  tiltDeg: number;
  areaM2: number;
  /** 4 vertices in counter-clockwise order looking from above */
  corners: [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple];
  center: Vec3Tuple;
}

/**
 * Parametrización centralizada en metros (1 unidad = 1 metro).
 * Ejes: +Y Arriba, -Z Norte, +Z Sur, +X Este, -X Oeste.
 */
export const BUILDING_CONFIG = {
  // Cotas generales del edificio en L invertida (┘)
  horizontalWing: {
    xMin: -9.6,
    xMax: 9.6,
    zMin: 0.6,
    zMax: 8.0,
    exposedNorthXMax: 2.2,
  },
  verticalWing: {
    xMin: 2.2,
    xMax: 9.6,
    zMin: -8.0,
    zMax: 8.0,
    exposedWestZMax: 0.6,
  },
  innerCorner: {
    x: 2.2,
    z: 0.6,
  },

  // Alturas y espesores
  heights: {
    patioY: 0.0,
    interiorSlabY: 0.10,
    groundFloorCeilingY: 2.90,
    intermediateSlabThickness: 0.20,
    upperFloorY: 3.10,
    eaveY: 6.10,
    ridgeY: 8.0,
    roofThickness: 0.12,
    plinthHeight: 0.12,
  },
  walls: {
    exteriorThickness: 0.20,
    interiorThickness: 0.15,
  },
  roof: {
    overhang: 0.50,
    halfSpan: 4.20, // (7.4 + 2 * 0.5) / 2 = 4.20 m
    rise: 1.90, // 8.0 - 6.1
    ridgeX: 5.90, // (1.7 + 10.1) / 2
    ridgeZ: 4.30, // (0.1 + 8.5) / 2
  },

  // Distribución exacta de planta baja
  rooms: {
    otraHabitacion: {
      xMin: -9.6,
      xMax: -4.9,
      zMin: 0.6,
      zMax: 8.0,
      labelPos: { x: -7.25, y: 1.8, z: 4.3 } as Vec3Tuple,
    },
    salaEspera: {
      xMin: -4.9,
      xMax: 2.2,
      zMin: 0.6,
      zMax: 4.1,
      labelPos: { x: -1.35, y: 1.8, z: 2.35 } as Vec3Tuple,
    },
    consultorio: {
      xMin: -4.9,
      xMax: 2.2,
      zMin: 4.1,
      zMax: 8.0,
      labelPos: { x: -1.35, y: 1.8, z: 6.05 } as Vec3Tuple,
    },
    pasilloTechado: {
      xMin: 2.2,
      xMax: 9.6,
      zMin: -8.0,
      zMax: 8.0,
      labelPos: { x: 5.9, y: 1.8, z: -2.0 } as Vec3Tuple,
    },
  },

  // Vanos exactos en planta baja
  openings: {
    // Entrada exterior a sala de espera (muro norte z = 0.6)
    waitingRoomExtDoor: {
      xMin: 0.7,
      xMax: 1.9,
      yMin: 0.10,
      yMax: 2.30,
      z: 0.6,
    },
    // Acceso lateral desde pasillo techado (muro x = 2.2)
    waitingRoomSideAccess: {
      x: 2.2,
      zMin: 1.7,
      zMax: 3.1,
      yMin: 0.10,
      yMax: 2.30,
    },
    // Ventana amplia sala de espera (muro norte z = 0.6)
    waitingRoomWindow: {
      xMin: -3.7,
      xMax: -0.5,
      sillY: 0.95,
      height: 1.35,
      z: 0.6,
    },
    // Puerta interna hacia el consultorio (muro z = 4.1)
    clinicInternalDoor: {
      xMin: -1.85,
      xMax: -0.85,
      yMin: 0.10,
      yMax: 2.25,
      z: 4.1,
    },
    // Ventana vertical pequeña doble paño en fachada norte (Otra habitación)
    northSmallDoubleWindow: {
      xMin: -5.95,
      xMax: -5.30,
      sillY: 1.20,
      height: 1.10,
      z: 0.6,
    },
    // Ventana horizontal mediana cerrada en fachada norte (Otra habitación)
    northMediumClosedWindow: {
      xMin: -8.70,
      xMax: -6.60,
      sillY: 0.95,
      height: 1.35,
      z: 0.6,
    },
  },

  // Ventanal corrido de planta alta
  upperRibbonWindow: {
    yMin: 4.05,
    yMax: 5.35,
  },

  // Mobiliario e inventario cerrado de planta baja
  furniture: {
    waitingChairs: {
      count: 5,
      z: 1.05,
      xStart: -3.5,
      xEnd: -0.7,
    },
    waitingLights: [
      { x: -2.8, y: 2.88, z: 2.35 },
      { x: 0.5, y: 2.88, z: 2.35 },
    ],
    clinicLights: [
      { x: -2.7, y: 2.88, z: 5.1 },
      { x: 0.4, y: 2.88, z: 5.1 },
      { x: -2.7, y: 2.88, z: 6.9 },
      { x: 0.4, y: 2.88, z: 6.9 },
    ],
    dentalChair: {
      x: -1.45,
      z: 6.10,
    },
    cabinets: {
      xMin: -4.80,
      xMax: -4.25,
      zMin: 4.80,
      zMax: 7.30,
    },
    desk: {
      xMin: 0.50,
      xMax: 1.15,
      zMin: 5.45,
      zMax: 6.85,
      height: 0.75,
    },
    deskChair: {
      x: 1.58,
      z: 6.15,
    },
  },

  // Entorno inmediato
  site: {
    groundWidth: 46,
    groundDepth: 42,
    amphitheater: {
      centerX: -6.7,
      centerZ: -8.4,
      yaw: 0.42,
      radius: 4.40,
      innerRadius: 4.20,
      wallHeight: 1.05,
      recessDepth: 1.44,
    },
    northPerimeterWall: {
      z: -12.8,
      xMin: -18.0,
      xMax: 10.5,
      wallHeight: 2.3,
      fenceHeight: 1.2,
    },
    flagpoles: {
      x: 0.2,
      z: -8.2,
      height: 6.4,
    },
    street: {
      xStart: 10.4,
      width: 9.0,
      zMin: -21,
      zMax: 21,
    },
    latitudeDeg: 11.0, // Latitud tropical norte (Venezuela)
  },
} as const;

/** Calcula el área de un cuadrilátero 3D plano mediante dos triángulos. */
function quadArea3D(
  a: Vec3Tuple,
  b: Vec3Tuple,
  c: Vec3Tuple,
  d: Vec3Tuple
): number {
  const triArea = (p1: Vec3Tuple, p2: Vec3Tuple, p3: Vec3Tuple) => {
    const ux = p2.x - p1.x;
    const uy = p2.y - p1.y;
    const uz = p2.z - p1.z;
    const vx = p3.x - p1.x;
    const vy = p3.y - p1.y;
    const vz = p3.z - p1.z;
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    return 0.5 * Math.sqrt(cx * cx + cy * cy + cz * cz);
  };
  return triArea(a, b, c) + triArea(a, c, d);
}

/**
 * Genera las 4 vertientes exactas y coplanares del techo en L
 * directamente desde BUILDING_CONFIG.
 */
export function computeRoofSlopes(): RoofSlopeSpec[] {
  const { horizontalWing, verticalWing, heights, roof } = BUILDING_CONFIG;
  const ov = roof.overhang;
  const eaveY = heights.eaveY;
  const ridgeY = heights.ridgeY;

  const xWestOuter = horizontalWing.xMin - ov; // -10.1
  const xEastOuter = horizontalWing.xMax + ov; // +10.1
  const xValleyEave = verticalWing.xMin - ov; // +1.7

  const zSouthOuter = horizontalWing.zMax + ov; // +8.5
  const zNorthHorizEave = horizontalWing.zMin - ov; // +0.1
  const zNorthVertEave = verticalWing.zMin - ov; // -8.5

  const rx = roof.ridgeX; // +5.9
  const rz = roof.ridgeZ; // +4.3

  const tiltDeg = Number(
    ((Math.atan2(roof.rise, roof.halfSpan) * 180) / Math.PI).toFixed(1)
  );

  const surCorners: [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple] = [
    { x: xWestOuter, y: eaveY, z: zSouthOuter },
    { x: xEastOuter, y: eaveY, z: zSouthOuter },
    { x: rx, y: ridgeY, z: rz },
    { x: xWestOuter, y: ridgeY, z: rz },
  ];

  const norteCorners: [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple] = [
    { x: xValleyEave, y: eaveY, z: zNorthHorizEave },
    { x: xWestOuter, y: eaveY, z: zNorthHorizEave },
    { x: xWestOuter, y: ridgeY, z: rz },
    { x: rx, y: ridgeY, z: rz },
  ];

  const esteCorners: [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple] = [
    { x: xEastOuter, y: eaveY, z: zSouthOuter },
    { x: xEastOuter, y: eaveY, z: zNorthVertEave },
    { x: rx, y: ridgeY, z: zNorthVertEave },
    { x: rx, y: ridgeY, z: rz },
  ];

  const oesteCorners: [Vec3Tuple, Vec3Tuple, Vec3Tuple, Vec3Tuple] = [
    { x: xValleyEave, y: eaveY, z: zNorthVertEave },
    { x: xValleyEave, y: eaveY, z: zNorthHorizEave },
    { x: rx, y: ridgeY, z: rz },
    { x: rx, y: ridgeY, z: zNorthVertEave },
  ];

  const avgCenter = (pts: Vec3Tuple[]): Vec3Tuple => ({
    x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
    y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
    z: pts.reduce((s, p) => s + p.z, 0) / pts.length,
  });

  return [
    {
      id: 'vertiente-sur',
      name: 'Vertiente Sur',
      azimuthDeg: 180,
      orientationLabel: 'Sur (180°)',
      tiltDeg,
      areaM2: Number(quadArea3D(...surCorners).toFixed(1)),
      corners: surCorners,
      center: avgCenter(surCorners),
    },
    {
      id: 'vertiente-norte',
      name: 'Vertiente Norte',
      azimuthDeg: 0,
      orientationLabel: 'Norte (0°)',
      tiltDeg,
      areaM2: Number(quadArea3D(...norteCorners).toFixed(1)),
      corners: norteCorners,
      center: avgCenter(norteCorners),
    },
    {
      id: 'vertiente-este',
      name: 'Vertiente Este',
      azimuthDeg: 90,
      orientationLabel: 'Este (90°)',
      tiltDeg,
      areaM2: Number(quadArea3D(...esteCorners).toFixed(1)),
      corners: esteCorners,
      center: avgCenter(esteCorners),
    },
    {
      id: 'vertiente-oeste',
      name: 'Vertiente Oeste',
      azimuthDeg: 270,
      orientationLabel: 'Oeste (270°)',
      tiltDeg,
      areaM2: Number(quadArea3D(...oesteCorners).toFixed(1)),
      corners: oesteCorners,
      center: avgCenter(oesteCorners),
    },
  ];
}
