import { useState, useEffect, useMemo } from "react";
import { DatePicker, Spin, Empty } from "antd";
import { PieChart, Pie, Cell, ResponsiveContainer, Sector } from "recharts";
import dayjs from "dayjs";
import { request } from "@/request";

const COLORS = [
  "#2563EB",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#F97316",
  "#6366F1",
  "#94A3B8",
];

const fmtTon = (kg, decimals = 1) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(kg || 0) / 1000);

const renderActiveShape = (props) => {
  const RADIAN = Math.PI / 180;
  const { cx, cy, midAngle, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent, value } = props;
  const sin = Math.sin(-RADIAN * midAngle);
  const cos = Math.cos(-RADIAN * midAngle);
  const sx = cx + (outerRadius + 8) * cos;
  const sy = cy + (outerRadius + 8) * sin;
  const mx = cx + (outerRadius + 24) * cos;
  const my = cy + (outerRadius + 24) * sin;
  const ex = mx + (cos >= 0 ? 1 : -1) * 18;
  const ey = my;
  const textAnchor = cos >= 0 ? "start" : "end";

  return (
    <g>
      <text x={cx} y={cy - 6} textAnchor="middle" fill="#0f172a" fontSize={13} fontWeight={700}>
        {payload.tag}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill={fill} fontSize={13} fontWeight={700}>
        {fmtTon(value, 1)} Ton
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
      <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={fill} fill="none" strokeWidth={1.5} />
      <circle cx={ex} cy={ey} r={2.5} fill={fill} stroke="none" />
      <text x={ex + (cos >= 0 ? 1 : -1) * 8} y={ey} textAnchor={textAnchor} fill="#0f172a" fontSize={12} fontWeight={600}>
        {payload.tag}
      </text>
      <text x={ex + (cos >= 0 ? 1 : -1) * 8} y={ey} dy={16} textAnchor={textAnchor} fill="#64748b" fontSize={11}>
        {`${fmtTon(value, 1)} t (${(percent * 100).toFixed(1)}%)`}
      </text>
    </g>
  );
};

export default function PanenPieChart({ title, filterMode = "tahun" }) {
  const [date, setDate] = useState(dayjs());
  const [statistics, setStatistics] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const fetchData = async (selectedDate = date) => {
    setIsLoading(true);
    try {
      const response = await request.panen_stats({
        entity: "panen",
        filterMode,
        options:
          filterMode === "tahun"
            ? { tahun: selectedDate.year() }
            : { tahun: selectedDate.year(), bulan: selectedDate.month() + 1 },
      });

      const formattedData = (Array.isArray(response) ? response : []).map((item) => ({
        tag: item.tambak,
        value: Number(item.total_berat || 0),
      }));

      setStatistics(formattedData);
      setActiveIndex(0);
    } catch (error) {
      console.error("Error fetching data:", error);
      setStatistics([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData(date);
  }, [date]);

  const totalValue = useMemo(
    () => statistics.reduce((sum, entry) => sum + entry.value, 0),
    [statistics]
  );

  return (
    <div
      className="whiteBox shadow"
      style={{
        background: "#ffffff",
        borderRadius: 16,
        padding: "24px 28px",
        border: "1px solid #e2e8f0",
        boxShadow: "0 4px 20px rgba(15, 23, 42, 0.05)",
        margin: "16px 0",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h3 style={{ color: "#0f172a", margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
          <span style={{ fontSize: 12, color: "#64748b" }}>
            Total: <strong>{fmtTon(totalValue, 1)} Ton</strong>
          </span>
        </div>

        <DatePicker
          value={date}
          allowClear={false}
          onChange={(value) => value && setDate(value)}
          picker={filterMode === "tahun" ? "year" : "month"}
          style={{ width: 125 }}
        />
      </div>

      {isLoading ? (
        <div style={{ height: 340, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Spin />
        </div>
      ) : statistics.length === 0 ? (
        <div style={{ height: 340, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Empty description="Belum ada data pada periode ini" />
        </div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                activeIndex={activeIndex}
                activeShape={renderActiveShape}
                data={statistics}
                dataKey="value"
                nameKey="tag"
                cx="50%"
                cy="50%"
                innerRadius={64}
                outerRadius={96}
                paddingAngle={1.5}
                onMouseEnter={(_, index) => setActiveIndex(index)}
              >
                {statistics.map((entry, index) => (
                  <Cell key={`cell-${entry.tag}-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
              gap: "6px 12px",
              marginTop: 10,
              paddingTop: 12,
              borderTop: "1px solid #f1f5f9",
            }}
          >
            {statistics.map((entry, index) => {
              const pct = totalValue > 0 ? ((entry.value / totalValue) * 100).toFixed(1) : "0.0";
              const active = index === activeIndex;
              return (
                <button
                  key={`${entry.tag}-${index}`}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => setActiveIndex(index)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 8px",
                    borderRadius: 6,
                    border: active ? "1px solid #cbd5e1" : "1px solid transparent",
                    background: active ? "#f8fafc" : "transparent",
                    cursor: "pointer",
                    fontSize: 12,
                    textAlign: "left",
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 6, color: "#334155", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: COLORS[index % COLORS.length], flexShrink: 0 }} />
                    {entry.tag}
                  </span>
                  <span style={{ color: "#64748b", fontWeight: 600, flexShrink: 0 }}>{pct}%</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
