import React, { useEffect, useState } from 'react';
import { Modal, Spin, Button, Typography, Tag, Divider, Row, Col, Alert, Space, message } from 'antd';
import {
  PrinterOutlined,
  CloseOutlined,
  CheckCircleOutlined,
  SafetyCertificateOutlined,
  DownloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { exportHtmlElementToPdf } from '@/utils/htmlToPdfExport';
import { pdfToDataUrls, isPdfPath } from '@/utils/pdfToImages';
import { jobService, getAssetUrl } from '@/request/jobService';

const { Title, Text, Paragraph } = Typography;

export default function OfficialApplicationModal({ visible, onClose, applicantId, applicantName }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState(null);
  const [applicantInfo, setApplicantInfo] = useState(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  // Hasil render berkas PDF menjadi gambar: { '/uploads/.../x.pdf': ['data:image/jpeg;...'] }
  const [pdfPages, setPdfPages] = useState({});
  const [pdfRendering, setPdfRendering] = useState(false);

  useEffect(() => {
    if (visible && applicantId) {
      loadFullForm(applicantId);
    } else {
      setFormData(null);
      setApplicantInfo(null);
      setPdfPages({});
    }
  }, [visible, applicantId]);

  // Render berkas PDF (struktur organisasi) menjadi gambar begitu form termuat,
  // agar saat tombol Print PDF ditekan semua halaman sudah siap sebagai <img>.
  useEffect(() => {
    const experiences = Array.isArray(formData?.work_experiences) ? formData.work_experiences : [];
    const expPdfPaths = experiences
      .flatMap((exp) => (Array.isArray(exp?.certificates) ? exp.certificates : []))
      .map((cert) => cert?.path)
      .filter((p) => isPdfPath(p));
    const hwPath = formData?.biodata?.handwritten_declaration_path;
    const pdfPaths = isPdfPath(hwPath) ? [...expPdfPaths, hwPath] : expPdfPaths;

    if (pdfPaths.length === 0) {
      setPdfPages({});
      return undefined;
    }

    let dibatalkan = false;
    setPdfRendering(true);

    Promise.all(
      pdfPaths.map((p) =>
        pdfToDataUrls(getAssetUrl(p))
          .then((pages) => ({ path: p, pages }))
          .catch((err) => {
            console.error('[OfficialApplicationModal] Gagal merender PDF:', p, err?.message);
            return { path: p, pages: [] };
          })
      )
    )
      .then((hasil) => {
        if (dibatalkan) return;
        setPdfPages(Object.fromEntries(hasil.map((x) => [x.path, x.pages])));
      })
      .finally(() => {
        if (!dibatalkan) setPdfRendering(false);
      });

    return () => {
      dibatalkan = true;
    };
  }, [formData]);

  const loadFullForm = async (id) => {
    setLoading(true);
    try {
      const res = await jobService.getApplicantFullForm(id);
      if (res?.success) {
        setApplicantInfo(res.applicant);
        setFormData(res.fullForm);
      }
    } catch (err) {
      console.error('Error fetching full form:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    const contentEl = document.getElementById('delmar-printable-official-form');
    if (!contentEl) {
      message.error('Dokumen formulir belum siap untuk diunduh.');
      return;
    }

    setGeneratingPdf(true);
    const hideLoading = message.loading('Sedang membuat file PDF Formulir (Smart Pagination)...', 0);

    try {
      const cleanName = (applicantName || applicantInfo?.full_name || 'Pelamar')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '_');
      const fileName = `Form_Pelamar_${cleanName}.pdf`;

      await exportHtmlElementToPdf(contentEl, fileName, {
        padding: '24px 32px',
        targetWidth: 794,
        footerText: docNumber,
      });

      message.success(`File PDF formulir berhasil diunduh: ${fileName}`);
    } catch (err) {
      console.error('Download PDF error:', err);
      message.error('Gagal mengunduh file PDF: ' + err.message);
    } finally {
      hideLoading();
      setGeneratingPdf(false);
    }
  };

  const bio = formData?.biodata || {};
  const famOrigin = formData?.family_origin || {};
  const famCore = formData?.family_core || {};
  const edu = formData?.education_history || {};
  const langs = formData?.languages || {};
  const skills = formData?.skills || {};
  const rawCourses = Array.isArray(formData?.courses) ? formData.courses : [];
  const courses = rawCourses.filter((crs) =>
    [crs?.title, crs?.institution, crs?.year, crs?.certificate].some(
      (v) => String(v || '').trim() !== ''
    )
  );
  const rawWorkExp = Array.isArray(formData?.work_experiences) ? formData.work_experiences : [];
  const workExp = rawWorkExp
    .filter((exp) =>
      [
        exp?.company_name,
        exp?.final_position,
        exp?.job_description,
        exp?.start_date,
        exp?.reason_leaving,
      ].some((v) => String(v || '').trim() !== '')
    )
    .sort((a, b) => {
      // Urutkan terbaru -> terlama berdasarkan tanggal selesai kerja.
      // Entri yang masih bekerja (tanpa end_date) selalu di paling atas.
      const aMasih = a?.still_working || !a?.end_date;
      const bMasih = b?.still_working || !b?.end_date;
      if (aMasih && !bMasih) return -1;
      if (!aMasih && bMasih) return 1;
      const aKey = String(a?.end_date || a?.start_date || '');
      const bKey = String(b?.end_date || b?.start_date || '');
      return bKey.localeCompare(aKey);
    });
  const siblings = (Array.isArray(famOrigin.siblings) ? famOrigin.siblings : []).filter((sib) =>
    [sib?.name, sib?.age, sib?.education, sib?.job, sib?.address].some(
      (v) => String(v || '').trim() !== ''
    )
  );
  const quest = formData?.questionnaire || {};
  const refs = Array.isArray(formData?.references) ? formData.references : [];
  const emergency = Array.isArray(formData?.emergency_contacts) ? formData.emergency_contacts : [];
  const socmed = formData?.social_media || {};
  const orgs = formData?.organizations || {};
  const orgExtras = Array.isArray(orgs.extras) ? orgs.extras : [];
  const tglSubmitForm = formData?.submitted_at
    ? dayjs(formData.submitted_at).format('DD MMMM YYYY')
    : dayjs().format('DD MMMM YYYY');
  // Nomor dokumen Form Biodata (REV statis — diupdate manual oleh tim IT)
  const docNumber = formData?.doc_number || `FORM/DMG.HRD/004 (REV.005) – ${tglSubmitForm}`;
  const formatWorkDate = (d) => {
    if (!d) return 'Sekarang';
    const parsed = dayjs(d);
    return parsed.isValid() ? parsed.format('DD-MMM-YYYY') : d;
  };

  return (
    <Modal
      title={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: 24 }}>
          <Space>
            <SafetyCertificateOutlined style={{ color: '#0284c7', fontSize: 20 }} />
            <span>Form Pelamar (Formulir Resmi)</span>
            {applicantName && <Tag color="blue">{applicantName}</Tag>}
          </Space>
          <Space className="no-print">
            <Button
              type="primary"
              icon={<PrinterOutlined />}
              loading={generatingPdf || pdfRendering}
              disabled={pdfRendering}
              onClick={handleDownloadPDF}
              style={{ background: '#0284c7', borderColor: '#0284c7', fontWeight: 700 }}
            >
              Print PDF
            </Button>
          </Space>
        </div>
      }
      open={visible}
      onCancel={onClose}
      width={1050}
      footer={[
        <Button key="close" onClick={onClose} className="no-print">
          Tutup
        </Button>,
        <Button
          key="print-pdf"
          type="primary"
          icon={<PrinterOutlined />}
          loading={generatingPdf}
          onClick={handleDownloadPDF}
          className="no-print"
          style={{ background: '#0284c7', borderColor: '#0284c7', fontWeight: 700 }}
        >
          Print PDF
        </Button>,
      ]}
      bodyStyle={{ maxHeight: '80vh', overflowY: 'auto', padding: '24px 32px' }}
    >
      <style>{`
        @page {
          size: A4 portrait;
          margin: 12mm 15mm;
        }
        @media print {
          body * { visibility: hidden !important; }
          .printable-official-form, .printable-official-form * { visibility: visible !important; }
          .printable-official-form {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            font-size: 11pt !important;
            background: #fff !important;
          }
          .no-print { display: none !important; }

          /* Mencegah tabel & baris terpotong di tengah halaman */
          tr, .form-table-official tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          thead {
            display: table-header-group !important;
          }
          tfoot {
            display: table-footer-group !important;
          }
          .section-header-box {
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
          .keep-together, [data-no-break="true"] {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
        .printable-official-form {
          font-family: 'Times New Roman', Times, serif !important;
          font-weight: 400;
          color: #0f172a;
          line-height: 1.45;
        }
        .printable-official-form * {
          font-family: 'Times New Roman', Times, serif !important;
          font-weight: 400;
        }
        .printable-official-form strong,
        .printable-official-form b {
          font-weight: 700;
        }
        .form-table-official {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 12px;
          font-size: 11pt;
          page-break-inside: auto;
        }
        .form-table-official tr {
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .form-table-official th, .form-table-official td {
          border: 1px solid #334155;
          padding: 5px 8px;
          vertical-align: top;
          font-size: 11pt;
        }
        .form-table-official.is-compact th,
        .form-table-official.is-compact td,
        .form-table-official th.cell-center,
        .form-table-official td.cell-center {
          text-align: center;
        }
        .form-table-official.is-compact th.cell-left,
        .form-table-official.is-compact td.cell-left,
        .form-table-official th.cell-left,
        .form-table-official td.cell-left {
          text-align: left;
        }
        .form-table-official th {
          background-color: #f8fafc;
          font-weight: bold;
          color: #0f172a;
        }
        .section-header-box {
          background: #0b2545;
          color: #ffffff;
          padding: 5px 10px;
          font-size: 11.5pt;
          font-weight: bold;
          margin: 14px 0 8px;
          border-radius: 2px;
          letter-spacing: 0.3px;
          page-break-after: avoid;
          break-after: avoid;
        }
        .keep-together, [data-no-break="true"] {
          page-break-inside: avoid;
          break-inside: avoid;
          display: flow-root;
          margin-bottom: 10px;
        }
        .keep-together > .section-header-box:first-child {
          margin-top: 0;
        }
        .keep-together > .form-table-official:last-child {
          margin-bottom: 0;
        }
      `}</style>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <Spin size="large" tip="Memuat berkas formulir lengkap..." />
        </div>
      ) : !formData ? (
        <Alert
          type="info"
          showIcon
          message="Form Pelamar Belum Diisi / Masih Dalam Proses"
          description={`Kandidat ${applicantName || ''} belum menyelesaikan pengisian Form Pelamar di Portal Rekrutmen. Anda dapat mengirimkan ulang undangan email portal ke kandidat.`}
        />
      ) : (
        <div id="delmar-printable-official-form" className="printable-official-form">
          {/* Header Lembar Formulir Resmi (Judul + Kode Registrasi + Pekerjaan + Tanggal di kiri, Foto 3x4 di kanan) */}
          <div style={{ borderBottom: '3px double #0b2545', paddingBottom: 12, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#0b2545', letterSpacing: 0.5 }}>
                DELTA MARINE GROUP
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: '#334155' }}>
                HRGA DEPARTMENT &bull; FORMULIR LAMARAN KERJA
              </p>
              <div style={{ fontSize: 11.5, color: '#334155', marginTop: 6 }}>
                <strong>Kode Registrasi:</strong> {applicantInfo?.application_code || 'DMG-REG'}
              </div>
              <div style={{ fontSize: 11.5, color: '#334155', marginTop: 12 }}>
                <div><strong>Pekerjaan yang dilamar:</strong> {applicantInfo?.job_title} ({applicantInfo?.department || '-'})</div>
                <div style={{ marginTop: 4 }}><strong>Tanggal:</strong> {tglSubmitForm}</div>
              </div>
            </div>
            <div style={{ flexShrink: 0, textAlign: 'center' }}>
              <div style={{ width: 86, height: 110, border: '1px solid #94a3b8', borderRadius: 4, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {applicantInfo?.photo_path ? (
                  <img src={getAssetUrl(applicantInfo.photo_path)} alt="Foto Pelamar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ fontSize: 10, color: '#94a3b8' }}>Foto</span>
                )}
              </div>
            </div>
          </div>

          {/* 1. Biodata Pelamar */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box">1. BIODATA PELAMAR</div>
            <table className="form-table-official">
            <tbody>
              <tr>
                <td style={{ width: '20%', fontWeight: 600 }}>Nama Lengkap</td>
                <td style={{ width: '30%' }}>{applicantInfo?.full_name}</td>
                <td style={{ width: '20%', fontWeight: 600 }}>Nama Panggilan</td>
                <td style={{ width: '30%' }}>{bio.nickname || '-'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>No. KTP (NIK)</td>
                <td>{applicantInfo?.nik || bio.nik || '-'}</td>
                <td style={{ fontWeight: 600 }}>No. NPWP</td>
                <td>{bio.npwp || '-'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>Alamat KTP</td>
                <td colSpan={3}>{bio.address_ktp || '-'} {bio.postal_code_ktp ? `(Kode Pos: ${bio.postal_code_ktp})` : ''}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>Alamat Domisili</td>
                <td colSpan={3}>{bio.address_domicile || '-'} {bio.postal_code_domicile ? `(Kode Pos: ${bio.postal_code_domicile})` : ''}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>No. HP / WhatsApp</td>
                <td>{applicantInfo?.phone || bio.phone}</td>
                <td style={{ fontWeight: 600 }}>No. Telp Rumah</td>
                <td>{bio.phone_home || '-'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>Email</td>
                <td>{applicantInfo?.email || bio.email}</td>
                <td style={{ fontWeight: 600 }}>Tempat, Tgl Lahir / Usia</td>
                <td>{bio.birth_place || applicantInfo?.city || '-'}, {bio.birth_date ? String(bio.birth_date).substring(0, 10) : '-'} ({bio.age || '-'} Thn)</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>Jenis Kelamin</td>
                <td>{bio.gender === 'L' ? 'Laki-laki' : bio.gender === 'P' ? 'Perempuan' : '-'}</td>
                <td style={{ fontWeight: 600 }}>Tinggi / Berat Badan</td>
                <td>{bio.height_cm ? `${bio.height_cm} cm` : '-'} / {bio.weight_kg ? `${bio.weight_kg} kg` : '-'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>Agama</td>
                <td>{bio.religion || '-'}</td>
                <td style={{ fontWeight: 600 }}>Kewarganegaraan</td>
                <td>{bio.nationality || 'Indonesia (WNI)'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>Pendidikan Terakhir</td>
                <td>{bio.last_education || applicantInfo?.education} (Lulus {bio.grad_year || '-'})</td>
                <td style={{ fontWeight: 600 }}>Status Pernikahan</td>
                <td>{bio.marital_status || 'Belum Menikah'}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>SIM Dimiliki</td>
                <td colSpan={3}>{bio.driving_license || '-'}</td>
              </tr>
            </tbody>
            </table>
          </div>

          {/* 2. Keterangan Mengenai Keluarga (Keluarga Asal) */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box">2. DATA KELUARGA ASAL (ORANG TUA &amp; SAUDARA KANDUNG)</div>
            <table className="form-table-official is-compact">
            <thead>
              <tr>
                <th>Hubungan</th>
                <th>Nama Lengkap</th>
                <th>Usia</th>
                <th>Pendidikan</th>
                <th>Pekerjaan / Jabatan</th>
                <th>Alamat</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Ayah Kandung</strong></td>
                <td>{famOrigin.father?.name || '-'}</td>
                <td>{famOrigin.father?.age || '-'}</td>
                <td>{famOrigin.father?.education || '-'}</td>
                <td>{famOrigin.father?.job || '-'}</td>
                <td>{famOrigin.father?.address || '-'}</td>
              </tr>
              <tr>
                <td><strong>Ibu Kandung</strong></td>
                <td>{famOrigin.mother?.name || '-'}</td>
                <td>{famOrigin.mother?.age || '-'}</td>
                <td>{famOrigin.mother?.education || '-'}</td>
                <td>{famOrigin.mother?.job || '-'}</td>
                <td>{famOrigin.mother?.address || '-'}</td>
              </tr>
              {siblings.map((sib, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 600 }}>Saudara #{i + 1} ({sib.gender})</td>
                  <td>{sib.name || '-'}</td>
                  <td>{sib.age || '-'}</td>
                  <td>{sib.education || '-'}</td>
                  <td>{sib.job || '-'}</td>
                  <td>{sib.address || '-'}</td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>

          {/* 3. Data Keluarga Inti */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box">3. DATA KELUARGA INTI (PASANGAN &amp; ANAK)</div>
            <table className="form-table-official is-compact">
            <thead>
              <tr>
                <th>Hubungan</th>
                <th>Nama Lengkap</th>
                <th>Usia</th>
                <th>Pendidikan</th>
                <th>Pekerjaan / Perusahaan</th>
                <th>Alamat</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Suami / Istri</strong></td>
                <td>{famCore.spouse?.name || '-'}</td>
                <td>{famCore.spouse?.age || '-'}</td>
                <td>{famCore.spouse?.education || '-'}</td>
                <td>{famCore.spouse?.job || '-'}</td>
                <td>{famCore.spouse?.address || '-'}</td>
              </tr>
              {Array.isArray(famCore.children) && famCore.children.map((ch, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 600 }}>Anak #{i + 1} ({ch.gender})</td>
                  <td>{ch.name || '-'}</td>
                  <td>{ch.birth_age || '-'}</td>
                  <td>{ch.education || '-'}</td>
                  <td colSpan={2} className="cell-left">{ch.notes || '-'}</td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>

          {/* 4. Tempat Tinggal */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box">4. STATUS TEMPAT TINGGAL</div>
            <table className="form-table-official">
              <tbody>
                <tr>
                  <td style={{ width: '25%', fontWeight: 600 }}>Status Kepemilikan</td>
                  <td style={{ width: '75%' }}>{bio.residence_status || '-'} {bio.residence_notes ? `(${bio.residence_notes})` : ''}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 5. Riwayat Pendidikan Formal */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box">5. RIWAYAT PENDIDIKAN FORMAL</div>
            <table className="form-table-official is-compact">
            <thead>
              <tr>
                <th>Tingkat</th>
                <th>Nama Sekolah / Universitas</th>
                <th>Kota</th>
                <th>Tahun</th>
                <th>Jurusan</th>
                <th>IPK / Nilai</th>
              </tr>
            </thead>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>SD</td><td>{edu.sd?.school || '-'}</td><td>{edu.sd?.city || '-'}</td><td>{edu.sd?.years || '-'}</td><td>{edu.sd?.major || 'Umum'}</td><td>{edu.sd?.gpa || '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>SMP</td><td>{edu.smp?.school || '-'}</td><td>{edu.smp?.city || '-'}</td><td>{edu.smp?.years || '-'}</td><td>{edu.smp?.major || 'Umum'}</td><td>{edu.smp?.gpa || '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>SMA/SMK</td><td>{edu.sma?.school || '-'}</td><td>{edu.sma?.city || '-'}</td><td>{edu.sma?.years || '-'}</td><td>{edu.sma?.major || '-'}</td><td>{edu.sma?.gpa || '-'}</td></tr>
              {edu.d3?.school && <tr><td style={{ fontWeight: 600 }}>D3</td><td>{edu.d3.school}</td><td>{edu.d3.city}</td><td>{edu.d3.years}</td><td>{edu.d3.major}</td><td>{edu.d3.gpa}</td></tr>}
              {edu.s1?.school && <tr><td style={{ fontWeight: 600 }}>S1/D4</td><td>{edu.s1.school}</td><td>{edu.s1.city}</td><td>{edu.s1.years}</td><td>{edu.s1.major}</td><td>{edu.s1.gpa}</td></tr>}
              {edu.s2?.school && <tr><td style={{ fontWeight: 600 }}>S2/S3</td><td>{edu.s2.school}</td><td>{edu.s2.city}</td><td>{edu.s2.years}</td><td>{edu.s2.major}</td><td>{edu.s2.gpa}</td></tr>}
              </tbody>
            </table>
          </div>

          {/* 6. Bahasa & 7. Keterampilan */}
          <div className="keep-together" data-no-break="true">
            <Row gutter={16}>
              <Col span={12}>
                <div className="section-header-box">6. BAHASA YANG DIKUASAI</div>
                <table className="form-table-official is-compact">
                  <thead>
                    <tr><th>Bahasa</th><th>Membaca</th><th>Menulis</th><th>Bicara</th></tr>
                  </thead>
                  <tbody>
                    <tr><td style={{ fontWeight: 600 }}>Indonesia</td><td>{langs.indonesia?.read || 'Baik'}</td><td>{langs.indonesia?.write || 'Baik'}</td><td>{langs.indonesia?.speak || 'Baik'}</td></tr>
                    <tr><td style={{ fontWeight: 600 }}>Inggris</td><td>{langs.english?.read || '-'}</td><td>{langs.english?.write || '-'}</td><td>{langs.english?.speak || '-'}</td></tr>
                    {(langs.other?.read || langs.other?.write || langs.other?.speak) && (
                      <tr><td style={{ fontWeight: 600 }}>Mandarin / Lainnya</td><td>{langs.other.read || '-'}</td><td>{langs.other.write || '-'}</td><td>{langs.other.speak || '-'}</td></tr>
                    )}
                    {Array.isArray(langs.extras) && langs.extras.filter((ex) => String(ex?.name || '').trim() !== '').map((ex, i) => (
                      <tr key={i}><td style={{ fontWeight: 600 }}>{ex.name}</td><td>{ex.read || '-'}</td><td>{ex.write || '-'}</td><td>{ex.speak || '-'}</td></tr>
                    ))}
                  </tbody>
                </table>
              </Col>
              <Col span={12}>
                <div className="section-header-box">7. KETERAMPILAN KERJA</div>
                <table className="form-table-official">
                  <tbody>
                    <tr><td style={{ fontWeight: 600 }}>Komputer / Software</td><td>{skills.computer || '-'}</td></tr>
                    <tr><td style={{ fontWeight: 600 }}>Mesin / Alat Kerja</td><td>{skills.tools || '-'}</td></tr>
                    <tr><td style={{ fontWeight: 600 }}>Keahlian Lainnya</td><td>{skills.other || '-'}</td></tr>
                  </tbody>
                </table>
              </Col>
            </Row>
          </div>

          {/* 8. Aktivitas Ekstrakurikuler & Sosial */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box">8. AKTIVITAS EKSTRAKURIKULER &amp; AKTIVITAS SOSIAL</div>
            <table className="form-table-official is-compact">
            <thead>
              <tr><th>Tingkat / Periode</th><th>Nama Organisasi / Aktivitas</th><th>Posisi</th><th>Keterangan</th></tr>
            </thead>
            <tbody>
              <tr><td style={{ fontWeight: 600 }}>Semasa Sekolah</td><td>{orgs.school?.name || '-'}</td><td>{orgs.school?.position || '-'}</td><td className="cell-left">{orgs.school?.desc || '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Semasa Kuliah</td><td>{orgs.college?.name || '-'}</td><td>{orgs.college?.position || '-'}</td><td className="cell-left">{orgs.college?.desc || '-'}</td></tr>
              <tr><td style={{ fontWeight: 600 }}>Setelah Lulus</td><td>{orgs.after?.name || '-'}</td><td>{orgs.after?.position || '-'}</td><td className="cell-left">{orgs.after?.desc || '-'}</td></tr>
              {orgExtras.map((ex, i) => (
                <tr key={i}><td style={{ fontWeight: 600 }}>{ex.period || '-'}</td><td>{ex.name || '-'}</td><td>{ex.position || '-'}</td><td className="cell-left">-</td></tr>
              ))}
            </tbody>
            </table>
          </div>

          {/* 9. Kursus & Pelatihan */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box">9. KURSUS / PELATIHAN / SERTIFIKASI</div>
            <table className="form-table-official is-compact">
            <thead>
              <tr><th className="cell-left">Topik Pelatihan</th><th>Lembaga</th><th>Tahun</th><th>Sertifikasi</th></tr>
            </thead>
            <tbody>
              {courses.length === 0 ? (
                <tr><td colSpan={4} style={{ textAlign: 'center', color: '#8c8c8c' }}>Tidak pernah mengikuti kursus/sertifikasi</td></tr>
              ) : (
                courses.map((crs, i) => (
                  <tr key={i}>
                    <td className="cell-left">{crs.title}</td>
                    <td>{crs.institution}</td>
                    <td>{crs.year}</td>
                    <td>{crs.certificate}</td>
                  </tr>
                ))
              )}
            </tbody>
            </table>
          </div>

          {/* 10. Riwayat Pekerjaan */}
          {workExp.length === 0 ? (
            <div className="keep-together" data-no-break="true">
              <div className="section-header-box">10. RIWAYAT PENGALAMAN KERJA / MAGANG</div>
              <div style={{ padding: '8px 12px', border: '1px solid #d9d9d9', color: '#8c8c8c', marginBottom: 16 }}>
                Tidak memiliki pengalaman kerja
              </div>
            </div>
          ) : (
            workExp.map((exp, i) => (
              <div key={i} className="keep-together" data-no-break="true" style={{ marginBottom: 12 }}>
                {i === 0 && <div className="section-header-box">10. RIWAYAT PENGALAMAN KERJA / MAGANG</div>}
                <div style={{ border: '1px solid #d9d9d9', padding: '10px 14px', borderRadius: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#0f172a', marginBottom: 6 }}>
                  <span><strong>{i + 1}. {exp.company_name}</strong> ({exp.city || '-'})</span>
                  <span>{formatWorkDate(exp.start_date)} s/d {formatWorkDate(exp.end_date)}</span>
                </div>
                <table className="form-table-official" style={{ marginBottom: 4 }}>
                  <tbody>
                    <tr>
                      <td style={{ width: '20%', fontWeight: 600 }}>Jabatan Terakhir</td>
                      <td style={{ width: '30%' }}>{exp.final_position}</td>
                      <td style={{ width: '20%', fontWeight: 600 }}>Status Pekerjaan</td>
                      <td style={{ width: '30%' }}>{exp.employment_status || 'Kerja'}</td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 600 }}>Bidang Usaha</td>
                      <td>{exp.business_field || '-'}</td>
                      <td style={{ fontWeight: 600 }}>Gaji Terakhir</td>
                      <td>Rp {Number(exp.salary_final || 0).toLocaleString('id-ID')}</td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 600 }}>Atasan Langsung</td>
                      <td>{exp.supervisor_name} ({exp.supervisor_title})</td>
                      <td style={{ fontWeight: 600 }}>Bawahan</td>
                      <td>{exp.subordinates_count || 0} orang</td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 600 }}>Deskripsi Kerja</td>
                      <td colSpan={3}>{exp.job_description}</td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 600 }}>Alasan Keluar</td>
                      <td colSpan={3} style={{ color: '#0f172a' }}>{exp.reason_leaving}</td>
                    </tr>
                    {Array.isArray(exp.certificates) && exp.certificates.length > 0 && (
                      <tr>
                        <td style={{ fontWeight: 600, verticalAlign: 'top' }}>Struktur Organisasi</td>
                        <td colSpan={3}>
                          {exp.certificates.map((cert, ci) => (
                            <div key={ci} style={{ marginBottom: 2 }}>
                              {cert.name || 'Struktur Organisasi'}
                              {!cert.path && (
                                <span style={{ color: '#94a3b8' }}> (belum ada berkas)</span>
                              )}
                            </div>
                          ))}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Gambar Struktur Organisasi — di luar tabel agar selebar halaman.
                    >>> UKURAN GAMBAR DIATUR DI SINI <<<
                    maxHeight: tinggi maksimal gambar (px)
                    maxWidth : lebar maksimal gambar (px); konten PDF = 730px

                    Berkas PDF dirender lebih dulu menjadi gambar (pdfToDataUrls),
                    sehingga di sini selalu berupa <img> dan tercetak sama seperti JPG/PNG.
                */}
                {Array.isArray(exp.certificates) && exp.certificates.some((c) => c.path) && (
                  <div style={{ marginTop: 10, marginBottom: 4 }}>
                    {exp.certificates.map((cert, ci) => {
                      if (!cert.path) return null;
                      const fileUrl = getAssetUrl(cert.path);
                      const berkasPdf = isPdfPath(cert.path);
                      const halamanPdf = pdfPages[cert.path] || [];

                      const handleOrgImgLoad = (e) => {
                        const img = e.currentTarget;
                        if (!img || !img.naturalWidth) return;
                        const isPortrait = img.naturalHeight / img.naturalWidth >= 1.0;
                        img.style.width = isPortrait ? 'auto' : '100%';
                        img.style.maxWidth = isPortrait ? '320px' : '700px';
                        img.style.maxHeight = isPortrait ? '380px' : '480px';
                      };

                      return (
                        <div
                          key={ci}
                          data-no-break="true"
                          style={{ marginBottom: ci < exp.certificates.length - 1 ? 14 : 0, pageBreakInside: 'avoid', breakInside: 'avoid' }}
                        >
                          {berkasPdf ? (
                            halamanPdf.length > 0 ? (
                              halamanPdf.map((src, pi) => (
                                <div key={pi} style={{ marginBottom: pi < halamanPdf.length - 1 ? 10 : 0 }}>
                                  <div style={{ border: '1px solid #cbd5e1', borderRadius: 3, padding: 8, background: '#ffffff', textAlign: 'center' }}>
                                    <img
                                      src={src}
                                      alt={`${cert.name || 'Struktur Organisasi'} halaman ${pi + 1}`}
                                      onLoad={handleOrgImgLoad}
                                      style={{
                                        display: 'block',
                                        margin: '0 auto',
                                        width: '100%',
                                        maxWidth: 700,
                                        maxHeight: 480,
                                        height: 'auto',
                                        objectFit: 'contain',
                                      }}
                                    />
                                  </div>
                                  {/* Label halaman hanya untuk dokumen lebih dari 1 halaman */}
                                  {halamanPdf.length > 1 && (
                                    <div style={{ fontSize: 8, color: '#94a3b8', marginTop: 3, textAlign: 'center' }}>
                                      Halaman {pi + 1} dari {halamanPdf.length}
                                    </div>
                                  )}
                                </div>
                              ))
                            ) : (
                              <div style={{ border: '1px dashed #cbd5e1', borderRadius: 3, padding: 12, textAlign: 'center', color: '#94a3b8', fontSize: 10.5 }}>
                                {pdfRendering ? 'Memproses dokumen PDF…' : 'Dokumen PDF tidak dapat ditampilkan'}
                              </div>
                            )
                          ) : (
                            <div style={{ border: '1px solid #cbd5e1', borderRadius: 3, padding: 8, background: '#ffffff', textAlign: 'center' }}>
                              <img
                                src={fileUrl}
                                alt={cert.name || 'Struktur Organisasi'}
                                data-remote-image="true"
                                onLoad={handleOrgImgLoad}
                                style={{
                                  display: 'block',
                                  margin: '0 auto',
                                  width: '100%',
                                  maxWidth: 700,
                                  maxHeight: 480,
                                  height: 'auto',
                                  objectFit: 'contain',
                                }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                </div>
              </div>
            ))
          )}

          {/* 11. Kuesioner & Info Tambahan */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box">11. KUESIONER LAIN-LAIN &amp; INFORMASI TAMBAHAN</div>
            <table className="form-table-official">
              <tbody>
                <tr><td style={{ width: '70%', fontWeight: 600 }}>Pernah diskors / diberhentikan dari pekerjaan sebelumnya?</td><td>{quest.q1_suspended || 'Tidak'}{quest.q1_suspended_notes ? ` (${quest.q1_suspended_notes})` : ''}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Memiliki usaha sampingan di luar pekerjaan?</td><td>{quest.q2_side_business || 'Tidak'}{quest.q2_side_business_notes ? ` (${quest.q2_side_business_notes})` : ''}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Sedang dalam proses seleksi di tempat lain?</td><td>{quest.q3_other_applications || 'Tidak'}{quest.q3_other_applications_notes ? ` (${quest.q3_other_applications_notes})` : ''}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Apakah Anda suka membaca buku?</td><td>{quest.q15_read_books || '-'}{quest.q15_read_books === 'Ya' && quest.q15_book_genres ? ` (Genre: ${quest.q15_book_genres})` : ''}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Pernah berurusan dengan kepolisian / tindak pidana?</td><td>{quest.q6_police_record || 'Tidak'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Pernah menyalahgunakan narkoba / zat adiktif?</td><td>{quest.q7_substance_abuse || 'Tidak'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Kondisi kesehatan saat ini</td><td>{quest.q9_fit_to_work || 'Prima'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Riwayat penyakit kronis?</td><td>{quest.q11_chronic_illness || 'Tidak'}{Array.isArray(quest.q11_chronic_list) && quest.q11_chronic_list.length > 0 ? ` (${quest.q11_chronic_list.join(', ')})` : ''} {quest.q11_chronic_other || ''} {quest.q11_chronic_notes || ''}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Rawat inap (opname) dalam 2 tahun terakhir?</td><td>{quest.q12_hospitalization || 'Tidak'}{quest.q12_hospitalization_notes ? ` (${quest.q12_hospitalization_notes})` : ''}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Kecelakaan kerja / lalu lintas dalam 5 tahun terakhir?</td><td>{quest.q13_accident || 'Tidak'}{quest.q13_accident_notes ? ` (${quest.q13_accident_notes})` : ''}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Sumber info lowongan</td><td>{quest.q14_source_info || quest.q11_source_info || '-'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Kapan dapat mulai aktif bekerja?</td><td>{quest.available_date || '-'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Ekspektasi Gaji Bersih Minimum</td><td>Rp {Number(quest.expected_salary_min || 0).toLocaleString('id-ID')} / bulan</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Kesediaan Penempatan</td><td>{quest.willing_relocate || '-'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Motivasi Bergabung di Delmar Group</td><td>{quest.motivation_joining || '-'}</td></tr>
              </tbody>
            </table>
          </div>

          {/* 14, 15. Referensi & Kontak Darurat */}
          <div className="keep-together" data-no-break="true" style={{ marginBottom: 18 }}>
            <Row gutter={16}>
              <Col span={12}>
                <div className="section-header-box">12. REFERENSI PROFESIONAL ({refs.length} ORANG)</div>
                <table className="form-table-official is-compact">
                  <thead><tr><th>Nama</th><th>Perusahaan & Jabatan</th><th>No. Telp</th></tr></thead>
                  <tbody>
                    {refs.length === 0 && <tr><td colSpan={3}>-</td></tr>}
                    {refs.map((r, i) => (
                      <tr key={i}>
                        <td>{r.name} ({r.relationship})</td>
                        <td>{r.company_title}</td>
                        <td>{r.phone}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Col>
              <Col span={12}>
                <div className="section-header-box">13. KONTAK DARURAT ({emergency.length} ORANG)</div>
                <table className="form-table-official is-compact">
                  <thead><tr><th>Nama</th><th>Hubungan</th><th>No. Telp</th></tr></thead>
                  <tbody>
                    {emergency.length === 0 && <tr><td colSpan={3}>-</td></tr>}
                    {emergency.map((em, i) => (
                      <tr key={i}>
                        <td>{em.name}</td>
                        <td>{em.relation}</td>
                        <td>{em.phone}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Col>
            </Row>
          </div>

          {/* 14. Media Sosial */}
          <div className="keep-together" data-no-break="true" style={{ marginBottom: 18 }}>
            <div className="section-header-box">14. MEDIA SOSIAL &amp; TIDAK DIKUNCI (PRIVAT)</div>
            <table className="form-table-official">
              <tbody>
                <tr><td style={{ width: '25%', fontWeight: 600 }}>LinkedIn</td><td>{socmed.linkedin || '-'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Instagram</td><td>{socmed.instagram || '-'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Facebook</td><td>{socmed.facebook || '-'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Akun Lainnya</td><td>{socmed.other || '-'}</td></tr>
              </tbody>
            </table>
          </div>

          {/* 17. Informasi Lain Tentang Diri (Evaluasi Diri) */}
          <div className="keep-together" data-no-break="true" style={{ marginBottom: 18 }}>
            <div className="section-header-box">15. INFORMASI LAIN TENTANG DIRI (PRESTASI, KELEBIHAN, KEKURANGAN)</div>
            <table className="form-table-official">
              <tbody>
                <tr><td style={{ width: '25%', fontWeight: 600 }}>Prestasi Terbaik</td><td>{quest.self_achievements || '-'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Kelebihan Diri</td><td>{quest.self_strengths || '-'}</td></tr>
                <tr><td style={{ fontWeight: 600 }}>Kekurangan Diri</td><td>{quest.self_weaknesses || '-'}</td></tr>
              </tbody>
            </table>
          </div>

          {/* 18. Pernyataan & Tanda Tangan */}
          <div className="keep-together" data-no-break="true">
            <div className="section-header-box" style={{ background: '#0b2545' }}>
              16. PERNYATAAN KEBENARAN DATA &amp; TANDA TANGAN RESMI
            </div>
            <div style={{ border: '1px solid #334155', padding: '16px 20px', background: '#ffffff', borderRadius: 4, marginBottom: 16 }}>
              <p style={{ fontSize: '11pt', lineHeight: 1.5, color: '#0f172a', margin: 0, textAlign: 'justify', fontFamily: "'Times New Roman', Times, serif" }}>
                "Saya menyatakan dengan sesungguhnya bahwa seluruh data, keterangan, dan berkas yang saya berikan dalam Form Pelamar ini adalah benar dan lengkap. Saya juga menyatakan bahwa saya <strong>tidak pernah dan tidak sedang terlibat dalam aktivitas perjudian online (judi online/slot), penyalahgunaan narkotika/obat terlarang, minuman keras, maupun tindak pidana</strong>. Apabila di kemudian hari terbukti keterangan ini palsu atau ada hal penting yang sengaja disembunyikan, saya bersedia menerima pembatalan proses seleksi atau <strong>Pemutusan Hubungan Kerja (PHK) seketika tanpa kompensasi/pesangon</strong> serta diproses sesuai hukum yang berlaku di Republik Indonesia."
              </p>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 16, paddingTop: 14, borderTop: '1px dashed #cbd5e1', fontFamily: "'Times New Roman', Times, serif" }}>
                {/* Sisi Kiri: Electronic Validation Info */}
                <div style={{ maxWidth: 360 }}>
                  <div style={{ display: 'inline-block', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 4, padding: '5px 12px', color: '#166534', fontSize: '10.5pt', fontWeight: 'bold', marginBottom: 8 }}>
                    <span style={{ display: 'inline-block', width: 14, height: 14, lineHeight: '13px', textAlign: 'center', borderRadius: '50%', border: '1.2px solid #16a34a', color: '#16a34a', fontSize: 9, fontWeight: 700, marginRight: 6, verticalAlign: 'middle' }}>&#10003;</span>
                    <span style={{ color: '#166534', verticalAlign: 'middle' }}>Tervalidasi &amp; Ditandatangani Secara Elektronik</span>
                  </div>
                  <div style={{ fontSize: '10pt', color: '#475569', lineHeight: 1.45 }}>
                    <div>Terverifikasi di Server Rekrutmen Delta Marine Group.</div>
                    <div>Kode: <strong>{applicantInfo?.application_code || 'DMG-REG'}</strong> &bull; NIK: <strong>{applicantInfo?.nik || '-'}</strong></div>
                    <div>Waktu Submit: <strong>{formData?.submitted_at ? dayjs(formData.submitted_at).format('DD/MM/YYYY HH:mm [WIB]') : dayjs().format('DD/MM/YYYY [WIB]')}</strong></div>
                  </div>
                </div>

                {/* Sisi Kanan: Area Tanda Tangan Resmi Lengkap */}
                <div style={{ textAlign: 'center', minWidth: 240, fontFamily: "'Times New Roman', Times, serif" }}>
                  <div style={{ fontSize: '11pt', color: '#0f172a', marginBottom: 2 }}>
                    {bio.sign_city || applicantInfo?.city || 'Jakarta'}, {bio.sign_date ? dayjs(bio.sign_date).format('DD MMMM YYYY') : dayjs().format('DD MMMM YYYY')}
                  </div>
                  <div style={{ fontSize: '11pt', color: '#475569' }}>
                    Yang membuat pernyataan,
                  </div>

                  {/* Ruang Tanda Tangan Fisik / Digital */}
                  <div style={{ height: 65, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '4px 0' }}>
                    {formData?.declaration_signature ? (
                      <img
                        src={formData.declaration_signature}
                        alt="Tanda Tangan Pelamar"
                        style={{ maxHeight: 60, maxWidth: 180, objectFit: 'contain' }}
                      />
                    ) : (
                      <div style={{ border: '1px dashed #94a3b8', borderRadius: 4, padding: '6px 12px', background: '#f8fafc', width: '100%' }}>
                        <div style={{ fontSize: 9.5, color: '#0284c7', fontWeight: 'bold', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                          Digitally Signed & Verified
                        </div>
                        <div style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0f172a', margin: '2px 0' }}>
                          {bio.sign_name || applicantInfo?.full_name}
                        </div>
                        <div style={{ fontSize: 9, color: '#64748b' }}>
                          Delta Marine Talent Acquisition
                        </div>
                      </div>
                    )}
                  </div>

                  <div style={{ fontWeight: 'bold', fontSize: '12pt', color: '#0f172a', textDecoration: 'underline' }}>
                    ( {bio.sign_name || applicantInfo?.full_name} )
                  </div>
                  <div style={{ fontSize: '10pt', color: '#64748b', marginTop: 2 }}>
                    Nama Terang & Tanda Tangan Pelamar
                  </div>
                </div>
              </div>
            </div>
          </div>

          {bio.handwritten_declaration_path && (
            <div className="keep-together" data-no-break="true" style={{ marginTop: 14 }}>
              <div className="section-header-box" style={{ background: '#0b2545' }}>
                LAMPIRAN: SURAT PERNYATAAN TULISAN TANGAN PELAMAR
              </div>
              <div style={{ border: '1px solid #cbd5e1', borderRadius: 4, padding: 10, background: '#ffffff', textAlign: 'center' }}>
                {isPdfPath(bio.handwritten_declaration_path) ? (
                  Array.isArray(pdfPages[bio.handwritten_declaration_path]) && pdfPages[bio.handwritten_declaration_path].length > 0 ? (
                    pdfPages[bio.handwritten_declaration_path].map((dataUrl, pi) => (
                      <div key={pi} style={{ marginBottom: pi < pdfPages[bio.handwritten_declaration_path].length - 1 ? 8 : 0 }}>
                        <img
                          src={dataUrl}
                          alt={`Pernyataan Tulisan Tangan Hal ${pi + 1}`}
                          style={{ display: 'block', margin: '0 auto', width: '100%', maxWidth: 700, maxHeight: 540, height: 'auto', objectFit: 'contain' }}
                        />
                      </div>
                    ))
                  ) : (
                    <div style={{ padding: 12, color: '#94a3b8', fontSize: 10.5 }}>
                      {pdfRendering ? 'Memproses dokumen PDF…' : 'Dokumen PDF tidak dapat ditampilkan'}
                    </div>
                  )
                ) : (
                  <img
                    src={getAssetUrl(bio.handwritten_declaration_path)}
                    alt="Pernyataan Tulisan Tangan Pelamar"
                    data-remote-image="true"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (!img || !img.naturalWidth) return;
                      const maxW = 680;
                      const maxH = 540;
                      const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
                      img.style.width = `${Math.round(img.naturalWidth * scale)}px`;
                      img.style.height = `${Math.round(img.naturalHeight * scale)}px`;
                    }}
                    style={{ display: 'block', margin: '0 auto', width: 'auto', height: 'auto', maxWidth: '100%', maxHeight: 540 }}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

