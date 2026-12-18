import React, { useMemo } from "react";
import { useSelector } from "react-redux";
import { Spin, Empty } from "antd";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const fmtNum = (val, decimals = 1) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(Number(val || 0));

export default function ProductivityLineChart({ types = "single" }) {
  const productivity = useSelector((state) => state.erp.productivity);
  const result = productivity?.result ?? [];
  const isLoading = productivity?.isLoading;

  const chartData = useMemo(() => {
    const normalized = (Array.isArray(result) ? result : []).map((item, idx) => {
      const panenTon = (parseFloat(item.volume_panen) || 0) / 1000;
      const bongkarTon = (parseFloat(item.volume_bongkar) || 0) / 1000;
      return {
        label: item.nopol || item.nama || `Unit-${idx + 1}`,
        status: item.status_kendaraan || "Sewa",
        frekuensi: parseFloat(item.frekuensi) || 0,
        panenTon: Number(panenTon.toFixed(2)),
        bongkarTon: Number(bongkarTon.toFixed(2)),
      };
    });

    const sorted = [...normalized].sort((a, b) =>
      types === "dual" ? b.panenTon - a.panenTon : b.frekuensi - a.frekuensi
    );

    return sorted.slice(0, 15);
  }, [result, types]);

  if (isLoading) {
    return (
      <div style={{ height: 320, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Spin />
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div style={{ height: 320, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Empty description="Tidak ada data truk pada periode ini" />
      </div>
    );
  }

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;
    const row = payload[0]?.payload;
    if (!row) return null;

    return (
      <div
        style={{
          background: "rgba(255,255,255,0.98)",
          border: "1px solid #e2e8f0",
          borderRadius: 10,
          padding: "10px 14px",
          boxShadow: "0 10px 25px rgba(15,23,42,0.12)",
          minWidth: 205,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <strong style={{ color: "#0f172a", fontSize: 13 }}>{row.label}</strong>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: "1px 7px",
              borderRadius: 6,
              background: row.status === "Delmar Group" ? "#dbeafe" : "#fef3c7",
              color: row.status === "Delmar Group" ? "#1d4ed8" : "#b45309",
            }}
          >
            {row.status}
          </span>
        </div>
        <div style={{ fontSize: 12, color: "#475569", display: "flex", flexDirection: "column", gap: 3 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Frekuensi</span>
            <strong style={{ color: "#2563eb" }}>{fmtNum(row.frekuensi, 0)} trip</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Volume Panen</span>
            <strong style={{ color: "#0284c7" }}>{fmtNum(row.panenTon, 2)} Ton</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Volume Bongkar</span>
            <strong style={{ color: "#059669" }}>{fmtNum(row.bongkarTon, 2)} Ton</strong>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <ResponsiveContainer width="100%" height={330}>
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 26 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            interval={0}
            angle={-25}
            textAnchor="end"
            height={60}
            tick={{ fill: "#475569", fontSize: 11, fontWeight: 600 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={62}
            tick={{ fill: "#64748b", fontSize: 11 }}
            tickFormatter={(v) => (types === "dual" ? `${fmtNum(v, 0)} t` : fmtNum(v, 0))}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(148,163,184,0.1)" }} />

          {types === "single" ? (
            <Bar dataKey="frekuensi" name="Frekuensi" radius={[6, 6, 0, 0]} maxBarSize={34}>
              {chartData.map((entry, idx) => (
                <Cell
                  key={`${entry.label}-${idx}`}
                  fill={entry.status === "Delmar Group" ? "#2563eb" : "#f59e0b"}
                />
              ))}
            </Bar>
          ) : (
            <>
              <Bar dataKey="panenTon" name="Panen (Ton)" fill="#0284c7" radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Bar dataKey="bongkarTon" name="Bongkar (Ton)" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={22} />
            </>
          )}
        </BarChart>
      </ResponsiveContainer>

      <div
        style={{
          display: "flex",
          justifyContent: "center",
          flexWrap: "wrap",
          gap: "8px 20px",
          paddingTop: 10,
          borderTop: "1px solid #f1f5f9",
          fontSize: 12,
          color: "#475569",
        }}
      >
        {types === "single" ? (
          <>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "#2563eb" }} />
              Armada Delmar Group
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "#f59e0b" }} />
              Armada Sewa
            </span>
          </>
        ) : (
          <>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "#0284c7" }} />
              Volume Panen (Ton)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "#10b981" }} />
              Volume Bongkar (Ton)
            </span>
          </>
        )}
      </div>
    </div>
  );
}
