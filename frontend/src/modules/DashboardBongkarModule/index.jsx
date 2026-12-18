import { useState, useEffect, useMemo } from "react";
import { DatePicker, Spin, Segmented, Empty, Row, Col, Progress } from "antd";
import {
  Bar,
  Line,
  Area,
  AreaChart,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import dayjs from "dayjs";
import { request } from "@/request";

const BULAN_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const BULAN_FULL = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const PABRIK_PALETTE = [
  "#0284c7",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#94a3b8", // Lainnya
];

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
  flex: "1 1 180px",
  minWidth: 160,
};

const fmtNum = (val, decimals = 1) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(Number(val || 0));

const fmtRpCompact = (val) => {
  const n = Number(val || 0);
  if (n >= 1e12) return `Rp ${fmtNum(n / 1e12, 2)} T`;
  if (n >= 1e9) return `Rp ${fmtNum(n / 1e9, 2)} M`;
  if (n >= 1e6) return `Rp ${fmtNum(n / 1e6, 1)} Jt`;
  if (n >= 1e3) return `Rp ${fmtNum(n / 1e3, 0)} Rb`;
  return `Rp ${fmtNum(n, 0)}`;
};

const fmtRpFull = (val) =>
  `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Number(val || 0))}`;

export default function BongkarChart({ title = "Dashboard Bongkar & Penjualan" }) {
  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [rawRows, setRawRows] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [groupBy, setGroupBy] = useState("bulanan"); // 'harian' | 'bulanan' | 'tahunan'
  const [kriteria, setKriteria] = useState("berat_bongkar"); // 'berat_bongkar' | 'sub_total'
  const [seriesMode, setSeriesMode] = useState("top6"); // 'top6' | 'total'

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const params = {
        tahun: selectedDate.format("YYYY"),
        kriteria,
        groupBy,
        groupByPabrik: "true",
      };
      if (groupBy === "harian") {
        params.bulan = selectedDate.format("MM");
      }

      const response = await request.bongkarBarchart({
        entity: "bongkar",
        options: params,
      });

      setRawRows(Array.isArray(response) ? response : []);
    } catch (error) {
      console.error("Error fetching bongkar chart data:", error);
      setRawRows([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedDate, groupBy, kriteria]);

  const isWeight = kriteria === "berat_bongkar";
  const toDisplayUnit = (rawVal) => (isWeight ? rawVal / 1000 : rawVal); // Kg -> Ton

  const formatMetric = (val) => (isWeight ? `${fmtNum(val, 1)} Ton` : fmtRpCompact(val));
  const formatMetricExact = (val) => (isWeight ? `${fmtNum(val, 2)} Ton` : fmtRpFull(val));

  const { chartData, seriesList, factoryRanking, kpi } = useMemo(() => {
    // 1. Hitung kontribusi per pabrik
    const factoryTotals = new Map();
    for (const row of rawRows) {
      const pabrik = String(row.nama_pabrik || "Tanpa Pabrik").trim();
      const rawVal = parseFloat(row[`total_${kriteria}`]) || 0;
      if (rawVal <= 0) continue;
      factoryTotals.set(pabrik, (factoryTotals.get(pabrik) || 0) + toDisplayUnit(rawVal));
    }

    const ranking = Array.from(factoryTotals.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);

    const top6Names = ranking.slice(0, 6).map((r) => r.name);
    const top6Set = new Set(top6Names);
    const hasLainnya = ranking.length > 6;

    // 2. Bangun slot periode
    let slots = [];
    if (groupBy === "harian") {
      const daysInMonth = selectedDate.daysInMonth();
      const prefix = selectedDate.format("YYYY-MM");
      slots = Array.from({ length: daysInMonth }, (_, i) => {
        const dd = String(i + 1).padStart(2, "0");
        return {
          key: `${prefix}-${dd}`,
          name: dd,
          fullLabel: `${dd} ${BULAN_FULL[selectedDate.month()]} ${selectedDate.year()}`,
        };
      });
    } else if (groupBy === "bulanan") {
      const yr = selectedDate.format("YYYY");
      slots = BULAN_SHORT.map((lbl, idx) => ({
        key: `${yr}-${String(idx + 1).padStart(2, "0")}`,
        name: lbl,
        fullLabel: `${BULAN_FULL[idx]} ${yr}`,
      }));
    } else {
      const years = [...new Set(rawRows.map((r) => String(r.tahun || "")).filter(Boolean))].sort();
      slots = years.map((yr) => ({ key: yr, name: yr, fullLabel: `Tahun ${yr}` }));
    }

    const slotMap = new Map(
      slots.map((s) => [s.key, { ...s, total: 0, lainnya: 0, byFactory: {} }])
    );

    for (const row of rawRows) {
      const slotKey =
        groupBy === "harian"
          ? String(row.tanggal || "").slice(0, 10)
          : groupBy === "bulanan"
            ? String(row.bulan || "")
            : String(row.tahun || "");

      const bucket = slotMap.get(slotKey);
      if (!bucket) continue;

      const pabrik = String(row.nama_pabrik || "Tanpa Pabrik").trim();
      const val = toDisplayUnit(parseFloat(row[`total_${kriteria}`]) || 0);
      if (val <= 0) continue;

      bucket.total += val;
      if (top6Set.has(pabrik)) {
        bucket.byFactory[pabrik] = (bucket.byFactory[pabrik] || 0) + val;
      } else {
        bucket.lainnya += val;
      }
    }

    const sList = top6Names.map((name, idx) => ({
      key: name,
      color: PABRIK_PALETTE[idx],
    }));
    if (hasLainnya) {
      sList.push({ key: "Pabrik Lainnya", color: PABRIK_PALETTE[6], isOther: true });
    }

    const formatted = Array.from(slotMap.values()).map((b) => {
      const out = {
        name: b.name,
        fullLabel: b.fullLabel,
        total: Number(b.total.toFixed(2)),
      };
      for (const s of sList) {
        const val = s.isOther ? b.lainnya : (b.byFactory[s.key] || 0);
        out[s.key] = Number(val.toFixed(2));
      }
      return out;
    });

    const grandTotal = formatted.reduce((sum, r) => sum + r.total, 0);
    const activeSlots = formatted.filter((r) => r.total > 0);
    const avgPeriod = activeSlots.length > 0 ? grandTotal / activeSlots.length : 0;
    const peak = formatted.reduce(
      (best, cur) => (cur.total > best.total ? cur : best),
      { fullLabel: "-", total: 0 }
    );
    const topFactory = ranking[0];
    const topShare = grandTotal > 0 && topFactory ? ((topFactory.total / grandTotal) * 100).toFixed(1) : "0.0";

    return {
      chartData: formatted,
      seriesList: sList,
      factoryRanking: ranking.map((r) => ({
        ...r,
        share: grandTotal > 0 ? (r.total / grandTotal) * 100 : 0,
      })),
      kpi: {
        grandTotal,
        avgPeriod,
        peakText: peak.total > 0 ? `${peak.fullLabel} (${formatMetric(peak.total)})` : "-",
        topFactoryText: topFactory ? `${topFactory.name} (${topShare}%)` : "-",
        factoryCount: ranking.length,
      },
    };
  }, [rawRows, groupBy, kriteria, selectedDate]);

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;
    const row = payload[0]?.payload;
    if (!row) return null;

    if (seriesMode === "total") {
      return (
        <div
          style={{
            background: "rgba(255,255,255,0.98)",
            border: "1px solid #e2e8f0",
            borderRadius: 10,
            padding: "10px 14px",
            boxShadow: "0 10px 25px rgba(15,23,42,0.12)",
            minWidth: 190,
          }}
        >
          <div style={{ fontWeight: 700, color: "#0f172a", marginBottom: 4, fontSize: 13 }}>
            {row.fullLabel}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13 }}>
            <span style={{ color: "#64748b" }}>{isWeight ? "Total Bongkar" : "Total Nilai"}</span>
            <strong style={{ color: "#0284c7" }}>{formatMetricExact(row.total)}</strong>
          </div>
        </div>
      );
    }

    const items = payload
      .filter((p) => Number(p.value) > 0)
      .sort((a, b) => Number(b.value) - Number(a.value));

    return (
      <div
        style={{
          background: "rgba(255,255,255,0.98)",
          border: "1px solid #e2e8f0",
          borderRadius: 10,
          padding: "10px 14px",
          boxShadow: "0 10px 25px rgba(15,23,42,0.12)",
          minWidth: 230,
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
          <span style={{ fontWeight: 700, color: "#0f172a", fontSize: 13 }}>{row.fullLabel}</span>
          <span style={{ fontWeight: 700, color: "#0284c7", fontSize: 12 }}>
            {formatMetric(row.total)}
          </span>
        </div>
        {items.length === 0 ? (
          <div style={{ fontSize: 12, color: "#94a3b8" }}>Tidak ada transaksi bongkar</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {items.map((entry) => (
              <div
                key={entry.dataKey}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, fontSize: 12 }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 6, color: "#334155" }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: entry.color }} />
                  {entry.name}
                </span>
                <strong style={{ color: "#0f172a" }}>{formatMetricExact(entry.value)}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto" }}>
      <div className="whiteBox shadow" style={cardStyle}>
        {/* Header & Filter Bar */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            marginBottom: 18,
          }}
        >
          <div>
            <h3 style={{ color: "#0f172a", margin: 0, fontSize: 18, fontWeight: 700 }}>
              {title}
            </h3>
            <span style={{ color: "#64748b", fontSize: 12 }}>
              {groupBy === "tahunan"
                ? "Rekapitulasi Lintas Tahun"
                : groupBy === "bulanan"
                  ? `Tahun ${selectedDate.year()}`
                  : `Bulan ${BULAN_FULL[selectedDate.month()]} ${selectedDate.year()}`}{" "}
              &bull; {kpi.factoryCount} Pabrik Tujuan
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            {groupBy !== "tahunan" && (
              <DatePicker
                picker={groupBy === "bulanan" ? "year" : "month"}
                value={selectedDate}
                onChange={(d) => d && setSelectedDate(d)}
                allowClear={false}
                style={{ width: groupBy === "bulanan" ? 95 : 130 }}
              />
            )}
            <Segmented
              value={kriteria}
              onChange={setKriteria}
              options={[
                { label: "Berat (Ton)", value: "berat_bongkar" },
                { label: "Omzet (Rp)", value: "sub_total" },
              ]}
            />
            <Segmented
              value={groupBy}
              onChange={setGroupBy}
              options={[
                { label: "Harian", value: "harian" },
                { label: "Bulanan", value: "bulanan" },
                { label: "Tahunan", value: "tahunan" },
              ]}
            />
            <Segmented
              value={seriesMode}
              onChange={setSeriesMode}
              options={[
                { label: "Per Pabrik", value: "top6" },
                { label: "Total", value: "total" },
              ]}
            />
          </div>
        </div>

        {/* KPI Strip */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>
              {isWeight ? "Total Berat Bongkar" : "Total Omzet Bongkar"}
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
              {formatMetric(kpi.grandTotal)}
            </div>
          </div>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>
              Rata-rata / {groupBy === "harian" ? "Hari Aktif" : groupBy === "bulanan" ? "Bulan Aktif" : "Tahun"}
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#0284c7", marginTop: 2 }}>
              {formatMetric(kpi.avgPeriod)}
            </div>
          </div>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>
              Puncak Transaksi
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#059669", marginTop: 5 }}>
              {kpi.peakText}
            </div>
          </div>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>
              Pabrik Terbesar
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#7c3aed", marginTop: 5 }}>
              {kpi.topFactoryText}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div style={{ height: 380, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Spin size="large" />
          </div>
        ) : rawRows.length === 0 ? (
          <div style={{ padding: "48px 0" }}>
            <Empty description="Belum ada data bongkar untuk periode ini" />
          </div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={360}>
              {seriesMode === "total" ? (
                <AreaChart data={chartData} margin={{ top: 12, right: 16, left: 10, bottom: 4 }}>
                  <defs>
                    <linearGradient id="bongkarAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={84}
                    tick={{ fill: "#64748b", fontSize: 12 }}
                    tickFormatter={(v) => (isWeight ? `${fmtNum(v, 0)} t` : fmtRpCompact(v))}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    fill="url(#bongkarAreaGrad)"
                    dot={{ r: 3.5, fill: "#ffffff", stroke: "#0284c7", strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: "#0284c7", stroke: "#ffffff", strokeWidth: 2 }}
                  />
                </AreaChart>
              ) : (
                <ComposedChart data={chartData} margin={{ top: 12, right: 16, left: 10, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={84}
                    tick={{ fill: "#64748b", fontSize: 12 }}
                    tickFormatter={(v) => (isWeight ? `${fmtNum(v, 0)} t` : fmtRpCompact(v))}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(148,163,184,0.1)" }} />
                  {seriesList.map((s, idx) => (
                    <Bar
                      key={s.key}
                      dataKey={s.key}
                      stackId="bongkar"
                      fill={s.color}
                      name={s.key}
                      maxBarSize={44}
                      radius={idx === seriesList.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                    />
                  ))}
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#0f172a"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    name="Total"
                  />
                </ComposedChart>
              )}
            </ResponsiveContainer>

            {/* Clean Bottom Legend */}
            {seriesMode === "top6" && (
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
                {seriesList.map((s) => (
                  <span
                    key={s.key}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#334155", fontWeight: 500 }}
                  >
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: s.color }} />
                    {s.key}
                  </span>
                ))}
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "#475569", fontWeight: 500 }}>
                  <span style={{ width: 14, borderTop: "2px dashed #0f172a" }} />
                  Garis Total
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Kontribusi Pabrik */}
      {!isLoading && factoryRanking.length > 0 && (
        <div className="whiteBox shadow" style={cardStyle}>
          <div style={{ marginBottom: 14 }}>
            <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
              Peringkat Kontribusi Pabrik
            </h4>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              Urutan pabrik penerima berdasarkan {isWeight ? "berat bongkar (Ton)" : "nilai omzet (Rp)"}
            </span>
          </div>
          <Row gutter={[16, 12]}>
            {factoryRanking.slice(0, 12).map((item, idx) => (
              <Col xs={24} sm={12} lg={8} key={item.name}>
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 10,
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: "#0f172a", fontSize: 13 }}>
                      <span style={{ color: "#64748b", marginRight: 6 }}>#{idx + 1}</span>
                      {item.name}
                    </span>
                    <span style={{ fontWeight: 700, color: "#0284c7", fontSize: 13 }}>
                      {formatMetric(item.total)}
                    </span>
                  </div>
                  <Progress
                    percent={Number(item.share.toFixed(1))}
                    size="small"
                    strokeColor={idx < 6 ? PABRIK_PALETTE[idx] : PABRIK_PALETTE[6]}
                    trailColor="#e2e8f0"
                    format={(p) => `${p}%`}
                  />
                </div>
              </Col>
            ))}
          </Row>
        </div>
      )}
    </div>
  );
}
