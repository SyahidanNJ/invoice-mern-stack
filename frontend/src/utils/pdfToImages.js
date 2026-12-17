import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Worker di-load dari aset yang ikut di-bundle Vite, bukan CDN.
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Render seluruh halaman PDF menjadi daftar data-URL gambar.
 * Hasilnya dipakai sebagai <img> biasa, sehingga generator PDF
 * (html2canvas) memperlakukannya sama seperti gambar JPG/PNG.
 *
 * @param {string} url       URL berkas PDF
 * @param {object} options   scale (resolusi render), quality (kompresi JPEG)
 * @returns {Promise<string[]>} array data-URL per halaman
 */
export async function pdfToDataUrls(url, { scale = 2, quality = 0.92 } = {}) {
  if (!url) return [];

  const pdf = await pdfjsLib.getDocument({ url, withCredentials: true }).promise;
  const pages = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const context = canvas.getContext('2d');
      // Latar putih agar area transparan tidak menjadi hitam saat jadi JPEG
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);

      // eslint-disable-next-line no-await-in-loop
      await page.render({ canvasContext: context, viewport }).promise;
      pages.push(canvas.toDataURL('image/jpeg', quality));

      page.cleanup();
    }
  } finally {
    pdf.destroy();
  }

  return pages;
}

export function isPdfPath(filePath) {
  return typeof filePath === 'string' && /\.pdf$/i.test(filePath);
}
