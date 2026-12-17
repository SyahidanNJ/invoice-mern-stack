import React, { useState, useEffect } from 'react';
import { Layout, Row, Col, Typography, Card, Divider, Spin, message, DatePicker, Button, Modal, Select, Space } from 'antd';
import axios from 'axios';
import dayjs from 'dayjs'; // Gunakan dayjs (standar AntD terbaru)
import { API_BASE_URL } from '@/config/serverApiConfig';
import {
    UserOutlined,
    EnvironmentOutlined,
    CheckCircleOutlined,
    RiseOutlined,
    FileExcelOutlined,
} from '@ant-design/icons';


import SummaryCard from './components/SummaryCard';
import LineChart from './components/LineChart';
import PieChart from './components/PieChart';
import RecentVisitsTable from './components/RecentVisitsTable';
import TopPerformersCard from './components/TopPerformersCard';


const { Header, Content } = Layout;
const { Title, Text } = Typography;

const iconMap = {
    EnvironmentOutlined,
    CheckCircleOutlined,
    UserOutlined,
    RiseOutlined,
};

function App() {
    const [loading, setLoading] = useState(true);
    const [exportingYearly, setExportingYearly] = useState(false);
    const [yearlyModalOpen, setYearlyModalOpen] = useState(false);
    const [exportYear, setExportYear] = useState(dayjs().year());
    const [data, setData] = useState(null);
    // State untuk filter tanggal (Default bulan ini)
    const [selectedDate, setSelectedDate] = useState(dayjs());

    useEffect(() => {
        fetchDashboardData();
    }, [selectedDate]); // Re-fetch data saat tanggal berubah

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            // Ambil bulan (1-12) dan tahun
            const month = selectedDate.month() + 1;
            const year = selectedDate.year();

            const response = await axios.get(`${API_BASE_URL}visit/dashboard`, {
                params: { month, year }
            });
            setData(response.data.data);
        } catch (err) {
            message.error("Gagal memuat data dashboard");
        } finally {
            setLoading(false);
        }
    };

    const handleDateChange = (date) => {
        if (date) setSelectedDate(date);
    };

    const handleExportYearlyExcel = async (targetYear) => {
        const year = Number(targetYear) || selectedDate.year();
        setExportingYearly(true);
        try {
            const response = await axios.get(`${API_BASE_URL}visit/export-yearly`, {
                params: { year },
                responseType: 'blob',
                timeout: 120000,
            });
            const blob = new Blob([response.data], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Laporan_Kunjungan_Sales_Yearly_${year}.xlsx`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            setYearlyModalOpen(false);
            message.success(`Laporan Yearly ${year} berhasil diunduh`);
        } catch (err) {
            message.error('Gagal mengunduh laporan Excel Yearly');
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
        <Layout style={{ minHeight: '100vh' }}>
            <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, height: 'auto', paddingBottom: 16, paddingTop: 16 }}>
                <div>
                    <Title level={3} style={{ margin: 0 }}>
                        <RiseOutlined style={{ marginRight: 8 }} />
                        Sales Visit Dashboard
                    </Title>
                    <Text type="secondary">Monitoring periode: {selectedDate.format('MMMM YYYY')}</Text>
                </div>

                {/* FILTER DATEPICKER & YEARLY EXPORT */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Text strong>Pilih Periode:</Text>
                    <DatePicker
                        picker="month"
                        value={selectedDate}
                        onChange={handleDateChange}
                        allowClear={false}
                        format="MMM YYYY"
                    />
                    <Button
                        icon={<FileExcelOutlined />}
                        onClick={() => {
                            setExportYear(selectedDate.year());
                            setYearlyModalOpen(true);
                        }}
                        style={{ color: '#217346', borderColor: '#217346', fontWeight: 600 }}
                    >
                        Export Excel Yearly
                    </Button>
                </div>
            </Header>

            <Modal
                title="Download Laporan Kunjungan Sales (Yearly Excel)"
                open={yearlyModalOpen}
                onCancel={() => {
                    if (!exportingYearly) setYearlyModalOpen(false);
                }}
                okText={exportingYearly ? 'Memproses Excel...' : 'Download Excel'}
                cancelText="Batal"
                confirmLoading={exportingYearly}
                okButtonProps={{
                    icon: <FileExcelOutlined />,
                    style: { backgroundColor: '#217346', borderColor: '#217346' },
                }}
                onOk={() => handleExportYearlyExcel(exportYear)}
            >
                <Space direction="vertical" size="middle" style={{ width: '100%', paddingTop: 8 }}>
                    <Text type="secondary">
                        File Excel berisi Chart &amp; Summary Tahunan/Bulanan serta sheet detail per sales lengkap dengan foto kunjungan terkompresi.
                    </Text>
                    <div>
                        <Text strong style={{ display: 'block', marginBottom: 6 }}>
                            Pilih Tahun Laporan:
                        </Text>
                        <Select
                            value={exportYear}
                            onChange={(val) => setExportYear(val)}
                            options={yearOptions}
                            style={{ width: '100%' }}
                            size="large"
                        />
                    </div>
                </Space>
            </Modal>

            <Content style={{ padding: 24 }}>
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '100px' }}><Spin size="large" /></div>
                ) : (
                    <>
                        {/* SUMMARY CARDS */}
                        <Row gutter={[16, 16]}>
                            {data?.summary.map((card, index) => (
                                <Col xs={24} sm={12} lg={6} key={index}>
                                    <SummaryCard
                                        {...card}
                                        icon={iconMap[card.icon]}
                                    />
                                </Col>
                            ))}
                        </Row>

                        <Divider />

                        {/* Charts, Tables, etc (sama seperti sebelumnya) */}
                        <Row gutter={[16, 16]}>
                            <Col xs={24} lg={16}>
                                <Card>
                                    <LineChart data={data?.visitsBySales} title="Kunjungan Per Sales" />
                                </Card>
                            </Col>
                            <Col xs={24} lg={8}>
                                <Card>
                                    <PieChart data={data?.docDistribution} title="Distribusi Siklus DOC" />
                                </Card>
                            </Col>
                        </Row>

                        <Divider />

                        <Row gutter={[16, 16]}>
                            <Col xs={24} lg={16}>
                                <RecentVisitsTable visits={data?.recentVisits} title="Kunjungan Terbaru" />
                            </Col>
                            <Col xs={24} lg={8}>
                                <TopPerformersCard
                                    performers={data?.topPerformers.map(p => ({
                                        ...p,
                                        revenue: `${p.total_kolam} Kolam`
                                    }))}
                                    title="Top Performers"
                                />
                            </Col>
                        </Row>
                    </>
                )}
            </Content>
        </Layout>
    );
}

export default App;