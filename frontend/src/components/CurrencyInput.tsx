"use client";

import { formatBRLInput, parseBRLInput, sanitizeBRLTyping } from "@/lib/format";

interface CurrencyInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  allowZeroFormat?: boolean;
  className?: string;
}

export default function CurrencyInput({
  value,
  onChange,
  placeholder = "0,00",
  required = false,
  disabled = false,
  allowZeroFormat = false,
  className = "",
}: CurrencyInputProps) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none select-none">
        R$
      </span>
      <input
        type="text"
        inputMode="decimal"
        required={required}
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange(sanitizeBRLTyping(e.target.value))}
        onBlur={() => {
          if (!value.trim()) return;
          const parsed = parseBRLInput(value);
          if (parsed > 0 || allowZeroFormat) {
            onChange(formatBRLInput(parsed));
          } else {
            onChange("");
          }
        }}
        className={`w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm ${className}`}
      />
    </div>
  );
}
