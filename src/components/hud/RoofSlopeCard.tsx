import { X, Sun } from 'lucide-react';
import { RoofSlopeSpec } from '../../config/buildingConfig';

interface RoofSlopeCardProps {
  slope: RoofSlopeSpec;
  theme: 'light' | 'dark';
  onClose: () => void;
}

export function RoofSlopeCard({ slope, theme, onClose }: RoofSlopeCardProps) {
  const isDark = theme === 'dark';

  return (
    <div
      className={`fixed bottom-4 right-4 z-20 w-72 rounded-xl border p-3.5 shadow-xl backdrop-blur-md transition-colors ${
        isDark
          ? 'border-amber-500/40 bg-slate-900/90 text-slate-100'
          : 'border-amber-500/50 bg-white/95 text-slate-800'
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500">
            <Sun className="h-4 w-4" />
          </span>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-500">
              Inspección de Cubierta
            </div>
            <h3 className="text-sm font-bold leading-tight">{slope.name}</h3>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 opacity-60 hover:bg-current/10 hover:opacity-100"
          aria-label="Cerrar tarjeta de vertiente"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div
          className={`rounded-lg p-2 ${
            isDark ? 'bg-slate-800/80' : 'bg-slate-100/90'
          }`}
        >
          <div className="text-[10px] opacity-65">Orientación / Azimut</div>
          <div className="font-semibold">{slope.orientationLabel}</div>
        </div>
        <div
          className={`rounded-lg p-2 ${
            isDark ? 'bg-slate-800/80' : 'bg-slate-100/90'
          }`}
        >
          <div className="text-[10px] opacity-65">Inclinación</div>
          <div className="font-semibold">{slope.tiltDeg}°</div>
        </div>
        <div
          className={`col-span-2 flex items-center justify-between rounded-lg p-2 ${
            isDark ? 'bg-slate-800/80' : 'bg-slate-100/90'
          }`}
        >
          <span className="text-[11px] opacity-70">Área geométrica estimada</span>
          <span className="text-sm font-bold text-amber-500">{slope.areaM2} m²</span>
        </div>
      </div>
    </div>
  );
}
