import React, { useState, useEffect, useRef } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  Space,
  Tag,
  Typography,
  Modal,
  Popconfirm,
  Avatar,
  Row,
  Col,
  Dropdown,
  Descriptions,
  Tabs,
  message,
  Tooltip,
} from 'antd';
import {
  UserDeleteOutlined,
  RollbackOutlined,
  DeleteOutlined,
  EditOutlined,
  FileTextOutlined,
  FilePdfOutlined,
  CopyOutlined,
  ReloadOutlined,
  SearchOutlined,
  UserOutlined,
  MailOutlined,
  PhoneOutlined,
  IdcardOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { jobService, getAssetUrl, getDefaultPortalBaseUrl, buildCandidatePortalUrl } from '@/request/jobService';
import OfficialApplicationModal from './OfficialApplicationModal';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;
const { Option } = Select;

const RESTORE_STAGE_OPTIONS = [
  { value: 'applied', label: 'Baru Melamar (Applied)' },
  { value: 'portal_invited', label: 'Undangan Portal Terkirim' },
  { value: 'biodata_completed', label: 'Formulir Lengkap (Verified)' },
  { value: 'assessment', label: 'Tahap Tes & Psikotes' },
  { value: 'interview_hr', label: 'Wawancara HRD' },
  { value: 'interview_user', label: 'Wawancara User / Dept Head' },
  { value: 'pending_hire_approval', label: 'Menunggu Approval Hiring' },
];

export default function RejectedApplicantsPage() {
  const [loading, setLoading] = useState(false);
  const [applicants, setApplicants] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 15, total: 0 });
  const [search, setSearch] = useState('');
  const [jobFilter, setJobFilter] = useState('all');
  const [viewMode, setViewMode] = useState('active');
  const [portalBaseUrl, setPortalBaseUrl] = useState(() => getDefaultPortalBaseUrl());

  // Detail Modal
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState(null);

  // Official Form Modal
  const [selectedFormApplicant, setSelectedFormApplicant] = useState(null);
  const [formModalVisible, setFormModalVisible] = useState(false);

  // Restore Modal
  const [restoreModalVisible, setRestoreModalVisible] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [restoreStage, setRestoreStage] = useState('applied');
  const [restoreJobId, setRestoreJobId] = useState(null);
  const [restoreNotes, setRestoreNotes] = useState('');
  const [restoring, setRestoring] = useState(false);

  // Note Modal
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [noteTarget, setNoteTarget] = useState(null);
  const [noteValue, setNoteValue] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const searchTimerRef = useRef(null);

  useEffect(() => {
    fetchJobs();
    fetchRejected(1, 15);
    jobService
      .getNotificationSettings()
      .then((res) => {
        if (res?.success && res?.data?.portal_base_url) {
          setPortalBaseUrl(res.data.portal_base_url);
        }
      })
      .catch(() => {});
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  const handleSearchChange = (value) => {
    setSearch(value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (!value) {
      fetchRejected(1, pagination.pageSize, '', jobFilter, viewMode);
      return;
    }
    searchTimerRef.current = setTimeout(() => {
      fetchRejected(1, pagination.pageSize, value, jobFilter, viewMode);
    }, 350);
  };

  const fetchJobs = async () => {
    try {
      const res = await jobService.getJobs({ limit: 100 });
      if (res?.success) {
        setJobs(res.result || res.data || []);
      }
    } catch (err) {
      console.warn('Failed loading jobs dropdown:', err);
    }
  };

  const fetchRejected = async (page = 1, pageSize = 15, q = search, jobId = jobFilter, mode = viewMode) => {
    setLoading(true);
    try {
      const res = await jobService.getAllApplicants({
        page,
        limit: pageSize,
        status: 'rejected',
        q: q ? q.trim() : undefined,
        job_id: jobId !== 'all' ? jobId : undefined,
        only_deleted: mode === 'trash' ? 1 : undefined,
      });
      if (res?.success) {
        setApplicants(res.result || res.data || []);
        setPagination({
          current: res.pagination?.page || page,
          pageSize: res.pagination?.limit || pageSize,
          total: res.pagination?.total || 0,
        });
      } else {
        setApplicants([]);
      }
    } catch (err) {
      console.error('Fetch rejected applicants error:', err);
      message.error('Gagal memuat data pelamar ditolak.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPortalLink = async (token) => {
    const portalUrl = buildCandidatePortalUrl(portalBaseUrl, token);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(portalUrl);
        message.success('Tautan portal kandidat berhasil disalin.');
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
        message.success('Tautan portal kandidat berhasil disalin.');
        return;
      }
    } catch (_) {}

    Modal.info({
      title: 'Link Portal Kandidat',
      content: <Input.TextArea value={portalUrl} readOnly rows={2} />,
    });
  };

  const eligibleRestoreJobs = jobs.filter((j) => {
    const isApprovedOrPublished = j.status === 'approved' || j.status === 'published';
    const isExpired = Boolean(j.is_expired) || (j.end_date && dayjs(j.end_date).endOf('day').isBefore(dayjs()));
    return isApprovedOrPublished && !isExpired;
  });

  const openRestoreModal = (record) => {
    const validStages = RESTORE_STAGE_OPTIONS.map((o) => o.value);
    const defaultStage = validStages.includes(record.last_active_stage)
      ? record.last_active_stage
      : 'applied';
    const isOriginalEligible = eligibleRestoreJobs.some((j) => j.id === record.job_id);
    setRestoreTarget(record);
    setRestoreStage(defaultStage);
    setRestoreJobId(isOriginalEligible ? record.job_id : undefined);
    setRestoreNotes('');
    setRestoreModalVisible(true);
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      const res = await jobService.restoreApplicant(restoreTarget.id, {
        target_stage: restoreStage,
        target_job_id: restoreJobId,
        notes: restoreNotes,
      });
      if (res?.success) {
        message.success(res.message || 'Pelamar berhasil di-restore.');
        setRestoreModalVisible(false);
        fetchRejected(pagination.current, pagination.pageSize);
      } else {
        message.error(res?.message || 'Gagal me-restore pelamar.');
      }
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal me-restore pelamar.');
    } finally {
      setRestoring(false);
    }
  };

  const openNoteModal = (record) => {
    setNoteTarget(record);
    setNoteValue(record.rejected_note || record.stage_notes || '');
    setNoteModalVisible(true);
  };

  const handleSaveNote = async () => {
    if (!noteTarget) return;
    setSavingNote(true);
    try {
      const res = await jobService.updateRejectedNote(noteTarget.id, noteValue);
      if (res?.success) {
        message.success('Catatan penolakan berhasil disimpan.');
        setNoteModalVisible(false);
        fetchRejected(pagination.current, pagination.pageSize);
      } else {
        message.error(res?.message || 'Gagal menyimpan catatan.');
      }
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal menyimpan catatan.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async (record, permanent = false) => {
    try {
      const res = await jobService.deleteRejectedApplicant(record.id, permanent);
      if (res?.success) {
        message.success(res.message || 'Data pelamar berhasil dihapus.');
        fetchRejected(pagination.current, pagination.pageSize);
      } else {
        message.error(res?.message || 'Gagal menghapus data pelamar.');
      }
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal menghapus data pelamar.');
    }
  };

  const handleRestoreDeleted = async (record) => {
    try {
      const res = await jobService.restoreSoftDeletedApplicant(record.id);
      if (res?.success) {
        message.success(res.message || 'Data pelamar berhasil dipulihkan.');
        fetchRejected(pagination.current, pagination.pageSize);
      } else {
        message.error(res?.message || 'Gagal memulihkan data pelamar.');
      }
    } catch (err) {
      message.error(err?.response?.data?.message || 'Gagal memulihkan data pelamar.');
    }
  };

  const columns = [
    {
      title: 'Pelamar',
      key: 'applicant',
      width: '26%',
      render: (_, record) => (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <Avatar
            size={46}
            src={record.photo_path ? getAssetUrl(record.photo_path) : undefined}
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
      ),
    },
    {
      title: 'Posisi Dilamar',
      key: 'job',
      width: '18%',
      render: (_, record) => (
        <div>
          <Text strong style={{ color: '#1890ff' }}>{record.job_title || '-'}</Text>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.job_department || '-'}</div>
          <Tag color="cyan" style={{ marginTop: 4 }}>{record.job_type || 'Full-time'}</Tag>
        </div>
      ),
    },
    {
      title: 'Tanggal & Note Penolakan',
      key: 'rejected_note',
      width: '22%',
      render: (_, record) => {
        const dtRaw = record.rejected_at || record.updated_at;
        const dtParsed = dtRaw ? dayjs(String(dtRaw).replace(/Z$/i, '')) : null;
        const delParsed = record.deleted_at ? dayjs(String(record.deleted_at).replace(/Z$/i, '')) : null;
        const noteText = record.rejected_note || record.stage_notes || '';
        const expireAt = viewMode === 'trash' && delParsed
          ? delParsed.add(30, 'day')
          : (dtParsed ? dtParsed.add(6, 'month') : null);
        const daysLeft = expireAt ? Math.max(0, Math.ceil(expireAt.diff(dayjs(), 'hour') / 24)) : null;
        return (
          <div style={{ maxWidth: 300 }}>
            <Tag color="red" style={{ fontSize: 11, marginBottom: 4 }}>
              Ditolak: {dtParsed ? dtParsed.format('DD MMM YYYY HH:mm') : '-'}
            </Tag>
            {viewMode === 'trash' && delParsed && (
              <div>
                <Tag color="orange" style={{ fontSize: 11, marginBottom: 4 }}>
                  Dihapus: {delParsed.format('DD MMM YYYY HH:mm')} ({daysLeft} hari lagi)
                </Tag>
              </div>
            )}
            {viewMode !== 'trash' && daysLeft !== null && daysLeft <= 7 && (
              <div>
                <Tag color="volcano" style={{ fontSize: 11, marginBottom: 4 }}>
                  {daysLeft === 0
                    ? 'Akan segera terhapus otomatis'
                    : `Akan terhapus otomatis dalam ${daysLeft} hari`}
                </Tag>
              </div>
            )}
            <div style={{ fontSize: 12, color: noteText ? '#1e293b' : '#94a3b8', whiteSpace: 'pre-wrap' }}>
              {noteText || 'Belum ada catatan alasan penolakan / talent pool.'}
            </div>
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              style={{ padding: 0, fontSize: 11.5, marginTop: 2 }}
              onClick={() => openNoteModal(record)}
            >
              {noteText ? 'Edit Note' : 'Tambah Note'}
            </Button>
          </div>
        );
      },
    },
    {
      title: 'Dokumen & Portal',
      key: 'documents',
      width: '19%',
      render: (_, record) => (
        <Space direction="vertical" size={4}>
          {record.cv_path && (
            <Button
              type="link"
              size="small"
              icon={<FilePdfOutlined style={{ color: '#cf1322' }} />}
              onClick={() => window.open(getAssetUrl(record.cv_path), '_blank', 'noreferrer')}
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
              setSelectedFormApplicant(record);
              setFormModalVisible(true);
            }}
            style={{ padding: 0, fontSize: 12, fontWeight: 600 }}
          >
            Lihat Form Pelamar
          </Button>

          {record.portal_token && (
            <Button
              type="link"
              size="small"
              icon={<CopyOutlined style={{ color: '#16a34a' }} />}
              onClick={() => handleCopyPortalLink(record.portal_token)}
              style={{ padding: 0, fontSize: 12, color: '#16a34a' }}
            >
              Salin Link Portal
            </Button>
          )}
        </Space>
      ),
    },
    {
      title: 'Aksi HR',
      key: 'actions',
      width: '15%',
      render: (_, record) => (
        <Space direction="vertical" size={6}>
          <Button
            size="small"
            onClick={() => {
              setSelectedApplicant(record);
              setDetailModalVisible(true);
            }}
          >
            Lihat Detail
          </Button>
          {viewMode === 'trash' ? (
            <Space size={6}>
              <Tooltip title="Kembalikan ke daftar Pelamar Ditolak">
                <Button
                  type="primary"
                  size="small"
                  style={{ background: '#059669', borderColor: '#059669' }}
                  onClick={() => handleRestoreDeleted(record)}
                >
                  Pulihkan
                </Button>
              </Tooltip>
              <Popconfirm
                title="Hapus Permanen Pelamar"
                description={`Hapus permanen data ${record.full_name} beserta seluruh berkas uploadnya sekarang? Tindakan ini tidak dapat dibatalkan.`}
                onConfirm={() => handleDelete(record, true)}
                okText="Ya, Hapus Permanen"
                okButtonProps={{ danger: true }}
                cancelText="Batal"
              >
                <Button danger size="small">
                  Hapus Permanen
                </Button>
              </Popconfirm>
            </Space>
          ) : (
            <Space size={6}>
              <Tooltip title="Kembalikan pelamar ke daftar aktif">
                <Button
                  type="primary"
                  size="small"
                  style={{ background: '#0284c7', borderColor: '#0284c7' }}
                  onClick={() => openRestoreModal(record)}
                >
                  Restore
                </Button>
              </Tooltip>
              <Popconfirm
                title="Pindahkan ke Riwayat Dihapus"
                description={`Pindahkan data ${record.full_name} ke tab Riwayat Dihapus? Data dapat dipulihkan dalam 30 hari sebelum terhapus permanen otomatis.`}
                onConfirm={() => handleDelete(record, false)}
                okText="Ya, Hapus"
                okButtonProps={{ danger: true }}
                cancelText="Batal"
              >
                <Button danger size="small">
                  Hapus
                </Button>
              </Popconfirm>
            </Space>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '4px 0' }}>
      {/* Page Header — seragam dengan Data Pelamar */}
      <div style={{ marginBottom: 20 }}>
        <Row justify="space-between" align="middle" gutter={[16, 16]}>
          <Col>
            <Title level={4} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <UserDeleteOutlined style={{ color: '#dc2626' }} />
              Pelamar Ditolak
            </Title>
            <Text type="secondary" style={{ display: 'block', marginTop: 4, fontSize: 12.5 }}>
              {viewMode === 'trash'
                ? 'Data di Riwayat Dihapus akan otomatis terhapus permanen setelah 30 hari'
                : 'Data Pelamar yang ditolak akan otomatis terhapus dalam waktu 6 bulan'}
            </Text>
          </Col>
          <Col>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => fetchRejected(pagination.current, pagination.pageSize)}
            >
              Segarkan Data
            </Button>
          </Col>
        </Row>
      </div>

      {/* Main Table Card */}
      <Card bordered={false} style={{ borderRadius: 8, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <Tabs
          activeKey={viewMode}
          onChange={(key) => {
            setViewMode(key);
            fetchRejected(1, pagination.pageSize, search, jobFilter, key);
          }}
          style={{ marginBottom: 12 }}
          items={[
            { key: 'active', label: 'Daftar Pelamar Ditolak' },
            { key: 'trash', label: 'Riwayat Dihapus' },
          ]}
        />
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }} align="middle">
          <Col xs={24} sm={13} md={14}>
            <Input
              placeholder="Cari nama pelamar..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              onPressEnter={() => {
                if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
                fetchRejected(1, pagination.pageSize, search, jobFilter, viewMode);
              }}
              allowClear
            />
          </Col>
          <Col xs={24} sm={11} md={10}>
            <Select
              style={{ width: '100%' }}
              value={jobFilter}
              onChange={(val) => {
                if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
                setJobFilter(val);
                fetchRejected(1, pagination.pageSize, search, val, viewMode);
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
        </Row>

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
            onChange: (page, pageSize) => fetchRejected(page, pageSize),
          }}
        />
      </Card>

      {/* Modal Restore Pelamar */}
      <Modal
        title={`Restore Pelamar: ${restoreTarget?.full_name || ''}`}
        open={restoreModalVisible}
        onCancel={() => setRestoreModalVisible(false)}
        onOk={handleConfirmRestore}
        confirmLoading={restoring}
        okText="Ya, Restore Pelamar"
        cancelText="Batal"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 8 }}>
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>Tahap Tujuan Restore</Text>
            <Select
              value={restoreStage}
              onChange={setRestoreStage}
              style={{ width: '100%' }}
              options={RESTORE_STAGE_OPTIONS}
            />
          </div>
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>Posisi Lowongan Tujuan (Opsional)</Text>
            <Select
              value={restoreJobId}
              onChange={setRestoreJobId}
              style={{ width: '100%' }}
              allowClear
              placeholder="Pilih lowongan aktif (kosongkan untuk tetap posisi saat ini)"
            >
              {eligibleRestoreJobs.map((j) => (
                <Option key={j.id} value={j.id}>
                  {j.title} ({j.department || 'General'})
                </Option>
              ))}
            </Select>
          </div>
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>Catatan Restore (Opsional)</Text>
            <TextArea
              rows={3}
              value={restoreNotes}
              onChange={(e) => setRestoreNotes(e.target.value)}
              placeholder="Misal: Dialokasikan ke posisi lain atau lanjut proses seleksi..."
            />
          </div>
        </div>
      </Modal>

      {/* Modal Edit Note Internal */}
      <Modal
        title={`Catatan Penolakan / Talent Pool: ${noteTarget?.full_name || ''}`}
        open={noteModalVisible}
        onCancel={() => setNoteModalVisible(false)}
        onOk={handleSaveNote}
        confirmLoading={savingNote}
        okText="Simpan Note"
        cancelText="Batal"
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 12.5 }}>
          Catatan ini bersifat internal HR (tidak tampil ke pelamar di Portal Kandidat).
        </Text>
        <TextArea
          rows={4}
          value={noteValue}
          onChange={(e) => setNoteValue(e.target.value)}
          placeholder="Contoh: Kandidat bagus namun ada pelamar lain yang lebih sesuai; simpan untuk posisi lain."
        />
      </Modal>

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
                setSelectedFormApplicant(selectedApplicant);
                setFormModalVisible(true);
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

      {/* Modal Form Pelamar Resmi */}
      <OfficialApplicationModal
        visible={formModalVisible}
        onClose={() => setFormModalVisible(false)}
        applicantId={selectedFormApplicant?.id}
        applicantName={selectedFormApplicant?.full_name}
      />
    </div>
  );
}
