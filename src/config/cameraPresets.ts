export type CameraPresetId =
  | 'aerial'
  | 'pedestrian'
  | 'ground-cut'
  | 'waiting-room'
  | 'clinic'
  | 'roof-solar';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'aerial',
    label: 'Aérea (Satelital)',
    position: [0, 32, 17],
    target: [0, 1.0, -1.5],
  },
  {
    id: 'pedestrian',
    label: 'Peatonal (Patio)',
    position: [1.9, 1.85, 0.25],
    target: [-3.2, 2.4, -7.2],
  },
  {
    id: 'ground-cut',
    label: 'Corte Planta Baja',
    position: [-7.5, 16.5, 11.5],
    target: [-1.2, 1.0, 3.8],
  },
  {
    id: 'waiting-room',
    label: 'Sala de espera',
    position: [1.4, 2.35, 3.7],
    target: [-2.2, 1.05, 1.65],
  },
  {
    id: 'clinic',
    label: 'Consultorio',
    position: [1.75, 2.45, 7.5],
    target: [-2.1, 0.9, 5.85],
  },
  {
    id: 'roof-solar',
    label: 'Cubierta (Solar)',
    position: [-11, 18.5, 13.5],
    target: [1.5, 6.8, 0.5],
  },
];
