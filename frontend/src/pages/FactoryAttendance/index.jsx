import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import {
  CheckCircleOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  FileExcelOutlined,
  KeyOutlined,
  PlusOutlined,
  ReloadOutlined,
  SettingOutlined,
  SwapOutlined,
  UploadOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import * as XLSX from 'xlsx';
import axios from 'axios';
import dayjs from 'dayjs';
import { API_BASE_URL, BASE_URL, FACTORY_APK_URL } from '@/config/serverApiConfig';
import storePersist from '@/redux/storePersist';

const { Title, Text } = Typography;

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

export default function FactoryAttendancePage() {
  const [activeTab, setActiveTab] = useState('devices');

  // Devices
  const [devices, setDevices] = useState([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [thresholdMins, setThresholdMins] = useState(60);
  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [replaceOldDevice, setReplaceOldDevice] = useState(null);
  const [replaceNewId, setReplaceNewId] = useState(null);

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinDevice, setPinDevice] = useState(null);
  const [newPinVal, setNewPinVal] = useState('');

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsForm] = Form.useForm();
  const [rfidEnabled, setRfidEnabled] = useState(true);
  const [rfidToggling, setRfidToggling] = useState(false);

  // Shifts
  const [shifts, setShifts] = useState([]);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [shiftForm] = Form.useForm();

  // Kode OS (Master Outsourcing / Prefix Penomoran Pekerja)
  const [osCodes, setOsCodes] = useState([]);
  const [osCodesLoading, setOsCodesLoading] = useState(false);
  const [osModalOpen, setOsModalOpen] = useState(false);
  const [editingOsCode, setEditingOsCode] = useState(null);
  const [osForm] = Form.useForm();
  const [osPreviewCode, setOsPreviewCode] = useState('');

  // Workers
  const [workers, setWorkers] = useState([]);
  const [workersLoading, setWorkersLoading] = useState(false);
  const [workerSearch, setWorkerSearch] = useState('');
  const [workerStatusFilter, setWorkerStatusFilter] = useState('all'); // all, active, inactive
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState(null);
  const [workerDetail, setWorkerDetail] = useState(null);
  const [workerForm] = Form.useForm();
  const [codeConfigModalOpen, setCodeConfigModalOpen] = useState(false);
  const [codeConfigForm] = Form.useForm();
  const [codeConfigPreview, setCodeConfigPreview] = useState('');
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [importLoading, setImportLoading] = useState(false);

  // Upload KTP/SIM (opsional) & Riwayat Penempatan OS
  const [idCardPreviewUrl, setIdCardPreviewUrl] = useState('');
  const [idCardBase64, setIdCardBase64] = useState('');
  const [clearIdCardPhoto, setClearIdCardPhoto] = useState(false);
  const [workerHistory, setWorkerHistory] = useState([]);
  const [workerHistoryLoading, setWorkerHistoryLoading] = useState(false);

  // Tokens
  const [tokens, setTokens] = useState([]);
  const [tokensLoading, setTokensLoading] = useState(false);
  const [tokenDate, setTokenDate] = useState(dayjs());
  const [generatedToken, setGeneratedToken] = useState(null);
  const [tokenForm] = Form.useForm();

  // Daily Summary Report (Masuk & Pulang saja)
  const [summaryRows, setSummaryRows] = useState([]);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryRange, setSummaryRange] = useState([dayjs(), dayjs()]);
  const [summaryWorkerType, setSummaryWorkerType] = useState(undefined);

  // Raw Scan Log (Audit Log)
  const [reportRows, setReportRows] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportRange, setReportRange] = useState([dayjs(), dayjs()]);
  const [reportAuthMethod, setReportAuthMethod] = useState(undefined);
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);

  const currentUser = useMemo(() => {
    const auth = storePersist.get('auth');
    return auth?.current || {};
  }, []);

  const fetchDevices = useCallback(async () => {
    setDevicesLoading(true);
    try {
      const { data } = await getClient().get('factory/admin/devices');
      setDevices(data.devices || []);
      if (data.threshold_mins) setThresholdMins(data.threshold_mins);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat daftar device');
    } finally {
      setDevicesLoading(false);
    }
  }, []);

  const fetchShifts = useCallback(async () => {
    setShiftsLoading(true);
    try {
      const { data } = await getClient().get('factory/admin/shifts');
      setShifts(data.shifts || []);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat shift pabrik');
    } finally {
      setShiftsLoading(false);
    }
  }, []);

  const fetchOsCodes = useCallback(async () => {
    setOsCodesLoading(true);
    try {
      const { data } = await getClient().get('factory/admin/os-codes');
      setOsCodes(data.os_codes || []);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat daftar Kode OS');
    } finally {
      setOsCodesLoading(false);
    }
  }, []);

  const fetchWorkers = useCallback(async () => {
    setWorkersLoading(true);
    try {
      const { data } = await getClient().get('factory/admin/workers');
      setWorkers(data.workers || []);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat pekerja pabrik');
    } finally {
      setWorkersLoading(false);
    }
  }, []);

  const fetchTokens = useCallback(async () => {
    setTokensLoading(true);
    try {
      const dateStr = tokenDate.format('YYYY-MM-DD');
      const { data } = await getClient().get(`factory/admin/tokens?date=${dateStr}`);
      setTokens(data.tokens || []);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat daftar token');
    } finally {
      setTokensLoading(false);
    }
  }, [tokenDate]);

  const fetchSummaryReport = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const start = summaryRange?.[0]?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD');
      const end = summaryRange?.[1]?.format('YYYY-MM-DD') || start;
      const params = new URLSearchParams({ start_date: start, end_date: end });
      if (summaryWorkerType) params.set('worker_type', summaryWorkerType);
      const { data } = await getClient().get(`factory/admin/attendance/summary?${params.toString()}`);
      setSummaryRows(data.summaries || []);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat report absensi');
    } finally {
      setSummaryLoading(false);
    }
  }, [summaryRange, summaryWorkerType]);

  const fetchReport = useCallback(async () => {
    setReportLoading(true);
    try {
      const start = reportRange?.[0]?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD');
      const end = reportRange?.[1]?.format('YYYY-MM-DD') || start;
      const params = new URLSearchParams({ start_date: start, end_date: end });
      if (reportAuthMethod) params.set('auth_method', reportAuthMethod);
      if (onlyDuplicates) params.set('only_duplicate', '1');
      const { data } = await getClient().get(`factory/admin/attendance/report?${params.toString()}`);
      setReportRows(data.records || []);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memuat log scan absensi');
    } finally {
      setReportLoading(false);
    }
  }, [reportRange, reportAuthMethod, onlyDuplicates]);

  const fetchSettingsState = useCallback(async () => {
    try {
      const { data } = await getClient().get('factory/admin/settings');
      if (data && typeof data.rfid_enabled === 'boolean') {
        setRfidEnabled(data.rfid_enabled);
      }
    } catch (_) { }
  }, []);

  const handleToggleRfidMode = async (checked) => {
    setRfidToggling(true);
    try {
      const { data } = await getClient().patch('factory/admin/settings/rfid', {
        rfid_enabled: checked,
      });
      setRfidEnabled(Boolean(data?.rfid_enabled));
      message.success(data?.message || (checked ? 'Mode RFID ON' : 'Mode RFID OFF'));
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal mengubah Mode RFID');
    } finally {
      setRfidToggling(false);
    }
  };

  useEffect(() => {
    fetchDevices();
    fetchShifts();
    fetchOsCodes();
    fetchWorkers();
    fetchSettingsState();
  }, [fetchDevices, fetchShifts, fetchOsCodes, fetchWorkers, fetchSettingsState]);

  useEffect(() => {
    if (activeTab === 'os_codes') fetchOsCodes();
    if (activeTab === 'tokens') fetchTokens();
    if (activeTab === 'summary') fetchSummaryReport();
    if (activeTab === 'report') fetchReport();
  }, [activeTab, fetchOsCodes, fetchTokens, fetchSummaryReport, fetchReport]);

  // --- Device Handlers ---
  const handleToggleDevice = async (device, checked) => {
    const nextStatus = checked ? 'ACTIVE' : 'DISABLED';
    try {
      await getClient().patch(`factory/admin/devices/${device.id}/toggle`, {
        status: nextStatus,
        verified_by_user_id: currentUser.id || currentUser.userid || null,
      });
      message.success(`Device ${device.location_label} diubah ke ${nextStatus}`);
      fetchDevices();
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal mengubah status device');
    }
  };

  const handleOpenReplace = (oldDev) => {
    setReplaceOldDevice(oldDev);
    setReplaceNewId(null);
    setReplaceModalOpen(true);
  };

  const handleConfirmReplace = async () => {
    if (!replaceOldDevice || !replaceNewId) {
      message.warning('Pilih device baru terlebih dahulu');
      return;
    }
    try {
      await getClient().post('factory/admin/devices/replace', {
        old_device_id: replaceOldDevice.id,
        new_device_id: replaceNewId,
        verified_by_user_id: currentUser.id || currentUser.userid || null,
      });
      message.success('Konfigurasi device berhasil dipindahkan');
      setReplaceModalOpen(false);
      fetchDevices();
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memindahkan device');
    }
  };

  const handleResetPin = async () => {
    if (!/^\d{4,6}$/.test(newPinVal.trim())) {
      message.warning('PIN harus 4 sampai 6 digit angka');
      return;
    }
    try {
      await getClient().patch(`factory/admin/devices/${pinDevice.id}/reset-pin`, {
        new_pin: newPinVal.trim(),
      });
      message.success('PIN Kiosk berhasil di-reset');
      setPinModalOpen(false);
      setNewPinVal('');
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal mereset PIN');
    }
  };

  const handleOpenSettings = async () => {
    try {
      const { data } = await getClient().get('factory/admin/settings');
      settingsForm.setFieldsValue(data);
      setSettingsModalOpen(true);
    } catch (_) {
      message.error('Gagal memuat pengaturan monitoring');
    }
  };

  const handleSaveSettings = async () => {
    const vals = await settingsForm.validateFields();
    await getClient().put('factory/admin/settings', vals);
    message.success('Pengaturan monitoring tersimpan');
    setSettingsModalOpen(false);
    fetchDevices();
  };

  // --- Shift Handlers ---
  const handleSaveShift = async () => {
    const vals = await shiftForm.validateFields();
    if (editingShift) {
      await getClient().put(`factory/admin/shifts/${editingShift.id}`, vals);
    } else {
      await getClient().post('factory/admin/shifts', vals);
    }
    message.success('Shift pabrik tersimpan');
    setShiftModalOpen(false);
    fetchShifts();
  };

  // --- Kode OS Handlers ---
  const buildLocalOsPreview = (vals) => {
    const code = String(vals?.os_code || 'KAS').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15) || 'KAS';
    const sep = vals?.separator !== undefined ? String(vals.separator) : '';
    const useYear = vals?.use_year !== false;
    const digits = Math.max(3, Math.min(6, Number(vals?.digits || 4)));
    const yy = dayjs().format('YY');
    const seq = '1'.padStart(digits, '0');
    return useYear ? `${code}${sep}${yy}${sep}${seq}` : `${code}${sep}${seq}`;
  };

  const handleOpenAddOs = () => {
    setEditingOsCode(null);
    osForm.resetFields();
    const defaults = { os_code: '', os_name: '', use_year: true, digits: 4, separator: '', is_active: true };
    osForm.setFieldsValue(defaults);
    setOsPreviewCode(buildLocalOsPreview(defaults));
    setOsModalOpen(true);
  };

  const handleOpenEditOs = (row) => {
    setEditingOsCode(row);
    const vals = {
      os_code: row.os_code,
      os_name: row.os_name,
      use_year: Number(row.use_year) === 1,
      digits: Number(row.digits || 4),
      separator: row.separator ?? '',
      is_active: Number(row.is_active) === 1,
    };
    osForm.setFieldsValue(vals);
    setOsPreviewCode(row.preview_next_code || buildLocalOsPreview(vals));
    setOsModalOpen(true);
  };

  const handleSaveOsCode = async () => {
    const vals = await osForm.validateFields();
    try {
      const cleanOs = String(vals.os_code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (editingOsCode) {
        await getClient().put(`factory/admin/os-codes/${editingOsCode.id}`, vals);
        message.success(`Kode OS ${cleanOs} berhasil diperbarui`);
      } else {
        await getClient().post('factory/admin/os-codes', vals);
        message.success(`Kode OS ${cleanOs} berhasil ditambahkan`);
      }
      setOsModalOpen(false);
      setEditingOsCode(null);
      await fetchOsCodes();
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal menyimpan Kode OS');
    }
  };

  const handleOpenWorkerDetail = async (worker) => {
    setWorkerDetail(worker);
    setWorkerHistory([]);
    setWorkerHistoryLoading(true);
    try {
      const { data } = await getClient().get(`factory/admin/workers/${worker.id}/history`);
      setWorkerHistory(data?.history || []);
    } catch (_) {
      setWorkerHistory([]);
    } finally {
      setWorkerHistoryLoading(false);
    }
  };

  const handleIdCardFileSelect = (file) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        if (dataUrl.length > 600000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        }
        setIdCardBase64(dataUrl);
        setIdCardPreviewUrl(dataUrl);
        setClearIdCardPhoto(false);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    return false;
  };

  // --- Worker Handlers ---
  const buildLocalCodePreview = (vals) => {
    const prefix = String(vals?.prefix || 'PBR').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'PBR';
    const sep = vals?.separator !== undefined ? String(vals.separator) : '-';
    const incYymm = Boolean(vals?.include_yymm);
    const digits = Math.max(3, Math.min(6, Number(vals?.digits || 4)));
    const yymm = dayjs().format('YYMM');
    const seq = '1'.padStart(digits, '0');
    return incYymm ? `${prefix}${sep}${yymm}${sep}${seq}` : `${prefix}${sep}${seq}`;
  };

  const handleOpenCodeConfig = async () => {
    try {
      const { data } = await getClient().get('factory/admin/workers/code-config');
      const cfg = data?.config || { prefix: 'PBR', separator: '-', include_yymm: false, digits: 4 };
      codeConfigForm.setFieldsValue(cfg);
      setCodeConfigPreview(data?.preview_next_code || buildLocalCodePreview(cfg));
      setCodeConfigModalOpen(true);
    } catch (_) {
      message.error('Gagal memuat parameter format kode pekerja');
    }
  };

  const handleSaveCodeConfig = async () => {
    const vals = await codeConfigForm.validateFields();
    try {
      const { data } = await getClient().put('factory/admin/workers/code-config', vals);
      message.success(`Parameter format kode tersimpan (berikutnya: ${data?.preview_next_code || '-'})`);
      setCodeConfigModalOpen(false);
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal menyimpan parameter kode');
    }
  };

  const fetchNextCodeForOs = async (osCodeVal) => {
    try {
      const q = osCodeVal ? `?os_code=${encodeURIComponent(osCodeVal)}` : '';
      const { data } = await getClient().get(`factory/admin/workers/next-code${q}`);
      if (data?.next_code) {
        workerForm.setFieldsValue({ worker_code: data.next_code });
      }
    } catch (_) { }
  };

  const handleOpenAddWorker = async () => {
    setEditingWorker(null);
    workerForm.resetFields();
    setIdCardPreviewUrl('');
    setIdCardBase64('');
    setClearIdCardPhoto(false);
    const activeOs = osCodes.filter((o) => Number(o.is_active) === 1);
    const defaultOs = activeOs.length > 0 ? activeOs[0].os_code : undefined;
    workerForm.setFieldsValue({
      os_code: defaultOs,
      worker_type: 'HARIAN',
      worker_code: '',
    });
    setWorkerModalOpen(true);
    await fetchNextCodeForOs(defaultOs);
  };

  const handleOpenEditWorker = (worker) => {
    setEditingWorker(worker);
    workerForm.resetFields();
    setIdCardBase64('');
    setClearIdCardPhoto(false);
    setIdCardPreviewUrl(worker.id_card_photo_url ? resolvePhotoUrl(worker.id_card_photo_url) : '');
    workerForm.setFieldsValue({
      os_code: worker.os_code || undefined,
      worker_code: worker.worker_code,
      full_name: worker.full_name,
      worker_type: worker.worker_type || 'HARIAN',
      department: worker.department || '',
      unit: worker.unit || '',
      sub_department: worker.sub_department || '',
      nik: worker.nik || '',
      phone: worker.phone || '',
      gender: worker.gender || undefined,
      marital_status: worker.marital_status || '',
      birth_place: worker.birth_place || '',
      birth_date: worker.birth_date ? dayjs(worker.birth_date) : null,
      join_date: worker.join_date ? dayjs(worker.join_date) : null,
      resign_date: worker.resign_date ? dayjs(worker.resign_date) : null,
      resign_reason: worker.resign_reason || '',
      address: worker.address || '',
      armada: worker.armada || '',
      emergency_contact_name: worker.emergency_contact_name || '',
      emergency_contact_phone: worker.emergency_contact_phone || '',
      mother_name: worker.mother_name || '',
      education: worker.education || '',
      notes: worker.notes || '',
    });
    setWorkerModalOpen(true);
  };

  const handleSaveWorker = async () => {
    const vals = await workerForm.validateFields();
    const payload = {
      ...vals,
      birth_date: vals.birth_date ? vals.birth_date.format('YYYY-MM-DD') : null,
      join_date: vals.join_date ? vals.join_date.format('YYYY-MM-DD') : null,
      resign_date: vals.resign_date ? vals.resign_date.format('YYYY-MM-DD') : null,
      ...(idCardBase64 ? { id_card_photo_base64: idCardBase64 } : {}),
      ...(clearIdCardPhoto ? { clear_id_card_photo: true } : {}),
      created_by: currentUser.id || currentUser.userid || null,
    };
    try {
      if (editingWorker) {
        await getClient().put(`factory/admin/workers/${editingWorker.id}`, payload);
        message.success(`Data pekerja ${editingWorker.worker_code} berhasil diperbarui`);
      } else {
        // Kosongkan worker_code agar selalu di-generate atomik oleh server sesuai parameter sistem
        const { data } = await getClient().post('factory/admin/workers', {
          ...payload,
          worker_code: '',
        });
        const savedCode = data?.worker?.worker_code;
        message.success(
          savedCode
            ? `Pekerja tersimpan dengan kode ${savedCode}`
            : 'Data pekerja pabrik tersimpan'
        );
      }
      setWorkerModalOpen(false);
      setEditingWorker(null);
      fetchWorkers();
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal menyimpan data pekerja');
    }
  };

  const handleToggleWorkerStatus = async (worker) => {
    const nextActive = worker.is_active ? 0 : 1;
    try {
      await getClient().patch(`factory/admin/workers/${worker.id}/status`, {
        is_active: nextActive,
      });
      message.success(
        nextActive === 1
          ? `${worker.full_name} diaktifkan kembali`
          : `${worker.full_name} dinonaktifkan (data tetap tersimpan)`
      );
      fetchWorkers();
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal mengubah status pekerja');
    }
  };

  const handleResetWorkerFace = async (worker) => {
    try {
      const { data } = await getClient().post(`factory/admin/workers/${worker.id}/reset-face`);
      message.success(data?.message || 'Data wajah pekerja di-reset. Silakan scan ulang di HP.');
      setWorkerDetail(null);
      fetchWorkers();
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal mereset data wajah pekerja');
    }
  };

  const handleExportSummaryExcel = () => {
    if (summaryRows.length === 0) {
      message.warning('Tidak ada data report untuk diekspor');
      return;
    }

    const downloaderName =
      currentUser?.name || currentUser?.nama || currentUser?.username || 'HR Backoffice';
    const downloadTimestamp = dayjs().format('DD/MM/YYYY HH:mm:ss');
    const startFmt = summaryRange?.[0]?.format('DD MMM YYYY') || dayjs().format('DD MMM YYYY');
    const endFmt = summaryRange?.[1]?.format('DD MMM YYYY') || startFmt;
    const periodText = startFmt === endFmt ? startFmt : `${startFmt} s/d ${endFmt}`;
    const osNameMap = new Map(osCodes.map((o) => [o.os_code, o.os_name]));

    const osByWorkerCode = new Map();
    workers.forEach((w) => {
      if (w.worker_code && w.os_code) {
        osByWorkerCode.set(String(w.worker_code).trim().toUpperCase(), String(w.os_code).trim().toUpperCase());
      }
    });

    const groups = new Map();
    summaryRows.forEach((r) => {
      const codeUpper = String(r.worker_code || '').trim().toUpperCase();
      const osKey =
        (r.os_code && String(r.os_code).trim().toUpperCase()) ||
        osByWorkerCode.get(codeUpper) ||
        'TANPA_OS';
      if (!groups.has(osKey)) groups.set(osKey, []);
      groups.get(osKey).push({ ...r, _osKey: osKey });
    });

    const wb = XLSX.utils.book_new();
    const sortedOsKeys = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));
    const headers = [
      'No',
      'Tanggal',
      'Kode OS',
      'Kode Pekerja',
      'Nama Pekerja',
      'Tipe',
      'Bagian',
      'Shift',
      'Jam Masuk',
      'Metode Masuk',
      'Jam Pulang',
      'Metode Pulang',
      'Durasi Kerja',
      'Status',
    ];

    sortedOsKeys.forEach((osKey) => {
      const list = groups.get(osKey).slice().sort((a, b) => {
        const d = String(a.attendance_date || '').localeCompare(String(b.attendance_date || ''));
        if (d !== 0) return d;
        return String(a.worker_code || '').localeCompare(String(b.worker_code || ''));
      });
      const osFullName = osNameMap.get(osKey) || osKey;

      const aoa = [
        [`LAPORAN ABSENSI PEKERJA PABRIK — PERIODE: ${periodText.toUpperCase()} (${osKey} - ${osFullName})`],
        [`Watermark: Diunduh pada ${downloadTimestamp} WIB oleh ${downloaderName} | Delta Marine Group`],
        [],
        headers,
      ];

      list.forEach((r, idx) => {
        aoa.push([
          idx + 1,
          r.attendance_date,
          osKey,
          r.worker_code,
          r.worker_name,
          r.worker_type,
          r.department,
          r.matched_shift_name || '-',
          r.check_in?.time || '-',
          r.check_in
            ? r.check_in.auth_method === 'HR_TOKEN'
              ? `TOKEN #${r.check_in.token_code_used || ''}`
              : r.check_in.auth_method === 'RFID'
                ? 'RFID'
                : 'WAJAH'
            : '-',
          r.check_out?.time || '-',
          r.check_out
            ? r.check_out.auth_method === 'HR_TOKEN'
              ? `TOKEN #${r.check_out.token_code_used || ''}`
              : r.check_out.auth_method === 'RFID'
                ? 'RFID'
                : 'WAJAH'
            : '-',
          r.work_duration_label || '-',
          r.status,
        ]);
      });

      aoa.push([]);
      aoa.push([`Watermark Sistem: Dokumen ini diunduh otomatis pada ${downloadTimestamp} WIB oleh ${downloaderName} — Periode ${periodText} — Delta Marine Group`]);

      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 13 } },
        { s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: 13 } },
      ];
      ws['!cols'] = [
        { wch: 6 }, { wch: 13 }, { wch: 10 }, { wch: 14 }, { wch: 24 }, { wch: 12 },
        { wch: 16 }, { wch: 13 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 14 },
        { wch: 14 }, { wch: 14 },
      ];
      const safeSheetName = osKey.replace(/[\\/?*[\]:]/g, '_').slice(0, 31) || 'Absensi';
      XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
    });

    const start = summaryRange?.[0]?.format('YYYYMMDD') || dayjs().format('YYYYMMDD');
    const end = summaryRange?.[1]?.format('YYYYMMDD') || start;
    XLSX.writeFile(wb, `report_absensi_pabrik_${start}_${end}.xlsx`);
    message.success(`Berhasil ekspor report absensi (${sortedOsKeys.length} sheet OS: ${sortedOsKeys.join(', ')})`);
  };

  const handleExportWorkersExcel = () => {
    if (filteredWorkers.length === 0) {
      message.warning('Tidak ada data pekerja untuk diunduh');
      return;
    }

    // Kelompokkan pekerja berdasarkan Kode OS
    const groups = new Map();
    filteredWorkers.forEach((w) => {
      const osKey = (w.os_code && String(w.os_code).trim()) ? String(w.os_code).trim().toUpperCase() : 'TANPA_OS';
      if (!groups.has(osKey)) groups.set(osKey, []);
      groups.get(osKey).push(w);
    });

    const wb = XLSX.utils.book_new();
    const sortedOsKeys = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));

    sortedOsKeys.forEach((osKey) => {
      const list = groups.get(osKey).slice().sort((a, b) => {
        // Urutkan yang AKTIF terlebih dahulu, lalu berdasarkan kode pekerja
        const activeDiff = (Number(b.is_active) === 1 ? 1 : 0) - (Number(a.is_active) === 1 ? 1 : 0);
        if (activeDiff !== 0) return activeDiff;
        return String(a.worker_code || '').localeCompare(String(b.worker_code || ''));
      });

      const rows = list.map((w, idx) => ({
        No: idx + 1,
        'Kode OS': w.os_code || '-',
        'Kode Pekerja': w.worker_code || '-',
        'Nama Lengkap': w.full_name || '-',
        Status: Number(w.is_active) === 1 ? 'Aktif' : 'Nonaktif',
        'Tipe Pekerja': w.worker_type || '-',
        'Unit / Plant': w.unit || '-',
        Bagian: w.department || '-',
        'Sub Bagian': w.sub_department || '-',
        'NIK (No. KTP)': w.nik || '-',
        'No. HP / WA': w.phone || '-',
        'Jenis Kelamin': w.gender === 'L' ? 'Laki-laki' : w.gender === 'P' ? 'Perempuan' : '-',
        'Status Pernikahan': w.marital_status || '-',
        'Tempat Lahir': w.birth_place || '-',
        'Tanggal Lahir': w.birth_date || '-',
        'Tanggal Masuk': w.join_date || '-',
        'Tanggal Keluar': w.resign_date || '-',
        'Alasan Berhenti': w.resign_reason || '-',
        Alamat: w.address || '-',
        'Armada / Jemputan': w.armada || '-',
        'Nama Ibu': w.mother_name || '-',
        Pendidikan: w.education || '-',
        'Kontak Darurat': w.emergency_contact_name || '-',
        'HP Darurat': w.emergency_contact_phone || '-',
        'Data Wajah': Number(w.has_face) === 1 ? 'Sudah Scan' : 'Belum Scan',
        'Kartu RFID': w.rfid_uid || '-',
        Catatan: w.notes || '-',
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [
        { wch: 6 }, { wch: 10 }, { wch: 14 }, { wch: 26 }, { wch: 10 }, { wch: 13 },
        { wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 20 }, { wch: 16 }, { wch: 14 },
        { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 20 },
        { wch: 36 }, { wch: 16 }, { wch: 18 }, { wch: 12 }, { wch: 18 }, { wch: 16 },
        { wch: 12 }, { wch: 16 }, { wch: 28 },
      ];

      const safeSheetName = osKey.replace(/[\\/?*[\]:]/g, '_').slice(0, 31) || 'Pekerja';
      XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
    });

    XLSX.writeFile(wb, `data_pekerja_pabrik_${dayjs().format('YYYYMMDD')}.xlsx`);
    message.success(`Berhasil mengunduh Excel (${sortedOsKeys.length} sheet OS: ${sortedOsKeys.join(', ')})`);
  };

  const handleDownloadTemplate = () => {
    const defaultOsCode = (osCodes.find((o) => Number(o.is_active) === 1)?.os_code) || 'KAS';
    const templateData = [
      {
        'Kode OS': defaultOsCode,
        'Kode Pekerja (Opsional)': '',
        'Nama Lengkap': 'Budi Santoso',
        'Tipe Pekerja': 'HARIAN',
        Unit: 'PT. KARYA AVIA SENTOSA (N1)',
        Bagian: 'Packing',
        'Sub Bagian': 'Breaded',
        NIK: '3515011203900001',
        'No HP': '081234567890',
        'Jenis Kelamin (L/P)': 'L',
        'Status Pernikahan': 'Kawin',
        'Tempat Lahir': 'Sidoarjo',
        'Tanggal Lahir (YYYY-MM-DD)': '1990-03-12',
        'Tanggal Masuk (YYYY-MM-DD)': '2025-01-10',
        Alamat: 'Jl. Raya Industri No. 12, Sidoarjo',
        Armada: 'Pribadi',
        'Nama Ibu': 'Siti',
        Pendidikan: 'SMA',
        'Kontak Darurat': 'Siti (Istri)',
        'No HP Darurat': '081298765432',
      },
      {
        'Kode OS': defaultOsCode,
        'Kode Pekerja (Opsional)': 'KAS260001',
        'Nama Lengkap': 'Siti Aminah',
        'Tipe Pekerja': 'BORONGAN',
        Unit: 'PT. KARYA AVIA SENTOSA (N2)',
        Bagian: 'Kupas',
        'Sub Bagian': 'Peeling',
        NIK: '3515014506920002',
        'No HP': '082133445566',
        'Jenis Kelamin (L/P)': 'P',
        'Status Pernikahan': 'Belum kawin',
        'Tempat Lahir': 'Surabaya',
        'Tanggal Lahir (YYYY-MM-DD)': '1992-06-05',
        'Tanggal Masuk (YYYY-MM-DD)': '2025-02-01',
        Alamat: 'Ds. Sukodono RT 02 RW 03',
        Armada: 'Jambaran',
        'Nama Ibu': 'Aminah',
        Pendidikan: 'SMP',
        'Kontak Darurat': 'Ahmad (Suami)',
        'No HP Darurat': '082177889900',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(templateData);
    ws['!cols'] = [
      { wch: 12 }, { wch: 22 }, { wch: 24 }, { wch: 15 }, { wch: 28 }, { wch: 16 }, { wch: 16 },
      { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 24 }, { wch: 24 },
      { wch: 32 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 20 }, { wch: 16 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Pekerja');

    const infoWs = XLSX.utils.aoa_to_sheet([
      ['Panduan Pengisian Template Pekerja Pabrik'],
      ['1. Kode OS: Isi kode OS yang terdaftar di tab Kode OS (contoh: KAS atau ATT).'],
      ['2. Kode Pekerja (Opsional): Jika diisi (mis. ID lama KAS260001), kode akan DIPERTAHANKAN (titik otomatis dihapus). Jika dikosongkan, sistem akan generate otomatis sesuai Kode OS.'],
      ['3. Nama Lengkap: Wajib diisi.'],
      ['4. NIK (No. KTP): Wajib diisi, tepat 16 digit angka, dan harus UNIK untuk pekerja aktif. Format kolom sebagai Text di Excel.'],
      ['5. Tipe Pekerja: Isi salah satu -> HARIAN, BORONGAN, atau NON_STAF (default HARIAN).'],
      ['6. Format tanggal: YYYY-MM-DD (contoh: 1990-03-12). Jenis Kelamin: L atau P.'],
    ]);
    XLSX.utils.book_append_sheet(wb, infoWs, 'Panduan');
    XLSX.writeFile(wb, 'template_pekerja_pabrik.xlsx');
  };

  const handleExcelUpload = (file) => {
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array' });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '', raw: false });

        const existingNikMap = new Map();
        workers.forEach((w) => {
          if (w.is_active && w.nik) existingNikMap.set(String(w.nik).trim(), w);
        });
        const seenFileNiks = new Map();

        const mapped = rawRows
          .map((row, idx) => {
            const norm = {};
            Object.keys(row).forEach((k) => {
              norm[k.trim().toLowerCase()] = String(row[k] ?? '').trim();
            });
            const fullName =
              norm['nama lengkap'] ||
              norm['nama'] ||
              norm['full_name'] ||
              norm['fullname'] ||
              '';
            const rawWorkerType = (
              norm['tipe pekerja'] ||
              norm['tipe'] ||
              norm['worker_type'] ||
              norm['pt'] ||
              'HARIAN'
            ).toUpperCase();
            const workerType = rawWorkerType.includes('BORONGAN')
              ? 'BORONGAN'
              : rawWorkerType.includes('HARIAN')
                ? 'HARIAN'
                : rawWorkerType.includes('NON')
                  ? 'NON_STAF'
                  : 'HARIAN';
            const existingCode = (
              norm['kode pekerja (opsional)'] ||
              norm['kode pekerja'] ||
              norm['id karyawan'] ||
              norm['worker_code'] ||
              ''
            ).trim().toUpperCase().replace(/\./g, '');
            const osCode = (
              norm['kode os'] ||
              norm['os_code'] ||
              norm['os'] ||
              (existingCode.startsWith('KAS') ? 'KAS' : existingCode.startsWith('ATT') ? 'ATT' : '')
            ).toUpperCase().replace(/[^A-Z0-9]/g, '');
            const department =
              norm['bagian'] || norm['departemen'] || norm['department'] || norm['line'] || '';
            const rawNik = (norm['nik'] || norm['no ktp'] || norm['ktp'] || '')
              .replace(/^[;'\s]+/, '')
              .replace(/\s+/g, '');
            let nikError = '';
            if (!rawNik) {
              nikError = 'NIK wajib diisi (16 digit)';
            } else if (!/^\d{16}$/.test(rawNik)) {
              nikError = `NIK harus 16 digit angka (${rawNik.length} karakter)`;
            } else if (seenFileNiks.has(rawNik)) {
              nikError = `Duplikat di Excel (baris #${seenFileNiks.get(rawNik)})`;
            } else if (existingNikMap.has(rawNik)) {
              const dup = existingNikMap.get(rawNik);
              if (!existingCode || dup.worker_code.toUpperCase() !== existingCode) {
                nikError = `Sudah terdaftar aktif (${dup.full_name} / ${dup.worker_code})`;
              }
            }
            if (rawNik && /^\d{16}$/.test(rawNik) && !seenFileNiks.has(rawNik)) {
              seenFileNiks.set(rawNik, idx + 1);
            }
            return {
              key: idx,
              os_code: osCode,
              full_name: fullName,
              worker_type: ['HARIAN', 'BORONGAN', 'NON_STAF'].includes(workerType)
                ? workerType
                : 'HARIAN',
              department,
              unit: norm['unit'] || '',
              sub_department: norm['sub bagian'] || norm['bagian2'] || norm['sub_department'] || '',
              worker_code: existingCode,
              nik: rawNik,
              nik_error: nikError,
              phone: norm['no hp'] || norm['no. telp'] || norm['hp'] || norm['telepon'] || norm['phone'] || '',
              gender: norm['jenis kelamin (l/p)'] || norm['jenis kelamin'] || norm['kelamin'] || norm['gender'] || '',
              marital_status: norm['status pernikahan'] || norm['status'] || norm['marital_status'] || '',
              birth_place: norm['tempat lahir'] || norm['birth_place'] || '',
              birth_date: norm['tanggal lahir (yyyy-mm-dd)'] || norm['tanggal lahir'] || norm['tgl lahir'] || norm['birth_date'] || '',
              join_date: norm['tanggal masuk (yyyy-mm-dd)'] || norm['tanggal masuk'] || norm['tgl masuk'] || norm['join_date'] || '',
              resign_date: norm['tanggal keluar'] || norm['tgl keluar'] || norm['resign_date'] || '',
              resign_reason: norm['alasan berhenti'] || norm['resign_reason'] || '',
              address: norm['alamat'] || norm['address'] || '',
              armada: norm['armada'] || '',
              mother_name: norm['nama ibu'] || norm['mother_name'] || '',
              education: norm['pendidikan'] || norm['education'] || '',
              notes: norm['keterangan'] || norm['note'] || norm['notes'] || '',
              emergency_contact_name: norm['kontak darurat'] || norm['emergency_contact_name'] || '',
              emergency_contact_phone: norm['no hp darurat'] || norm['emergency_contact_phone'] || '',
            };
          })
          .filter((r) => r.full_name.length > 0);

        if (mapped.length === 0) {
          message.warning('Tidak ditemukan baris dengan kolom "Nama Lengkap" yang terisi.');
          return;
        }
        setImportRows(mapped);
        setImportModalOpen(true);
      } catch (err) {
        message.error(`Gagal membaca file Excel: ${err.message}`);
      }
    };
    reader.readAsArrayBuffer(file);
    return false;
  };

  const invalidImportCount = useMemo(
    () => importRows.filter((r) => Boolean(r.nik_error)).length,
    [importRows]
  );

  const handleConfirmImport = async () => {
    if (importRows.length === 0) return;
    if (invalidImportCount > 0) {
      message.error(`Terdapat ${invalidImportCount} baris dengan NIK tidak valid/duplikat. Perbaiki file Excel terlebih dahulu.`);
      return;
    }
    setImportLoading(true);
    try {
      const payloadRows = importRows.map(({ nik_error, ...rest }) => rest);
      const { data } = await getClient().post('factory/admin/workers/bulk', {
        workers: payloadRows,
        created_by: currentUser.id || currentUser.userid || null,
      });
      message.success(data?.message || 'Import pekerja berhasil');
      setImportModalOpen(false);
      setImportRows([]);
      fetchWorkers();
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal import pekerja');
    } finally {
      setImportLoading(false);
    }
  };

  // --- Token Generator ---
  const handleGenerateToken = async () => {
    const vals = await tokenForm.validateFields();
    try {
      const { data } = await getClient().post('factory/admin/tokens/generate', {
        worker_id: vals.worker_id,
        date: tokenDate.format('YYYY-MM-DD'),
        reason: vals.reason,
        issued_by_user_id: currentUser.id || currentUser.userid || null,
        issued_by_name: currentUser.name || currentUser.nama || 'HR Backoffice',
      });
      setGeneratedToken(data.token);
      message.success('Kode absensi 4 digit berhasil dibuat');
      fetchTokens();
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal membuat kode 4 digit');
    }
  };

  const offlineCount = devices.filter((d) => d.is_offline_warning).length;
  const filteredWorkers = workers.filter((w) => {
    if (workerStatusFilter === 'active' && !w.is_active) return false;
    if (workerStatusFilter === 'inactive' && w.is_active) return false;
    if (!workerSearch.trim()) return true;
    const q = workerSearch.toLowerCase();
    return (
      String(w.full_name || '').toLowerCase().includes(q) ||
      String(w.worker_code || '').toLowerCase().includes(q) ||
      String(w.department || '').toLowerCase().includes(q) ||
      String(w.nik || '').toLowerCase().includes(q) ||
      String(w.phone || '').toLowerCase().includes(q)
    );
  });

  const deviceColumns = [
    {
      title: 'Pos / Lokasi',
      dataIndex: 'location_label',
      render: (v, r) => (
        <div>
          <strong>{v}</strong>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {r.device_model || '-'} • UID: {r.device_uid}
          </div>
        </div>
      ),
    },
    {
      title: 'HR Site Pendaftar',
      dataIndex: 'registered_by_name',
      render: (v) => v || '-',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (st, r) => {
        const colorMap = {
          ACTIVE: 'green',
          PENDING: 'gold',
          DISABLED: 'red',
          REPLACED: 'default',
        };
        return (
          <Space direction="vertical" size={2}>
            <Tag color={colorMap[st] || 'default'}>{st}</Tag>
            {r.is_offline_warning && (
              <Tag color="error" icon={<WarningOutlined />}>
                Offline {r.offline_minutes} mnt
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Terakhir Online',
      dataIndex: 'last_seen_at',
      render: (v) => v || 'Belum pernah',
    },
    {
      title: 'ON / OFF',
      render: (_, r) => (
        <Switch
          checked={r.status === 'ACTIVE'}
          disabled={r.status === 'REPLACED'}
          checkedChildren="ON"
          unCheckedChildren="OFF"
          onChange={(checked) => handleToggleDevice(r, checked)}
        />
      ),
    },
    {
      title: 'Aksi',
      render: (_, r) => (
        <Space>
          <Button
            size="small"
            icon={<KeyOutlined />}
            onClick={() => {
              setPinDevice(r);
              setNewPinVal('');
              setPinModalOpen(true);
            }}
          >
            Reset PIN
          </Button>
          {r.status !== 'REPLACED' && (
            <Button
              size="small"
              icon={<SwapOutlined />}
              onClick={() => handleOpenReplace(r)}
            >
              Pindah Device
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const shiftColumns = [
    { title: 'Kode', dataIndex: 'shift_code' },
    { title: 'Nama Shift', dataIndex: 'shift_name' },
    { title: 'Jam Mulai', dataIndex: 'start_time' },
    { title: 'Jam Selesai', dataIndex: 'end_time' },
    {
      title: 'Lintas Hari',
      dataIndex: 'is_cross_day',
      render: (v) => (v ? <Tag color="purple">Ya (Malam)</Tag> : 'Tidak'),
    },
    {
      title: 'Toleransi Masuk',
      dataIndex: 'check_in_tolerance_mins',
      render: (v) => `±${v} menit`,
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      render: (v) => (v ? <Tag color="green">Aktif</Tag> : <Tag>Nonaktif</Tag>),
    },
    {
      title: 'Aksi',
      render: (_, r) => (
        <Space>
          <Button
            size="small"
            onClick={() => {
              setEditingShift(r);
              shiftForm.setFieldsValue(r);
              setShiftModalOpen(true);
            }}
          >
            Edit
          </Button>
          <Popconfirm
            title="Nonaktifkan shift ini?"
            onConfirm={async () => {
              await getClient().delete(`factory/admin/shifts/${r.id}`);
              fetchShifts();
            }}
          >
            <Button size="small" danger>
              Nonaktifkan
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const workerColumns = [
    {
      title: 'Foto',
      dataIndex: 'photo_url',
      width: 72,
      render: (url, r) =>
        url ? (
          <Image
            src={resolvePhotoUrl(url)}
            alt={r.full_name}
            width={46}
            height={46}
            style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid #e2e8f0' }}
          />
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: 'Kode',
      dataIndex: 'worker_code',
      width: 145,
      render: (v, r) => (
        <div>
          <strong>{v}</strong>
          {r.os_code && (
            <div>
              <Tag color="purple" style={{ marginTop: 2, fontSize: 10 }}>
                OS: {r.os_code}
              </Tag>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Nama & Kontak',
      render: (_, r) => (
        <div>
          <strong>{r.full_name}</strong>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {r.nik ? `NIK: ${r.nik}` : 'NIK: -'} • {r.phone ? `HP: ${r.phone}` : 'HP: -'}
          </div>
        </div>
      ),
    },
    {
      title: 'Tipe / Bagian',
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          <Tag color="blue">{r.worker_type}</Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.department || '-'}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      width: 100,
      render: (v) =>
        v ? <Tag color="green">Aktif</Tag> : <Tag color="red">Nonaktif</Tag>,
    },
    {
      title: 'Data Wajah',
      dataIndex: 'has_face',
      width: 130,
      render: (v) =>
        v ? (
          <Tag color="green" icon={<CheckCircleOutlined />}>
            Sudah Scan
          </Tag>
        ) : (
          <Tag color="orange">Belum Scan</Tag>
        ),
    },
    {
      title: 'Aksi',
      width: 310,
      render: (_, r) => (
        <Space size={4} wrap>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleOpenWorkerDetail(r)}
          >
            Detail
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleOpenEditWorker(r)}
          >
            Edit
          </Button>
          {Boolean(r.has_face) && (
            <Popconfirm
              title={`Reset data wajah ${r.full_name}?`}
              description="Data wajah & foto lama akan dikosongkan agar bisa scan ulang (rescan) di HP."
              onConfirm={() => handleResetWorkerFace(r)}
            >
              <Button size="small" icon={<ReloadOutlined />}>
                Reset Wajah
              </Button>
            </Popconfirm>
          )}
          <Popconfirm
            title={
              r.is_active
                ? `Nonaktifkan ${r.full_name}? Data tetap tersimpan dan tidak dihapus.`
                : `Aktifkan kembali ${r.full_name}?`
            }
            onConfirm={() => handleToggleWorkerStatus(r)}
          >
            <Button size="small" danger={Boolean(r.is_active)}>
              {r.is_active ? 'Nonaktifkan' : 'Aktifkan'}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const renderScanCell = (snap, altName) => {
    if (!snap) return <Text type="secondary">-</Text>;
    return (
      <Space size={8} align="center">
        {snap.photo_url ? (
          <Image
            src={resolvePhotoUrl(snap.photo_url)}
            alt={altName}
            width={40}
            height={40}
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
            {snap.is_offline ? ' • Offline' : ''}
          </div>
        </div>
      </Space>
    );
  };

  const summaryColumns = [
    { title: 'Tanggal', dataIndex: 'attendance_date', width: 115 },
    {
      title: 'Pekerja',
      render: (_, r) => (
        <div>
          <strong>{r.worker_name}</strong> ({r.worker_code})
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {r.worker_type} {r.department && r.department !== '-' ? `• ${r.department}` : ''}
          </div>
        </div>
      ),
    },
    { title: 'Shift', dataIndex: 'matched_shift_name', render: (v) => v || '-', width: 120 },
    {
      title: 'Absen Masuk',
      render: (_, r) => renderScanCell(r.check_in, `${r.worker_name} Masuk`),
    },
    {
      title: 'Absen Pulang',
      render: (_, r) => renderScanCell(r.check_out, `${r.worker_name} Pulang`),
    },
    {
      title: 'Durasi Kerja',
      dataIndex: 'work_duration_label',
      width: 120,
      render: (v) => <strong>{v || '-'}</strong>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      width: 135,
      render: (st) => {
        if (st === 'LENGKAP') return <Tag color="green">Lengkap</Tag>;
        if (st === 'PULANG_AWAL') return <Tag color="gold">Pulang Awal</Tag>;
        if (st === 'BELUM_PULANG') return <Tag color="orange">Belum Pulang</Tag>;
        return <Tag color="volcano">Hanya Pulang</Tag>;
      },
    },
  ];

  const reportColumns = [
    {
      title: 'Foto Scan',
      dataIndex: 'photo_url',
      width: 82,
      render: (url, r) =>
        url ? (
          <Image
            src={resolvePhotoUrl(url)}
            alt={r.worker_name}
            width={46}
            height={46}
            style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid #e2e8f0' }}
          />
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    { title: 'Waktu Scan', dataIndex: 'scanned_at' },
    {
      title: 'Pekerja',
      render: (_, r) => (
        <div>
          <strong>{r.worker_name}</strong> ({r.worker_code})
          <div style={{ fontSize: 11, color: '#64748b' }}>
            {r.worker_type} {r.department ? `• ${r.department}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Tipe Scan',
      dataIndex: 'scan_type',
      render: (v) => (
        <Tag color={v === 'CHECK_IN' ? 'green' : 'volcano'}>
          {v === 'CHECK_IN' ? 'MASUK' : 'PULANG'}
        </Tag>
      ),
    },
    { title: 'Shift', dataIndex: 'matched_shift_name', render: (v) => v || '-' },
    {
      title: 'Metode',
      render: (_, r) =>
        r.auth_method === 'HR_TOKEN' ? (
          <Tag color="gold">TOKEN #{r.token_code_used}</Tag>
        ) : r.auth_method === 'RFID' ? (
          <Tag color="purple">RFID {r.token_code_used ? `(${r.token_code_used})` : ''}</Tag>
        ) : (
          <Tag color="blue">WAJAH {(Number(r.similarity_score || 0) * 100).toFixed(1)}%</Tag>
        ),
    },
    {
      title: 'Pos / Device',
      render: (_, r) => r.location_label || r.device_name || r.device_info || '-',
    },
    {
      title: 'Status & Catatan',
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          {r.is_offline ? <Tag color="orange">Offline Sync</Tag> : null}
          {r.is_duplicate ? <Tag color="warning">Scan Ke-{r.scan_sequence}</Tag> : null}
          {r.device_status_flag === 'DEVICE_REVOKED' ? (
            <Tag color="error">DEVICE_REVOKED</Tag>
          ) : null}
          {r.notes ? <Text type="secondary" style={{ fontSize: 12 }}>{r.notes}</Text> : '-'}
        </Space>
      ),
    },
  ];

  const tabItems = [
    {
      key: 'devices',
      label: (
        <Badge count={offlineCount} offset={[10, 0]}>
          <span>Devices Kiosk</span>
        </Badge>
      ),
      children: (
        <>
          {offlineCount > 0 && (
            <Alert
              type="error"
              showIcon
              style={{ marginBottom: 12 }}
              message={`${offlineCount} device Kiosk ACTIVE sedang offline melebihi batas ${thresholdMins} menit!`}
            />
          )}
          <Space wrap style={{ marginBottom: 12 }}>
            <Button icon={<ReloadOutlined />} onClick={fetchDevices}>
              Refresh
            </Button>
            <Button icon={<SettingOutlined />} onClick={handleOpenSettings}>
              Pengaturan Pantau Offline
            </Button>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              href={FACTORY_APK_URL}
            >
              Download APK Android
            </Button>
            <Space
              style={{
                padding: '4px 12px',
                border: '1px solid #e2e8f0',
                borderRadius: 6,
                background: rfidEnabled ? '#f5f3ff' : '#f8fafc',
              }}
            >
              <Text strong style={{ fontSize: 13 }}>Mode Absensi RFID:</Text>
              <Switch
                checked={rfidEnabled}
                loading={rfidToggling}
                checkedChildren="ON"
                unCheckedChildren="OFF"
                onChange={handleToggleRfidMode}
              />
            </Space>
          </Space>
          <Table
            rowKey="id"
            loading={devicesLoading}
            dataSource={devices}
            columns={deviceColumns}
            pagination={{ pageSize: 10 }}
          />
        </>
      ),
    },
    {
      key: 'shifts',
      label: 'Shifts Pabrik',
      children: (
        <>
          <Space style={{ marginBottom: 12 }}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingShift(null);
                shiftForm.resetFields();
                shiftForm.setFieldsValue({ check_in_tolerance_mins: 120, is_cross_day: false, is_active: true });
                setShiftModalOpen(true);
              }}
            >
              Tambah Shift
            </Button>
            <Button icon={<ReloadOutlined />} onClick={fetchShifts}>
              Refresh
            </Button>
          </Space>
          <Table
            rowKey="id"
            loading={shiftsLoading}
            dataSource={shifts}
            columns={shiftColumns}
            pagination={false}
          />
        </>
      ),
    },
    {
      key: 'os_codes',
      label: 'Kode OS',
      children: (
        <>
          <Space wrap style={{ marginBottom: 12 }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenAddOs}>
              Tambah Kode OS
            </Button>
            <Button icon={<ReloadOutlined />} onClick={fetchOsCodes}>
              Refresh
            </Button>
          </Space>
          <Table
            rowKey="id"
            loading={osCodesLoading}
            dataSource={osCodes}
            pagination={false}
            columns={[
              {
                title: 'Kode OS',
                dataIndex: 'os_code',
                width: 120,
                render: (v) => <Tag color="purple" style={{ fontWeight: 700 }}>{v}</Tag>,
              },
              { title: 'Nama OS / Vendor', dataIndex: 'os_name' },
              {
                title: 'Format Nomor',
                render: (_, r) => (
                  <span>
                    {r.use_year ? 'Tahun (YY)' : 'Tanpa Tahun'} • {r.digits} digit • Pemisah:{' '}
                    <code>{r.separator === '' ? '(tanpa)' : r.separator}</code>
                  </span>
                ),
              },
              {
                title: 'Contoh Kode Berikutnya',
                dataIndex: 'preview_next_code',
                render: (v) => <Tag color="geekblue" style={{ fontWeight: 700 }}>{v || '-'}</Tag>,
              },
              {
                title: 'Status',
                dataIndex: 'is_active',
                width: 100,
                render: (v) => (Number(v) === 1 ? <Tag color="green">Aktif</Tag> : <Tag color="red">Nonaktif</Tag>),
              },
              {
                title: 'Aksi',
                width: 180,
                render: (_, r) => (
                  <Space>
                    <Button size="small" icon={<EditOutlined />} onClick={() => handleOpenEditOs(r)}>
                      Edit
                    </Button>
                    {Number(r.is_active) === 1 && (
                      <Popconfirm
                        title={`Nonaktifkan Kode OS ${r.os_code}?`}
                        onConfirm={async () => {
                          await getClient().delete(`factory/admin/os-codes/${r.id}`);
                          message.success(`Kode OS ${r.os_code} dinonaktifkan`);
                          fetchOsCodes();
                        }}
                      >
                        <Button size="small" danger>
                          Nonaktifkan
                        </Button>
                      </Popconfirm>
                    )}
                  </Space>
                ),
              },
            ]}
          />
        </>
      ),
    },
    {
      key: 'workers',
      label: 'Pekerja Pabrik',
      children: (
        <>
          <Space wrap style={{ marginBottom: 12 }}>
            <Input.Search
              placeholder="Cari kode, nama, NIK, HP, bagian..."
              style={{ width: 260 }}
              onChange={(e) => setWorkerSearch(e.target.value)}
            />
            <Select
              value={workerStatusFilter}
              onChange={setWorkerStatusFilter}
              style={{ width: 140 }}
              options={[
                { value: 'all', label: 'Semua Status' },
                { value: 'active', label: 'Aktif Saja' },
                { value: 'inactive', label: 'Nonaktif Saja' },
              ]}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleOpenAddWorker}
            >
              Tambah Pekerja
            </Button>
            <Button icon={<SettingOutlined />} onClick={handleOpenCodeConfig}>
              Format Kode
            </Button>
            <Button icon={<DownloadOutlined />} onClick={handleDownloadTemplate}>
              Template Excel
            </Button>
            <Upload
              accept=".xlsx,.xls,.csv"
              showUploadList={false}
              beforeUpload={handleExcelUpload}
            >
              <Button icon={<UploadOutlined />}>Upload Excel</Button>
            </Upload>
            <Button icon={<FileExcelOutlined />} onClick={handleExportWorkersExcel}>
              Download Excel
            </Button>
            <Button icon={<ReloadOutlined />} onClick={fetchWorkers}>
              Refresh
            </Button>
          </Space>
          <Table
            rowKey="id"
            loading={workersLoading}
            dataSource={filteredWorkers}
            columns={workerColumns}
            pagination={{ pageSize: 15 }}
          />
        </>
      ),
    },
    {
      key: 'tokens',
      label: 'Token Darurat (4 Digit)',
      children: (
        <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: 16 }}>
          <Card title="Buat Kode Absensi Darurat (Offline-Ready)" size="small">
            <Form form={tokenForm} layout="vertical" onFinish={handleGenerateToken}>
              <Form.Item
                name="worker_id"
                label="Pilih Pekerja Bermasalah"
                rules={[{ required: true, message: 'Pilih pekerja' }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="Cari nama / kode pekerja..."
                  options={workers
                    .filter((w) => w.is_active)
                    .map((w) => ({
                      value: w.id,
                      label: `${w.full_name} (${w.worker_code})`,
                    }))}
                />
              </Form.Item>
              <Form.Item name="reason" label="Alasan Kendala">
                <Input placeholder="Contoh: Wajah luka / gagal deteksi kamera" />
              </Form.Item>
              <Button type="primary" htmlType="submit" icon={<KeyOutlined />} block>
                Generate Kode 4 Digit
              </Button>
            </Form>
            {generatedToken && (
              <Alert
                type="success"
                style={{ marginTop: 14, textAlign: 'center' }}
                message={
                  <div>
                    <div style={{ fontSize: 12 }}>
                      Kode untuk <strong>{generatedToken.full_name}</strong> ({generatedToken.worker_code})
                    </div>
                    <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: 6, margin: '6px 0' }}>
                      {generatedToken.token_code}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Tanggal: {generatedToken.token_date} • Slot #{generatedToken.slot_no} • Sekali pakai
                    </div>
                  </div>
                }
              />
            )}
          </Card>

          <Card
            title="Audit Token Diterbitkan"
            size="small"
            extra={
              <Space>
                <DatePicker value={tokenDate} onChange={(d) => d && setTokenDate(d)} />
                <Button icon={<ReloadOutlined />} onClick={fetchTokens} />
              </Space>
            }
          >
            <Table
              rowKey="id"
              loading={tokensLoading}
              dataSource={tokens}
              pagination={{ pageSize: 10 }}
              columns={[
                { title: 'Pekerja', render: (_, r) => `${r.full_name || '-'} (${r.worker_code})` },
                { title: 'Slot', dataIndex: 'slot_no', render: (v) => `#${v}` },
                { title: 'Kode', dataIndex: 'token_code', render: (v) => <Tag color="gold">{v}</Tag> },
                { title: 'Penerbit HR', dataIndex: 'issued_by_name' },
                { title: 'Alasan', dataIndex: 'reason' },
                {
                  title: 'Status Pakai',
                  render: (_, r) =>
                    r.used_at ? (
                      <Tag color="green">Dipakai {r.used_at}</Tag>
                    ) : (
                      <Tag>Belum Dipakai</Tag>
                    ),
                },
              ]}
            />
          </Card>
        </div>
      ),
    },
    {
      key: 'summary',
      label: 'Report Absensi',
      children: (
        <>
          <Space wrap style={{ marginBottom: 12 }}>
            <DatePicker.RangePicker
              value={summaryRange}
              onChange={(vals) => vals && setSummaryRange(vals)}
            />
            <Select
              allowClear
              placeholder="Semua Tipe"
              style={{ width: 150 }}
              value={summaryWorkerType}
              onChange={setSummaryWorkerType}
              options={[
                { value: 'HARIAN', label: 'Harian' },
                { value: 'BORONGAN', label: 'Borongan' },
                { value: 'NON_STAF', label: 'Non Staf' },
              ]}
            />
            <Button type="primary" icon={<ReloadOutlined />} onClick={fetchSummaryReport}>
              Tampilkan
            </Button>
            <Button icon={<FileExcelOutlined />} onClick={handleExportSummaryExcel}>
              Export Excel
            </Button>
          </Space>
          <Table
            rowKey="key"
            loading={summaryLoading}
            dataSource={summaryRows}
            columns={summaryColumns}
            pagination={{ pageSize: 20 }}
          />
        </>
      ),
    },
    {
      key: 'report',
      label: 'Log Scan',
      children: (
        <>
          <Space wrap style={{ marginBottom: 12 }}>
            <DatePicker.RangePicker
              value={reportRange}
              onChange={(vals) => vals && setReportRange(vals)}
            />
            <Select
              allowClear
              placeholder="Semua Metode"
              style={{ width: 160 }}
              value={reportAuthMethod}
              onChange={setReportAuthMethod}
              options={[
                { value: 'FACE', label: 'Wajah (FACE)' },
                { value: 'RFID', label: 'Kartu RFID' },
                { value: 'HR_TOKEN', label: 'Token HR' },
              ]}
            />
            <Space>
              <Switch checked={onlyDuplicates} onChange={setOnlyDuplicates} />
              <span>Hanya Scan Berulang</span>
            </Space>
            <Button type="primary" icon={<ReloadOutlined />} onClick={fetchReport}>
              Tampilkan
            </Button>
          </Space>
          <Table
            rowKey="id"
            loading={reportLoading}
            dataSource={reportRows}
            columns={reportColumns}
            pagination={{ pageSize: 20 }}
          />
        </>
      ),
    },
    {
      key: 'guide',
      label: 'Panduan & Workflow',
      children: (
        <div>
          <Space style={{ marginBottom: 10 }} wrap>
            <Button
              type="primary"
              icon={<EyeOutlined />}
              onClick={() => window.open('/factory-guide/index.html', '_blank', 'noopener,noreferrer')}
            >
              Buka Layar Penuh
            </Button>
            <Text type="secondary">
              Klik gambar di dalam panduan untuk memperbesar, atau tekan tombol &quot;Cetak / Simpan PDF&quot; di kanan atas panduan.
            </Text>
          </Space>
          <iframe
            title="Panduan & Workflow Absensi Pekerja Pabrik"
            src="/factory-guide/index.html"
            style={{
              width: '100%',
              height: '76vh',
              border: '1px solid #cbd5e1',
              borderRadius: 10,
              background: '#f1f5f9',
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <Card>
      <Title level={4} style={{ marginTop: 0 }}>
        Absensi Pekerja Pabrik (Harian & Borongan)
      </Title>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} />

      {/* Modal Pindah Device */}
      <Modal
        title={`Pindahkan Pos "${replaceOldDevice?.location_label}" ke Device Baru`}
        open={replaceModalOpen}
        onOk={handleConfirmReplace}
        onCancel={() => setReplaceModalOpen(false)}
        okText="Pindahkan"
      >
        <p>Device lama akan menjadi REPLACED, dan device baru (khusus status <strong>PENDING</strong>) akan menjadi ACTIVE mewarisi pos ini.</p>
        <Select
          style={{ width: '100%' }}
          placeholder="Pilih device baru (khusus status PENDING)..."
          notFoundContent="Tidak ada device baru berstatus PENDING"
          value={replaceNewId}
          onChange={setReplaceNewId}
          options={devices
            .filter((d) => d.id !== replaceOldDevice?.id && d.status === 'PENDING')
            .map((d) => ({
              value: d.id,
              label: `${d.location_label} (${d.device_model || d.device_uid}) [${d.status}]`,
            }))}
        />
      </Modal>

      {/* Modal Reset PIN */}
      <Modal
        title={`Reset PIN Kiosk: ${pinDevice?.location_label}`}
        open={pinModalOpen}
        onOk={handleResetPin}
        onCancel={() => setPinModalOpen(false)}
      >
        <Input
          placeholder="Masukkan PIN baru (4-6 digit angka)"
          maxLength={6}
          value={newPinVal}
          onChange={(e) => setNewPinVal(e.target.value)}
        />
      </Modal>

      {/* Modal Pengaturan Monitoring */}
      <Modal
        title="Pengaturan Pantau Device Offline"
        open={settingsModalOpen}
        onOk={handleSaveSettings}
        onCancel={() => setSettingsModalOpen(false)}
      >
        <Form form={settingsForm} layout="vertical">
          <Form.Item name="offline_alert_threshold_mins" label="Batas Offline Warning (Menit)">
            <InputNumber min={5} max={1440} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="monitor_start_hour" label="Jam Mulai Pantau (HH:MM)">
            <Input placeholder="06:00" />
          </Form.Item>
          <Form.Item name="monitor_end_hour" label="Jam Selesai Pantau (HH:MM)">
            <Input placeholder="22:00" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Shift */}
      <Modal
        title={editingShift ? 'Edit Shift Pabrik' : 'Tambah Shift Pabrik'}
        open={shiftModalOpen}
        onOk={handleSaveShift}
        onCancel={() => setShiftModalOpen(false)}
      >
        <Form form={shiftForm} layout="vertical">
          <Form.Item name="shift_code" label="Kode Shift" rules={[{ required: true }]}>
            <Input placeholder="PAGI" />
          </Form.Item>
          <Form.Item name="shift_name" label="Nama Shift" rules={[{ required: true }]}>
            <Input placeholder="Shift Pagi" />
          </Form.Item>
          <Form.Item name="start_time" label="Jam Mulai (HH:MM:SS)" rules={[{ required: true }]}>
            <Input placeholder="07:00:00" />
          </Form.Item>
          <Form.Item name="end_time" label="Jam Selesai (HH:MM:SS)" rules={[{ required: true }]}>
            <Input placeholder="15:00:00" />
          </Form.Item>
          <Form.Item name="check_in_tolerance_mins" label="Toleransi Jam Masuk (Menit)">
            <InputNumber min={15} max={360} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="is_cross_day" label="Shift Malam (Lintas Hari)" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="is_active" label="Aktif" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Tambah / Edit Worker */}
      <Modal
        title={editingWorker ? `Edit Pekerja: ${editingWorker.worker_code}` : 'Tambah Pekerja Pabrik'}
        open={workerModalOpen}
        onOk={handleSaveWorker}
        onCancel={() => {
          setWorkerModalOpen(false);
          setEditingWorker(null);
        }}
        width={820}
        okText="Simpan"
      >
        <Form form={workerForm} layout="vertical">
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="os_code"
                label="Kode OS"
                rules={[{ required: !editingWorker && osCodes.some((o) => Number(o.is_active) === 1), message: 'Pilih Kode OS' }]}
              >
                <Select
                  allowClear
                  disabled={Boolean(editingWorker)}
                  placeholder="Pilih Kode OS"
                  onChange={(val) => {
                    if (!editingWorker) fetchNextCodeForOs(val);
                  }}
                  options={osCodes
                    .filter((o) => Number(o.is_active) === 1 || o.os_code === editingWorker?.os_code)
                    .map((o) => ({
                      value: o.os_code,
                      label: `${o.os_code} — ${o.os_name}`,
                    }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="worker_code"
                label="Kode Pekerja (Otomatis)"
                extra="Otomatis dari Kode OS."
              >
                <Input disabled placeholder="Otomatis oleh sistem" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="full_name" label="Nama Lengkap" rules={[{ required: true, message: 'Nama wajib diisi' }]}>
                <Input placeholder="Nama sesuai KTP" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="worker_type" label="Tipe Pekerja" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'HARIAN', label: 'Harian' },
                    { value: 'BORONGAN', label: 'Borongan' },
                    { value: 'NON_STAF', label: 'Non Staf' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="unit" label="Unit / Plant">
                <Input placeholder="Contoh: PT. KARYA AVIA SENTOSA (N1)" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="department" label="Bagian / Line">
                <Input placeholder="Packing / Kupas / Sanitasi" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="sub_department" label="Sub Bagian">
                <Input placeholder="Breaded / Kupas / Peeling" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="join_date" label="Tanggal Masuk">
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="resign_date" label="Tanggal Keluar">
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="nik"
                label="NIK (No. KTP)"
                rules={[
                  { required: true, message: 'NIK wajib diisi (16 digit angka)' },
                  { pattern: /^\d{16}$/, message: 'NIK harus tepat 16 digit angka' },
                ]}
              >
                <Input maxLength={16} placeholder="16 digit NIK" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="phone" label="No. HP / WhatsApp">
                <Input maxLength={20} placeholder="08xxxxxxxxxx" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="gender" label="Jenis Kelamin">
                <Select
                  allowClear
                  placeholder="Pilih"
                  options={[
                    { value: 'L', label: 'Laki-laki (L)' },
                    { value: 'P', label: 'Perempuan (P)' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="marital_status" label="Status Pernikahan">
                <Select
                  allowClear
                  placeholder="Pilih"
                  options={[
                    { value: 'Kawin', label: 'Kawin' },
                    { value: 'Belum kawin', label: 'Belum Kawin' },
                    { value: 'Cerai', label: 'Cerai' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="birth_place" label="Tempat Lahir">
                <Input placeholder="Contoh: Situbondo" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="birth_date" label="Tanggal Lahir">
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="armada" label="Armada / Jemputan">
                <Input placeholder="Pribadi / Jambaran / Lombuk" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="mother_name" label="Nama Ibu">
                <Input placeholder="Nama ibu kandung" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="education" label="Pendidikan">
                <Input placeholder="SD / SMP / SMA / D3 / S1" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="address" label="Alamat Lengkap">
            <Input.TextArea rows={2} placeholder="Alamat domisili lengkap" />
          </Form.Item>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="emergency_contact_name" label="Nama Kontak Darurat">
                <Input placeholder="Nama keluarga / kerabat" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="emergency_contact_phone" label="No. HP Kontak Darurat">
                <Input maxLength={20} placeholder="08xxxxxxxxxx" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="resign_reason" label="Alasan Berhenti">
                <Input placeholder="Opsional jika sudah keluar" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="notes" label="Catatan / Keterangan">
            <Input.TextArea rows={2} placeholder="Catatan tambahan (opsional)" />
          </Form.Item>

          <Form.Item label="Upload Foto KTP / SIM (Opsional)">
            <Space align="center" size={12}>
              <Upload
                accept="image/*"
                showUploadList={false}
                beforeUpload={handleIdCardFileSelect}
              >
                <Button icon={<UploadOutlined />}>
                  {idCardPreviewUrl ? 'Ganti Foto KTP / SIM' : 'Pilih Foto KTP / SIM'}
                </Button>
              </Upload>
              {idCardPreviewUrl && (
                <>
                  <Image
                    src={idCardPreviewUrl}
                    alt="Preview KTP/SIM"
                    width={96}
                    height={60}
                    style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                  <Button
                    size="small"
                    danger
                    onClick={() => {
                      setIdCardPreviewUrl('');
                      setIdCardBase64('');
                      setClearIdCardPhoto(true);
                    }}
                  >
                    Hapus
                  </Button>
                </>
              )}
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Detail Pekerja */}
      <Modal
        title={`Detail Pekerja — ${workerDetail?.full_name || ''}`}
        open={Boolean(workerDetail)}
        onCancel={() => setWorkerDetail(null)}
        footer={[
          workerDetail ? (
            <Button
              key="edit"
              icon={<EditOutlined />}
              onClick={() => {
                const target = workerDetail;
                setWorkerDetail(null);
                handleOpenEditWorker(target);
              }}
            >
              Edit Data
            </Button>
          ) : null,
          workerDetail?.has_face ? (
            <Popconfirm
              key="reset-face"
              title={`Reset wajah ${workerDetail.full_name} agar bisa scan ulang di HP?`}
              onConfirm={() => handleResetWorkerFace(workerDetail)}
            >
              <Button icon={<ReloadOutlined />}>Reset / Rescan Wajah</Button>
            </Popconfirm>
          ) : null,
          <Button key="close" type="primary" onClick={() => setWorkerDetail(null)}>
            Tutup
          </Button>,
        ]}
        width={680}
      >
        {workerDetail && (
          <div>
            <Space align="center" size={16} style={{ marginBottom: 16 }}>
              {workerDetail.photo_url ? (
                <Image
                  src={resolvePhotoUrl(workerDetail.photo_url)}
                  alt={workerDetail.full_name}
                  width={96}
                  height={96}
                  style={{ objectFit: 'cover', borderRadius: 10, border: '1px solid #cbd5e1' }}
                />
              ) : (
                <div
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: 10,
                    background: '#f1f5f9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#94a3b8',
                  }}
                >
                  Belum Foto
                </div>
              )}
              <div>
                <Title level={5} style={{ margin: 0 }}>
                  {workerDetail.full_name}
                </Title>
                <div style={{ marginTop: 4 }}>
                  <Tag color="geekblue">{workerDetail.worker_code}</Tag>
                  {workerDetail.os_code && <Tag color="purple">OS: {workerDetail.os_code}</Tag>}
                  <Tag color="blue">{workerDetail.worker_type}</Tag>
                  <Tag color={workerDetail.is_active ? 'green' : 'red'}>
                    {workerDetail.is_active ? 'Aktif' : 'Nonaktif'}
                  </Tag>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  Bagian: {workerDetail.department || '-'}
                </div>
              </div>
            </Space>

            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Unit / Plant">{workerDetail.unit || '-'}</Descriptions.Item>
              <Descriptions.Item label="Sub Bagian">{workerDetail.sub_department || '-'}</Descriptions.Item>
              <Descriptions.Item label="NIK (KTP)">{workerDetail.nik || '-'}</Descriptions.Item>
              <Descriptions.Item label="No. HP / WA">{workerDetail.phone || '-'}</Descriptions.Item>
              <Descriptions.Item label="Jenis Kelamin">
                {workerDetail.gender === 'L'
                  ? 'Laki-laki'
                  : workerDetail.gender === 'P'
                    ? 'Perempuan'
                    : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Status Pernikahan">{workerDetail.marital_status || '-'}</Descriptions.Item>
              <Descriptions.Item label="Tanggal Masuk">{workerDetail.join_date || '-'}</Descriptions.Item>
              <Descriptions.Item label="Tanggal Keluar">{workerDetail.resign_date || '-'}</Descriptions.Item>
              <Descriptions.Item label="Tempat Lahir">{workerDetail.birth_place || '-'}</Descriptions.Item>
              <Descriptions.Item label="Tanggal Lahir">{workerDetail.birth_date || '-'}</Descriptions.Item>
              <Descriptions.Item label="Armada / Jemputan">{workerDetail.armada || '-'}</Descriptions.Item>
              <Descriptions.Item label="Pendidikan">{workerDetail.education || '-'}</Descriptions.Item>
              <Descriptions.Item label="Nama Ibu">{workerDetail.mother_name || '-'}</Descriptions.Item>
              <Descriptions.Item label="Alasan Berhenti">{workerDetail.resign_reason || '-'}</Descriptions.Item>
              <Descriptions.Item label="Alamat" span={2}>
                {workerDetail.address || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Kontak Darurat">
                {workerDetail.emergency_contact_name || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="HP Darurat">
                {workerDetail.emergency_contact_phone || '-'}
              </Descriptions.Item>
              {workerDetail.notes && (
                <Descriptions.Item label="Catatan" span={2}>
                  {workerDetail.notes}
                </Descriptions.Item>
              )}
              <Descriptions.Item label="Foto KTP / SIM" span={2}>
                {workerDetail.id_card_photo_url ? (
                  <Image
                    src={resolvePhotoUrl(workerDetail.id_card_photo_url)}
                    alt="Foto KTP / SIM"
                    width={180}
                    style={{ borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                ) : (
                  <Text type="secondary">Belum diunggah</Text>
                )}
              </Descriptions.Item>
            </Descriptions>

            <div style={{ marginTop: 18 }}>
              <Title level={5} style={{ marginBottom: 8 }}>
                Riwayat Penempatan OS ({workerHistory.length})
              </Title>
              <Table
                size="small"
                rowKey="id"
                loading={workerHistoryLoading}
                dataSource={workerHistory}
                pagination={false}
                columns={[
                  {
                    title: 'OS / Vendor',
                    render: (_, h) => (
                      <div>
                        <Tag color="purple">{h.os_code || '-'}</Tag>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{h.os_name}</div>
                      </div>
                    ),
                  },
                  {
                    title: 'Kode Pekerja',
                    dataIndex: 'worker_code',
                    render: (v, h) => (
                      <Space size={4}>
                        <strong>{v}</strong>
                        {h.id === workerDetail.id && <Tag color="blue">Saat Ini</Tag>}
                      </Space>
                    ),
                  },
                  {
                    title: 'Tipe / Bagian',
                    render: (_, h) => `${h.worker_type || '-'} • ${h.department || '-'}`,
                  },
                  {
                    title: 'Periode',
                    render: (_, h) => `${h.join_date || '-'} s/d ${h.resign_date || 'Sekarang'}`,
                  },
                  {
                    title: 'Status',
                    dataIndex: 'is_active',
                    render: (v) => (Number(v) === 1 ? <Tag color="green">Aktif</Tag> : <Tag color="red">Nonaktif</Tag>),
                  },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Parameter Format Kode Pekerja */}
      <Modal
        title="Parameter Format Kode Pekerja"
        open={codeConfigModalOpen}
        onOk={handleSaveCodeConfig}
        onCancel={() => setCodeConfigModalOpen(false)}
        okText="Simpan Parameter"
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 14 }}
          message={
            <span>
              Contoh kode otomatis berikutnya: <strong>{codeConfigPreview}</strong>
            </span>
          }
        />
        <Form
          form={codeConfigForm}
          layout="vertical"
          onValuesChange={(_, allValues) => setCodeConfigPreview(buildLocalCodePreview(allValues))}
        >
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="prefix"
                label="Prefix Kode"
                rules={[{ required: true, message: 'Prefix wajib diisi' }]}
              >
                <Input maxLength={12} placeholder="PBR" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="separator" label="Pemisah">
                <Select
                  options={[
                    { value: '-', label: 'Strip (-)' },
                    { value: '/', label: 'Garis Miring (/)' },
                    { value: '.', label: 'Titik (.)' },
                    { value: '', label: 'Tanpa Pemisah' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="digits" label="Jumlah Digit Urut">
                <InputNumber min={3} max={6} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="include_yymm"
                label="Sertakan Tahun-Bulan (YYMM)"
                valuePropName="checked"
              >
                <Switch checkedChildren="Ya" unCheckedChildren="Tidak" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Modal Preview Upload Excel */}
      <Modal
        title={`Preview Import Pekerja (${importRows.length} baris${invalidImportCount > 0 ? `, ${invalidImportCount} error NIK` : ' siap import'})`}
        open={importModalOpen}
        onOk={handleConfirmImport}
        onCancel={() => setImportModalOpen(false)}
        confirmLoading={importLoading}
        okText="Import Sekarang"
        okButtonProps={{ disabled: invalidImportCount > 0 }}
        width={960}
      >
        {invalidImportCount > 0 ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12 }}
            message={`Ditemukan ${invalidImportCount} baris dengan NIK tidak valid atau duplikat.`}
            description="Setiap pekerja wajib memiliki NIK (No. KTP) tepat 16 digit angka dan tidak boleh duplikat. Silakan perbaiki file Excel lalu upload ulang."
          />
        ) : (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message="Semua baris valid (NIK 16 digit & unik). Kode Pekerja akan digenerate otomatis oleh sistem sesuai Kode OS."
          />
        )}
        <Table
          size="small"
          rowKey="key"
          dataSource={importRows.slice(0, 100)}
          pagination={{ pageSize: 8 }}
          columns={[
            {
              title: 'Kode OS',
              dataIndex: 'os_code',
              render: (v) => (v ? <Tag color="purple">{v}</Tag> : <Tag>Default</Tag>),
            },
            {
              title: 'Kode Pekerja',
              dataIndex: 'worker_code',
              render: (v) => (v ? <Tag color="geekblue">{v}</Tag> : <Tag color="blue">Otomatis</Tag>),
            },
            { title: 'Nama Lengkap', dataIndex: 'full_name' },
            { title: 'Tipe', dataIndex: 'worker_type' },
            { title: 'Bagian', dataIndex: 'department', render: (v) => v || '-' },
            { title: 'NIK (16 Digit)', dataIndex: 'nik', render: (v) => v || '-' },
            {
              title: 'Validasi NIK',
              dataIndex: 'nik_error',
              render: (err) =>
                err ? (
                  <Tag color="red">{err}</Tag>
                ) : (
                  <Tag color="green">Valid</Tag>
                ),
            },
          ]}
        />
      </Modal>

      {/* Modal Tambah / Edit Kode OS */}
      <Modal
        title={editingOsCode ? `Edit Kode OS: ${editingOsCode.os_code}` : 'Tambah Kode OS'}
        open={osModalOpen}
        onOk={handleSaveOsCode}
        onCancel={() => {
          setOsModalOpen(false);
          setEditingOsCode(null);
        }}
        okText="Simpan"
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 14 }}
          message={
            <span>
              Contoh Kode Pekerja berikutnya: <strong>{osPreviewCode || '-'}</strong>
            </span>
          }
        />
        <Form
          form={osForm}
          layout="vertical"
          onValuesChange={(_, allValues) => setOsPreviewCode(buildLocalOsPreview(allValues))}
        >
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item
                name="os_code"
                label="Kode OS"
                rules={[{ required: true, message: 'Kode OS wajib diisi' }]}
              >
                <Input maxLength={15} placeholder="Contoh: KAS" style={{ textTransform: 'uppercase' }} />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item
                name="os_name"
                label="Nama OS / Vendor"
                rules={[{ required: true, message: 'Nama OS wajib diisi' }]}
              >
                <Input maxLength={150} placeholder="Contoh: Karya Abadi Sejahtera" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="use_year" label="Sertakan Tahun (YY)" valuePropName="checked">
                <Switch checkedChildren="Ya" unCheckedChildren="Tidak" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="digits" label="Digit Urut">
                <InputNumber min={3} max={6} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="separator" label="Pemisah">
                <Select
                  options={[
                    { value: '', label: 'Tanpa Pemisah' },
                    { value: '-', label: 'Strip (-)' },
                    { value: '/', label: 'Garis Miring (/)' },
                    { value: '.', label: 'Titik (.)' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="is_active" label="Status Aktif" valuePropName="checked">
            <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
