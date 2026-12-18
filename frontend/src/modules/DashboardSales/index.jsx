import React, { useState, useEffect } from "react";
import {
  Row,
  Col,
  Typography,
  Card,
  Spin,
  message,
  DatePicker,
  Button,
  Modal,
  Select,
  Space,
} from "antd";
import axios from "axios";
import dayjs from "dayjs";
import { API_BASE_URL } from "@/config/serverApiConfig";
import {
  UserOutlined,
  EnvironmentOutlined,
  CheckCircleOutlined,
  RiseOutlined,
  FileExcelOutlined,
} from "@ant-design/icons";

import SummaryCard from "./components/SummaryCard";
import LineChart from "./components/LineChart";
import PieChart from "./components/PieChart";
import RecentVisitsTable from "./components/RecentVisitsTable";
import TopPerformersCard from "./components/TopPerformersCard";

const { Title, Text } = Typography;

const iconMap = {
  EnvironmentOutlined,
  CheckCircleOutlined,
  UserOutlined,
  RiseOutlined,
};

const accentColors = ["#2563eb", "#059669", "#7c3aed", "#f59e0b"];

const cardStyle = {
  background: "#ffffff",
  borderRadius: 16,
  border: "1px solid #e2e8f0",
  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.05)",
};

export default function DashboardSalesModule() {
  const [loading, setLoading] = useState(true);
  const [exportingYearly, setExportingYearly] = useState(false);
  const [yearlyModalOpen, setYearlyModalOpen] = useState(false);
  const [exportYear, setExportYear] = useState(dayjs().year());
  const [data, setData] = useState(null);
  const [selectedDate, setSelectedDate] = useState(dayjs());

  useEffect(() => {
    fetchDashboardData();
  }, [selectedDate]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const month = selectedDate.month() + 1;
      const year = selectedDate.year();
      const response = await axios.get(`${API_BASE_URL}visit/dashboard`, {
        params: { month, year },
      });
      setData(response.data.data);
    } catch (err) {
      message.error("Gagal memuat data dashboard");
    } finally {
      setLoading(false);
    }
  };

  const handleExportYearlyExcel = async (targetYear) => {
    const year = Number(targetYear) || selectedDate.year();
    setExportingYearly(true);
    try {
      const response = await axios.get(`${API_BASE_URL}visit/export-yearly`, {
        params: { year },
        responseType: "blob",
        timeout: 120000,
      });
      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Laporan_Kunjungan_Sales_Yearly_${year}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setYearlyModalOpen(false);
      message.success(`Laporan Yearly ${year} berhasil diunduh`);
    } catch (err) {
      message.error("Gagal mengunduh laporan Excel Yearly");
    } finally {
      setExportingYearly(false);
    }
  };

  const availableYearMap = new Map();
  if (Array.isArray(data?.availableYears)) {
    data.availableYears.forEach((y) => {
      if (y?.year) availableYearMap.set(Number(y.year), Number(y.count || 0));
    });
  }
  const currentYear = dayjs().year();
  for (let yr = currentYear; yr >= Math.min(2024, currentYear - 2); yr -= 1) {
    if (!availableYearMap.has(yr)) availableYearMap.set(yr, null);
  }
  const yearOptions = Array.from(availableYearMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([yr, cnt]) => ({
      value: yr,
      label: cnt !== null ? `${yr} (${cnt} kunjungan)` : `${yr}`,
    }));

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", padding: "12px 16px 28px" }}>
      {/* Header Card */}
      <Card style={{ ...cardStyle, marginBottom: 18 }} bodyStyle={{ padding: "20px 24px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          <div>
            <Title level={4} style={{ margin: 0, color: "#0f172a" }}>
              <RiseOutlined style={{ marginRight: 8, color: "#2563eb" }} />
              Sales Visit Dashboard
            </Title>
            <Text style={{ fontSize: 12, color: "#64748b" }}>
              Monitoring kunjungan tambak &amp; siklus DOC periode{" "}
              <strong>{selectedDate.format("MMMM YYYY")}</strong>
            </Text>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <DatePicker
              picker="month"
              value={selectedDate}
              onChange={(date) => date && setSelectedDate(date)}
              allowClear={false}
              format="MMMM YYYY"
              style={{ width: 165 }}
            />
            <Button
              icon={<FileExcelOutlined />}
              onClick={() => {
                setExportYear(selectedDate.year());
                setYearlyModalOpen(true);
              }}
              style={{ color: "#15803d", borderColor: "#86efac", fontWeight: 600 }}
            >
              Export Excel Yearly
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        title="Download Laporan Kunjungan Sales (Yearly Excel)"
        open={yearlyModalOpen}
        onCancel={() => {
          if (!exportingYearly) setYearlyModalOpen(false);
        }}
        okText={exportingYearly ? "Memproses Excel..." : "Download Excel"}
        cancelText="Batal"
        confirmLoading={exportingYearly}
        okButtonProps={{
          icon: <FileExcelOutlined />,
          style: { backgroundColor: "#15803d", borderColor: "#15803d" },
        }}
        onOk={() => handleExportYearlyExcel(exportYear)}
      >
        <Space direction="vertical" size="middle" style={{ width: "100%", paddingTop: 8 }}>
          <Text type="secondary">
            File Excel berisi Chart &amp; Summary Tahunan/Bulanan serta sheet detail per sales lengkap dengan foto kunjungan terkompresi.
          </Text>
          <div>
            <Text strong style={{ display: "block", marginBottom: 6 }}>
              Pilih Tahun Laporan:
            </Text>
            <Select
              value={exportYear}
              onChange={(val) => setExportYear(val)}
              options={yearOptions}
              style={{ width: "100%" }}
              size="large"
            />
          </div>
        </Space>
      </Modal>

      {loading ? (
        <div style={{ textAlign: "center", padding: "90px 0" }}>
          <Spin size="large" />
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <Row gutter={[14, 14]} style={{ marginBottom: 18 }}>
            {(data?.summary || []).map((card, index) => (
              <Col xs={24} sm={12} lg={6} key={index}>
                <SummaryCard
                  {...card}
                  icon={iconMap[card.icon]}
                  accentColor={accentColors[index % accentColors.length]}
                />
              </Col>
            ))}
          </Row>

          {/* Charts */}
          <Row gutter={[18, 18]} align="stretch" style={{ marginBottom: 18 }}>
            <Col xs={24} lg={16}>
              <LineChart data={data?.visitsBySales} title="Kunjungan Per Sales" />
            </Col>
            <Col xs={24} lg={8}>
              <PieChart data={data?.docDistribution} title="Distribusi Siklus DOC" />
            </Col>
          </Row>

          {/* Recent Visits + Top Performers */}
          <Row gutter={[18, 18]} align="stretch">
            <Col xs={24} lg={16}>
              <RecentVisitsTable visits={data?.recentVisits} title="Kunjungan Terbaru" />
            </Col>
            <Col xs={24} lg={8}>
              <TopPerformersCard
                performers={(data?.topPerformers || []).map((p) => ({
                  ...p,
                  revenue: `${p.total_kolam} Kolam`,
                }))}
                title="Top Performers"
              />
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}
