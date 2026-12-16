import React, { useEffect, useRef, useState } from 'react';
import {
  Card,
  Table,
  Button,
  Space,
  Tag,
  Typography,
  Modal,
  Input,
  Select,
  message,
  Row,
  Col,
  Statistic,
  Descriptions,
  Avatar,
  Tooltip,
  Popconfirm,
  Badge,
  Dropdown,
} from 'antd';
import {
  TeamOutlined,
  ReloadOutlined,
  SearchOutlined,
  FilePdfOutlined,
  UserOutlined,
  UserAddOutlined,
  IdcardOutlined,
  EnvironmentOutlined,
  PhoneOutlined,
  MailOutlined,
  EyeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  SendOutlined,
  FileTextOutlined,
  SafetyCertificateOutlined,
  CopyOutlined,
  EditOutlined,
  PrinterOutlined,
  DownloadOutlined,
  MessageOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { jobService, getAssetUrl } from '@/request/jobService';
import OfficialApplicationModal from './OfficialApplicationModal';
import HiringRequestModal from './HiringRequestModal';
import OfferingContractModal from './OfferingContractModal';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;
const { Option } = Select;

const APPLICANT_STATUS_OPTIONS = [
  { value: 'applied', label: 'Baru Melamar (Applied)', color: 'blue' },
  { value: 'portal_invited', label: 'Undangan Portal Terkirim', color: 'orange' },
  { value: 'biodata_completed', label: 'Formulir Lengkap (Verified)', color: 'green' },
  { value: 'assessment', label: 'Tahap Tes & Psikotes', color: 'cyan' },
  { value: 'interview_hr', label: 'Wawancara HRD', color: 'purple' },
  { value: 'interview_user', label: 'Wawancara User / Dept Head', color: 'geekblue' },
  { value: 'pending_hire_approval', label: 'Menunggu Approval Hiring', color: 'volcano' },
  { value: 'hired', label: 'Diterima (Hired)', color: 'success' },
  { value: 'rejected', label: 'Ditolak (Rejected)', color: 'red' },
];

export default function RecruitmentApplicantsPage() {
  const [loading, setLoading] = useState(false);
  const [applicants, setApplicants] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 15, total: 0 });
  const [summary, setSummary] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState([]);
  const [jobFilter, setJobFilter] = useState('all');

  // Detail Modal
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState(null);

  // Official Form Pelamar Modal
  const [officialModalVisible, setOfficialModalVisible] = useState(false);
  const [formApplicant, setFormApplicant] = useState(null);

  // Hiring Approval Request Modal
  const [hiringModalVisible, setHiringModalVisible] = useState(false);
  const [hireApplicant, setHireApplicant] = useState(null);

  // Offering Letter & PKWT Contract Generator Modal
  const [offeringModalVisible, setOfferingModalVisible] = useState(false);
  const [contractApplicant, setContractApplicant] = useState(null);

  // Stage Notes Modal (Catatan Jadwal Tes/Interview ke Portal Kandidat)
  const [stageModalVisible, setStageModalVisible] = useState(false);
  const [stageTargetApplicant, setStageTargetApplicant] = useState(null);
  const [pendingStageValue, setPendingStageValue] = useState('');
  const [stageNotesText, setStageNotesText] = useState('');
  const [updatingStage, setUpdatingStage] = useState(false);

  const fetchJobsList = async () => {
    try {
      const res = await jobService.getJobs({ limit: 100 });
      if (res?.success) {
        setJobs(res.result || res.data || []);
      }
    } catch (err) {
      console.warn('Failed loading jobs dropdown:', err);
    }
  };

  const fetchApplicants = async (
    page = 1,
    pageSize = 15,
    q = search,
    status = statusFilter,
    jobId = jobFilter
  ) => {
    setLoading(true);
    try {
      const activeStatuses = Array.isArray(status)
        ? status.filter((s) => s && s !== 'all')
        : (status && status !== 'all' ? [status] : []);

      const res = await jobService.getAllApplicants({
        page,
        limit: pageSize,
        q: q ? q.trim() : undefined,
        status: activeStatuses.length > 0 ? activeStatuses.join(',') : undefined,
        exclude_rejected: activeStatuses.length === 0 ? 1 : undefined,
        job_id: jobId !== 'all' ? jobId : undefined,
      });

      if (res?.success) {
        setApplicants(res.result || res.data || []);
        setSummary(res.summary || null);
        setPagination({
          current: res.pagination?.page || page,
          pageSize: res.pagination?.limit || pageSize,
          total: res.pagination?.total || 0,
        });
      } else {
        setApplicants([]);
        setSummary(null);
      }
    } catch (err) {
      console.error('Error fetching applicants:', err);
      message.error('Gagal memuat data pelamar: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const searchTimerRef = useRef(null);

  useEffect(() => {
    fetchJobsList();
    fetchApplicants(1, pagination.pageSize, search, statusFilter, jobFilter);
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  const handleSearchChange = (value) => {
    setSearch(value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (!value) {
      fetchApplicants(1, pagination.pageSize, '', statusFilter, jobFilter);
      return;
    }
    searchTimerRef.current = setTimeout(() => {
      fetchApplicants(1, pagination.pageSize, value, statusFilter, jobFilter);
    }, 350);
  };

  const handleUpdateStatus = async (applicantId, newStatus, customNotes = undefined) => {
    try {
      const payload = { status: newStatus };
      if (customNotes !== undefined) {
        payload.notes = customNotes;
        payload.stage_notes = customNotes;
      }
      const res = await jobService.updateApplicantStatus(applicantId, payload);
      if (res?.success) {
        message.success(res.message || 'Status & catatan tahapan pelamar berhasil diperbarui');
        fetchApplicants(pagination.current, pagination.pageSize, search, statusFilter, jobFilter);
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal mengubah status pelamar');
    }
  };

  const handleOpenStageModal = (applicant, targetStatus) => {
    const nextStage = targetStatus || applicant.status || 'applied';
    setStageTargetApplicant(applicant);
    setPendingStageValue(nextStage);
    setStageNotesText(nextStage === 'rejected' ? (applicant.rejected_note || '') : (applicant.stage_notes || ''));
    setStageModalVisible(true);
  };

  const handleConfirmStageUpdate = async () => {
    if (!stageTargetApplicant) return;
    setUpdatingStage(true);
    try {
      await handleUpdateStatus(stageTargetApplicant.id, pendingStageValue, stageNotesText);
      setStageModalVisible(false);
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleCopyPortalLink = async (token) => {
    const portalUrl = `http://192.168.40.153/career/?action=candidate-portal&token=${token}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(portalUrl);
        message.success('Link Portal Kandidat berhasil disalin ke Clipboard!');
        return;
      }
    } catch (_) {}

    try {
      const textarea = document.createElement('textarea');
      textarea.value = portalUrl;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (copied) {
        message.success('Link Portal Kandidat berhasil disalin ke Clipboard!');
        return;
      }
    } catch (_) {}

    Modal.info({
      title: 'Link Portal Kandidat',
      content: <Input.TextArea value={portalUrl} readOnly rows={2} />,
    });
  };

  const handleOpenWhatsApp = (record) => {
    let phone = (record.phone || '').replace(/\D/g, '');
    if (phone.startsWith('0')) {
      phone = '62' + phone.slice(1);
    } else if (!phone.startsWith('62')) {
      phone = '62' + phone;
    }
    // Buat link portal kandidat staging/prod
    // const portalUrl = `http://localhost/delmargroup/career/?action=candidate-portal&token=${record.portal_token || ''}`;
    // Buat link portal kandidat develop
    // const portalUrl = `http://delmar.local/career/?action=candidate-portal&token=${record.portal_token || ''}`;
    const portalUrl = `http://192.168.40.153/career/?action=candidate-portal&token=${record.portal_token || ''}`;
    const messageText = `Halo Bapak/Ibu ${record.full_name}, kami dari Tim HRD Delta Marine Group menginfokan terkait lamaran Anda untuk posisi *${record.job_title}*.\n\nSilakan akses portal rekrutmen Anda untuk memantau status atau melengkapi formulir data:\n${portalUrl}\n\nTerima kasih.`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(messageText)}`, '_blank');
  };

  const handleExportExcel = () => {
    if (!applicants || applicants.length === 0) {
      message.warning('Tidak ada data pelamar untuk diekspor.');
      return;
    }

    const headers = [
      'Kode Registrasi',
      'Nama Lengkap',
      'NIK KTP',
      'Email',
      'No. Telepon / WhatsApp',
      'Posisi Dilamar',
      'Departemen',
      'Pendidikan Terakhir',
      'Jurusan',
      'Pengalaman Kerja (Tahun)',
      'Ekspektasi Gaji (Rp)',
      'Domisili',
      'Status Tahapan',
      'Catatan HR',
      'Status Form Pelamar',
      'Status Approval Hiring',
      'Tanggal Melamar',
    ];

    const rows = applicants.map((a) => {
      const stageLabel = APPLICANT_STATUS_OPTIONS.find((s) => s.value === a.status)?.label || a.status;
      const formStatus = a.biodata_completed_at ? 'Selesai 100%' : 'Belum Selesai';
      const hireStatus =
        a.hire_approval_status === 'approved'
          ? 'Disetujui Direksi'
          : a.hire_approval_status === 'pending'
          ? 'Menunggu Approval'
          : a.hire_approval_status || '-';
      const formattedSalary = a.expected_salary ? Number(a.expected_salary).toLocaleString('id-ID') : '-';

      const formatAppliedWib = (val) => {
        if (!val) return '-';
        // hermesdb.js memakai timezone: 'Z' pada MySQL WIB, sehingga digit UTC sudah waktu WIB
        const d = new Date(val);
        if (Number.isNaN(d.getTime())) return '-';
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} WIB`;
      };

      return [
        `"${a.application_code || '-'}"`,
        `"${(a.full_name || '').replace(/"/g, '""')}"`,
        `="'${a.nik || ''}'"`,
        `"${(a.email || '').replace(/"/g, '""')}"`,
        `="'${a.phone || ''}'"`,
        `"${(a.job_title || '').replace(/"/g, '""')}"`,
        `"${(a.job_department || '').replace(/"/g, '""')}"`,
        `"${a.education || '-'}"`,
        `"${(a.major || '-').replace(/"/g, '""')}"`,
        `"${a.experience_years || 0}"`,
        `"${formattedSalary}"`,
        `"${(a.city || '-').replace(/"/g, '""')}"`,
        `"${stageLabel}"`,
        `"${(a.stage_notes || '-').replace(/"/g, '""')}"`,
        `"${formStatus}"`,
        `"${hireStatus}"`,
        `"${formatAppliedWib(a.created_at)}"`,
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Data_Pelamar_DelmarGroup_${dayjs().format('YYYYMMDD_HHmm')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success('Data pelamar berhasil diekspor ke file CSV/Excel!');
  };

  const handleResendPortalEmail = async (applicantId) => {
    try {
      const res = await jobService.resendPortalEmail(applicantId);
      if (res?.success) {
        message.success(res.message || 'Email undangan portal berhasil dikirim ulang ke kandidat!');
      } else {
        message.error(res?.message || 'Gagal mengirim email portal');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal mengirim email');
    }
  };

  const handleConvertToEmployee = async (applicant) => {
    try {
      const res = await jobService.convertToEmployee(applicant.id);
      if (res?.success) {
        message.success(res.message || 'Pelamar berhasil dijadikan Karyawan aktif!');
        fetchApplicants(pagination.current, pagination.pageSize, search, statusFilter, jobFilter);
        if (selectedApplicant?.id === applicant.id) {
          setDetailModalVisible(false);
        }
      }
    } catch (err) {
      message.error(err.response?.data?.message || err.message || 'Gagal mengonversi ke karyawan');
    }
  };

  const columns = [
    {
      title: 'Pelamar',
      key: 'candidate',
      width: '26%',
      render: (_, record) => {
        const photoUrl = record.photo_path ? getAssetUrl(record.photo_path) : null;
        return (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <Avatar
              size={46}
              src={photoUrl}
              icon={<UserOutlined />}
              style={{ backgroundColor: '#1890ff', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <Text
                strong
                style={{
                  fontSize: 14,
                  display: 'block',
                  lineHeight: 1.35,
                  wordBreak: 'normal',
                  overflowWrap: 'break-word',
                }}
              >
                {record.full_name}
              </Text>
              {record.application_code && (
                <div style={{ marginTop: 3, marginBottom: 4 }}>
                  <Tag color="blue" style={{ fontSize: 10, padding: '0 6px', lineHeight: '18px', margin: 0 }}>
                    {record.application_code}
                  </Tag>
                </div>
              )}
              <div style={{ fontSize: 12, color: '#595959', marginTop: 2 }}>
                <MailOutlined style={{ marginRight: 4 }} />
                {record.email}
              </div>
              <div style={{ fontSize: 12, color: '#595959' }}>
                <PhoneOutlined style={{ marginRight: 4 }} />
                {record.phone}
              </div>
              {record.nik && (
                <div style={{ fontSize: 11, color: '#8c8c8c' }}>
                  NIK: <strong>{record.nik}</strong>
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Posisi Dilamar',
      key: 'job',
      width: '18%',
      render: (_, record) => (
        <div>
          <Text strong style={{ color: '#1890ff' }}>{record.job_title}</Text>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.job_department}</div>
          <Tag color="cyan" style={{ marginTop: 4 }}>{record.job_type || 'Full-time'}</Tag>
        </div>
      ),
    },
    {
      title: 'Status Seleksi & Approval',
      key: 'status_col',
      width: '22%',
      render: (_, record) => {
        const hireStatus = record.hire_approval_status;
        return (
          <div>
            <Space size={4} style={{ marginBottom: 6 }}>
              <Select
                size="small"
                value={record.status || 'applied'}
                style={{ width: 170 }}
                onChange={(newVal) => handleOpenStageModal(record, newVal)}
              >
                {APPLICANT_STATUS_OPTIONS.map((opt) => (
                  <Option key={opt.value} value={opt.value}>
                    <Tag color={opt.color} style={{ marginRight: 0, fontSize: 11 }}>
                      {opt.label}
                    </Tag>
                  </Option>
                ))}
              </Select>
              <Tooltip title="Edit Catatan / Jadwal Tahapan (Tampil di Portal Kandidat)">
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => handleOpenStageModal(record, record.status)}
                />
              </Tooltip>
            </Space>

            {record.stage_notes && (
              <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4, maxWidth: 200 }}>
                <Text type="secondary" ellipsis={{ tooltip: record.stage_notes }} style={{ fontSize: 11 }}>
                  Catatan HR: {record.stage_notes}
                </Text>
              </div>
            )}

            {hireStatus === 'pending' && (
              <div>
                <Tag color="volcano" style={{ fontSize: 11 }}>
                  Approval Hiring: Step {record.current_hire_step || 1} / {record.total_hire_steps || 3}
                </Tag>
              </div>
            )}
            {hireStatus === 'approved' && (
              <div>
                <Tag color="success" icon={<CheckCircleOutlined />} style={{ fontSize: 11 }}>
                  Hiring Disetujui Direksi
                </Tag>
              </div>
            )}
            {hireStatus === 'rejected' && (
              <div>
                <Tag color="error" icon={<CloseCircleOutlined />} style={{ fontSize: 11 }}>
                  Hiring Ditolak
                </Tag>
              </div>
            )}
            {record.biodata_completed_at && (
              <div>
                <Tag color="green" icon={<SafetyCertificateOutlined />} style={{ fontSize: 10, marginTop: 4 }}>
                  Form Pelamar Selesai
                </Tag>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Dokumen & Portal',
      key: 'portal_docs',
      width: '19%',
      render: (_, record) => {
        const cvUrl = record.cv_path ? getAssetUrl(record.cv_path) : null;
        return (
          <Space direction="vertical" size={4}>
            {cvUrl && (
              <Button
                type="link"
                size="small"
                icon={<FilePdfOutlined style={{ color: '#ff4d4f' }} />}
                href={cvUrl}
                target="_blank"
                rel="noreferrer"
                style={{ padding: 0, fontSize: 12 }}
              >
                Unduh CV / Resume
              </Button>
            )}

            {(record.diploma_path || record.transcript_path) && (
              <Dropdown
                trigger={['click']}
                menu={{
                  items: [
                    record.diploma_path && {
                      key: 'diploma',
                      label: 'Unduh Ijazah Terakhir',
                      onClick: () => window.open(getAssetUrl(record.diploma_path), '_blank', 'noreferrer'),
                    },
                    record.transcript_path && {
                      key: 'transcript',
                      label: 'Unduh Transkrip Nilai',
                      onClick: () => window.open(getAssetUrl(record.transcript_path), '_blank', 'noreferrer'),
                    },
                  ].filter(Boolean),
                }}
              >
                <Button
                  type="link"
                  size="small"
                  icon={<FilePdfOutlined style={{ color: '#059669' }} />}
                  style={{ padding: 0, fontSize: 12 }}
                >
                  Unduh Ijazah dan Transkrip Nilai
                </Button>
              </Dropdown>
            )}

            <Button
              type="link"
              size="small"
              icon={<FileTextOutlined style={{ color: '#0284c7' }} />}
              onClick={() => {
                setFormApplicant(record);
                setOfficialModalVisible(true);
              }}
              style={{ padding: 0, fontSize: 12, fontWeight: 600 }}
            >
              Lihat Form Pelamar
            </Button>

            <Button
              type="link"
              size="small"
              icon={<PrinterOutlined style={{ color: '#7c3aed' }} />}
              onClick={() => {
                setContractApplicant(record);
                setOfferingModalVisible(true);
              }}
              style={{ padding: 0, fontSize: 12, fontWeight: 600, color: '#7c3aed' }}
            >
              Cetak Offering / PKWT
            </Button>

            {record.portal_token ? (
              <Space size={8} wrap>
                <Button
                  type="link"
                  size="small"
                  icon={<SendOutlined style={{ color: '#d97706' }} />}
                  onClick={() => handleResendPortalEmail(record.id)}
                  style={{ padding: 0, fontSize: 11, color: '#d97706' }}
                >
                  Kirim Email
                </Button>
                <Button
                  type="link"
                  size="small"
                  icon={<CopyOutlined style={{ color: '#16a34a' }} />}
                  onClick={() => handleCopyPortalLink(record.portal_token)}
                  style={{ padding: 0, fontSize: 11, color: '#16a34a' }}
                >
                  Salin Link
                </Button>
                <Button
                  type="link"
                  size="small"
                  icon={<MessageOutlined style={{ color: '#25D366' }} />}
                  onClick={() => handleOpenWhatsApp(record)}
                  style={{ padding: 0, fontSize: 11, color: '#25D366' }}
                >
                  WhatsApp
                </Button>
              </Space>
            ) : (record.status === 'hired' || Boolean(record.hired_user_id)) ? (
              <Space size={8} wrap>
                <Button
                  type="link"
                  size="small"
                  icon={<SendOutlined style={{ color: '#059669' }} />}
                  onClick={() => handleResendPortalEmail(record.id)}
                  style={{ padding: 0, fontSize: 11, color: '#059669', fontWeight: 600 }}
                >
                  Kirim Akses HRMS
                </Button>
                <Button
                  type="link"
                  size="small"
                  icon={<MessageOutlined style={{ color: '#25D366' }} />}
                  onClick={() => handleOpenWhatsApp(record)}
                  style={{ padding: 0, fontSize: 11, color: '#25D366' }}
                >
                  WhatsApp
                </Button>
              </Space>
            ) : (
              <Space size={8} wrap>
                <Button
                  type="link"
                  size="small"
                  icon={<SendOutlined style={{ color: '#0284c7' }} />}
                  onClick={() => handleOpenStageModal(record, 'portal_invited')}
                  style={{ padding: 0, fontSize: 11 }}
                >
                  Undang ke Portal
                </Button>
                <Button
                  type="link"
                  size="small"
                  icon={<MessageOutlined style={{ color: '#25D366' }} />}
                  onClick={() => handleOpenWhatsApp(record)}
                  style={{ padding: 0, fontSize: 11, color: '#25D366' }}
                >
                  WhatsApp
                </Button>
              </Space>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Aksi HR',
      key: 'action',
      width: '15%',
      render: (_, record) => {
        const isHired = record.status === 'hired' || Boolean(record.hired_user_id);
        const isConverted = Boolean(record.hired_user_id);
        const canConvertToEmployee = record.status === 'hired' && !isConverted;
        // Hiring hanya diajukan dari tahap Interview User (selaras dengan guard backend)
        const canEnterHiringFlow = record.status === 'interview_user';
        const canRequestHire = canEnterHiringFlow
          && !isHired
          && record.hire_approval_status !== 'pending'
          && record.hire_approval_status !== 'approved';

        return (
          <Space direction="vertical" size={4}>
            <Space size={4}>
              <Button
                size="small"
                onClick={() => {
                  setSelectedApplicant(record);
                  setDetailModalVisible(true);
                }}
              >
                Lihat Detail
              </Button>

              {canRequestHire && (
                <Tooltip title="Ajukan Persetujuan Hiring ke User/Manager/Direktur">
                  <Button
                    size="small"
                    type="primary"
                    icon={<SafetyCertificateOutlined />}
                    style={{ background: '#0284c7', borderColor: '#0284c7' }}
                    onClick={() => {
                      setHireApplicant(record);
                      setHiringModalVisible(true);
                    }}
                  >
                    Ajukan Hiring
                  </Button>
                </Tooltip>
              )}
            </Space>

            {isConverted ? (
              <Tag color="success" icon={<CheckCircleOutlined />}>
                Karyawan #{record.hired_user_id}
              </Tag>
            ) : canConvertToEmployee ? (
              <Popconfirm
                title="Konversi Pelamar ke Karyawan"
                description={`Jadikan ${record.full_name} sebagai karyawan resmi di sistem backoffice? NIP dan akun dibuat otomatis.`}
                onConfirm={() => handleConvertToEmployee(record)}
                okText="Ya, Jadikan Karyawan"
                cancelText="Batal"
              >
                <Button
                  size="small"
                  type="primary"
                  icon={<UserAddOutlined />}
                  style={{ background: '#16a34a', borderColor: '#16a34a', width: '100%', fontSize: 11 }}
                >
                  Jadikan Karyawan
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        );
      },
    },
  ];

  const totalCount = summary ? summary.total : (pagination.total || applicants.length);
  const hiredCount = summary
    ? summary.hired
    : applicants.filter((a) => a.status === 'hired' || a.hired_user_id).length;
  const pendingHireCount = summary
    ? summary.pending_hire
    : applicants.filter((a) => a.hire_approval_status === 'pending').length;
  const completedFormsCount = summary
    ? summary.completed_forms
    : applicants.filter((a) => a.biodata_completed_at).length;

  return (
    <div style={{ padding: '4px 0' }}>
      {/* Page Header */}
      <div style={{ marginBottom: 20 }}>
        <Row justify="space-between" align="middle" gutter={[16, 16]}>
          <Col>
            <Title level={4} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <TeamOutlined style={{ color: '#1890ff' }} />
              Data Pelamar Kerja & Manajemen Rekrutmen
            </Title>
          </Col>
          <Col>
            <Space>
              <Button
                icon={<DownloadOutlined />}
                onClick={handleExportExcel}
                style={{ borderColor: '#52c41a', color: '#52c41a' }}
              >
                Export Excel / CSV
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => fetchApplicants(pagination.current, pagination.pageSize, search, statusFilter, jobFilter)}
              >
                Segarkan
              </Button>
            </Space>
          </Col>
        </Row>
      </div>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={12} sm={6}>
          <Card size="small" bordered={false} style={{ background: '#f0f5ff', borderRadius: 8 }}>
            <Statistic title="Total Pelamar Masuk" value={totalCount} valueStyle={{ color: '#1d39c4' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" bordered={false} style={{ background: '#f6ffed', borderRadius: 8 }}>
            <Statistic title="Form Pelamar Selesai" value={completedFormsCount} valueStyle={{ color: '#389e0d' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" bordered={false} style={{ background: '#fff7e6', borderRadius: 8 }}>
            <Statistic title="Menunggu Approval Hiring" value={pendingHireCount} valueStyle={{ color: '#d46b08' }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small" bordered={false} style={{ background: '#e6fffb', borderRadius: 8 }}>
            <Statistic title="Diterima (Hired)" value={hiredCount} valueStyle={{ color: '#08979c' }} />
          </Card>
        </Col>
      </Row>

      {/* Main Table Card */}
      <Card bordered={false} style={{ borderRadius: 8, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        {/* Filter Bar */}
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }} align="middle">
          <Col xs={24} sm={10} md={10}>
            <Input
              placeholder="Cari nama pelamar..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              onPressEnter={() => {
                if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
                fetchApplicants(1, pagination.pageSize, search, statusFilter, jobFilter);
              }}
              allowClear
            />
          </Col>
          <Col xs={12} sm={8} md={8}>
            <Select
              style={{ width: '100%' }}
              value={jobFilter}
              onChange={(val) => {
                if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
                setJobFilter(val);
                fetchApplicants(1, pagination.pageSize, search, statusFilter, val);
              }}
            >
              <Option value="all">Semua Posisi Lowongan</Option>
              {jobs.map((j) => (
                <Option key={j.id} value={j.id}>
                  {j.title}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={12} sm={6} md={6}>
            <Select
              mode="multiple"
              allowClear
              maxTagCount={0}
              maxTagPlaceholder={(omittedValues) => `${omittedValues.length} Status Dipilih`}
              placeholder="Semua Status"
              style={{ width: '100%' }}
              value={statusFilter}
              onChange={(val) => {
                if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
                const nextVal = Array.isArray(val) ? val : [];
                setStatusFilter(nextVal);
                fetchApplicants(1, pagination.pageSize, search, nextVal, jobFilter);
              }}
            >
              {APPLICANT_STATUS_OPTIONS.filter((opt) => opt.value !== 'rejected').map((opt) => (
                <Option key={opt.value} value={opt.value}>
                  {opt.label}
                </Option>
              ))}
            </Select>
          </Col>
        </Row>

        {statusFilter.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 6,
              marginBottom: 14,
              marginTop: -4,
            }}
          >
            <Text type="secondary" style={{ fontSize: 12 }}>
              Filter Status Aktif:
            </Text>
            {statusFilter.map((val) => {
              const opt = APPLICANT_STATUS_OPTIONS.find((o) => o.value === val);
              return (
                <Tag
                  key={val}
                  color={opt?.color || 'default'}
                  closable
                  onClose={(e) => {
                    e.preventDefault();
                    const nextVal = statusFilter.filter((s) => s !== val);
                    setStatusFilter(nextVal);
                    fetchApplicants(1, pagination.pageSize, search, nextVal, jobFilter);
                  }}
                  style={{ margin: 0 }}
                >
                  {opt?.label || val}
                </Tag>
              );
            })}
            <Button
              type="link"
              size="small"
              onClick={() => {
                setStatusFilter([]);
                fetchApplicants(1, pagination.pageSize, search, [], jobFilter);
              }}
              style={{ padding: '0 4px', fontSize: 12 }}
            >
              Reset
            </Button>
          </div>
        )}

        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={applicants}
          scroll={{ x: 1050 }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} pelamar`,
            onChange: (page, pageSize) => fetchApplicants(page, pageSize, search, statusFilter, jobFilter),
          }}
        />
      </Card>

      {/* Modal Detail Pelamar */}
      <Modal
        title={
          <Space>
            <UserOutlined style={{ color: '#1890ff' }} />
            <span>Detail Pelamar: {selectedApplicant?.full_name}</span>
          </Space>
        }
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            Tutup
          </Button>,
          selectedApplicant && (
            <Button
              key="view_form"
              type="primary"
              icon={<FileTextOutlined />}
              onClick={() => {
                setFormApplicant(selectedApplicant);
                setOfficialModalVisible(true);
              }}
            >
              Buka Form Pelamar
            </Button>
          ),
        ]}
        width={860}
      >
        {selectedApplicant && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
              <Avatar
                size={64}
                src={selectedApplicant.photo_path ? getAssetUrl(selectedApplicant.photo_path) : null}
                icon={<UserOutlined />}
              />
              <div>
                <Title level={5} style={{ margin: 0 }}>{selectedApplicant.full_name}</Title>
                <Text type="secondary">Melamar untuk posisi: <strong>{selectedApplicant.job_title}</strong></Text>
                <div style={{ marginTop: 4 }}>
                  <Tag color="blue">{selectedApplicant.job_department}</Tag>
                  <Tag color="cyan">{selectedApplicant.job_type || 'Full-time'}</Tag>
                  {selectedApplicant.application_code && (
                    <Tag color="purple">{selectedApplicant.application_code}</Tag>
                  )}
                </div>
              </div>
            </div>

            <Descriptions
              bordered
              size="small"
              column={2}
              labelStyle={{ whiteSpace: 'nowrap', width: 150 }}
              contentStyle={{ wordBreak: 'break-word' }}
            >
              <Descriptions.Item label="NIK / No. KTP"><strong>{selectedApplicant.nik || '-'}</strong></Descriptions.Item>
              <Descriptions.Item label="Email">{selectedApplicant.email}</Descriptions.Item>
              <Descriptions.Item label="Nomor Telepon/WA">{selectedApplicant.phone}</Descriptions.Item>
              <Descriptions.Item label="Kota Domisili">{selectedApplicant.city || '-'}</Descriptions.Item>
              <Descriptions.Item label="Tanggal Lahir">
                {selectedApplicant.birth_date ? dayjs(selectedApplicant.birth_date).format('DD MMMM YYYY') : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Pendidikan Terakhir">{selectedApplicant.education || '-'}</Descriptions.Item>
              <Descriptions.Item label="Pengalaman Kerja">{selectedApplicant.experience_years || 0} Tahun</Descriptions.Item>
              <Descriptions.Item label="Ekspektasi Gaji">
                {selectedApplicant.expected_salary
                  ? `Rp ${Number(selectedApplicant.expected_salary).toLocaleString('id-ID')}`
                  : '-'}
              </Descriptions.Item>
            </Descriptions>

            {selectedApplicant.cover_letter && (
              <div style={{ marginTop: 16 }}>
                <Text strong>Surat Lamaran / Cover Letter:</Text>
                <Paragraph
                  style={{
                    background: '#f9f9f9',
                    padding: 12,
                    borderRadius: 6,
                    marginTop: 6,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {selectedApplicant.cover_letter}
                </Paragraph>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Official Form Pelamar Modal */}
      <OfficialApplicationModal
        visible={officialModalVisible}
        onClose={() => setOfficialModalVisible(false)}
        applicantId={formApplicant?.id}
        applicantName={formApplicant?.full_name}
      />

      {/* Hiring Approval Request Modal */}
      <HiringRequestModal
        visible={hiringModalVisible}
        onClose={() => setHiringModalVisible(false)}
        applicant={hireApplicant}
        onSuccess={() => fetchApplicants(pagination.current, pagination.pageSize, search, statusFilter, jobFilter)}
      />

      {/* Offering Letter & PKWT Contract Generator Modal */}
      <OfferingContractModal
        visible={offeringModalVisible}
        onClose={() => setOfferingModalVisible(false)}
        applicant={contractApplicant}
      />

      {/* Stage & HR Notes Modal (Live Sync to Candidate Portal) */}
      <Modal
        title={
          <Space>
            {pendingStageValue === 'rejected' ? (
              <CloseCircleOutlined style={{ color: '#dc2626' }} />
            ) : (
              <EditOutlined style={{ color: '#0284c7' }} />
            )}
            <span>
              {pendingStageValue === 'rejected'
                ? 'Tolak Pelamar (Pindahkan ke Pelamar Ditolak)'
                : 'Update Tahap Seleksi & Catatan Portal Kandidat'}
            </span>
          </Space>
        }
        open={stageModalVisible}
        onCancel={() => setStageModalVisible(false)}
        onOk={handleConfirmStageUpdate}
        okText={pendingStageValue === 'rejected' ? 'Tolak Pelamar' : 'Simpan & Kirim Update'}
        okButtonProps={pendingStageValue === 'rejected' ? { danger: true } : undefined}
        cancelText="Batal"
        confirmLoading={updatingStage}
      >
        {stageTargetApplicant && (
          <div>
            <p style={{ marginBottom: 12, fontSize: 13 }}>
              Kandidat: <strong>{stageTargetApplicant.full_name}</strong> ({stageTargetApplicant.job_title})
            </p>
            <div style={{ marginBottom: 14 }}>
              <Text strong>Pilih Tahap Seleksi (Lifecycle State):</Text>
              <Select
                value={pendingStageValue}
                onChange={(val) => {
                  setPendingStageValue(val);
                  if (val === 'rejected') {
                    setStageNotesText(stageTargetApplicant.rejected_note || '');
                  } else if (pendingStageValue === 'rejected') {
                    setStageNotesText(stageTargetApplicant.stage_notes || '');
                  }
                }}
                style={{ width: '100%', marginTop: 6 }}
              >
                {APPLICANT_STATUS_OPTIONS.map((opt) => {
                  const isBlocked = opt.value === 'hired' || opt.value === 'pending_hire_approval';
                  return (
                    <Option key={opt.value} value={opt.value} disabled={isBlocked}>
                      <Tag color={opt.color}>{opt.label} {isBlocked ? '(Wajib via Alur Approval)' : ''}</Tag>
                    </Option>
                  );
                })}
              </Select>
            </div>
            <div>
              <Text strong>
                {pendingStageValue === 'rejected'
                  ? 'Note Penolakan / Talent Pool Internal HR (Opsional):'
                  : 'Pesan / Instruksi HR untuk Kandidat (Tampil Live di Portal):'}
              </Text>
              {pendingStageValue === 'rejected' && (
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  Catatan ini bersifat internal HR (tidak dikirim ke email/portal kandidat) dan tampil di menu Pelamar Ditolak.
                </div>
              )}
              <TextArea
                rows={4}
                value={stageNotesText}
                onChange={(e) => setStageNotesText(e.target.value)}
                placeholder={
                  pendingStageValue === 'rejected'
                    ? 'Opsional — contoh: Kandidat potensial, hold untuk posisi lain / belum sesuai kualifikasi...'
                    : 'Tuliskan catatan tahapan / jadwal wawancara...'
                }
                style={{ marginTop: 6 }}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
