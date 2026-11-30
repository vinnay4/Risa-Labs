"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { inrCompact } from "@/lib/format";

export function Trend({ rows }: { rows: { week: string; confirmedCumulative: number; invoiced: number; collected: number; outstanding: number }[] }) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#E4E0D4" vertical={false} />
          <XAxis dataKey="week" tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(value) => inrCompact(Number(value))} tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} width={64} />
          <Tooltip formatter={(value) => inrCompact(Number(value))} contentStyle={{ border: "1px solid #E4E0D4", borderRadius: 12, fontSize: 12 }} />
          <Line type="monotone" dataKey="confirmedCumulative" name="Confirmed cash" stroke="#172033" strokeWidth={1.8} dot={false} />
          <Line type="monotone" dataKey="invoiced" name="Invoiced" stroke="#B7791F" strokeWidth={1.6} dot={false} />
          <Line type="monotone" dataKey="collected" name="Collected" stroke="#0E9A6C" strokeWidth={1.8} dot={false} />
          <Line type="monotone" dataKey="outstanding" name="Outstanding" stroke="#C44E4A" strokeWidth={1.4} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
