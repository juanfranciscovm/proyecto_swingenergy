import { RefObject } from 'react';
import { Compass } from 'lucide-react';

interface CompassRoseProps {
  needleRef: RefObject<HTMLDivElement>;
  azimuthTextRef: RefObject<HTMLSpanElement>;
  theme: 'light' | 'dark';
}

export function CompassRose({
  needleRef,
  azimuthTextRef,
  theme,
}: CompassRoseProps) {
  const isDark = theme === 'dark';

  return (
    <div
      className={`pointer-events-none fixed top-4 right-4 z-20 flex items-center gap-2.5 rounded-xl border px-3 py-2 shadow-lg backdrop-blur-md transition-colors ${
        isDark
          ? 'border-slate-700/75 bg-slate-900/80 text-slate-100'
          : 'border-slate-200/90 bg-white/85 text-slate-800'
      }`}
    >
      <div className="relative flex h-9 w-9 items-center justify-center rounded-full border border-current/20">
        <div
          ref={needleRef}
          className="flex h-full w-full items-center justify-center"
          style={{ transform: 'rotate(0deg)' }}
        >
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-bold leading-none text-red-500">N</span>
            <div className="mt-0.5 h-3 w-0.5 rounded-full bg-red-500" />
          </div>
        </div>
      </div>
      <div className="text-xs leading-tight">
        <div className="flex items-center gap-1 font-semibold">
          <Compass className="h-3.5 w-3.5 opacity-70" />
          <span>Norte (-Z)</span>
        </div>
        <div className="text-[11px] opacity-75">
          Cámara: <span ref={azimuthTextRef}>0°</span>
        </div>
      </div>
    </div>
  );
}
