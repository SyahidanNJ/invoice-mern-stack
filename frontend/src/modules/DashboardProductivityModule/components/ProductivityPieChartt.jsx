import React, { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Spin, Empty } from "antd";
import { PieChart, Pie, Cell, ResponsiveContainer, Sector } from "recharts";

const COLORS = ["#2563eb", "#f59e0b"];

const fmtNum = (val, decimals = 0) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(Number(val || 0));

const renderActiveShape = (props) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent, type } = props;
  const formattedVal =
    type === "volume"
      ? `${fmtNum(payload.value / 1000, 1)} Ton`
      : `${fmtNum(payload.value, 0)} ${type === "unit" ? "Unit" : "Trip"}`;

  return (
    <g>
      <text x={cx} y={cy - 8} textAnchor="middle" fill="#0f172a" fontSize={13} fontWeight={700}>
        {payload.name}
      </text>
      <text x={cx} y={cy + 11} textAnchor="middle" fill={fill} fontSize={13} fontWeight={700}>
        {formattedVal}
      </text>
      <text x={cx} y={cy + 27} textAnchor="middle" fill="#64748b" fontSize={11} fontWeight={600}>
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
        innerRadius={outerRadius + 5}
        outerRadius={outerRadius + 9}
        fill={fill}
      />
    </g>
  );
};

export default function OwnershipPieChart({ type = "unit" }) {
  const productivity = useSelector((state) => state.erp.productivity);
  const result = productivity?.result ?? [];
  const isLoading = productivity?.isLoading;
  const [activeIndex, setActiveIndex] = useState(0);

  const { chartData, total } = useMemo(() => {
    const counts = { "Delmar Group": 0, Sewa: 0 };
    for (const curr of Array.isArray(result) ? result : []) {
      const key =
        String(curr.status_kendaraan || "").toLowerCase() === "delmar group"
          ? "Delmar Group"
          : "Sewa";

      if (type === "unit") {
        counts[key] += 1;
      } else if (type === "frekuensi") {
        counts[key] += Number(curr.frekuensi) || 0;
      } else {
        counts[key] += Number(curr.volume_panen) || 0;
      }
    }

    const items = Object.entries(counts).map(([name, value]) => ({ name, value }));
    const sum = items.reduce((a, b) => a + b.value, 0);
    return { chartData: items, total: sum };
  }, [result, type]);

  if (isLoading) {
    return (
      <div style={{ height: 280, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Spin />
      </div>
    );
  }

  if (!result || result.length === 0 || total === 0) {
    return (
      <div style={{ height: 280, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Empty description="Tidak ada data" />
      </div>
    );
  }

  const formatSummaryVal = (v) =>
    type === "volume"
      ? `${fmtNum(v / 1000, 1)} Ton`
      : `${fmtNum(v, 0)} ${type === "unit" ? "unit" : "trip"}`;

  return (
    <div>
      <ResponsiveContainer width="100%" height={240}>
        <PieChart>
          <Pie
            activeIndex={activeIndex}
            activeShape={(props) => renderActiveShape({ ...props, type })}
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={62}
            outerRadius={90}
            paddingAngle={2}
            onMouseEnter={(_, index) => setActiveIndex(index)}
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${entry.name}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 10,
          marginTop: 8,
          paddingTop: 12,
          borderTop: "1px solid #f1f5f9",
        }}
      >
        {chartData.map((item, idx) => {
          const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : "0.0";
          const active = idx === activeIndex;
          return (
            <button
              key={item.name}
              type="button"
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => setActiveIndex(idx)}
              style={{
                background: active ? "#f8fafc" : "#ffffff",
                border: active ? "1px solid #cbd5e1" : "1px solid #e2e8f0",
                borderRadius: 10,
                padding: "8px 12px",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#64748b", fontWeight: 600 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: COLORS[idx] }} />
                {item.name}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                {formatSummaryVal(item.value)}{" "}
                <span style={{ fontSize: 12, fontWeight: 600, color: COLORS[idx] }}>({pct}%)</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
