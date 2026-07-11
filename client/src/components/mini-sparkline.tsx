"use client";

import { Line, LineChart, ResponsiveContainer } from "recharts";

export function MiniSparkline({ data, positive }: { data: number[]; positive: boolean }) {
  return (
    <div className="h-8 w-20" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data.map((value, index) => ({ index, value }))}>
          <Line type="monotone" dataKey="value" stroke={positive ? "#059669" : "#e11d48"} strokeWidth={1.7} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
