import { useState, useEffect, useMemo } from "react";
import { DatePicker, Spin, Card, Statistic, Row, Col, Segmented, Empty, Tag, Popover, Table } from "antd";
import { ResponsiveSankey } from "@nivo/sankey";
import { BarChartOutlined, ShoppingCartOutlined, SwapOutlined, ClockCircleOutlined } from "@ant-design/icons";
import dayjs from "dayjs";

import { fetchSankeyFlow } from "@/request/tradeClient";

const HUB_NAME = "Delta Marine Group";
const OTHER_TAMBAK_ID = "Tambak Lainnya";
const OTHER_PABRIK_ID = "Pabrik Lainnya";
const PENDING_NODE_ID = "Belum Bongkar";

const SOURCE_COLORS = [
  "#0284c7",
  "#0ea5e9",
  "#2563eb",
  "#0891b2",
  "#0d9488",
  "#3b82f6",
  "#0369a1",
  "#06b6d4",
  "#4f46e5",
  "#14b8a6",
];

const TARGET_COLORS = [
  "#059669",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#f97316",
  "#84cc16",
  "#e11d48",
];

const fmtTon = (kg, decimals = 1) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(kg || 0) / 1000);

const truncateLabel = (text, maxLen = 22) => {
  const s = String(text || "").trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
};

const cardContainerStyle = {
  background: "#ffffff",
  borderRadius: 16,
  padding: "24px 28px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.05)",
  margin: "16px 0",
};

const kpiCardStyle = {
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  borderRadius: 12,
};

export default function SankeyDiagram({ title = "Sankey Diagram", filterMode = "tahun" }) {
  const [date, setDate] = useState(dayjs());
  const [rawFlow, setRawFlow] = useState({ nodes: [], links: [], summary: null });
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState("top"); // 'top' | 'all'

  const fetchData = async (selectedDate = date) => {
    setIsLoading(true);
    try {
      const tahun = selectedDate.year();
      const bulan = filterMode === "tahun" ? null : String(selectedDate.month() + 1).padStart(2, "0");
      const res = await fetchSankeyFlow({ tahun, bulan });
      setRawFlow({
        nodes: Array.isArray(res?.nodes) ? res.nodes : [],
        links: Array.isArray(res?.links) ? res.links : [],
        summary: res?.summary || null,
      });
    } catch (error) {
      console.error("Error loading Sankey data:", error);
      setRawFlow({ nodes: [], links: [], summary: null });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData(date);
  }, [date]);

  const {
    sankeyData,
    totalPanenKg,
    totalBongkarKg,
    sourceCount,
    targetCount,
    chartHeight,
  } = useMemo(() => {
    // 1. Agregasi raw links agar setiap pasangan (source -> target) hanya menjadi 1 link
    const aggMap = new Map();
    for (const link of rawFlow.links || []) {
      const source = String(link.source || "").trim();
      const target = String(link.target || "").trim();
      const value = Number(link.value || 0);
      if (!source || !target || source === target || !(value > 0)) continue;
      const key = `${source}|||${target}`;
      aggMap.set(key, (aggMap.get(key) || 0) + value);
    }

    if (aggMap.size === 0) {
      return {
        sankeyData: { nodes: [], links: [] },
        totalPanenKg: 0,
        totalBongkarKg: 0,
        sourceCount: 0,
        targetCount: 0,
        chartHeight: 460,
      };
    }

    const inTotals = new Map();
    const outTotals = new Map();
    const allSources = new Set();
    const allTargets = new Set();

    for (const [key, value] of aggMap.entries()) {
      const [source, target] = key.split("|||");
      outTotals.set(source, (outTotals.get(source) || 0) + value);
      inTotals.set(target, (inTotals.get(target) || 0) + value);
      allSources.add(source);
      allTargets.add(target);
    }

    const leftNames = Array.from(allSources)
      .filter((s) => !allTargets.has(s) && s !== HUB_NAME && s !== PENDING_NODE_ID)
      .sort((a, b) => (outTotals.get(b) || 0) - (outTotals.get(a) || 0));

    const rightNames = Array.from(allTargets)
      .filter((t) => !allSources.has(t) && t !== HUB_NAME && t !== PENDING_NODE_ID)
      .sort((a, b) => (inTotals.get(b) || 0) - (inTotals.get(a) || 0));

    const panenTotal = leftNames.reduce((acc, n) => acc + (outTotals.get(n) || 0), 0);
    const bongkarTotal = rightNames.reduce((acc, n) => acc + (inTotals.get(n) || 0), 0);

    const topLeftSet = new Set(viewMode === "top" ? leftNames.slice(0, 10) : leftNames);
    const topRightSet = new Set(viewMode === "top" ? rightNames.slice(0, 8) : rightNames);

    // 2. Kelompokkan entitas kecil ke "Tambak Lainnya" / "Pabrik Lainnya" bila mode Ringkas
    const finalLinksMap = new Map();
    const addFinalLink = (src, tgt, val) => {
      if (!src || !tgt || src === tgt || !(val > 0)) return;
      const k = `${src}|||${tgt}`;
      finalLinksMap.set(k, (finalLinksMap.get(k) || 0) + val);
    };

    for (const [key, value] of aggMap.entries()) {
      const [rawSrc, rawTgt] = key.split("|||");
      const src =
        rawSrc === HUB_NAME || topLeftSet.has(rawSrc) || !leftNames.includes(rawSrc)
          ? rawSrc
          : OTHER_TAMBAK_ID;
      const tgt =
        rawTgt === HUB_NAME || rawTgt === PENDING_NODE_ID || topRightSet.has(rawTgt) || !rightNames.includes(rawTgt)
          ? rawTgt
          : OTHER_PABRIK_ID;
      addFinalLink(src, tgt, value);
    }

    const finalIn = new Map();
    const finalOut = new Map();
    const nodeIds = new Set();

    const finalLinks = [];
    for (const [key, value] of finalLinksMap.entries()) {
      const [source, target] = key.split("|||");
      finalLinks.push({ source, target, value: Number(value.toFixed(2)) });
      nodeIds.add(source);
      nodeIds.add(target);
      finalOut.set(source, (finalOut.get(source) || 0) + value);
      finalIn.set(target, (finalIn.get(target) || 0) + value);
    }

    // 3. Tetapkan label ringkas & warna semantik per role node
    const leftFinalCount = Array.from(nodeIds).filter(
      (id) => id !== HUB_NAME && id !== PENDING_NODE_ID && !topRightSet.has(id) && id !== OTHER_PABRIK_ID
    ).length;
    const rightFinalCount = Array.from(nodeIds).filter(
      (id) => id === OTHER_PABRIK_ID || id === PENDING_NODE_ID || topRightSet.has(id)
    ).length;

    let srcIdx = 0;
    let tgtIdx = 0;
    const baruPanenCount = Number(rawFlow.summary?.baru_panen_batches || 0);
    const tertundaCount = Number(rawFlow.summary?.tertunda_batches || 0);

    const finalNodes = Array.from(nodeIds).map((id) => {
      const inVal = finalIn.get(id) || 0;
      const outVal = finalOut.get(id) || 0;
      const displayVal = Math.max(inVal, outVal);

      let nodeColor = "#64748b";
      let role = "source";

      if (id === HUB_NAME) {
        nodeColor = "#0f172a";
        role = "hub";
      } else if (id === PENDING_NODE_ID) {
        nodeColor = "#f59e0b";
        role = "pending";
      } else if (id === OTHER_TAMBAK_ID) {
        nodeColor = "#94a3b8";
        role = "other_source";
      } else if (id === OTHER_PABRIK_ID) {
        nodeColor = "#94a3b8";
        role = "other_target";
      } else if (rightNames.includes(id)) {
        nodeColor = TARGET_COLORS[tgtIdx % TARGET_COLORS.length];
        tgtIdx += 1;
        role = "target";
      } else {
        nodeColor = SOURCE_COLORS[srcIdx % SOURCE_COLORS.length];
        srcIdx += 1;
        role = "source";
      }

      const totalRef = role.includes("target") ? bongkarTotal : panenTotal;
      const pct = totalRef > 0 ? ((displayVal / totalRef) * 100).toFixed(1) : "0.0";
      let shortName = truncateLabel(id, 22);
      if (id === HUB_NAME) {
        shortName = "DMG Hub";
      } else if (id === PENDING_NODE_ID) {
        shortName = baruPanenCount > 0 && tertundaCount === 0 ? "Baru Panen" : "Belum Bongkar";
      }

      return {
        id,
        fullName: id === PENDING_NODE_ID ? "Belum Bongkar / Baru Panen" : id,
        role,
        inVal,
        outVal,
        displayVal,
        pct,
        nodeColor,
        label: `${shortName} (${fmtTon(displayVal)} t)`,
      };
    });

    const maxSide = Math.max(leftFinalCount, rightFinalCount, 6);
    const height = viewMode === "top" ? Math.max(480, maxSide * 38) : Math.max(560, maxSide * 26);

    return {
      sankeyData: { nodes: finalNodes, links: finalLinks },
      totalPanenKg: rawFlow.summary?.total_panen_kg ?? panenTotal,
      totalBongkarKg: rawFlow.summary?.total_bongkar_kg ?? bongkarTotal,
      sourceCount: leftNames.length,
      targetCount: rightNames.length,
      chartHeight: height,
    };
  }, [rawFlow, viewMode]);

  const summary = rawFlow.summary || {};
  const diffKg = summary.selisih_bersih_kg ?? totalBongkarKg - totalPanenKg;
  const diffPct = summary.selisih_bersih_pct ?? (totalPanenKg > 0 ? (diffKg / totalPanenKg) * 100 : 0);
  const sudahBongkarPanenKg = Number(summary.sudah_bongkar_panen_kg ?? totalPanenKg);
  const sudahBongkarBatches = Number(summary.sudah_bongkar_batches ?? 0);
  const rendemanKg = Number(summary.rendeman_selisih_kg ?? 0);
  const rendemanPct = Number(summary.rendeman_selisih_pct ?? 0);
  const belumBongkarKg = Number(summary.belum_bongkar_kg ?? 0);
  const belumBongkarBatches = Number(summary.belum_bongkar_batches ?? 0);
  const baruPanenKg = Number(summary.baru_panen_kg ?? 0);
  const baruPanenBatches = Number(summary.baru_panen_batches ?? 0);
  const tertundaKg = Number(summary.tertunda_kg ?? 0);
  const tertundaBatches = Number(summary.tertunda_batches ?? 0);
  const crossPeriodOutKg = Number(summary.cross_period_out_kg ?? 0);
  const crossPeriodOutBatches = Number(summary.cross_period_out_batches ?? 0);
  const bongkarDariLainKg = Number(summary.bongkar_dari_panen_lain_kg ?? 0);
  const belumBongkarItems = Array.isArray(summary.belum_bongkar_items) ? summary.belum_bongkar_items : [];
  const periodText = filterMode === "tahun" ? `Tahun ${date.year()}` : date.format("MMMM YYYY");

  const pendingColumns = [
    {
      title: "Tanggal",
      dataIndex: "tanggal_angkut",
      key: "tanggal_angkut",
      width: 96,
    },
    {
      title: "Tambak",
      dataIndex: "tambak",
      key: "tambak",
      ellipsis: true,
    },
    {
      title: "Nopol",
      dataIndex: "nopol",
      key: "nopol",
      width: 105,
    },
    {
      title: "Tonase",
      dataIndex: "berat_kg",
      key: "berat_kg",
      align: "right",
      width: 82,
      render: (v) => <strong>{fmtTon(v, 2)} t</strong>,
    },
    {
      title: "Status",
      dataIndex: "is_baru_panen",
      key: "is_baru_panen",
      width: 96,
      render: (isBaru) =>
        isBaru ? <Tag color="orange">Baru Panen</Tag> : <Tag color="red">&gt;7 Hari</Tag>,
    },
  ];

  return (
    <div className="whiteBox shadow" style={cardContainerStyle}>
      {/* Header & Controls */}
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
            Aliran Distribusi Panen &rarr; Hub &rarr; Pabrik ({periodText})
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <DatePicker
            picker={filterMode === "tahun" ? "year" : "month"}
            value={date}
            onChange={(value) => value && setDate(value)}
            allowClear={false}
            style={{ width: 130 }}
          />
          <Segmented
            value={viewMode}
            onChange={setViewMode}
            options={[
              { label: "Ringkas (Top)", value: "top" },
              { label: `Semua (${sourceCount + targetCount})`, value: "all" },
            ]}
          />
        </div>
      </div>

      {/* KPI Summary Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 18 }}>
        <Col xs={24} md={7}>
          <Card bordered={false} size="small" style={{ ...kpiCardStyle, height: "100%" }}>
            <Statistic
              title={<span style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>TOTAL PANEN ({sourceCount} TAMBAK)</span>}
              value={totalPanenKg / 1000}
              suffix="ton"
              precision={1}
              valueStyle={{ fontSize: 22, fontWeight: 700, color: "#0284c7" }}
              prefix={<BarChartOutlined style={{ fontSize: 20, color: "#0284c7", marginRight: 6 }} />}
            />
            {rawFlow.summary && (
              <div style={{ marginTop: 8, fontSize: 12, color: "#475569", lineHeight: 1.5 }}>
                <div>
                  Sudah bongkar: <strong>{fmtTon(sudahBongkarPanenKg)} t</strong> ({sudahBongkarBatches.toLocaleString("id-ID")} batch)
                </div>
                <div>
                  Belum bongkar: <strong style={{ color: belumBongkarKg > 0 ? "#b45309" : "#475569" }}>{fmtTon(belumBongkarKg)} t</strong> ({belumBongkarBatches.toLocaleString("id-ID")} batch)
                </div>
              </div>
            )}
          </Card>
        </Col>
        <Col xs={24} md={7}>
          <Card bordered={false} size="small" style={{ ...kpiCardStyle, height: "100%" }}>
            <Statistic
              title={<span style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>TOTAL BONGKAR ({targetCount} PABRIK)</span>}
              value={totalBongkarKg / 1000}
              suffix="ton"
              precision={1}
              valueStyle={{ fontSize: 22, fontWeight: 700, color: "#059669" }}
              prefix={<ShoppingCartOutlined style={{ fontSize: 20, color: "#059669", marginRight: 6 }} />}
            />
            {rawFlow.summary && (
              <div style={{ marginTop: 8, fontSize: 12, color: "#475569", lineHeight: 1.5 }}>
                <div>
                  Selisih timbang pabrik:{" "}
                  <strong style={{ color: rendemanKg >= 0 ? "#047857" : "#b45309" }}>
                    {rendemanKg >= 0 ? "+" : ""}
                    {fmtTon(rendemanKg)} t ({rendemanPct >= 0 ? "+" : ""}
                    {rendemanPct.toFixed(2)}%)
                  </strong>
                </div>
                {bongkarDariLainKg > 0 && (
                  <div style={{ color: "#64748b" }}>
                    Termasuk <strong>{fmtTon(bongkarDariLainKg)} t</strong> dari panen periode sebelumnya
                  </div>
                )}
              </div>
            )}
          </Card>
        </Col>
        <Col xs={24} md={10}>
          <Card bordered={false} size="small" style={{ ...kpiCardStyle, height: "100%" }}>
            <Statistic
              title={<span style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>SELISIH DISTRIBUSI &amp; BELUM BONGKAR</span>}
              value={Math.abs(diffKg) / 1000}
              prefix={
                <span style={{ display: "inline-flex", alignItems: "center" }}>
                  <SwapOutlined style={{ fontSize: 20, color: diffKg >= 0 ? "#059669" : "#d97706", marginRight: 6 }} />
                  {diffKg >= 0 ? "+" : "-"}
                </span>
              }
              suffix={`ton (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%)`}
              precision={1}
              valueStyle={{
                fontSize: 22,
                fontWeight: 700,
                color: diffKg >= 0 ? "#059669" : "#d97706",
              }}
            />
            {rawFlow.summary && (
              <div
                style={{
                  marginTop: 8,
                  padding: "8px 10px",
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  fontSize: 12,
                  color: "#334155",
                  lineHeight: 1.55,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 600, color: "#b45309" }}>
                    <ClockCircleOutlined /> Belum Bongkar Total
                  </span>
                  <strong style={{ color: "#b45309" }}>
                    {fmtTon(belumBongkarKg)} ton ({belumBongkarBatches} batch)
                  </strong>
                </div>
                <div style={{ paddingLeft: 18, fontSize: 11.5, color: "#64748b" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>• Baru panen (&le;{summary.baru_panen_window_days || 7} hari terakhir)</span>
                    <strong style={{ color: "#d97706" }}>{fmtTon(baruPanenKg)} t ({baruPanenBatches} batch)</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>• Belum bongkar (&gt;{summary.baru_panen_window_days || 7} hari)</span>
                    <strong style={{ color: tertundaKg > 0 ? "#dc2626" : "#64748b" }}>
                      {fmtTon(tertundaKg)} t ({tertundaBatches} batch)
                    </strong>
                  </div>
                </div>
                {crossPeriodOutKg > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, borderTop: "1px dashed #e2e8f0", paddingTop: 4 }}>
                    <span style={{ color: "#475569" }}>Bongkar di periode berikutnya</span>
                    <strong style={{ color: "#0284c7" }}>{fmtTon(crossPeriodOutKg)} t ({crossPeriodOutBatches} batch)</strong>
                  </div>
                )}
                {belumBongkarItems.length > 0 && (
                  <div style={{ marginTop: 6, textAlign: "right" }}>
                    <Popover
                      trigger="click"
                      placement="bottomRight"
                      title={`Daftar Batch Belum Bongkar (${belumBongkarBatches} batch • s.d. ${summary.latest_panen_date || "-"})`}
                      content={
                        <div style={{ width: 520, maxWidth: "90vw" }}>
                          <Table
                            size="small"
                            rowKey="panen_id"
                            columns={pendingColumns}
                            dataSource={belumBongkarItems}
                            pagination={false}
                            scroll={{ y: 260 }}
                          />
                        </div>
                      }
                    >
                      <span style={{ color: "#0284c7", cursor: "pointer", fontSize: 11.5, fontWeight: 600 }}>
                        Lihat detail {belumBongkarBatches} batch belum bongkar &rarr;
                      </span>
                    </Popover>
                  </div>
                )}
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {isLoading ? (
        <div style={{ height: 420, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Spin size="large" />
        </div>
      ) : sankeyData.nodes.length === 0 || sankeyData.links.length === 0 ? (
        <div style={{ padding: "48px 0" }}>
          <Empty description="Tidak ada data Sankey untuk periode ini." />
        </div>
      ) : (
        <>
          {/* Column Direction Guide */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "6px 24px 0",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#64748b",
              textTransform: "uppercase",
            }}
          >
            <span>Sumber Tambak</span>
            <span>Hub Konsolidasi</span>
            <span>Tujuan Pabrik / Pembeli</span>
          </div>

          <div style={{ height: chartHeight, width: "100%", overflow: "visible" }}>
            <ResponsiveSankey
              data={sankeyData}
              margin={{ top: 20, right: 220, bottom: 24, left: 240 }}
              align="justify"
              sort="descending"
              layout="horizontal"
              colors={(node) => node.nodeColor || "#64748b"}
              nodeThickness={18}
              nodeSpacing={viewMode === "top" ? 16 : 8}
              nodeBorderRadius={4}
              nodeOpacity={1}
              nodeHoverOpacity={1}
              nodeHoverOthersOpacity={0.25}
              linkOpacity={0.42}
              linkHoverOpacity={0.85}
              linkHoverOthersOpacity={0.1}
              linkBlendMode="normal"
              enableLinkGradient={true}
              enableLabels={true}
              label={(node) => node.label}
              labelPosition="outside"
              labelOrientation="horizontal"
              labelPadding={12}
              labelTextColor="#1e293b"
              theme={{
                labels: {
                  text: {
                    fontSize: viewMode === "top" ? 12 : 11,
                    fontWeight: 600,
                    fill: "#1e293b",
                    paintOrder: "stroke",
                    stroke: "#ffffff",
                    strokeWidth: 4,
                    strokeLinejoin: "round",
                  },
                },
              }}
              nodeTooltip={({ node }) => (
                <div
                  style={{
                    background: "rgba(255,255,255,0.98)",
                    border: "1px solid #e2e8f0",
                    borderRadius: 10,
                    padding: "10px 14px",
                    boxShadow: "0 10px 25px rgba(15,23,42,0.14)",
                    minWidth: 200,
                  }}
                >
                  <div style={{ fontWeight: 700, color: "#0f172a", marginBottom: 4, fontSize: 13 }}>
                    {node.fullName || node.id}
                  </div>
                  {node.id === HUB_NAME ? (
                    <div style={{ fontSize: 12, color: "#334155", lineHeight: 1.6 }}>
                      <div>Masuk (Panen): <strong>{fmtTon(node.inVal)} ton</strong></div>
                      <div>Keluar ke Pabrik: <strong>{fmtTon(totalBongkarKg)} ton</strong></div>
                      {belumBongkarKg > 0 && (
                        <div style={{ color: "#b45309" }}>
                          Belum Bongkar / Baru Panen: <strong>{fmtTon(belumBongkarKg)} ton</strong>
                        </div>
                      )}
                    </div>
                  ) : node.id === PENDING_NODE_ID ? (
                    <div style={{ fontSize: 12, color: "#334155", lineHeight: 1.6 }}>
                      <div>Total Belum Bongkar: <strong style={{ color: "#b45309" }}>{fmtTon(belumBongkarKg)} ton ({belumBongkarBatches} batch)</strong></div>
                      <div>Baru Panen (&le;{summary.baru_panen_window_days || 7}h): <strong>{fmtTon(baruPanenKg)} ton ({baruPanenBatches} batch)</strong></div>
                      <div>Tertunda (&gt;{summary.baru_panen_window_days || 7}h): <strong>{fmtTon(tertundaKg)} ton ({tertundaBatches} batch)</strong></div>
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: "#334155" }}>
                      Volume: <strong>{fmtTon(node.displayVal)} ton</strong> ({node.pct}%)
                    </div>
                  )}
                </div>
              )}
              linkTooltip={({ link }) => (
                <div
                  style={{
                    background: "rgba(255,255,255,0.98)",
                    border: "1px solid #e2e8f0",
                    borderRadius: 10,
                    padding: "8px 12px",
                    boxShadow: "0 10px 25px rgba(15,23,42,0.14)",
                  }}
                >
                  <div style={{ fontWeight: 600, color: "#0f172a", fontSize: 12 }}>
                    {link.source.id} &rarr; {link.target.id}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#2563eb", marginTop: 2 }}>
                    {fmtTon(link.value)} ton
                  </div>
                </div>
              )}
            />
          </div>
        </>
      )}
    </div>
  );
}
