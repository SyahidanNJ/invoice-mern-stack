import { useState, useEffect, useMemo } from "react";
import { DatePicker, Spin, Segmented, Select, Empty } from "antd";
import {
  Line,
  Bar,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import dayjs from "dayjs";
import { request } from "@/request";

const { Option } = Select;

const BULAN_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const BULAN_FULL = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const EXECUTIVE_PALETTE = [
  "#2563EB",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#F97316",
  "#6366F1",
  "#06B6D4",
  "#84CC16",
  "#E11D48",
];

const LAINNYA_COLOR = "#94A3B8";

const fmtTon = (val, decimals = 2) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(Number(val || 0));

const cardStyle = {
  background: "#ffffff",
  borderRadius: 16,
  padding: "24px 28px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.05)",
  margin: "16px 0",
};

const kpiChipStyle = {
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  borderRadius: 10,
  padding: "10px 14px",
  flex: "1 1 160px",
  minWidth: 150,
};

export default function PanenChart({ title = "Tren Panen" }) {
  const [year, setYear] = useState(dayjs().year());
  const [rawRows, setRawRows] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState("total"); // 'total' | 'tambak'
  const [tambakScope, setTambakScope] = useState("top8"); // 'top8' | 'custom'
  const [manualTambaks, setManualTambaks] = useState([]);

  const fetchData = async (selectedYear = year) => {
    setIsLoading(true);
    try {
      const response = await request.barchart({
        entity: "panen",
        options: { tahun: selectedYear },
      });
      setRawRows(Array.isArray(response) ? response : []);
    } catch (error) {
      console.error("Error fetching data:", error);
      setRawRows([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData(year);
  }, [year]);

  // Urutkan tambak berdasarkan total tonase tahunan (terbesar dulu)
  const tambakRanking = useMemo(() => {
    const totals = new Map();
    for (const row of rawRows) {
      const name = String(row.tambak || "Tanpa Nama").trim();
      const ton = (parseFloat(row.total_berat) || 0) / 1000;
      totals.set(name, (totals.get(name) || 0) + ton);
    }
    return Array.from(totals.entries())
      .map(([name, totalTon]) => ({ name, totalTon }))
      .sort((a, b) => b.totalTon - a.totalTon);
  }, [rawRows]);

  const allTambakNames = useMemo(
    () => tambakRanking.map((t) => t.name),
    [tambakRanking]
  );

  // Default pilih Top 5 tambak saat beralih ke mode manual
  useEffect(() => {
    if (tambakScope === "custom" && manualTambaks.length === 0 && allTambakNames.length > 0) {
      setManualTambaks(allTambakNames.slice(0, 5));
    }
  }, [tambakScope, allTambakNames, manualTambaks.length]);

  const { chartData, activeSeries, kpi } = useMemo(() => {
    const topSet = new Set(allTambakNames.slice(0, 8));
    const customSet = new Set(manualTambaks);

    const monthBuckets = Array.from({ length: 12 }, (_, i) => ({
      bulan: `${year}-${String(i + 1).padStart(2, "0")}`,
      namaBulan: BULAN_NAMES[i],
      namaBulanFull: BULAN_FULL[i],
      total: 0,
      otherTotal: 0,
      byTambak: {},
    }));

    const bucketMap = new Map(monthBuckets.map((m) => [m.bulan, m]));
    let hasOther = false;

    for (const row of rawRows) {
      const bucket = bucketMap.get(row.bulan);
      if (!bucket) continue;
      const name = String(row.tambak || "Tanpa Nama").trim();
      const ton = (parseFloat(row.total_berat) || 0) / 1000;
      if (ton <= 0) continue;

      bucket.total += ton;

      if (viewMode === "tambak") {
        if (tambakScope === "top8") {
          if (topSet.has(name)) {
            bucket.byTambak[name] = (bucket.byTambak[name] || 0) + ton;
          } else {
            bucket.otherTotal += ton;
            hasOther = true;
          }
        } else if (customSet.has(name)) {
          bucket.byTambak[name] = (bucket.byTambak[name] || 0) + ton;
        }
      }
    }

    let series = [];
    if (viewMode === "tambak") {
      const names =
        tambakScope === "top8"
          ? allTambakNames.slice(0, 8)
          : allTambakNames.filter((n) => customSet.has(n));

      series = names.map((name, idx) => ({
        key: name,
        color: EXECUTIVE_PALETTE[idx % EXECUTIVE_PALETTE.length],
      }));

      if (tambakScope === "top8" && hasOther) {
        series.push({ key: "Tambak Lainnya", color: LAINNYA_COLOR, isOther: true });
      }
    }

    const formatted = monthBuckets.map((b, idx) => {
      const row = {
        bulan: b.bulan,
        namaBulan: b.namaBulan,
        namaBulanFull: b.namaBulanFull,
        total: Number(b.total.toFixed(2)),
        prevTotal: idx > 0 ? Number(monthBuckets[idx - 1].total.toFixed(2)) : null,
      };
      if (viewMode === "tambak") {
        let filteredMonthTotal = 0;
        for (const s of series) {
          const val = s.isOther ? b.otherTotal : (b.byTambak[s.key] || 0);
          row[s.key] = Number(val.toFixed(2));
          filteredMonthTotal += val;
        }
        row.displayTotal = Number(filteredMonthTotal.toFixed(2));
      } else {
        row.displayTotal = row.total;
      }
      return row;
    });

    const grandTotal = formatted.reduce((sum, r) => sum + r.displayTotal, 0);
    const activeMonths = formatted.filter((r) => r.displayTotal > 0);
    const avgPerMonth = activeMonths.length > 0 ? grandTotal / activeMonths.length : 0;
    const peak = formatted.reduce(
      (best, cur) => (cur.displayTotal > best.displayTotal ? cur : best),
      { namaBulanFull: "-", displayTotal: 0 }
    );

    return {
      chartData: formatted,
      activeSeries: series,
      kpi: {
        grandTotal,
        avgPerMonth,
        peakLabel: peak.displayTotal > 0 ? `${peak.namaBulanFull} (${fmtTon(peak.displayTotal, 1)} t)` : "-",
        activeTambakCount: allTambakNames.length,
      },
    };
  }, [rawRows, year, viewMode, tambakScope, manualTambaks, allTambakNames]);

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;
    const row = payload[0]?.payload;
    if (!row) return null;

    if (viewMode === "total") {
      const val = row.total || 0;
      const prev = row.prevTotal;
      let momText = null;
      let momColor = "#64748b";
      if (prev && prev > 0) {
        const pct = ((val - prev) / prev) * 100;
        momText = `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}% vs bln lalu`;
        momColor = pct >= 0 ? "#059669" : "#dc2626";
      }

      return (
        <div
          style={{
            background: "rgba(255,255,255,0.98)",
            border: "1px solid #e2e8f0",
            borderRadius: 10,
            padding: "10px 14px",
            boxShadow: "0 10px 25px rgba(15,23,42,0.12)",
            minWidth: 185,
          }}
        >
          <div style={{ fontWeight: 700, color: "#0f172a", marginBottom: 4, fontSize: 13 }}>
            {row.namaBulanFull} {year}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
            <span style={{ color: "#475569", fontSize: 12 }}>Total Panen</span>
            <span style={{ fontWeight: 700, color: "#2563eb", fontSize: 14 }}>{fmtTon(val)} Ton</span>
          </div>
          {momText && (
            <div style={{ marginTop: 4, fontSize: 11, fontWeight: 600, color: momColor }}>
              {momText}
            </div>
          )}
        </div>
      );
    }

    const items = payload
      .filter((entry) => Number(entry.value) > 0)
      .sort((a, b) => Number(b.value) - Number(a.value));

    const visibleItems = items.slice(0, 10);
    const hiddenCount = items.length - visibleItems.length;

    return (
      <div
        style={{
          background: "rgba(255,255,255,0.98)",
          border: "1px solid #e2e8f0",
          borderRadius: 10,
          padding: "10px 14px",
          boxShadow: "0 10px 25px rgba(15,23,42,0.12)",
          minWidth: 230,
          maxWidth: 290,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid #f1f5f9",
            paddingBottom: 6,
            marginBottom: 6,
          }}
        >
          <span style={{ fontWeight: 700, color: "#0f172a", fontSize: 13 }}>
            {row.namaBulanFull} {year}
          </span>
          <span style={{ fontWeight: 700, color: "#2563eb", fontSize: 12 }}>
            {fmtTon(row.displayTotal)} Ton
          </span>
        </div>
        {visibleItems.length === 0 ? (
          <div style={{ fontSize: 12, color: "#94a3b8" }}>Tidak ada panen</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {visibleItems.map((entry) => (
              <div
                key={entry.dataKey}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 12 }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 6, color: "#334155", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: entry.color, flexShrink: 0 }} />
                  {entry.name}
                </span>
                <span style={{ fontWeight: 600, color: "#0f172a", flexShrink: 0 }}>
                  {fmtTon(entry.value)} t
                </span>
              </div>
            ))}
            {hiddenCount > 0 && (
              <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                +{hiddenCount} tambak lainnya
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="whiteBox shadow" style={cardStyle}>
      {/* Header & Controls */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 16,
        }}
      >
        <div>
          <h3 style={{ color: "#0f172a", margin: 0, fontSize: 18, fontWeight: 700 }}>
            {title}
          </h3>
          <span style={{ color: "#64748b", fontSize: 12 }}>
            Tahun {year} &bull; {kpi.activeTambakCount} Tambak Aktif &bull; Satuan Tonase (Ton)
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <DatePicker
            picker="year"
            allowClear={false}
            value={dayjs(`${year}-01-01`, "YYYY-MM-DD")}
            onChange={(d) => d && setYear(d.year())}
            style={{ width: 100 }}
          />
          <Segmented
            value={viewMode}
            onChange={setViewMode}
            options={[
              { label: "Total Bulanan", value: "total" },
              { label: "Per Tambak", value: "tambak" },
            ]}
          />
        </div>
      </div>

      {/* Filter tambahan saat mode Per Tambak */}
      {viewMode === "tambak" && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 12,
            marginBottom: 16,
            padding: "10px 14px",
            background: "#f8fafc",
            borderRadius: 10,
            border: "1px solid #e2e8f0",
          }}
        >
          <Segmented
            size="small"
            value={tambakScope}
            onChange={setTambakScope}
            options={[
              { label: "Top 8 + Lainnya", value: "top8" },
              { label: "Pilih Tambak", value: "custom" },
            ]}
          />
          {tambakScope === "custom" && (
            <Select
              mode="multiple"
              allowClear
              showSearch
              maxTagCount="responsive"
              style={{ flex: 1, minWidth: 240 }}
              placeholder="Cari & pilih tambak..."
              value={manualTambaks}
              onChange={setManualTambaks}
            >
              {tambakRanking.map((t) => (
                <Option key={t.name} value={t.name}>
                  {t.name} ({fmtTon(t.totalTon, 1)} t)
                </Option>
              ))}
            </Select>
          )}
        </div>
      )}

      {/* KPI Summary Strip */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
        <div style={kpiChipStyle}>
          <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>
            {viewMode === "tambak" && tambakScope === "custom" ? "Total Pilihan" : `Total Panen ${year}`}
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
            {fmtTon(kpi.grandTotal)} <span style={{ fontSize: 12, fontWeight: 500, color: "#64748b" }}>Ton</span>
          </div>
        </div>
        <div style={kpiChipStyle}>
          <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>
            Rata-rata / Bulan Aktif
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#2563eb", marginTop: 2 }}>
            {fmtTon(kpi.avgPerMonth)} <span style={{ fontSize: 12, fontWeight: 500, color: "#64748b" }}>Ton</span>
          </div>
        </div>
        <div style={kpiChipStyle}>
          <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>
            Puncak Panen
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#059669", marginTop: 5 }}>
            {kpi.peakLabel}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div style={{ height: 380, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Spin size="large" />
        </div>
      ) : rawRows.length === 0 ? (
        <div style={{ padding: "48px 0" }}>
          <Empty description={`Belum ada data panen untuk tahun ${year}`} />
        </div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={360}>
            <ComposedChart data={chartData} margin={{ top: 12, right: 16, left: 8, bottom: 4 }}>
              <defs>
                <linearGradient id="panenBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.78} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
              <XAxis
                dataKey="namaBulan"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12, fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={72}
                tick={{ fill: "#64748b", fontSize: 12 }}
                tickFormatter={(value) => `${fmtTon(value, 0)} t`}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.1)" }} />

              {viewMode === "total" ? (
                <>
                  <Bar
                    dataKey="total"
                    name="Total Panen"
                    fill="url(#panenBarGrad)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    name="Tren"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: "#ffffff", stroke: "#f59e0b", strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: "#f59e0b", stroke: "#ffffff", strokeWidth: 2 }}
                  />
                </>
              ) : (
                activeSeries.map((s, idx) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    stackId="panen"
                    fill={s.color}
                    name={s.key}
                    maxBarSize={44}
                    radius={idx === activeSeries.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                  />
                ))
              )}
            </ComposedChart>
          </ResponsiveContainer>

          {/* Clean bottom legend (never overlaps chart or Y-axis) */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "8px 18px",
              marginTop: 14,
              paddingTop: 12,
              borderTop: "1px solid #f1f5f9",
            }}
          >
            {viewMode === "total" ? (
              <>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#475569", fontWeight: 500 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: "#2563eb" }} />
                  Volume Panen (Ton)
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#475569", fontWeight: 500 }}>
                  <span style={{ width: 14, height: 3, borderRadius: 2, background: "#f59e0b" }} />
                  Garis Tren Bulanan
                </span>
              </>
            ) : (
              activeSeries.map((s) => (
                <span
                  key={s.key}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#334155", fontWeight: 500 }}
                >
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: s.color }} />
                  {s.key}
                </span>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
