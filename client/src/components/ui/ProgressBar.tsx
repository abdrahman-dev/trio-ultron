interface ProgressBarProps {
  label: string;
  value: number;
  max?: number;
}

export function ProgressBar({ label, value, max = 1 }: ProgressBarProps) {
  const percent = max === 0 ? 0 : Math.round((value / max) * 100);

  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">{label}</span>
        <span className="font-mono text-muted">{percent}%</span>
      </div>
      <progress
        value={value}
        max={max}
        aria-label={label}
        className="mt-2 h-2 w-full overflow-hidden rounded-pill [&::-moz-progress-bar]:rounded-pill [&::-moz-progress-bar]:bg-brand [&::-webkit-progress-bar]:rounded-pill [&::-webkit-progress-bar]:bg-edge [&::-webkit-progress-value]:rounded-pill [&::-webkit-progress-value]:bg-brand"
      >
        {percent}%
      </progress>
    </div>
  );
}
