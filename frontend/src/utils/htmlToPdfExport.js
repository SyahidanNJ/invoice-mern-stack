import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Mencari titik potong baris piksel putih/kosong terdekat
 * agar tidak memotong baris teks atau garis pembatas tabel di tengah.
 */
function findCleanPageBreakY(ctx, width, targetY, minSearchY) {
  try {
    const searchHeight = Math.max(1, Math.floor(targetY - minSearchY));
    const startY = Math.floor(minSearchY);
    const imgData = ctx.getImageData(0, startY, width, searchHeight);
    const data = imgData.data;

    // Scan dari bawah (targetY) ke atas (minSearchY)
    for (let relY = searchHeight - 1; relY >= 0; relY--) {
      let isBlankRow = true;
      const rowOffset = relY * width * 4;

      // Sample piksel di area isi konten (hindari tepi luar)
      const startX = Math.floor(width * 0.05);
      const endX = Math.floor(width * 0.95);

      for (let x = startX; x < endX; x += 6) {
        const i = rowOffset + x * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];

        // Jika piksel bukan putih bersih (ada goresan teks / border / background)
        if (a > 40 && (r < 240 || g < 240 || b < 240)) {
          isBlankRow = false;
          break;
        }
      }

      if (isBlankRow) {
        return startY + relY;
      }
    }
  } catch (err) {
    console.warn('[htmlToPdfExport] findCleanPageBreakY warning:', err);
  }
  return targetY;
}

/**
 * Mengonversi elemen HTML DOM ke file PDF standar A4 dengan:
 * 1. Font formal Times New Roman secara seragam.
 * 2. Pemotongan cerdas (Smart Pagination) berbasis batas elemen DOM (tabel, baris tr, kotak tanda tangan) & scan piksel.
 * 3. Jika dokumen surat (seperti Offering Letter) hampir muat 1 halaman, otomatis fit 1 halaman penuh (zero orphan signature).
 * 4. Langsung download file PDF ke perangkat.
 */
export async function exportHtmlElementToPdf(element, fileName, options = {}) {
  if (!element) {
    throw new Error('Elemen dokumen tidak ditemukan.');
  }

  const {
    padding = '24px 36px',
    targetWidth = 794, // Standar lebar A4 pada 96 DPI
    footerText = '',   // Teks footer (nomor dokumen) di pojok kiri bawah tiap halaman
  } = options;

  // 1. Buat kloning elemen di luar layar
  const clone = element.cloneNode(true);
  clone.style.maxHeight = 'none';
  clone.style.overflow = 'visible';
  clone.style.width = `${targetWidth}px`;
  clone.style.position = 'absolute';
  clone.style.top = '-99999px';
  clone.style.left = '-99999px';
  clone.style.background = '#ffffff';
  clone.style.padding = padding;
  clone.style.boxSizing = 'border-box';
  clone.style.border = 'none';
  clone.style.boxShadow = 'none';
  clone.style.borderRadius = '0';
  clone.style.fontFamily = "'Times New Roman', Times, serif";

  // Suntikkan style formal Times New Roman ke seluruh turunan elemen kloning
  const styleEl = document.createElement('style');
  styleEl.innerHTML = `
    * {
      font-family: 'Times New Roman', Times, serif !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
  `;
  clone.appendChild(styleEl);
  document.body.appendChild(clone);

  try {
    // 2. Ubah gambar remote menjadi data-URL agar html2canvas bisa membacanya
    // tanpa bergantung pada header CORS. Kalau gagal, gambar dibiarkan apa adanya
    // (html2canvas akan menggambarnya bila origin sama / tertangkap cache).
    const remoteImages = Array.from(clone.querySelectorAll('img[src]'));
    if (remoteImages.length > 0) {
      await Promise.all(
        remoteImages.map(async (img) => {
          const src = img.getAttribute('src') || '';
          if (!src || src.startsWith('data:') || src.startsWith('blob:')) return;
          try {
            const res = await fetch(src, { credentials: 'include' });
            if (!res.ok) return;
            const blob = await res.blob();
            const dataUrl = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(blob);
            });
            if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
              img.setAttribute('src', dataUrl);
            }
          } catch (_) {
            // biarkan src asli; jangan gagalkan seluruh proses PDF
          }
        })
      );
    }

    // 3. Tunggu semua gambar selesai dimuat sebelum render.
    // html2canvas akan menghasilkan kotak kosong jika <img> belum selesai dimuat.
    const images = Array.from(clone.querySelectorAll('img'));
    if (images.length > 0) {
      await Promise.all(
        images.map(
          (img) =>
            new Promise((resolve) => {
              if (img.complete && img.naturalWidth > 0) return resolve();
              const done = () => resolve();
              img.addEventListener('load', done, { once: true });
              img.addEventListener('error', done, { once: true });
              // jangan menggantung kalau berkas hilang / lambat
              setTimeout(done, 5000);
            })
        )
      );
    }

    // 4. Kumpulkan koordinat batas elemen-elemen yang tidak boleh terpotong (tr, thead, header, signature)
    const cloneRect = clone.getBoundingClientRect();
    const candidateSelectors = [
      '.keep-together',
      '[data-no-break="true"]',
      '.signature-grid',
      '.signature-block',
      '.section-header-box',
      '.pasal-block',
      '.ant-row',
      'thead',
      'tr',
    ];
    const candidateNodes = clone.querySelectorAll(candidateSelectors.join(', '));
    const noBreakBounds = [];

    candidateNodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      const top = rect.top - cloneRect.top;
      let bottom = rect.bottom - cloneRect.top;
      const height = rect.height;

      // Header/thead harus menempel dengan baris data pertama di bawahnya.
      // Diukur dari elemen nyata (bukan angka tetap) agar tidak "menjalar" ke blok di atasnya.
      const insideKeepTogether = !!node.parentElement?.closest('.keep-together, [data-no-break="true"]');
      if (node.classList.contains('section-header-box') && !insideKeepTogether) {
        const next = node.nextElementSibling;
        if (next) {
          const rows = next.tagName.toLowerCase() === 'tr' ? [next] : next.querySelectorAll('tr');
          const anchorRow = rows[Math.min(1, rows.length - 1)] || next;
          bottom = Math.max(bottom, anchorRow.getBoundingClientRect().bottom - cloneRect.top);
        }
      } else if (node.tagName.toLowerCase() === 'thead') {
        const firstBodyRow = node.parentElement?.querySelector('tbody tr');
        if (firstBodyRow) {
          bottom = Math.max(bottom, firstBodyRow.getBoundingClientRect().bottom - cloneRect.top);
        }
      }

      // Catat elemen yang memiliki tinggi valid dan tidak melebihi 1 halaman penuh
      if (height > 6 && height < 960) {
        noBreakBounds.push({
          top,
          bottom,
          height,
          isTableRow: node.tagName.toLowerCase() === 'tr',
          isHighPriority:
            node.classList.contains('keep-together') ||
            node.classList.contains('signature-grid') ||
            node.classList.contains('signature-block') ||
            node.classList.contains('section-header-box') ||
            node.classList.contains('pasal-block') ||
            node.getAttribute('data-no-break') === 'true',
        });
      }
    });

    // Urutkan elemen berdasarkan posisi top
    noBreakBounds.sort((a, b) => a.top - b.top);

    // 5. Render elemen ke canvas resolusi tinggi (2x scale)
    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    const pdf = new jsPDF('p', 'mm', 'a4');
    // Tinggi 1 halaman A4 penuh (297mm) dalam koordinat piksel kanvas
    const pxPerMm = canvas.width / 210;
    const maxPageCanvasHeight = Math.floor((canvas.width * 297) / 210);
    const canvasScale = canvas.width / clone.clientWidth;
    const ctx = canvas.getContext('2d');
    const bottomMarginPx = Math.floor((footerText ? 16 : 10) * pxPerMm);
    const nextTopMarginPx = Math.floor(10 * pxPerMm);

    // Cek apakah dokumen surat 1 halaman (seperti Offering Letter) atau hampir muat 1 halaman (toleransi s/d 18%)
    // Otomatis fit 1 halaman penuh (zero orphan signature block)
    if (options.fitSinglePage || canvas.height <= (maxPageCanvasHeight - bottomMarginPx) * 1.18) {
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = maxPageCanvasHeight;
      const pageCtx = pageCanvas.getContext('2d');
      pageCtx.fillStyle = '#ffffff';
      pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

      const availableSingleHeight = maxPageCanvasHeight - bottomMarginPx;
      const scale = Math.min(1, availableSingleHeight / canvas.height);
      const drawWidth = canvas.width * scale;
      const drawHeight = canvas.height * scale;
      const offsetX = Math.floor((pageCanvas.width - drawWidth) / 2);

      pageCtx.drawImage(canvas, 0, 0, canvas.width, canvas.height, offsetX, 0, drawWidth, drawHeight);

      const pageImgData = pageCanvas.toDataURL('image/jpeg', 0.98);
      pdf.addImage(pageImgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');

      if (footerText) {
        pdf.setFontSize(8);
        pdf.setTextColor(110, 118, 132);
        pdf.text(footerText, 8, 292);
      }

      pdf.save(fileName);
      return { success: true, pageCount: 1 };
    }

    let currentY = 0;
    let pageNum = 0;

    // 6. Multi-page Loop dengan perlindungan elemen tidak terpotong & margin aman atas/bawah
    while (currentY < canvas.height) {
      const topMarginPx = pageNum === 0 ? 0 : nextTopMarginPx;
      const contentAreaHeight = maxPageCanvasHeight - topMarginPx - bottomMarginPx;
      let sliceHeight = contentAreaHeight;

      if (currentY + sliceHeight < canvas.height) {
        let adjustedTargetY = currentY + sliceHeight;
        let wasAdjustedByBound = false;
        let cutAtTableRow = false;

        // Periksa beberapa pass agar pergeseran adjustedTargetY ke atas tidak memotong elemen lain di atasnya
        for (let pass = 0; pass < 3; pass++) {
          let changedInPass = false;
          for (let i = noBreakBounds.length - 1; i >= 0; i--) {
            const bound = noBreakBounds[i];
            const elTopCanvas = bound.top * canvasScale;
            const elBottomCanvas = bound.bottom * canvasScale;

            if (elTopCanvas < adjustedTargetY && elBottomCanvas > adjustedTargetY + 3 * canvasScale) {
              const safeCutY = bound.isTableRow
                ? Math.floor(elTopCanvas)
                : Math.floor(elTopCanvas - 2 * canvasScale);
              // Pastikan halaman masih memiliki isi minimal yang memadai (>= 25% area konten)
              if (safeCutY > currentY + contentAreaHeight * 0.25 && safeCutY < adjustedTargetY) {
                adjustedTargetY = safeCutY;
                wasAdjustedByBound = true;
                cutAtTableRow = Boolean(bound.isTableRow);
                changedInPass = true;
              }
            }
          }
          if (!changedInPass) break;
        }

        if (cutAtTableRow) {
          // Potong tepat di garis batas antar-baris tabel agar border tidak tergerus dan scan piksel tidak menggeser ke teks baris atas
          sliceHeight = adjustedTargetY - currentY;
        } else {
          // Cari baris putih kosong di sekitar titik potong yang aman
          const searchWindow = wasAdjustedByBound
            ? Math.floor(12 * canvasScale)
            : Math.floor(contentAreaHeight * 0.15);
          const minSearchY = Math.max(currentY + 50, adjustedTargetY - searchWindow);
          const cleanBreakY = findCleanPageBreakY(ctx, canvas.width, adjustedTargetY, minSearchY);
          sliceHeight = cleanBreakY - currentY;
        }
      } else {
        sliceHeight = canvas.height - currentY;
      }

      if (sliceHeight <= 0) {
        sliceHeight = Math.min(contentAreaHeight, canvas.height - currentY);
      }

      // Buat potongan kanvas halaman A4 penuh dengan margin atas & bawah aman
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = maxPageCanvasHeight;
      const pageCtx = pageCanvas.getContext('2d');
      pageCtx.fillStyle = '#ffffff';
      pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      pageCtx.drawImage(
        canvas,
        0,
        currentY,
        canvas.width,
        sliceHeight,
        0,
        topMarginPx,
        canvas.width,
        sliceHeight
      );

      const pageImgData = pageCanvas.toDataURL('image/jpeg', 0.98);

      if (pageNum > 0) {
        pdf.addPage();
      }

      pdf.addImage(pageImgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');

      if (footerText) {
        pdf.setFontSize(8);
        pdf.setTextColor(110, 118, 132);
        pdf.text(footerText, 8, 292);
      }

      currentY += sliceHeight;
      pageNum++;
    }

    // 7. Download file PDF langsung ke komputer pengguna
    pdf.save(fileName);
    return { success: true, pageCount: pageNum };
  } finally {
    document.body.removeChild(clone);
  }
}
