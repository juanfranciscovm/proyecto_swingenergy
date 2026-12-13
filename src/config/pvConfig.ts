import { BUILDING_CONFIG } from './buildingConfig';

export type AppTab = 'base' | 'pv';
export type PvTiltMode = 'horiz-3' | 'vert-3';
export type PitCoverMode = 'open' | 'translucent' | 'closed';

export type PvSelection =
  | { kind: 'string'; stringIndex: number }
  | { kind: 'inverter' }
  | { kind: 'battery-bank' };

export const STRING_COLORS = [
  '#ef4444', // S1
  '#f59e0b', // S2
  '#10b981', // S3
  '#3b82f6', // S4
  '#a855f7', // S5
] as const;

const westWallX = BUILDING_CONFIG.horizontalWing.xMin; // -9.6
const eastWallX = BUILDING_CONFIG.horizontalWing.xMax; // +9.6
const southWallZ = BUILDING_CONFIG.horizontalWing.zMax; // +8.0
const southWallNorthEdgeZ = BUILDING_CONFIG.horizontalWing.zMin; // +0.6
const southWallLength = eastWallX - westWallX; // 19.2 m

const panelCount = 15;
const panelGap = 0.015;
const panelWidth = Math.min(
  1.26,
  (southWallLength - 0.09 - (panelCount - 1) * panelGap) / panelCount
);
const totalRowWidth = panelCount * panelWidth + (panelCount - 1) * panelGap;

const invZ = (southWallNorthEdgeZ + southWallZ) / 2; // +4.30

export const PV_CONFIG = {
  westWallX,
  eastWallX,
  southWallZ,
  southWallNorthEdgeZ,
  southWallLength,
  eaveY: BUILDING_CONFIG.heights.eaveY,
  groundY: BUILDING_CONFIG.heights.patioY,

  panels: {
    count: panelCount,
    powerW: 700,
    totalKwp: 10.5,
    strings: 5,
    panelsPerString: 3,
    orientation: 'portrait' as const,
    length: 2.38,
    width: panelWidth,
    thickness: 0.038,
    gap: panelGap,
    totalRowWidth,
    commercialSpec: '700 W | ~2.38 × 1.30 m',
    hingeY: 5.58,
    hingeZ: southWallZ + 0.12,
    defaultTiltDeg: 3,
    verticalTiltDeg: 87,
  },

  inverter: {
    powerKw: 12,
    width: 0.5, // Z span on west wall
    height: 0.72,
    depth: 0.24, // X projection from wall
    x: westWallX,
    y: 1.62,
    z: invZ,
  },

  combiner: {
    width: 0.28,
    height: 0.34,
    depth: 0.14,
    x: westWallX,
    y: 1.96,
    z: invZ + 0.68,
  },

  breaker: {
    width: 0.2,
    height: 0.24,
    depth: 0.12,
    x: westWallX,
    y: 0.88,
    z: invZ,
  },

  batteryPit: {
    count: 4,
    unitVoltage: 12,
    unitAh: 300,
    totalKwh: 14.4,
    systemVoltage: 48,
    pitX: westWallX - 1.55, // -11.15
    pitZ: invZ, // +4.30
    innerX: 1.4,
    innerZ: 1.8,
    depth: 0.55,
    wallThickness: 0.14,
    curbHeight: 0.08,
    batterySize: { x: 0.3, y: 0.28, z: 0.52 },
    platformTopY: -0.5,
  },
} as const;
