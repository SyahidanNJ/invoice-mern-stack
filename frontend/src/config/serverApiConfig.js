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

const DEFAULT_TRADE_API_URL = 'https://apitrade.delmargroup.co.id/api/';
export const TRADE_REPORT_BASE_URL = 'https://trade.delmargroup.co.id/api/v1/trading/';

const normalizeApiBase = (url) => {
  const normalized = normalizeBase(url);
  return /\/api\/$/i.test(normalized) ? normalized : `${normalized}api/`;
};

const getTradeApiBase = () => {
  const envTradeServer = (import.meta.env.VITE_TRADE_BACKEND_SERVER || '').trim();
  const forceDirect = import.meta.env.VITE_FORCE_TRADE_DIRECT === 'true';

  if (import.meta.env.DEV && !forceDirect) {
    return '/trade-api/';
  }

  if (envTradeServer) {
    return normalizeApiBase(envTradeServer);
  }

  return DEFAULT_TRADE_API_URL;
};

export const TRADE_API_BASE_URL = getTradeApiBase();

export const TRADE_ENTITIES = new Set([
  'panen',
  'bongkar',
  'review',
  'sankey',
  'spb',
  'tambak',
  'driver',
  'kualitas',
  'perusahaan',
]);

export const isTradeEntity = (entity) => {
  const key = String(entity || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  return TRADE_ENTITIES.has(key);
};
