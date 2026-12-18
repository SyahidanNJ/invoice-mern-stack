import React, { useEffect, useMemo, useState } from "react";
import {
  Select,
  Button,
  Card,
  Typography,
  Spin,
  Empty,
  Table,
  Tag,
  Segmented,
  DatePicker,
  Input,
  Row,
  Col,
} from "antd";
import {
  ReloadOutlined,
  SmileOutlined,
  MehOutlined,
  FrownOutlined,
  SearchOutlined,
  FileExcelOutlined,
} from "@ant-design/icons";
import {
  Bar,
  Line,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { fetchReviewSummary } from "@/request/tradeClient";

const { Title, Text } = Typography;

const groupByOptions = [
  { value: "byTambak", label: "Per Tambak" },
  { value: "byPabrik", label: "Per Pabrik" },
  { value: "byNopol", label: "Per Nopol" },
  { value: "byPanen", label: "Per Panen" },
];

const fmtNum = (v, decimals = 2) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(v || 0));

const cardStyle = {
  background: "#ffffff",
  borderRadius: 16,
  border: "1px solid #e2e8f0",
  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.05)",
};

const kpiChipStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 12,
  padding: "14px 16px",
  boxShadow: "0 2px 10px rgba(15, 23, 42, 0.04)",
  height: "100%",
};

const CompactTags = ({ value, color = "blue", max = 2 }) => {
  const items = String(value || "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return <span style={{ color: "#94a3b8" }}>-</span>;

  const visible = expanded ? items : items.slice(0, max);
  const hiddenCount = items.length - visible.length;

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
      {visible.map((item, idx) => (
        <Tag
          key={`${item}-${idx}`}
          color={color}
          style={{ margin: 0, borderRadius: 6, fontSize: 12, fontWeight: 500 }}
        >
          {item}
        </Tag>
      ))}
      {items.length > max && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          style={{
            background: "transparent",
            border: "none",
            color: "#2563eb",
            fontSize: 11,
            fontWeight: 600,
            cursor: "pointer",
            padding: "0 4px",
          }}
        >
          {expanded ? "Tutup" : `+${hiddenCount} lagi`}
        </button>
      )}
    </div>
  );
};

const truncate = (s, n = 16) => {
  const str = String(s || "").trim();
  return str.length > n ? `${str.slice(0, n - 1)}…` : str;
};

export default function BongkarReport() {
  const [periodDate, setPeriodDate] = useState(dayjs());
  const [groupBy, setGroupBy] = useState("byTambak");
  const [filterType, setFilterType] = useState("all"); // 'all' | 'specific'
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [chartSort, setChartSort] = useState("volume"); // 'volume' | 'highest' | 'lowest'
  const [pageSize, setPageSize] = useState(10);

  const fetchData = async (
    targetGroupBy = groupBy,
    targetFilterType = filterType,
    targetDate = periodDate
  ) => {
    setLoading(true);
    try {
      const m = String(targetDate.month() + 1).padStart(2, "0");
      const y = targetDate.year();
      const res = await fetchReviewSummary({
        filterType: targetFilterType,
        month: m,
        year: y,
        groupBy: targetGroupBy,
      });
      setData(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.error("Gagal ambil data:", err);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(groupBy, filterType, periodDate);
  }, [groupBy, filterType, periodDate]);

  const filteredData = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return data;
    return data.filter((row) =>
      [row.nopol, row.tambak, row.nama_pabrik, row.staff, row.tanggal_panen, row.tanggal_bongkar]
        .some((val) => String(val || "").toLowerCase().includes(q))
    );
  }, [data, searchText]);

  const kpi = useMemo(() => {
    let totalPanenKg = 0;
    let totalBongkarKg = 0;
    let goodCount = 0;
    let midCount = 0;
    let lowCount = 0;

    for (const r of filteredData) {
      const p = parseFloat(r.total_berat_panen) || 0;
      const b = parseFloat(r.total_berat_bongkar) || 0;
      const pct = parseFloat(r.selisih_persen);
      totalPanenKg += p;
      totalBongkarKg += b;
      if (!Number.isNaN(pct)) {
        if (pct > 10) goodCount += 1;
        else if (pct >= 5) midCount += 1;
        else lowCount += 1;
      }
    }

    const weightedPct =
      totalPanenKg > 0 ? ((totalBongkarKg - totalPanenKg) / totalPanenKg) * 100 : 0;

    return {
      totalPanenTon: totalPanenKg / 1000,
      totalBongkarTon: totalBongkarKg / 1000,
      weightedPct,
      goodCount,
      midCount,
      lowCount,
      count: filteredData.length,
    };
  }, [filteredData]);

  const chartData = useMemo(() => {
    const normalized = filteredData.map((r, idx) => {
      const panenKg = parseFloat(r.total_berat_panen) || 0;
      const bongkarKg = parseFloat(r.total_berat_bongkar) || 0;
      const pct = parseFloat(r.selisih_persen) || 0;

      let rawName = r.tambak || r.nama_pabrik || r.nopol || `Item ${idx + 1}`;
      if (groupBy === "byPabrik") rawName = r.nama_pabrik || "-";
      else if (groupBy === "byNopol") rawName = r.nopol || "-";
      else if (groupBy === "byPanen") rawName = `${r.tambak || "-"} (${r.nopol || "-"})`;

      return {
        label: truncate(rawName, 16),
        fullName: rawName,
        panenTon: Number((panenKg / 1000).toFixed(2)),
        bongkarTon: Number((bongkarKg / 1000).toFixed(2)),
        selisihPersen: Number(pct.toFixed(2)),
        pabrik: r.nama_pabrik || "-",
      };
    });

    const sorted = [...normalized];
    if (chartSort === "highest") {
      sorted.sort((a, b) => b.selisihPersen - a.selisihPersen);
    } else if (chartSort === "lowest") {
      sorted.sort((a, b) => a.selisihPersen - b.selisihPersen);
    } else {
      sorted.sort((a, b) => b.bongkarTon - a.bongkarTon);
    }

    return sorted.slice(0, 12);
  }, [filteredData, groupBy, chartSort]);

  const columns = useMemo(() => {
    const cols = [];

    if (groupBy === "byNopol" || groupBy === "byPanen") {
      cols.push({
        title: "Plat Nomor",
        dataIndex: "nopol",
        key: "nopol",
        width: 130,
        render: (v) => <Text strong style={{ color: "#0f172a" }}>{v || "-"}</Text>,
      });
    }

    cols.push(
      {
        title: "Tambak",
        dataIndex: "tambak",
        key: "tambak",
        width: 210,
        render: (text) => <CompactTags value={text} color="geekblue" max={2} />,
      },
      {
        title: "Pabrik",
        dataIndex: "nama_pabrik",
        key: "nama_pabrik",
        width: 180,
        render: (text) => <CompactTags value={text} color="green" max={2} />,
      },
      {
        title: "Tanggal Panen",
        dataIndex: "tanggal_panen",
        key: "tanggal_panen",
        width: 150,
        render: (text) => <CompactTags value={text} color="default" max={1} />,
      },
      {
        title: "Tanggal Bongkar",
        dataIndex: "tanggal_bongkar",
        key: "tanggal_bongkar",
        width: 150,
        render: (text) => <CompactTags value={text} color="default" max={1} />,
      },
      {
        title: "Staff Panen",
        dataIndex: "staff",
        key: "staff",
        width: 150,
        render: (text) => <CompactTags value={text} color="purple" max={2} />,
      },
      {
        title: "Berat Panen (kg)",
        dataIndex: "total_berat_panen",
        key: "total_berat_panen",
        align: "right",
        width: 155,
        sorter: (a, b) => (parseFloat(a.total_berat_panen) || 0) - (parseFloat(b.total_berat_panen) || 0),
        render: (v) => (
          <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 500, color: "#334155" }}>
            {v != null ? fmtNum(v, 2) : "-"}
          </span>
        ),
      },
      {
        title: "Berat Bongkar (kg)",
        dataIndex: "total_berat_bongkar",
        key: "total_berat_bongkar",
        align: "right",
        width: 165,
        sorter: (a, b) => (parseFloat(a.total_berat_bongkar) || 0) - (parseFloat(b.total_berat_bongkar) || 0),
        render: (v) => (
          <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600, color: "#0f172a" }}>
            {v != null ? fmtNum(v, 2) : "-"}
          </span>
        ),
      },
      {
        title: "Rendeman (%)",
        dataIndex: "selisih_persen",
        key: "selisih_persen",
        align: "center",
        width: 145,
        sorter: (a, b) => (parseFloat(a.selisih_persen) || 0) - (parseFloat(b.selisih_persen) || 0),
        render: (value) => {
          const validValue = parseFloat(value);
          if (Number.isNaN(validValue)) return <span>-</span>;

          let color = "error";
          let icon = <FrownOutlined />;
          if (validValue > 10) {
            color = "success";
            icon = <SmileOutlined />;
          } else if (validValue >= 5) {
            color = "warning";
            icon = <MehOutlined />;
          }

          return (
            <Tag
              color={color}
              icon={icon}
              style={{
                margin: 0,
                borderRadius: 8,
                padding: "4px 10px",
                fontSize: 13,
                fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {validValue > 0 ? `+${validValue.toFixed(2)}` : validValue.toFixed(2)}%
            </Tag>
          );
        },
      }
    );

    return cols;
  }, [groupBy]);

  const handleExportExcel = () => {
    const rows = filteredData.map((r, i) => ({
      No: i + 1,
      ...(groupBy === "byNopol" || groupBy === "byPanen" ? { "Plat Nomor": r.nopol || "-" } : {}),
      Tambak: r.tambak || "-",
      Pabrik: r.nama_pabrik || "-",
      "Tanggal Panen": r.tanggal_panen || "-",
      "Tanggal Bongkar": r.tanggal_bongkar || "-",
      "Staff Panen": r.staff || "-",
      "Berat Panen (kg)": parseFloat(r.total_berat_panen) || 0,
      "Berat Bongkar (kg)": parseFloat(r.total_berat_bongkar) || 0,
      "Rendeman (%)": parseFloat(r.selisih_persen) || 0,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Analisa Rendeman");
    XLSX.writeFile(wb, `Analisa_Rendeman_${groupBy}.xlsx`);
  };

  const CustomChartTooltip = ({ active, payload }) => {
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
          minWidth: 215,
        }}
      >
        <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 13, marginBottom: 6 }}>
          {row.fullName}
        </div>
        <div style={{ fontSize: 12, color: "#475569", display: "flex", flexDirection: "column", gap: 3 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <span>Berat Panen</span>
            <strong style={{ color: "#0284c7" }}>{fmtNum(row.panenTon, 2)} Ton</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <span>Berat Bongkar</span>
            <strong style={{ color: "#059669" }}>{fmtNum(row.bongkarTon, 2)} Ton</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderTop: "1px solid #f1f5f9", paddingTop: 4, marginTop: 2 }}>
            <span>Rendeman / Selisih</span>
            <strong style={{ color: row.selisihPersen >= 5 ? "#059669" : "#dc2626" }}>
              {row.selisihPersen > 0 ? `+${row.selisihPersen}` : row.selisihPersen}%
            </strong>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", padding: "12px 16px 28px" }}>
      {/* Header & Filter Card */}
      <Card style={{ ...cardStyle, marginBottom: 18 }} bodyStyle={{ padding: "20px 24px" }}>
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
            <Title level={4} style={{ margin: 0, color: "#0f172a" }}>
              Analisa Rendeman &amp; Selisih Bobot
            </Title>
            <Text style={{ fontSize: 12, color: "#64748b" }}>
              Perbandingan tonase panen kolam vs timbangan bongkar pabrik
            </Text>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <Segmented
              value={groupBy}
              onChange={setGroupBy}
              options={groupByOptions}
            />
            <Button
              icon={<FileExcelOutlined />}
              onClick={handleExportExcel}
              disabled={filteredData.length === 0}
              style={{ color: "#15803d", borderColor: "#86efac", fontWeight: 600 }}
            >
              Export Excel
            </Button>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <Segmented
            value={filterType}
            onChange={setFilterType}
            options={[
              { label: "Semua Data", value: "all" },
              { label: "Per Bulan", value: "specific" },
            ]}
          />
          {filterType === "specific" && (
            <DatePicker
              picker="month"
              value={periodDate}
              allowClear={false}
              format="MMMM YYYY"
              onChange={(d) => d && setPeriodDate(d)}
              style={{ width: 165 }}
            />
          )}
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            placeholder="Cari tambak, pabrik, nopol, staff..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ flex: 1, minWidth: 220, maxWidth: 340 }}
          />
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            onClick={() => fetchData(groupBy, filterType, periodDate)}
            loading={loading}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {/* KPI Strip */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={24} sm={12} lg={6}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
              Total Berat Panen
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#0284c7", marginTop: 4 }}>
              {fmtNum(kpi.totalPanenTon, 2)} <span style={{ fontSize: 13, fontWeight: 500, color: "#64748b" }}>Ton</span>
            </div>
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
              Total Berat Bongkar
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#059669", marginTop: 4 }}>
              {fmtNum(kpi.totalBongkarTon, 2)} <span style={{ fontSize: 13, fontWeight: 500, color: "#64748b" }}>Ton</span>
            </div>
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
              Rendeman Rata-rata (Weighted)
            </div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: kpi.weightedPct > 10 ? "#059669" : kpi.weightedPct >= 5 ? "#d97706" : "#dc2626",
                marginTop: 4,
              }}
            >
              {kpi.weightedPct > 0 ? `+${kpi.weightedPct.toFixed(2)}` : kpi.weightedPct.toFixed(2)}%
            </div>
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
              Sebaran Kualitas ({kpi.count} Baris)
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
              <Tag color="success" style={{ margin: 0, fontWeight: 600 }}>&gt;10%: {kpi.goodCount}</Tag>
              <Tag color="warning" style={{ margin: 0, fontWeight: 600 }}>5-10%: {kpi.midCount}</Tag>
              <Tag color="error" style={{ margin: 0, fontWeight: 600 }}>&lt;5%: {kpi.lowCount}</Tag>
            </div>
          </div>
        </Col>
      </Row>

      {/* Top 12 Chart */}
      {!loading && chartData.length > 0 && (
        <Card style={{ ...cardStyle, marginBottom: 18 }} bodyStyle={{ padding: "20px 24px" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
                Top 12 Perbandingan Bobot Panen vs Bongkar
              </h4>
              <span style={{ fontSize: 12, color: "#64748b" }}>
                Batang menunjukkan Tonase Panen &amp; Bongkar; garis menunjukkan % Rendeman
              </span>
            </div>
            <Segmented
              size="small"
              value={chartSort}
              onChange={setChartSort}
              options={[
                { label: "Volume Terbesar", value: "volume" },
                { label: "Rendeman Tertinggi", value: "highest" },
                { label: "Terendah / Susut", value: "lowest" },
              ]}
            />
          </div>

          <ResponsiveContainer width="100%" height={310}>
            <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 20 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={55}
                tick={{ fill: "#475569", fontSize: 11, fontWeight: 500 }}
              />
              <YAxis
                yAxisId="ton"
                axisLine={false}
                tickLine={false}
                width={68}
                tick={{ fill: "#64748b", fontSize: 11 }}
                tickFormatter={(v) => `${fmtNum(v, 0)} t`}
              />
              <YAxis
                yAxisId="pct"
                orientation="right"
                axisLine={false}
                tickLine={false}
                width={52}
                tick={{ fill: "#f59e0b", fontSize: 11, fontWeight: 600 }}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip content={<CustomChartTooltip />} cursor={{ fill: "rgba(148,163,184,0.1)" }} />
              <Bar yAxisId="ton" dataKey="panenTon" name="Berat Panen" fill="#0284c7" radius={[4, 4, 0, 0]} maxBarSize={26} />
              <Bar yAxisId="ton" dataKey="bongkarTon" name="Berat Bongkar" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={26} />
              <Line
                yAxisId="pct"
                type="monotone"
                dataKey="selisihPersen"
                name="Rendeman (%)"
                stroke="#f59e0b"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: "#ffffff", stroke: "#f59e0b", strokeWidth: 2 }}
              />
            </ComposedChart>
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
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "#0284c7" }} />
              Berat Panen (Ton)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "#10b981" }} />
              Berat Bongkar (Ton)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 14, height: 3, borderRadius: 2, background: "#f59e0b" }} />
              Rendeman / Selisih (%)
            </span>
          </div>
        </Card>
      )}

      {/* Detail Data Table */}
      <Card style={cardStyle} bodyStyle={{ padding: "18px 20px" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: 50 }}>
            <Spin size="large" />
          </div>
        ) : filteredData.length === 0 ? (
          <Empty description="Tidak ada data analisa rendeman." />
        ) : (
          <Table
            dataSource={filteredData}
            columns={columns}
            size="middle"
            scroll={{ x: "max-content" }}
            rowKey={(record, index) => record.id || `${record.nopol || ""}-${record.tambak || ""}-${index}`}
            pagination={{
              pageSize,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: (tot, range) => `${range[0]}-${range[1]} dari ${tot} baris`,
              onShowSizeChange: (_, size) => setPageSize(size),
            }}
          />
        )}
      </Card>
    </div>
  );
}
