export type CameraPresetId =
  | 'aerial'
  | 'pedestrian'
  | 'ground-cut'
  | 'waiting-room'
  | 'clinic'
  | 'roof-solar'
  | 'pv-general'
  | 'pv-panels'
  | 'pv-inverter'
  | 'pv-pit';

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
  {
    id: 'pv-general',
    label: 'PV General',
    position: [-17.5, 7.2, 13.5],
    target: [-3.2, 3.2, 6.2],
  },
  {
    id: 'pv-panels',
    label: 'Paneles (5×3S)',
    position: [0.0, 6.6, 17.8],
    target: [0.0, 5.1, 8.8],
  },
  {
    id: 'pv-inverter',
    label: 'Inversor y DC',
    position: [-13.8, 2.2, 4.9],
    target: [-9.6, 1.55, 4.35],
  },
  {
    id: 'pv-pit',
    label: 'Fosa Baterías',
    position: [-13.2, 2.35, 5.8],
    target: [-11.15, -0.35, 4.3],
  },
];
