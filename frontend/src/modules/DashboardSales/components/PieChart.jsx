import { useState } from "react";
import { Card, Empty } from "antd";
import { PieChart as RePieChart, Pie, Cell, ResponsiveContainer, Sector } from "recharts";

const COLORS = ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899"];

const cardStyle = {
  height: "100%",
  borderRadius: 16,
  border: "1px solid #e2e8f0",
  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.05)",
};

const renderActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent, value } = props;
  return (
    <g>
      <text x={cx} y={cy - 8} textAnchor="middle" fill="#0f172a" fontSize={12} fontWeight={700}>
        {payload.name}
      </text>
      <text x={cx} y={cy + 10} textAnchor="middle" fill={fill} fontSize={15} fontWeight={700}>
        {value} Siklus
      </text>
      <text x={cx} y={cy + 26} textAnchor="middle" fill="#64748b" fontSize={11} fontWeight={600}>
        {(percent * 100).toFixed(1)}%
      </text>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
      <Sector
        cx={cx}
        cy={cy}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius={outerRadius + 4}
        outerRadius={outerRadius + 8}
        fill={fill}
      />
    </g>
  );
};

export default function PieChart({ data = [], title }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const items = Array.isArray(data) ? data : [];
  const total = items.reduce((sum, item) => sum + Number(item.value || 0), 0);

  return (
    <Card style={cardStyle} bodyStyle={{ padding: "20px 24px" }}>
      <div style={{ marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>{title}</h3>
        <span style={{ fontSize: 12, color: "#64748b" }}>Total: {total} observasi siklus DOC</span>
      </div>

      {items.length === 0 || total === 0 ? (
        <div style={{ height: 300, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Empty description="Belum ada data distribusi DOC" />
        </div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={215}>
            <RePieChart>
              <Pie
                activeIndex={activeIndex}
                activeShape={renderActiveShape}
                data={items}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={58}
                outerRadius={84}
                paddingAngle={2}
                onMouseEnter={(_, idx) => setActiveIndex(idx)}
              >
                {items.map((entry, idx) => (
                  <Cell key={`doc-${entry.name}-${idx}`} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
            </RePieChart>
          </ResponsiveContainer>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8, paddingTop: 10, borderTop: "1px solid #f1f5f9" }}>
            {items.map((item, idx) => {
              const pct = total > 0 ? ((Number(item.value || 0) / total) * 100).toFixed(1) : "0.0";
              const active = idx === activeIndex;
              return (
                <button
                  key={item.name}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: active ? "1px solid #cbd5e1" : "1px solid transparent",
                    background: active ? "#f8fafc" : "transparent",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 8, color: "#334155", fontWeight: 600 }}>
                    <span style={{ width: 9, height: 9, borderRadius: 2, background: COLORS[idx % COLORS.length] }} />
                    {item.name}
                  </span>
                  <span style={{ color: "#0f172a", fontWeight: 700 }}>
                    {item.value} <span style={{ color: "#64748b", fontWeight: 500 }}>({pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
}
