"use client";

import * as React from "react";

export interface PercentInputProps {
  id: string;
  label: string;
  value: number | "";
  onChange: (next: number | "") => void;
  onBlur?: () => void;
  error?: string;
  helperText?: string;
  inferred?: boolean;
  disabled?: boolean;
}

export function PercentInput({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  inferred = false,
  disabled = false,
}: PercentInputProps) {
  const displayValue =
    value === "" ? "" : String(Math.round(value * 10000) / 100);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {label}
        </label>
        {inferred ? (
          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
            Inferred
          </span>
        ) : null}
      </div>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          max={100}
          step="1"
          disabled={disabled}
          value={displayValue}
          onBlur={onBlur}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") {
              onChange("");
              return;
            }
            const parsed = Number(raw);
            if (!Number.isFinite(parsed)) {
              return;
            }
            // Convert percentage (0..100) to domain fraction (0..1)
            onChange(parsed / 100);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : helperText ? `${id}-help` : undefined}
          className={`w-full rounded-md border bg-white px-3 py-2 pr-8 text-sm tabular-nums text-slate-900 shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:cursor-not-allowed disabled:bg-slate-50 ${
            error ? "border-red-500" : "border-slate-300"
          }`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-500"
        >
          %
        </span>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-xs text-red-600">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${id}-help`} className="text-xs text-slate-500">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
