import { BatteryCharging, Cpu, Sun, X } from 'lucide-react';
import { PvSelection, STRING_COLORS } from '../../config/pvConfig';

interface PvInspectionCardProps {
  selection: PvSelection;
  theme: 'light' | 'dark';
  onClose: () => void;
}

export function PvInspectionCard({
  selection,
  theme,
  onClose,
}: PvInspectionCardProps) {
  const isDark = theme === 'dark';
  const boxBg = isDark ? 'bg-slate-800/80' : 'bg-slate-100/90';

  let title = '';
  let subtitle = '';
  let rows: { label: string; value: string }[] = [];
  let Icon = Sun;
  let accentColor = '#f59e0b';

  if (selection.kind === 'string') {
    const sNum = selection.stringIndex + 1;
    const pStart = selection.stringIndex * 3 + 1;
    accentColor = STRING_COLORS[selection.stringIndex];
    title = `String ${sNum} (S${sNum})`;
    subtitle = `P${pStart}, P${pStart + 1}, P${pStart + 2} en serie (3S)`;
    rows = [
      { label: 'Potencia nominal', value: '3 × 700 W = 2.1 kWp' },
      { label: 'Tensión Vmp / Voc', value: '~122 Vmp / ~147 Voc' },
      { label: 'Corriente Imp', value: '~17.2 A' },
      { label: 'Módulo comercial', value: '700 W | ~2.38 × 1.30 m' },
    ];
  } else if (selection.kind === 'inverter') {
    Icon = Cpu;
    title = 'Inversor Híbrido 12 kW';
    subtitle = 'Fachada Oeste · Planta Baja';
    rows = [
      { label: 'Arreglo PV', value: '10.5 kWp (5P3S)' },
      { label: 'Banco Baterías', value: '48 V · 300 Ah (4S)' },
      { label: 'Salida AC', value: '12 kW · Circuito Consultorio' },
      { label: 'Protecciones', value: 'Combiner DC 5P + Breaker 250 A' },
    ];
  } else {
    Icon = BatteryCharging;
    title = 'Banco de Baterías 4S';
    subtitle = 'Fosa Oeste Impermeabilizada';
    rows = [
      { label: 'Módulos', value: '4 × 12 V 300 Ah LiFePO₄' },
      { label: 'Energía nominal', value: '14.4 kWh (48 V / 51.2 V)' },
      { label: 'Conexión serie', value: 'B1(-)→B2(+)→B3(-)→B4(+)' },
      { label: 'Salida principal', value: 'B1(+) rojo · B4(-) negro' },
    ];
  }

  return (
    <div
      className={`fixed bottom-4 right-4 z-20 w-80 rounded-xl border p-3.5 shadow-xl backdrop-blur-md transition-colors ${
        isDark
          ? 'border-amber-500/40 bg-slate-900/90 text-slate-100'
          : 'border-amber-500/50 bg-white/95 text-slate-800'
      }`}
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${accentColor}22`, color: accentColor }}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-500">
              Inspección Fotovoltaica
            </div>
            <h3 className="text-sm font-bold leading-tight">{title}</h3>
            <p className="text-[11px] opacity-70">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 opacity-60 hover:bg-current/10 hover:opacity-100"
          aria-label="Cerrar inspección PV"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-xs">
        {rows.map((r) => (
          <div key={r.label} className={`rounded-lg p-2 ${boxBg}`}>
            <div className="text-[10px] opacity-65">{r.label}</div>
            <div className="text-[11px] font-semibold">{r.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
