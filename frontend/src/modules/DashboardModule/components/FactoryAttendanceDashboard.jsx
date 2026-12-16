import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Image,
  Input,
  Progress,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DesktopOutlined,
  FileExcelOutlined,
  LineChartOutlined,
  ReloadOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as XLSX from 'xlsx';
import axios from 'axios';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL, BASE_URL } from '@/config/serverApiConfig';
import storePersist from '@/redux/storePersist';

const { Text, Title } = Typography;

function resolvePhotoUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = String(BASE_URL || '').replace(/\/+$/, '');
  const pathPart = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${base}${pathPart}`;
}

function getClient() {
  const auth = storePersist.get('auth');
  const headers = {};
  if (auth?.current?.token) {
    headers.Authorization = `Bearer ${auth.current.token}`;
  }
  return axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
    headers,
  });
}

export default function FactoryAttendanceDashboard() {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [osFilter, setOsFilter] = useState(undefined);
  const [typeFilter, setTypeFilter] = useState(undefined);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);

  const [workers, setWorkers] = useState([]);
  const [osCodes, setOsCodes] = useState([]);
  const [devices, setDevices] = useState([]);
  const [summaries, setSummaries] = useState([]);

  // Laporan Bulanan (Matrix) & Chart Bulanan
  const [selectedMonth, setSelectedMonth] = useState(dayjs());
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [monthlySummaries, setMonthlySummaries] = useState([]);
  const [chartMode, setChartMode] = useState('combined'); // 'combined' | 'split_os'

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const dateStr = (selectedDate || dayjs()).format('YYYY-MM-DD');
      const client = getClient();
      const [wRes, osRes, dRes, sRes] = await Promise.all([
        client.get('factory/admin/workers?status=active'),
        client.get('factory/admin/os-codes'),
        client.get('factory/admin/devices'),
        client.get(`factory/admin/attendance/summary?start_date=${dateStr}&end_date=${dateStr}`),
      ]);
      setWorkers(wRes.data?.workers || []);
      setOsCodes(osRes.data?.os_codes || []);
      setDevices(dRes.data?.devices || []);
      setSummaries(sRes.data?.summaries || []);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat data dashboard pekerja pabrik');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const fetchMonthly = useCallback(async () => {
    setMonthlyLoading(true);
    try {
      const m = selectedMonth || dayjs();
      const startDate = m.startOf('month').format('YYYY-MM-DD');
      const endDate = m.endOf('month').format('YYYY-MM-DD');
      const { data } = await getClient().get(
        `factory/admin/attendance/summary?start_date=${startDate}&end_date=${endDate}`
      );
      setMonthlySummaries(data?.summaries || []);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat laporan bulanan pekerja pabrik');
    } finally {
      setMonthlyLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    fetchMonthly();
  }, [fetchMonthly]);

  const workerByCode = useMemo(() => {
    const map = new Map();
    workers.forEach((w) => map.set(w.worker_code, w));
    return map;
  }, [workers]);

  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (osFilter && w.os_code !== osFilter) return false;
      if (typeFilter && w.worker_type !== typeFilter) return false;
      return true;
    });
  }, [workers, osFilter, typeFilter]);

  const filteredSummaries = useMemo(() => {
    return summaries.filter((s) => {
      const w = workerByCode.get(s.worker_code);
      const osCode = w?.os_code || '';
      if (osFilter && osCode !== osFilter) return false;
      if (typeFilter && s.worker_type !== typeFilter) return false;
      return true;
    });
  }, [summaries, workerByCode, osFilter, typeFilter]);

  const presentCodes = useMemo(
    () => new Set(filteredSummaries.map((s) => s.worker_code)),
    [filteredSummaries]
  );

  const absentWorkers = useMemo(
    () => filteredWorkers.filter((w) => !presentCodes.has(w.worker_code)),
    [filteredWorkers, presentCodes]
  );

  // KPI Metrics
  const totalActive = filteredWorkers.length;
  const totalFaceReady = filteredWorkers.filter((w) => Number(w.has_face) === 1).length;
  const totalPresent = filteredSummaries.length;
  const totalLengkap = filteredSummaries.filter((s) => s.status === 'LENGKAP').length;
  const totalBelumPulang = filteredSummaries.filter((s) => s.status === 'BELUM_PULANG').length;
  const totalPulangAwal = filteredSummaries.filter((s) => s.status === 'PULANG_AWAL').length;
  const totalAbsent = absentWorkers.length;
  const attendancePct = totalActive > 0 ? Math.round((totalPresent / totalActive) * 100) : 0;

  const activeDevices = devices.filter((d) => d.status === 'ACTIVE');
  const offlineDevices = activeDevices.filter((d) => d.is_offline_warning);

  // Breakdown per OS
  const osBreakdown = useMemo(() => {
    const map = new Map();
    filteredWorkers.forEach((w) => {
      const key = w.os_code || 'LAINNYA';
      if (!map.has(key)) map.set(key, { os_code: key, total: 0, present: 0 });
      map.get(key).total += 1;
      if (presentCodes.has(w.worker_code)) map.get(key).present += 1;
    });
    const nameMap = new Map(osCodes.map((o) => [o.os_code, o.os_name]));
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        os_name: nameMap.get(item.os_code) || item.os_code,
        pct: item.total > 0 ? Math.round((item.present / item.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredWorkers, presentCodes, osCodes]);

  // Breakdown per Department (top 8)
  const deptBreakdown = useMemo(() => {
    const map = new Map();
    filteredWorkers.forEach((w) => {
      const key = (w.department || 'Tanpa Bagian').trim() || 'Tanpa Bagian';
      if (!map.has(key)) map.set(key, { dept: key, total: 0, present: 0 });
      map.get(key).total += 1;
      if (presentCodes.has(w.worker_code)) map.get(key).present += 1;
    });
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        pct: item.total > 0 ? Math.round((item.present / item.total) * 100) : 0,
      }))
      .sort((a, b) => b.present - a.present || b.total - a.total)
      .slice(0, 8);
  }, [filteredWorkers, presentCodes]);

  // Metode absensi masuk
  const methodStats = useMemo(() => {
    let face = 0;
    let rfid = 0;
    let token = 0;
    filteredSummaries.forEach((s) => {
      const m = s.check_in?.auth_method || s.check_out?.auth_method;
      if (m === 'RFID') rfid += 1;
      else if (m === 'HR_TOKEN') token += 1;
      else if (m === 'FACE') face += 1;
    });
    return { face, rfid, token };
  }, [filteredSummaries]);

  const searchedPresent = useMemo(() => {
    if (!searchText.trim()) return filteredSummaries;
    const q = searchText.trim().toLowerCase();
    return filteredSummaries.filter(
      (r) =>
        (r.worker_name || '').toLowerCase().includes(q) ||
        (r.worker_code || '').toLowerCase().includes(q) ||
        (r.department || '').toLowerCase().includes(q)
    );
  }, [filteredSummaries, searchText]);

  const searchedAbsent = useMemo(() => {
    if (!searchText.trim()) return absentWorkers;
    const q = searchText.trim().toLowerCase();
    return absentWorkers.filter(
      (w) =>
        (w.full_name || '').toLowerCase().includes(q) ||
        (w.worker_code || '').toLowerCase().includes(q) ||
        (w.department || '').toLowerCase().includes(q) ||
        (w.nik || '').toLowerCase().includes(q)
    );
  }, [absentWorkers, searchText]);

  // Matrix Bulanan (per pekerja x tanggal 1..N)
  const daysInMonth = useMemo(() => (selectedMonth || dayjs()).daysInMonth(), [selectedMonth]);

  const monthlyMatrixRows = useMemo(() => {
    const byWorkerDay = new Map();
    monthlySummaries.forEach((s) => {
      const code = s.worker_code;
      const dayNum = parseInt(String(s.attendance_date || '').slice(8, 10), 10);
      if (!code || Number.isNaN(dayNum)) return;
      if (!byWorkerDay.has(code)) byWorkerDay.set(code, new Map());
      byWorkerDay.get(code).set(dayNum, s);
    });

    const q = searchText.trim().toLowerCase();
    return filteredWorkers
      .filter((w) => {
        if (!q) return true;
        return (
          (w.full_name || '').toLowerCase().includes(q) ||
          (w.worker_code || '').toLowerCase().includes(q) ||
          (w.department || '').toLowerCase().includes(q) ||
          (w.nik || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.worker_code || '').localeCompare(String(b.worker_code || '')))
      .map((w) => {
        const dayMap = byWorkerDay.get(w.worker_code) || new Map();
        let hadir = 0;
        let lengkap = 0;
        let pulangAwal = 0;
        let belumPulang = 0;
        dayMap.forEach((rec) => {
          hadir += 1;
          if (rec.status === 'LENGKAP') lengkap += 1;
          else if (rec.status === 'PULANG_AWAL') pulangAwal += 1;
          else if (rec.status === 'BELUM_PULANG') belumPulang += 1;
        });
        return {
          ...w,
          _dayMap: dayMap,
          hadir,
          lengkap,
          pulangAwal,
          belumPulang,
        };
      });
  }, [filteredWorkers, monthlySummaries, searchText]);

  const DAY_SHORT_ID = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];
  const OS_CHART_COLORS = ['#3629b6', '#0e7490', '#15803d', '#d97706', '#dc2626', '#7c3aed', '#0284c7', '#be185d'];

  const activeOsKeysForChart = useMemo(() => {
    const set = new Set();
    filteredWorkers.forEach((w) => {
      if (w.os_code && String(w.os_code).trim()) {
        set.add(String(w.os_code).trim().toUpperCase());
      }
    });
    if (set.size === 0) {
      osCodes.forEach((o) => {
        if (o.os_code) set.add(String(o.os_code).trim().toUpperCase());
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [filteredWorkers, osCodes]);

  const monthlyChartData = useMemo(() => {
    const monthObj = selectedMonth || dayjs();
    const filteredCodeSet = new Set(filteredWorkers.map((w) => w.worker_code));
    const dayBuckets = {};

    for (let d = 1; d <= daysInMonth; d++) {
      const dow = monthObj.date(d).day();
      const row = {
        day: d,
        label: `${DAY_SHORT_ID[dow]} ${d}`,
        hadir: 0,
        lengkap: 0,
        belumPulangAwal: 0,
      };
      activeOsKeysForChart.forEach((osKey) => {
        row[osKey] = 0;
      });
      dayBuckets[d] = row;
    }

    monthlySummaries.forEach((s) => {
      if (!filteredCodeSet.has(s.worker_code)) return;
      const dayNum = parseInt(String(s.attendance_date || '').slice(8, 10), 10);
      if (Number.isNaN(dayNum) || !dayBuckets[dayNum]) return;
      const bucket = dayBuckets[dayNum];
      bucket.hadir += 1;
      if (s.status === 'LENGKAP') bucket.lengkap += 1;
      else if (s.status === 'BELUM_PULANG' || s.status === 'PULANG_AWAL') {
        bucket.belumPulangAwal += 1;
      }
      const w = workerByCode.get(s.worker_code);
      const osKey = w?.os_code ? String(w.os_code).trim().toUpperCase() : '';
      if (osKey && Object.prototype.hasOwnProperty.call(bucket, osKey)) {
        bucket[osKey] += 1;
      }
    });

    return Array.from({ length: daysInMonth }, (_, i) => dayBuckets[i + 1]);
  }, [selectedMonth, daysInMonth, filteredWorkers, monthlySummaries, activeOsKeysForChart, workerByCode]);

  const handleExportMonthlyExcel = () => {
    if (monthlyMatrixRows.length === 0) {
      message.warning('Tidak ada data laporan bulanan untuk diunduh');
      return;
    }

    const auth = storePersist.get('auth');
    const downloaderName =
      auth?.current?.name || auth?.current?.nama || auth?.current?.username || 'HR Backoffice';
    const downloadTimestamp = dayjs().format('DD/MM/YYYY HH:mm:ss');
    const monthObj = selectedMonth || dayjs();
    const periodLabel = monthObj.format('MMMM YYYY');
    const osNameMap = new Map(osCodes.map((o) => [o.os_code, o.os_name]));

    const groups = new Map();
    monthlyMatrixRows.forEach((r) => {
      const osKey = r.os_code && String(r.os_code).trim() ? String(r.os_code).trim().toUpperCase() : 'TANPA_OS';
      if (!groups.has(osKey)) groups.set(osKey, []);
      groups.get(osKey).push(r);
    });

    const wb = XLSX.utils.book_new();
    const sortedOsKeys = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));

    const dayHeaders = Array.from({ length: daysInMonth }, (_, i) => {
      const d = i + 1;
      const dow = monthObj.date(d).day();
      return `${DAY_SHORT_ID[dow]} ${d}`;
    });

    const headerRow = [
      'No',
      'Kode OS',
      'Kode Pekerja',
      'Nama Pekerja',
      'Tipe',
      'Bagian',
      ...dayHeaders,
      'Total Hadir',
      'Lengkap',
      'Pulang Awal',
      'Belum Pulang',
    ];

    sortedOsKeys.forEach((osKey) => {
      const list = groups.get(osKey).slice().sort((a, b) =>
        String(a.worker_code || '').localeCompare(String(b.worker_code || ''))
      );
      const osFullName = osNameMap.get(osKey) || osKey;

      const aoa = [
        [`LAPORAN ABSENSI BULANAN PEKERJA PABRIK — PERIODE: ${periodLabel.toUpperCase()} (${osKey} - ${osFullName})`],
        [`Watermark: Diunduh pada ${downloadTimestamp} WIB oleh ${downloaderName} | Delta Marine Group`],
        [],
        headerRow,
      ];

      list.forEach((r, idx) => {
        const rowVals = [
          idx + 1,
          osKey,
          r.worker_code || '-',
          r.full_name || '-',
          r.worker_type || '-',
          r.department || '-',
        ];
        for (let d = 1; d <= daysInMonth; d++) {
          const rec = r._dayMap.get(d);
          if (!rec) {
            rowVals.push('-');
          } else {
            const inT = rec.check_in?.time ? rec.check_in.time.slice(0, 5) : '';
            const outT = rec.check_out?.time ? rec.check_out.time.slice(0, 5) : '';
            if (inT && outT) rowVals.push(`${inT}\n${outT}`);
            else if (inT) rowVals.push(inT);
            else if (outT) rowVals.push(outT);
            else rowVals.push('-');
          }
        }
        rowVals.push(r.hadir, r.lengkap, r.pulangAwal, r.belumPulang);
        aoa.push(rowVals);
      });

      aoa.push([]);
      aoa.push([`Watermark Sistem: Dokumen ini diunduh otomatis pada ${downloadTimestamp} WIB oleh ${downloaderName} — Periode ${periodLabel} — Delta Marine Group`]);

      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } },
        { s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: 12 } },
      ];
      const cols = [
        { wch: 5 }, { wch: 9 }, { wch: 14 }, { wch: 24 }, { wch: 11 }, { wch: 16 },
      ];
      for (let d = 1; d <= daysInMonth; d++) cols.push({ wch: 9 });
      cols.push({ wch: 11 }, { wch: 9 }, { wch: 11 }, { wch: 12 });
      ws['!cols'] = cols;

      const safeSheetName = osKey.replace(/[\\/?*[\]:]/g, '_').slice(0, 31) || 'Bulanan';
      XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
    });

    const ym = monthObj.format('YYYYMM');
    XLSX.writeFile(wb, `rekap_bulanan_pekerja_pabrik_${ym}.xlsx`);
    message.success(`Berhasil unduh rekap bulanan (${sortedOsKeys.length} sheet OS: ${sortedOsKeys.join(', ')})`);
  };

  const monthlyColumns = useMemo(() => {
    const monthObj = selectedMonth || dayjs();
    const baseCols = [
      {
        title: 'Pekerja',
        fixed: 'left',
        width: 220,
        render: (_, r) => (
          <div>
            <strong>{r.full_name}</strong>
            <div style={{ fontSize: 11, color: '#64748b' }}>
              <Tag color="geekblue" style={{ fontSize: 10, marginRight: 4 }}>{r.worker_code}</Tag>
              {r.os_code && <Tag color="purple" style={{ fontSize: 10, marginRight: 4 }}>{r.os_code}</Tag>}
              {r.department || '-'}
            </div>
          </div>
        ),
      },
    ];

    for (let d = 1; d <= daysInMonth; d++) {
      const dow = monthObj.date(d).day();
      const dayLabel = DAY_SHORT_ID[dow];
      const isSun = dow === 0;
      const isSat = dow === 6;

      baseCols.push({
        title: (
          <div
            style={{
              textAlign: 'center',
              lineHeight: 1.15,
              padding: '2px 0',
              borderRadius: 4,
              background: isSun ? '#fef2f2' : isSat ? '#eff6ff' : 'transparent',
              color: isSun ? '#dc2626' : isSat ? '#2563eb' : '#1e293b',
            }}
          >
            <div style={{ fontSize: 10, fontWeight: 600 }}>{dayLabel}</div>
            <div style={{ fontSize: 13, fontWeight: 800 }}>{d}</div>
          </div>
        ),
        key: `d_${d}`,
        align: 'center',
        width: 58,
        render: (_, r) => {
          const rec = r._dayMap.get(d);
          if (!rec) return <span style={{ color: '#94a3b8' }}>-</span>;
          const inT = rec.check_in?.time ? rec.check_in.time.slice(0, 5) : '';
          const outT = rec.check_out?.time ? rec.check_out.time.slice(0, 5) : '';
          return (
            <Tooltip
              title={`${r.full_name} (${dayLabel}, ${rec.attendance_date}) • Masuk: ${rec.check_in?.time || '-'} | Pulang: ${rec.check_out?.time || '-'} | Durasi: ${rec.work_duration_label || '-'}`}
            >
              <div style={{ fontSize: 11.5, fontWeight: 600, lineHeight: 1.35, color: '#0f172a' }}>
                {inT && <div>{inT}</div>}
                {outT && <div>{outT}</div>}
                {!inT && !outT && <div>-</div>}
              </div>
            </Tooltip>
          );
        },
      });
    }

    baseCols.push(
      {
        title: 'Hadir',
        dataIndex: 'hadir',
        fixed: 'right',
        align: 'center',
        width: 64,
        render: (v) => <strong style={{ color: '#15803d' }}>{v}</strong>,
      },
      {
        title: 'Lengkap',
        dataIndex: 'lengkap',
        fixed: 'right',
        align: 'center',
        width: 72,
        render: (v) => <Tag color="green" style={{ margin: 0 }}>{v}</Tag>,
      },
      {
        title: 'Belum/Awal',
        fixed: 'right',
        align: 'center',
        width: 82,
        render: (_, r) => (
          <Tag color={r.pulangAwal + r.belumPulang > 0 ? 'orange' : 'default'} style={{ margin: 0 }}>
            {r.pulangAwal + r.belumPulang}
          </Tag>
        ),
      }
    );
    return baseCols;
  }, [daysInMonth, selectedMonth]);

  const renderScanCell = (snap, altName) => {
    if (!snap) return <Text type="secondary">-</Text>;
    return (
      <Space size={8} align="center">
        {snap.photo_url ? (
          <Image
            src={resolvePhotoUrl(snap.photo_url)}
            alt={altName}
            width={36}
            height={36}
            style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid #e2e8f0' }}
          />
        ) : null}
        <div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>{snap.time}</div>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {snap.auth_method === 'HR_TOKEN'
              ? `Token #${snap.token_code_used || ''}`
              : snap.auth_method === 'RFID'
                ? 'Kartu RFID'
                : `Wajah ${(Number(snap.similarity_score || 0) * 100).toFixed(0)}%`}
          </div>
        </div>
      </Space>
    );
  };

  return (
    <div>
      {/* Filter Bar */}
      <Card
        size="small"
        style={{ borderRadius: 14, marginBottom: 16, boxShadow: '0 4px 12px rgba(0,0,0,0.04)' }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Space wrap>
            <DatePicker
              value={selectedDate}
              onChange={(d) => d && setSelectedDate(d)}
              format="YYYY-MM-DD"
              allowClear={false}
            />
            <Select
              allowClear
              placeholder="Semua Kode OS"
              style={{ width: 170 }}
              value={osFilter}
              onChange={setOsFilter}
              options={osCodes.map((o) => ({
                value: o.os_code,
                label: `${o.os_code} — ${o.os_name}`,
              }))}
            />
            <Select
              allowClear
              placeholder="Semua Tipe"
              style={{ width: 145 }}
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: 'HARIAN', label: 'Harian' },
                { value: 'BORONGAN', label: 'Borongan' },
                { value: 'NON_STAF', label: 'Non Staf' },
              ]}
            />
            <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchAll}>
              Refresh
            </Button>
          </Space>

          <Button
            type="primary"
            icon={<ArrowRightOutlined />}
            onClick={() => navigate('/factory-attendance')}
          >
            Kelola Absensi Pabrik
          </Button>
        </div>
      </Card>

      {/* KPI Cards */}
      <Row gutter={[14, 14]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 12, borderTop: '4px solid #3629b6' }}>
            <Statistic
              title="Pekerja Aktif"
              value={totalActive}
              prefix={<TeamOutlined style={{ color: '#3629b6' }} />}
            />
            <Text type="secondary" style={{ fontSize: 11 }}>
              Wajah terdaftar: <strong>{totalFaceReady}</strong>
            </Text>
          </Card>
        </Col>

        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 12, borderTop: '4px solid #15803d' }}>
            <Statistic
              title="Hadir Hari Ini"
              value={totalPresent}
              valueStyle={{ color: '#15803d' }}
              prefix={<CheckCircleOutlined />}
              suffix={<span style={{ fontSize: 13 }}>({attendancePct}%)</span>}
            />
            <Progress percent={attendancePct} size="small" showInfo={false} strokeColor="#15803d" />
          </Card>
        </Col>

        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 12, borderTop: '4px solid #0284c7' }}>
            <Statistic
              title="Lengkap"
              value={totalLengkap}
              valueStyle={{ color: '#0284c7' }}
            />
            <Text type="secondary" style={{ fontSize: 11 }}>
              Masuk &amp; Pulang sesuai shift
            </Text>
          </Card>
        </Col>

        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 12, borderTop: '4px solid #d97706' }}>
            <Statistic
              title="Belum Pulang / Awal"
              value={totalBelumPulang + totalPulangAwal}
              valueStyle={{ color: '#d97706' }}
              prefix={<ClockCircleOutlined />}
            />
            <Text type="secondary" style={{ fontSize: 11 }}>
              Belum: {totalBelumPulang} • Awal: {totalPulangAwal}
            </Text>
          </Card>
        </Col>

        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 12, borderTop: '4px solid #dc2626' }}>
            <Statistic
              title="Belum Absen"
              value={totalAbsent}
              valueStyle={{ color: '#dc2626' }}
              prefix={<CloseCircleOutlined />}
            />
            <Text type="secondary" style={{ fontSize: 11 }}>
              Tanggal {(selectedDate || dayjs()).format('DD MMM YYYY')}
            </Text>
          </Card>
        </Col>

        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 12, borderTop: '4px solid #7c3aed' }}>
            <Statistic
              title="Pos Kiosk Aktif"
              value={activeDevices.length}
              valueStyle={{ color: '#7c3aed' }}
              prefix={<DesktopOutlined />}
            />
            <Text type="secondary" style={{ fontSize: 11 }}>
              {offlineDevices.length > 0 ? (
                <Badge status="error" text={`${offlineDevices.length} offline warning`} />
              ) : (
                <Badge status="success" text="Semua pos normal" />
              )}
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Breakdown per OS & per Bagian */}
      <Row gutter={[14, 14]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={10}>
          <Card
            size="small"
            title="Kehadiran per Vendor OS & Metode Scan"
            style={{ borderRadius: 12, height: '100%' }}
          >
            {osBreakdown.length === 0 ? (
              <Text type="secondary">Belum ada data pekerja aktif.</Text>
            ) : (
              osBreakdown.map((item) => (
                <div key={item.os_code} style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                    <span>
                      <Tag color="purple">{item.os_code}</Tag>
                      <strong>{item.os_name}</strong>
                    </span>
                    <span>
                      <strong>{item.present}</strong> / {item.total} ({item.pct}%)
                    </span>
                  </div>
                  <Progress percent={item.pct} size="small" strokeColor="#3629b6" />
                </div>
              ))
            )}
            <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
              <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                Metode Absensi Hari Ini:
              </Text>
              <Space wrap>
                <Tag color="blue">Wajah: {methodStats.face}</Tag>
                <Tag color="purple">Kartu RFID: {methodStats.rfid}</Tag>
                <Tag color="gold">Token HR: {methodStats.token}</Tag>
              </Space>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card
            size="small"
            title="Kehadiran per Bagian / Line (Top 8)"
            style={{ borderRadius: 12, height: '100%' }}
          >
            <Row gutter={[12, 8]}>
              {deptBreakdown.map((d) => (
                <Col xs={24} sm={12} key={d.dept}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <Text ellipsis style={{ maxWidth: 160 }}>
                      <strong>{d.dept}</strong>
                    </Text>
                    <Text type="secondary">
                      {d.present}/{d.total} ({d.pct}%)
                    </Text>
                  </div>
                  <Progress percent={d.pct} size="small" strokeColor="#0e7490" />
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>

      {/* Grafik Tren Kehadiran Bulanan (Gabungan vs Split per OS) */}
      <Card
        size="small"
        style={{ borderRadius: 12, marginBottom: 16 }}
        title={
          <Space>
            <LineChartOutlined style={{ color: '#3629b6' }} />
            <span>
              Grafik Tren Kehadiran Bulanan — {(selectedMonth || dayjs()).format('MMMM YYYY')}
            </span>
          </Space>
        }
        extra={
          <Space wrap>
            <DatePicker
              picker="month"
              size="small"
              value={selectedMonth}
              onChange={(m) => m && setSelectedMonth(m)}
              format="MMM YYYY"
              allowClear={false}
            />
            <Segmented
              size="small"
              value={chartMode}
              onChange={setChartMode}
              options={[
                { label: 'Gabungan Keseluruhan', value: 'combined' },
                { label: 'Split per OS', value: 'split_os' },
              ]}
            />
          </Space>
        }
      >
        <div style={{ width: '100%', height: 290 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyChartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#475569' }}
                interval={0}
                angle={-35}
                textAnchor="end"
                height={52}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
              <RechartsTooltip
                contentStyle={{ borderRadius: 10, borderColor: '#cbd5e1', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {chartMode === 'combined' ? (
                <>
                  <Line
                    type="monotone"
                    dataKey="hadir"
                    name="Total Hadir"
                    stroke="#3629b6"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="lengkap"
                    name="Lengkap (Masuk & Pulang)"
                    stroke="#15803d"
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="belumPulangAwal"
                    name="Belum Pulang / Pulang Awal"
                    stroke="#d97706"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 2.5 }}
                  />
                </>
              ) : (
                activeOsKeysForChart.map((osKey, idx) => {
                  const osObj = osCodes.find((o) => o.os_code === osKey);
                  const lbl = osObj ? `${osKey} (${osObj.os_name})` : osKey;
                  const color = OS_CHART_COLORS[idx % OS_CHART_COLORS.length];
                  return (
                    <Line
                      key={osKey}
                      type="monotone"
                      dataKey={osKey}
                      name={lbl}
                      stroke={color}
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      activeDot={{ r: 6 }}
                    />
                  );
                })
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Tabel Detail Hadir vs Belum Absen */}
      <Card
        size="small"
        style={{ borderRadius: 12 }}
        extra={
          <Input.Search
            allowClear
            placeholder="Cari nama, kode, NIK, bagian..."
            style={{ width: 250 }}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        }
      >
        <Tabs
          items={[
            {
              key: 'present',
              label: `Hadir (${searchedPresent.length})`,
              children: (
                <Table
                  size="small"
                  rowKey="key"
                  loading={loading}
                  dataSource={searchedPresent}
                  pagination={{ pageSize: 12 }}
                  columns={[
                    {
                      title: 'Pekerja',
                      render: (_, r) => {
                        const w = workerByCode.get(r.worker_code);
                        return (
                          <div>
                            <strong>{r.worker_name}</strong>{' '}
                            <Tag color="geekblue">{r.worker_code}</Tag>
                            {w?.os_code && <Tag color="purple">{w.os_code}</Tag>}
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {r.worker_type} {r.department && r.department !== '-' ? `• ${r.department}` : ''}
                            </div>
                          </div>
                        );
                      },
                    },
                    { title: 'Shift', dataIndex: 'matched_shift_name', render: (v) => v || '-', width: 110 },
                    { title: 'Absen Masuk', render: (_, r) => renderScanCell(r.check_in, `${r.worker_name} Masuk`) },
                    { title: 'Absen Pulang', render: (_, r) => renderScanCell(r.check_out, `${r.worker_name} Pulang`) },
                    {
                      title: 'Durasi Kerja',
                      dataIndex: 'work_duration_label',
                      width: 115,
                      render: (v) => <strong>{v || '-'}</strong>,
                    },
                    {
                      title: 'Status',
                      dataIndex: 'status',
                      width: 125,
                      render: (st) => {
                        if (st === 'LENGKAP') return <Tag color="green">Lengkap</Tag>;
                        if (st === 'PULANG_AWAL') return <Tag color="gold">Pulang Awal</Tag>;
                        if (st === 'BELUM_PULANG') return <Tag color="orange">Belum Pulang</Tag>;
                        return <Tag color="volcano">Hanya Pulang</Tag>;
                      },
                    },
                  ]}
                />
              ),
            },
            {
              key: 'absent',
              label: `Belum Absen (${searchedAbsent.length})`,
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  loading={loading}
                  dataSource={searchedAbsent}
                  pagination={{ pageSize: 12 }}
                  columns={[
                    {
                      title: 'Kode',
                      dataIndex: 'worker_code',
                      width: 140,
                      render: (v, r) => (
                        <Space size={4}>
                          <strong>{v}</strong>
                          {r.os_code && <Tag color="purple">{r.os_code}</Tag>}
                        </Space>
                      ),
                    },
                    {
                      title: 'Nama Pekerja',
                      dataIndex: 'full_name',
                      render: (v, r) => (
                        <div>
                          <strong>{v}</strong>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            NIK: {r.nik || '-'} • HP: {r.phone || '-'}
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Tipe / Bagian',
                      render: (_, r) => (
                        <Space size={4}>
                          <Tag color="blue">{r.worker_type}</Tag>
                          <span>{r.department || '-'}</span>
                        </Space>
                      ),
                    },
                    {
                      title: 'Unit',
                      dataIndex: 'unit',
                      render: (v) => v || '-',
                    },
                    {
                      title: 'Data Wajah',
                      dataIndex: 'has_face',
                      width: 120,
                      render: (v) =>
                        v ? <Tag color="green">Sudah Scan</Tag> : <Tag color="orange">Belum Scan</Tag>,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'monthly',
              label: `Laporan Bulanan (${(selectedMonth || dayjs()).format('MMM YYYY')})`,
              children: (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      marginBottom: 12,
                    }}
                  >
                    <Space wrap>
                      <DatePicker
                        picker="month"
                        value={selectedMonth}
                        onChange={(m) => m && setSelectedMonth(m)}
                        format="MMMM YYYY"
                        allowClear={false}
                      />
                      <Button icon={<ReloadOutlined />} loading={monthlyLoading} onClick={fetchMonthly}>
                        Muat Ulang
                      </Button>
                      <Button
                        type="primary"
                        icon={<FileExcelOutlined />}
                        onClick={handleExportMonthlyExcel}
                      >
                        Download Excel Bulanan (Per OS)
                      </Button>
                    </Space>
                    <Text type="secondary" style={{ fontSize: 11.5 }}>
                      Format sel: Baris atas = Jam Masuk, Baris bawah = Jam Pulang (arah kursor untuk detail durasi)
                    </Text>
                  </div>
                  <Table
                    size="small"
                    bordered
                    rowKey="id"
                    loading={monthlyLoading}
                    dataSource={monthlyMatrixRows}
                    columns={monthlyColumns}
                    scroll={{ x: 'max-content' }}
                    pagination={{ pageSize: 15 }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
