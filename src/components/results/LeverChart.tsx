"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatSignedUsd } from "@/features/results/messaging";

export interface LeverChartDatum {
  key: string;
  label: string;
  value: number;
}

export interface LeverChartProps {
  data: LeverChartDatum[];
}

export default function LeverChart({ data }: LeverChartProps) {
  if (data.length === 0) {
    return null;
  }

  return (
    <div className="h-[220px] w-full" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: "#475569" }}
            tickFormatter={(v: number) => formatSignedUsd(v)}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={150}
            tick={{ fontSize: 11, fill: "#334155" }}
          />
          <Tooltip
            formatter={(value) => formatSignedUsd(Number(value ?? 0))}
            contentStyle={{
              borderRadius: "8px",
              borderColor: "#cbd5e1",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]}>
            {data.map((entry) => (
              <Cell
                key={entry.key}
                fill={
                  entry.value < 0
                    ? "#d97706"
                    : entry.key === "committed"
                      ? "#0f766e"
                      : "#059669"
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
