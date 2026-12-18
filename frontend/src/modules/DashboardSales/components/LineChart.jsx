import { Card, Empty } from "antd";
import {
  BarChart,
  Bar,
  LabelList,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const cardStyle = {
  height: "100%",
  borderRadius: 16,
  border: "1px solid #e2e8f0",
  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.05)",
};

export default function LineChart({ data = [], title }) {
  const sortedData = Array.isArray(data)
    ? [...data].sort((a, b) => Number(b.visits || 0) - Number(a.visits || 0))
    : [];

  const totalVisits = sortedData.reduce((s, d) => s + Number(d.visits || 0), 0);

  return (
    <Card style={cardStyle} bodyStyle={{ padding: "20px 24px" }}>
      <div style={{ marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>{title}</h3>
        <span style={{ fontSize: 12, color: "#64748b" }}>
          Total {totalVisits} kunjungan oleh {sortedData.length} anggota tim sales
        </span>
      </div>

      {sortedData.length === 0 ? (
        <div style={{ height: 300, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Empty description="Belum ada data kunjungan pada periode ini" />
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={sortedData} margin={{ top: 20, right: 16, left: 0, bottom: 12 }}>
            <defs>
              <linearGradient id="salesVisitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity={0.95} />
                <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.8} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#334155", fontSize: 12, fontWeight: 600 }}
              interval={0}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              width={44}
              tick={{ fill: "#64748b", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: "rgba(148, 163, 184, 0.1)" }}
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const row = payload[0]?.payload;
                return (
                  <div
                    style={{
                      background: "rgba(255,255,255,0.98)",
                      border: "1px solid #e2e8f0",
                      borderRadius: 10,
                      padding: "8px 12px",
                      boxShadow: "0 10px 25px rgba(15,23,42,0.12)",
                    }}
                  >
                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 13 }}>{row.name}</div>
                    <div style={{ fontSize: 12, color: "#2563eb", fontWeight: 600, marginTop: 2 }}>
                      {row.visits} Kunjungan
                    </div>
                  </div>
                );
              }}
            />
            <Bar dataKey="visits" fill="url(#salesVisitGrad)" radius={[8, 8, 0, 0]} maxBarSize={56}>
              <LabelList
                dataKey="visits"
                position="top"
                style={{ fill: "#0f172a", fontSize: 12, fontWeight: 700 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}
