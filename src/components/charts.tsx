"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { inrCompact } from "@/lib/format";

const COLORS = ["#172033", "#0E9A6C", "#B7791F", "#C44E4A", "#3B6EA5", "#6B5B95"];

function money(value: number) {
  return inrCompact(Number(value));
}

export function Trend({ rows }: { rows: { week: string; confirmedCumulative: number; invoiced: number; collected: number; outstanding: number }[] }) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#E4E0D4" vertical={false} />
          <XAxis dataKey="week" tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={money} tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} width={64} />
          <Tooltip formatter={(value) => money(Number(value))} contentStyle={{ border: "1px solid #E4E0D4", borderRadius: 12, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="confirmedCumulative" name="Confirmed cash" stroke="#172033" strokeWidth={1.8} dot={false} />
          <Line type="monotone" dataKey="invoiced" name="Invoiced" stroke="#B7791F" strokeWidth={1.6} dot={false} />
          <Line type="monotone" dataKey="collected" name="Collected" stroke="#0E9A6C" strokeWidth={1.8} dot={false} />
          <Line type="monotone" dataKey="outstanding" name="Outstanding" stroke="#C44E4A" strokeWidth={1.4} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MoneyBars({ rows, valueKey = "value", nameKey = "name" }: { rows: Record<string, string | number>[]; valueKey?: string; nameKey?: string }) {
  if (!rows.length) return <EmptyPlot />;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 24 }}>
          <CartesianGrid stroke="#E4E0D4" vertical={false} />
          <XAxis dataKey={nameKey} tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} interval={0} angle={-18} textAnchor="end" height={48} />
          <YAxis tickFormatter={money} tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} width={64} />
          <Tooltip formatter={(value) => money(Number(value))} contentStyle={{ border: "1px solid #E4E0D4", borderRadius: 12, fontSize: 12 }} />
          <Bar dataKey={valueKey} radius={[6, 6, 0, 0]}>
            {rows.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CountBars({ rows }: { rows: { name: string; value: number }[] }) {
  if (!rows.length) return <EmptyPlot />;
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="#E4E0D4" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ border: "1px solid #E4E0D4", borderRadius: 12, fontSize: 12 }} />
          <Bar dataKey="value" fill="#172033" radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StackBars({ rows, keys }: { rows: Record<string, string | number>[]; keys: { key: string; label: string; color: string }[] }) {
  if (!rows.length) return <EmptyPlot />;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 24 }}>
          <CartesianGrid stroke="#E4E0D4" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} interval={0} angle={-18} textAnchor="end" height={48} />
          <YAxis tickFormatter={money} tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} width={64} />
          <Tooltip formatter={(value) => money(Number(value))} contentStyle={{ border: "1px solid #E4E0D4", borderRadius: 12, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {keys.map((item) => <Bar key={item.key} dataKey={item.key} name={item.label} stackId="a" fill={item.color} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GroupBars({ rows, keys }: { rows: Record<string, string | number>[]; keys: { key: string; label: string; color: string }[] }) {
  if (!rows.length) return <EmptyPlot />;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="#E4E0D4" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={money} tick={{ fontSize: 11, fill: "#667184" }} axisLine={false} tickLine={false} width={64} />
          <Tooltip formatter={(value) => money(Number(value))} contentStyle={{ border: "1px solid #E4E0D4", borderRadius: 12, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {keys.map((item) => <Bar key={item.key} dataKey={item.key} name={item.label} fill={item.color} radius={[6, 6, 0, 0]} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Mix({ rows, money: asMoney = false }: { rows: { name: string; value: number }[]; money?: boolean }) {
  const data = rows.filter((row) => Number(row.value) > 0);
  if (!data.length) return <EmptyPlot />;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={2}>
            {data.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
          </Pie>
          <Tooltip formatter={(value) => (asMoney ? money(Number(value)) : Number(value).toLocaleString("en-IN"))} contentStyle={{ border: "1px solid #E4E0D4", borderRadius: 12, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function EmptyPlot() {
  return <p className="px-5 py-10 text-center text-sm text-muted">No series to plot on this snapshot.</p>;
}
