import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Card,
  Col,
  Row,
  Typography,
  Segmented,
  DatePicker,
  Button,
  Table,
  Tooltip,
  Tag,
  Input,
} from "antd";
import {
  ReloadOutlined,
  InfoCircleOutlined,
  FileExcelOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import RecentTable from "./components/RecentTable";
import LineProductivityChart from "./components/LineProductivityChart";
import PieProductivityChart from "./components/ProductivityPieChartt";
import { erp } from "@/redux/erp/actions";
import * as XLSX from "xlsx";

const { Title, Text } = Typography;

const tableTypes = [
  { key: "topFrekuensi", title: "Top 5 Frekuensi Tertinggi (Delmar)" },
  { key: "lowFrekuensi", title: "Top 5 Frekuensi Terendah (Delmar)" },
  { key: "topVolume", title: "Top 5 Volume Tertinggi (Delmar)" },
  { key: "lowVolume", title: "Top 5 Volume Terendah (Delmar)" },
];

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

const fmtNum = (v, decimals = 1) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(Number(v || 0));

export default function ProductivityIndex() {
  const dispatch = useDispatch();
  const [filterType, setFilterType] = useState("all"); // 'all' | 'specific'
  const [periodDate, setPeriodDate] = useState(dayjs());
  const [fleetFilter, setFleetFilter] = useState("all"); // 'all' | 'Delmar Group' | 'Sewa'
  const [searchNopol, setSearchNopol] = useState("");

  const productivity = useSelector((state) => state.erp.productivity);
  const allResult = Array.isArray(productivity?.result) ? productivity.result : [];
  const period = productivity?.period ?? "";
  const isLoading = productivity?.isLoading;

  const fetchData = (mode = filterType, dateObj = periodDate) => {
    const jsonData =
      mode === "specific"
        ? {
            bulan: String(dateObj.month() + 1).padStart(2, "0"),
            tahun: dateObj.year(),
          }
        : {};
    dispatch(erp.productivity({ entity: "summary", jsonData }));
  };

  useEffect(() => {
    fetchData(filterType, periodDate);
  }, [filterType, periodDate]);

  const kpi = useMemo(() => {
    let delmarUnits = 0;
    let sewaUnits = 0;
    let totalTrip = 0;
    let totalPanenKg = 0;
    let totalBongkarKg = 0;

    for (const r of allResult) {
      if (r.status_kendaraan === "Delmar Group") delmarUnits += 1;
      else sewaUnits += 1;
      totalTrip += Number(r.frekuensi) || 0;
      totalPanenKg += Number(r.volume_panen) || 0;
      totalBongkarKg += Number(r.volume_bongkar) || 0;
    }

    const avgTonPerTrip = totalTrip > 0 ? totalPanenKg / 1000 / totalTrip : 0;

    return {
      totalUnits: allResult.length,
      delmarUnits,
      sewaUnits,
      totalTrip,
      totalPanenTon: totalPanenKg / 1000,
      totalBongkarTon: totalBongkarKg / 1000,
      avgTonPerTrip,
    };
  }, [allResult]);

  const filteredTableData = useMemo(() => {
    const q = searchNopol.trim().toLowerCase();
    return allResult.filter((item) => {
      if (fleetFilter !== "all" && item.status_kendaraan !== fleetFilter) return false;
      if (q && !String(item.nopol || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allResult, fleetFilter, searchNopol]);

  const exportToExcel = (rows, fileName = "Produktivitas_Truk") => {
    const exportData = rows.map((item, idx) => ({
      No: idx + 1,
      "Plat No": item.nopol,
      Status: item.status_kendaraan,
      Frekuensi: Number(item.frekuensi) || 0,
      "Volume Panen (kg)": Number(item.volume_panen) || 0,
      "Volume Bongkar (kg)": Number(item.volume_bongkar) || 0,
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    ws["!cols"] = [{ wch: 6 }, { wch: 16 }, { wch: 15 }, { wch: 12 }, { wch: 20 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Produktivitas");
    XLSX.writeFile(wb, `${fileName}.xlsx`);
  };

  const compactColumns = [
    {
      title: "Plat No",
      dataIndex: "nopol",
      key: "nopol",
      render: (v) => <strong style={{ color: "#0f172a" }}>{v}</strong>,
    },
    {
      title: "Trip",
      dataIndex: "frekuensi",
      key: "frekuensi",
      align: "right",
      render: (v) => <strong>{fmtNum(v, 0)}</strong>,
    },
    {
      title: "Panen (Ton)",
      dataIndex: "volume_panen",
      key: "volume_panen",
      align: "right",
      render: (v) => fmtNum((Number(v) || 0) / 1000, 1),
    },
    {
      title: "Bongkar (Ton)",
      dataIndex: "volume_bongkar",
      key: "volume_bongkar",
      align: "right",
      render: (v) => fmtNum((Number(v) || 0) / 1000, 1),
    },
  ];

  const fullColumns = [
    {
      title: "Plat No",
      dataIndex: "nopol",
      key: "nopol",
      render: (v) => <strong style={{ color: "#0f172a" }}>{v}</strong>,
    },
    {
      title: "Status Armada",
      dataIndex: "status_kendaraan",
      key: "status_kendaraan",
      render: (v) => (
        <Tag color={v === "Delmar Group" ? "blue" : "gold"} style={{ borderRadius: 6, fontWeight: 600 }}>
          {v}
        </Tag>
      ),
    },
    {
      title: "Frekuensi (Trip)",
      dataIndex: "frekuensi",
      key: "frekuensi",
      align: "right",
      sorter: (a, b) => Number(a.frekuensi) - Number(b.frekuensi),
      render: (v) => <strong>{fmtNum(v, 0)}</strong>,
    },
    {
      title: "Volume Panen (Ton)",
      dataIndex: "volume_panen",
      key: "volume_panen",
      align: "right",
      sorter: (a, b) => Number(a.volume_panen) - Number(b.volume_panen),
      render: (v) => <span style={{ color: "#0284c7", fontWeight: 600 }}>{fmtNum((Number(v) || 0) / 1000, 2)} t</span>,
    },
    {
      title: "Volume Bongkar (Ton)",
      dataIndex: "volume_bongkar",
      key: "volume_bongkar",
      align: "right",
      sorter: (a, b) => Number(a.volume_bongkar) - Number(b.volume_bongkar),
      render: (v) => <span style={{ color: "#059669", fontWeight: 600 }}>{fmtNum((Number(v) || 0) / 1000, 2)} t</span>,
    },
  ];

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", padding: "12px 16px 28px" }}>
      {/* Header & Filter */}
      <Card style={{ ...cardStyle, marginBottom: 18 }} bodyStyle={{ padding: "20px 24px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div>
            <Title level={4} style={{ margin: 0, color: "#0f172a" }}>
              Produktivitas Armada Truk
            </Title>
            <Text style={{ fontSize: 12, color: "#64748b" }}>
              {period || "Seluruh periode angkut & bongkar panen"}
            </Text>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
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
                style={{ width: 160 }}
              />
            )}
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              loading={isLoading}
              onClick={() => fetchData(filterType, periodDate)}
            >
              Refresh
            </Button>
          </div>
        </div>
      </Card>

      {/* KPI Cards */}
      <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
        <Col xs={24} sm={12} lg={6}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
              Total Armada Aktif
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
              {kpi.totalUnits} <span style={{ fontSize: 13, fontWeight: 500, color: "#64748b" }}>Truk</span>
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
              Delmar: <strong>{kpi.delmarUnits}</strong> &bull; Sewa: <strong>{kpi.sewaUnits}</strong>
            </div>
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
              Total Frekuensi Angkut
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#2563eb", marginTop: 4 }}>
              {fmtNum(kpi.totalTrip, 0)} <span style={{ fontSize: 13, fontWeight: 500, color: "#64748b" }}>Trip</span>
            </div>
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
              Total Volume Panen
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#059669", marginTop: 4 }}>
              {fmtNum(kpi.totalPanenTon, 1)} <span style={{ fontSize: 13, fontWeight: 500, color: "#64748b" }}>Ton</span>
            </div>
          </div>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <div style={kpiChipStyle}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase" }}>
              Rata-rata Muat / Trip
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#7c3aed", marginTop: 4 }}>
              {fmtNum(kpi.avgTonPerTrip, 2)} <span style={{ fontSize: 13, fontWeight: 500, color: "#64748b" }}>Ton/Trip</span>
            </div>
          </div>
        </Col>
      </Row>

      {/* Donut Ownership Breakdown */}
      <Row gutter={[18, 18]} style={{ marginBottom: 18 }}>
        <Col xs={24} md={12}>
          <Card style={{ ...cardStyle, height: "100%" }} bodyStyle={{ padding: "20px 24px" }}>
            <div style={{ marginBottom: 12 }}>
              <h3 style={{ color: "#0f172a", margin: 0, fontSize: 16, fontWeight: 700 }}>
                Distribusi Frekuensi Armada{" "}
                <Tooltip title="Perbandingan jumlah trip antara truk internal Delmar Group dan truk sewa">
                  <InfoCircleOutlined style={{ color: "#94a3b8", marginLeft: 4 }} />
                </Tooltip>
              </h3>
              <span style={{ fontSize: 12, color: "#64748b" }}>{period || "Semua periode"}</span>
            </div>
            <PieProductivityChart type="frekuensi" />
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card style={{ ...cardStyle, height: "100%" }} bodyStyle={{ padding: "20px 24px" }}>
            <div style={{ marginBottom: 12 }}>
              <h3 style={{ color: "#0f172a", margin: 0, fontSize: 16, fontWeight: 700 }}>
                Distribusi Volume Muatan{" "}
                <Tooltip title="Perbandingan total tonase panen yang diangkut oleh armada internal vs sewa">
                  <InfoCircleOutlined style={{ color: "#94a3b8", marginLeft: 4 }} />
                </Tooltip>
              </h3>
              <span style={{ fontSize: 12, color: "#64748b" }}>{period || "Semua periode"}</span>
            </div>
            <PieProductivityChart type="volume" />
          </Card>
        </Col>
      </Row>

      {/* Bar Charts: Top 15 Trucks */}
      <Row gutter={[18, 18]} style={{ marginBottom: 18 }}>
        <Col xs={24}>
          <Card style={cardStyle} bodyStyle={{ padding: "20px 24px" }}>
            <div style={{ marginBottom: 12 }}>
              <h3 style={{ color: "#0f172a", margin: 0, fontSize: 16, fontWeight: 700 }}>
                Top 15 Truk Berdasarkan Frekuensi Trip
              </h3>
              <span style={{ fontSize: 12, color: "#64748b" }}>
                Diurutkan dari unit dengan intensitas pengiriman tertinggi
              </span>
            </div>
            <LineProductivityChart types="single" />
          </Card>
        </Col>
        <Col xs={24}>
          <Card style={cardStyle} bodyStyle={{ padding: "20px 24px" }}>
            <div style={{ marginBottom: 12 }}>
              <h3 style={{ color: "#0f172a", margin: 0, fontSize: 16, fontWeight: 700 }}>
                Top 15 Truk Berdasarkan Volume Panen vs Bongkar (Ton)
              </h3>
              <span style={{ fontSize: 12, color: "#64748b" }}>
                Perbandingan muat kolam dan realisasi timbang pabrik per unit truk
              </span>
            </div>
            <LineProductivityChart types="dual" />
          </Card>
        </Col>
      </Row>

      {/* Top 5 / Bottom 5 Ranking Tables */}
      <Row gutter={[18, 18]} style={{ marginBottom: 18 }}>
        {tableTypes.map((item) => (
          <Col key={item.key} xs={24} lg={12}>
            <Card style={{ ...cardStyle, height: "100%" }} bodyStyle={{ padding: "18px 20px" }}>
              <div style={{ marginBottom: 12 }}>
                <h4 style={{ color: "#0f172a", margin: 0, fontSize: 15, fontWeight: 700 }}>
                  {item.title}
                </h4>
              </div>
              <RecentTable dataTableColumns={compactColumns} types={item.key} />
            </Card>
          </Col>
        ))}
      </Row>

      {/* Full Fleet Table */}
      <Card style={cardStyle} bodyStyle={{ padding: "20px 24px" }}>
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
            <h3 style={{ color: "#0f172a", margin: 0, fontSize: 16, fontWeight: 700 }}>
              Daftar Lengkap Produktivitas Truk
            </h3>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              Menampilkan {filteredTableData.length} dari {allResult.length} unit truk aktif
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <Segmented
              value={fleetFilter}
              onChange={setFleetFilter}
              options={[
                { label: "Semua", value: "all" },
                { label: "Delmar Group", value: "Delmar Group" },
                { label: "Sewa", value: "Sewa" },
              ]}
            />
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
              placeholder="Cari Plat No..."
              value={searchNopol}
              onChange={(e) => setSearchNopol(e.target.value)}
              style={{ width: 170 }}
            />
            <Button
              icon={<FileExcelOutlined />}
              onClick={() => exportToExcel(filteredTableData, "Produktivitas_Truk")}
              disabled={filteredTableData.length === 0}
              style={{ color: "#15803d", borderColor: "#86efac", fontWeight: 600 }}
            >
              Export Excel
            </Button>
          </div>
        </div>

        <Table
          size="middle"
          columns={fullColumns}
          rowKey={(item, idx) => item.id || item.nopol || `fleet-${idx}`}
          dataSource={filteredTableData}
          pagination={{ pageSize: 10, showSizeChanger: true }}
          loading={isLoading}
          scroll={{ x: "max-content" }}
        />
      </Card>
    </div>
  );
}
