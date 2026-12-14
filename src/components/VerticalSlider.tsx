import React, { useRef } from 'react';

interface VerticalSliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  accentColor?: string;
  topLabel?: string;
  bottomLabel?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
  testId?: string;
}

export const VerticalSlider: React.FC<VerticalSliderProps> = ({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  accentColor = '#9E2A3B',
  topLabel = '浓',
  bottomLabel = '淡',
  disabled = false,
  onChange,
  testId
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const clamped = Math.max(min, Math.min(max, value));
  const ratio = max > min ? (clamped - min) / (max - min) : 0;

  const updateFromClientY = (clientY: number) => {
    if (disabled || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    if (rect.height <= 0) return;
    // Top = max, Bottom = min
    const rawRatio = 1 - (clientY - rect.top) / rect.height;
    const clampedRatio = Math.max(0, Math.min(1, rawRatio));
    const rawVal = min + clampedRatio * (max - min);
    const stepped = Math.round(rawVal / step) * step;
    onChange(Math.max(min, Math.min(max, Number(stepped.toFixed(4)))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromClientY(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.buttons === 0) return;
    updateFromClientY(e.clientY);
  };

  return (
    <div
      className={`h-full w-full min-h-0 overflow-hidden flex flex-col items-center gap-1 select-none ${
        disabled ? 'opacity-45 pointer-events-none' : ''
      }`}
    >
      <span className="shrink-0 text-[10px] font-bold text-[#1A1615] tabular-nums leading-none">
        {Math.round(clamped * 100)}%
      </span>
      <span className="shrink-0 text-[9px] font-medium text-[#6E625E] leading-none">{topLabel}</span>

      <div className="flex-1 min-h-[38px] w-8 my-0.5 py-3 flex items-center justify-center">
        <div
          ref={trackRef}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={clamped}
          aria-orientation="vertical"
          data-testid={testId}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
              e.preventDefault();
              onChange(Math.min(max, Number((clamped + step * 5).toFixed(4))));
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
              e.preventDefault();
              onChange(Math.max(min, Number((clamped - step * 5).toFixed(4))));
            }
          }}
          className="relative h-full w-full flex items-center justify-center cursor-ns-resize touch-none"
        >
          {/* Background vertical rail */}
          <div className="relative h-full w-2 rounded-full bg-[#E5DAD6] overflow-hidden shadow-inner">
            {/* Active filled bar from bottom upward */}
            <div
              className="absolute inset-x-0 bottom-0 rounded-full transition-[height] duration-75"
              style={{
                height: `${(ratio * 100).toFixed(1)}%`,
                backgroundColor: accentColor
              }}
            />
          </div>

          {/* Circular thumb */}
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 translate-y-1/2 h-4 w-4 rounded-full bg-white shadow-md ring-1 ring-black/5 transition-[bottom] duration-75"
            style={{
              bottom: `${(ratio * 100).toFixed(1)}%`,
              border: `2.5px solid ${accentColor}`
            }}
          />
        </div>
      </div>

      <span className="shrink-0 text-[9px] font-medium text-[#6E625E] leading-none">{bottomLabel}</span>
    </div>
  );
};
