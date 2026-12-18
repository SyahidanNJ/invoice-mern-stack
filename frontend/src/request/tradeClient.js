import axios from 'axios';
import { TRADE_API_BASE_URL, TRADE_REPORT_BASE_URL } from '@/config/serverApiConfig';
import storePersist from '@/redux/storePersist';
import successHandler from './successHandler';
import errorHandler from './errorHandler';

const tradeHttp = axios.create({
  baseURL: TRADE_API_BASE_URL,
  withCredentials: true,
});

tradeHttp.interceptors.request.use((config) => {
  try {
    const auth = storePersist.get('auth');
    if (auth && auth.current) {
      if (auth.current.token && !config.headers['Authorization']) {
        config.headers['Authorization'] = `Bearer ${auth.current.token}`;
      }
      const username = auth.current.username || auth.current.name;
      if (username && !config.headers['x-auth-user']) {
        config.headers['x-auth-user'] = username;
      }
    }
  } catch (_) {}
  return config;
});

const cleanParams = (obj = {}) => {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== '') {
      out[k] = v;
    }
  }
  return out;
};

const normalizeEntity = (entity) =>
  String(entity || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();

const PUT_UPDATE_ENTITIES = new Set(['spb', 'perusahaan']);
const DIRECT_ID_READ_ENTITIES = new Set(['tambak', 'driver', 'kualitas']);
const DIRECT_ID_DELETE_ENTITIES = new Set(['kualitas']);
const DIRECT_LIST_ENTITIES = new Set(['spb', 'perusahaan']);

const normalizePagedPayload = (payload, fallbackPage = 1, fallbackLimit = 10) => {
  if (!payload || typeof payload !== 'object') return payload;
  if (Array.isArray(payload.result) && payload.pagination) return payload;
  if (Array.isArray(payload.data)) {
    return {
      ...payload,
      result: payload.data,
      pagination: payload.pagination || {
        page: payload.page ?? fallbackPage,
        pageSize: payload.limit ?? fallbackLimit,
        count: payload.total ?? payload.data.length,
      },
    };
  }
  return payload;
};

export const tradeRequest = {
  create: async ({ entity, jsonData }) => {
    const key = normalizeEntity(entity);
    const path = key === 'panen' ? 'panen' : `${key}/create`;
    try {
      const response = await tradeHttp.post(path, jsonData);
      successHandler(response, { notifyOnSuccess: true, notifyOnFailed: true });
      return response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  read: async ({ entity, id }) => {
    const key = normalizeEntity(entity);
    const path = DIRECT_ID_READ_ENTITIES.has(key) ? `${key}/${id}` : `${key}/read/${id}`;
    try {
      const response = await tradeHttp.get(path);
      successHandler(response, { notifyOnSuccess: false, notifyOnFailed: true });
      const data = response.data;
      if (data && !data.result && data.data && !Array.isArray(data.data)) {
        return { ...data, result: data.data };
      }
      return data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  update: async ({ entity, id, jsonData }) => {
    const key = normalizeEntity(entity);
    const path = `${key}/update/${id}`;
    try {
      const response = PUT_UPDATE_ENTITIES.has(key)
        ? await tradeHttp.put(path, jsonData)
        : await tradeHttp.patch(path, jsonData);
      successHandler(response, { notifyOnSuccess: true, notifyOnFailed: true });
      return response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  delete: async ({ entity, id }) => {
    const key = normalizeEntity(entity);
    const path = DIRECT_ID_DELETE_ENTITIES.has(key) ? `${key}/${id}` : `${key}/delete/${id}`;
    try {
      const response = await tradeHttp.delete(path);
      successHandler(response, { notifyOnSuccess: true, notifyOnFailed: true });
      return response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  filter: async ({ entity, options = {} }) => {
    const key = normalizeEntity(entity);
    try {
      const path = DIRECT_LIST_ENTITIES.has(key) ? key : `${key}/list`;
      const response = await tradeHttp.get(path, {
        params: cleanParams({ filter: options.filter, equal: options.equal }),
      });
      successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
      return DIRECT_LIST_ENTITIES.has(key) ? normalizePagedPayload(response.data) : response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  search: async ({ entity, options = {} }) => {
    const key = normalizeEntity(entity);
    try {
      const hasSearchRoute = ['tambak', 'bongkar', 'spb', 'perusahaan'].includes(key);
      const path = hasSearchRoute ? `${key}/search` : `${key}/list`;
      const response = await tradeHttp.get(path, { params: cleanParams(options) });
      successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
      const data = response.data;
      if (data && !data.result && Array.isArray(data.data)) {
        return { ...data, result: data.data };
      }
      return data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  list: async ({ entity, options = {} }) => {
    const key = normalizeEntity(entity);
    try {
      if (DIRECT_LIST_ENTITIES.has(key)) {
        const page = Number(options.page || 1);
        const limit = Number(options.limit || options.items || 10);
        const response = await tradeHttp.get(key, {
          params: cleanParams({
            page,
            limit,
            q: options.q,
          }),
        });
        successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
        return normalizePagedPayload(response.data, page, limit);
      }

      const response = await tradeHttp.get(`${key}/list`, {
        params: cleanParams(options),
      });
      successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
      return response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  listAll: async ({ entity, options = {} }) => {
    const key = normalizeEntity(entity);
    try {
      if (DIRECT_LIST_ENTITIES.has(key)) {
        const response = await tradeHttp.get(key, {
          params: cleanParams({ page: 1, limit: 1000, ...options }),
        });
        successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
        return normalizePagedPayload(response.data, 1, 1000);
      }

      const hasListAll = ['tambak', 'driver'].includes(key);
      const path = hasListAll ? `${key}/listAll` : `${key}/list`;
      const params = hasListAll ? cleanParams(options) : cleanParams({ page: 1, items: 10000, ...options });
      const response = await tradeHttp.get(path, { params });
      successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
      const data = response.data;
      if (data && !data.result && Array.isArray(data.data)) {
        return { ...data, result: data.data };
      }
      return data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  barchart: async ({ entity, options = {} }) => {
    const key = normalizeEntity(entity);
    try {
      const response = await tradeHttp.get(`${key}/barchart`, { params: cleanParams(options) });
      successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
      return response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  bongkarBarchart: async ({ entity, options = {} }) => {
    const key = normalizeEntity(entity);
    try {
      const response = await tradeHttp.get(`${key}/barchart`, { params: cleanParams(options) });
      successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
      return response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  panen_stats: async ({ entity, filterMode, options = {} }) => {
    const key = normalizeEntity(entity);
    const endpoint = filterMode === 'tahun' ? 'yearlystats' : 'monthlystats';
    try {
      const response = await tradeHttp.get(`${key}/${endpoint}`, { params: cleanParams(options) });
      successHandler(response, { notifyOnSuccess: false, notifyOnFailed: false });
      return response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },

  productivity: async ({ entity = 'summary', options = {}, jsonData = {} }) => {
    const key = normalizeEntity(entity) || 'summary';
    const merged = cleanParams({ ...(options || {}), ...(jsonData || {}) });
    try {
      const response = await tradeHttp.get(`${key}/summary_productivity`, { params: merged });
      successHandler(response, { notifyOnSuccess: true, notifyOnFailed: true });
      return response.data;
    } catch (error) {
      return errorHandler(error);
    }
  },
};

export async function fetchSankeyFlow({ tahun, bulan }) {
  const response = await tradeHttp.get('sankey', {
    params: cleanParams({ tahun, bulan }),
  });
  return response.data;
}

export async function fetchReviewSessions({ filterMode, month, year }) {
  const params = filterMode === 'monthYear' ? cleanParams({ month, year }) : {};
  const response = await tradeHttp.get('review', { params });
  return response.data;
}

export async function fetchReviewSummary({ filterType, month, year, groupBy }) {
  const params =
    filterType === 'all'
      ? cleanParams({ groupBy })
      : cleanParams({ month, year, groupBy });
  const response = await tradeHttp.get('review/summary', { params });
  return response.data;
}

export async function fetchReviewDetail(name) {
  const response = await tradeHttp.get('review/detail', {
    params: cleanParams({ name }),
  });
  return response.data;
}

export async function submitTradeReview({ name, comment, commented_by, action }) {
  const response = await tradeHttp.post('review/submit', {
    name,
    comment,
    commented_by,
    action,
  });
  return response.data;
}

export async function fetchIdleTrucks() {
  const response = await tradeHttp.get('summary/summary_idle');
  return response.data;
}

export async function fetchPanenByNopol({ nopol, tanggal, id_tambak }) {
  const response = await tradeHttp.get('panen/getDetailPanenbyNopol', {
    params: cleanParams({ nopol, tanggal, id_tambak }),
  });
  return response.data;
}

export async function searchSpb(q = '') {
  const response = await tradeHttp.get('spb/search', {
    params: cleanParams({ q }),
  });
  return response.data;
}

export async function fetchSpbAnalytics({ nama_pabrik, from, to } = {}) {
  const response = await tradeHttp.get('spb/analytics', {
    params: cleanParams({ nama_pabrik, from, to }),
  });
  return response.data;
}

export function getBongkarReportHtmlUrl(month, year) {
  return `${TRADE_REPORT_BASE_URL}panen/generate_bongkar_html/${month}/${year}`;
}

export function getBongkarReportExcelUrl(month, year) {
  return `${TRADE_REPORT_BASE_URL}panen/generate_bongkar/${month}/${year}`;
}

export default tradeHttp;
