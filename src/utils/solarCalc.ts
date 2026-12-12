export interface SolarPosition {
  /** Sun vector pointing FROM origin TOWARD the sun (normalized * distance) */
  position: [number, number, number];
  /** Elevation angle in degrees (above horizon) */
  elevationDeg: number;
  /** Azimuth angle in degrees (0=North, 90=East, 180=South, 270=West) */
  azimuthDeg: number;
  isDaylight: boolean;
}

export const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const MONTH_DAY_OF_YEAR = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349];

/**
 * Calcula posición solar aproximada para latitud tropical norte (11° N, Venezuela).
 * Sistema de coordenadas: -Z Norte, +Z Sur, +X Este, -X Oeste, +Y Arriba.
 */
export function calculateSolarPosition(
  hourDecimal: number,
  monthIndex: number,
  latitudeDeg = 11.0,
  distance = 45
): SolarPosition {
  const dayOfYear = MONTH_DAY_OF_YEAR[Math.max(0, Math.min(11, monthIndex))];
  const declRad =
    ((23.44 * Math.PI) / 180) * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const latRad = (latitudeDeg * Math.PI) / 180;

  // Hour angle: 12:00 = 0 rad, morning negative (East), afternoon positive (West)
  const hourAngleRad = ((hourDecimal - 12) * 15 * Math.PI) / 180;

  const sinElev =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
  const elevRad = Math.asin(Math.max(-1, Math.min(1, sinElev)));

  const cosElev = Math.cos(elevRad);
  // Azimuth from North clockwise:
  // sin(az) = -cos(decl)*sin(H)/cos(elev)  [+East, -West]
  // cos(az) = (sin(decl) - sin(lat)*sin(elev))/(cos(lat)*cos(elev)) [+North, -South]
  let azRad = 0;
  if (cosElev > 1e-4) {
    const sinAz = (-Math.cos(declRad) * Math.sin(hourAngleRad)) / cosElev;
    const cosAz =
      (Math.sin(declRad) - Math.sin(latRad) * sinElev) / (Math.cos(latRad) * cosElev);
    azRad = Math.atan2(sinAz, cosAz);
  }

  let azimuthDeg = ((azRad * 180) / Math.PI + 360) % 360;
  const elevationDeg = (elevRad * 180) / Math.PI;
  const clampedElevRad = Math.max(0.03, elevRad);

  // Convert azimuth (0=N/-Z, 90=E/+X, 180=S/+Z, 270=W/-X) to Three.js XYZ
  const horizDist = distance * Math.cos(clampedElevRad);
  const x = horizDist * Math.sin(azRad);
  const y = distance * Math.sin(clampedElevRad);
  const z = -horizDist * Math.cos(azRad);

  return {
    position: [x, y, z],
    elevationDeg: Number(elevationDeg.toFixed(1)),
    azimuthDeg: Number(azimuthDeg.toFixed(1)),
    isDaylight: elevationDeg > 0,
  };
}
