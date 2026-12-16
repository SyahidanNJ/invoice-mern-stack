// Menentukan base URL secara dinamis agar aman diakses baik dari Localhost, LAN (192.168.x.x), maupun Internet Publik (Domain HTTPS)
const normalizeBase = (url) => {
  const s = String(url || '').trim();
  if (!s) return '/';
  return s.endsWith('/') ? s : `${s}/`;
};

const getOriginBase = () => {
  const envServer = (import.meta.env.VITE_BACKEND_SERVER || '').trim();
  if (import.meta.env.VITE_FORCE_BACKEND_SERVER === 'true' && envServer) {
    return normalizeBase(envServer);
  }
  if (typeof window !== 'undefined' && window.location) {
    // Selalu gunakan origin browser saat ini agar di dev memanfaatkan proxy lokal Vite
    // dan di production memanfaatkan reverse proxy Nginx/HTTPS domain
    return normalizeBase(window.location.origin);
  }
  return normalizeBase(envServer || 'http://192.168.161.111:5000/');
};

export const BASE_URL = getOriginBase();
export const API_BASE_URL = BASE_URL + 'api/';
export const DOWNLOAD_BASE_URL = BASE_URL + 'download/';
export const FILE_BASE_URL = BASE_URL + 'uploads/';
export const WEBSITE_URL = BASE_URL;
export const ACCESS_TOKEN_NAME = 'x-auth-token';

const envFactoryApkUrl = (import.meta.env.VITE_FACTORY_APK_URL || '').trim();
export const FACTORY_APK_URL = envFactoryApkUrl || `${API_BASE_URL}factory/download-apk`;
