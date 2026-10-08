import { Minus, Plus } from "lucide-react";

export interface QuantityStepperProps {
  value: number;
  min?: number;
  max: number;
  disabled?: boolean;
  label?: string;
  size?: "sm" | "md";
  onChange: (next: number) => void;
}

export function clampQuantity(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function QuantityStepper({
  value,
  min = 1,
  max,
  disabled = false,
  label = "Quantity",
  size = "md",
  onChange,
}: QuantityStepperProps) {
  const current = clampQuantity(value, min, max);
  const height = size === "sm" ? "h-10" : "h-12";
  const buttonWidth = size === "sm" ? "w-10" : "w-12";

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex ${height} items-center rounded-md border border-line bg-surface ${disabled ? "opacity-50" : ""}`}
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={disabled || current <= min}
        onClick={() => onChange(clampQuantity(current - 1, min, max))}
        className={`grid h-full ${buttonWidth} place-items-center rounded-l-md hover:bg-brand-50 disabled:opacity-30`}
      >
        <Minus aria-hidden="true" size={15} />
      </button>
      <output aria-live="polite" className="min-w-8 text-center text-sm font-semibold tabular-nums">
        {current}
      </output>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={disabled || current >= max}
        onClick={() => onChange(clampQuantity(current + 1, min, max))}
        className={`grid h-full ${buttonWidth} place-items-center rounded-r-md hover:bg-brand-50 disabled:opacity-30`}
      >
        <Plus aria-hidden="true" size={15} />
      </button>
    </div>
  );
}
