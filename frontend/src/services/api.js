import {toast} from "react-toastify";
import axios from "axios";

const resolveApiBaseUrl = () => {
  const configured = (import.meta.env.VITE_API_URL || "").trim();

  if (configured) {
    // Strip trailing slashes and any duplicate /api suffix, then append /api exactly once
    const normalized = configured.replace(/\/+$/, "").replace(/\/api$/i, "");
    return `${normalized}/api`;
  }

  if (import.meta.env.DEV) {
    return "http://localhost:5000/api";
  }

  throw new Error(
    "Missing VITE_API_URL environment variable for production build."
  );
};

export const API_BASE_URL = resolveApiBaseUrl();

const API = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90000, // Accommodate Render Free cold starts & multi-chunk AI calls
});

// Bounded, per-user GET cache & in-flight deduplication
const CACHE_TTL_MS = 30_000;
const MAX_CACHE_ENTRIES = 20;
const responseCache = new Map();
const inFlightGets = new Map();

const getTokenScope = () => {
  try {
    return localStorage.getItem("token") || "anon";
  } catch {
    return "anon";
  }
};

export const clearApiCache = () => {
  responseCache.clear();
  inFlightGets.clear();
};

// Attach Bearer JWT automatically on every request & invalidate cache on mutations
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    const method = (config.method || "get").toLowerCase();
    if (method !== "get") {
      clearApiCache();
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired/invalid sessions gracefully
API.interceptors.response.use(
  (response) => {
    if (response.data?.warning && /^\/(quiz|chat|flashcards)\//.test(response.config.url)) {
      toast.info(response.data.warning);
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";
    const isAuthAttempt =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register");

    if (status === 401 && !isAuthAttempt && error.config?.headers?.Authorization === "Bearer " + localStorage.getItem("token")) {
      clearApiCache();
      window.dispatchEvent(new Event("session-ended"));
      localStorage.removeItem("token");
      localStorage.removeItem("userInfo");
      if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/login" &&
        window.location.pathname !== "/register"
      ) {
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Fetches `/history` with per-user bounded caching (30s) and in-flight deduplication.
 * Prevents redundant `/history` calls when navigating between Dashboard, Files, Preview, and SelectFile.
 */
export const fetchHistory = async ({ force = false, signal } = {}) => {
  const scope = getTokenScope();
  const cacheKey = `${scope}:/history`;

  if (!force) {
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.data;
    }

    const existingPromise = inFlightGets.get(cacheKey);
    if (existingPromise) {
      return existingPromise;
    }
  }

  const reqPromise = API.get("/history", { signal })
    .then((res) => {
      const total = Number(res.headers["x-total-count"] ?? res.data.length);
      Object.assign(res.data,{total,nextPage:res.data.length<total?2:null});
      if (responseCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = responseCache.keys().next().value;
        responseCache.delete(oldestKey);
      }
      responseCache.set(cacheKey, { data: res.data, ts: Date.now() });
      return res.data;
    })
    .finally(() => {
      inFlightGets.delete(cacheKey);
    });

  inFlightGets.set(cacheKey, reqPromise);
  return reqPromise;
};

/**
 * Fetches a protected file via authenticated request and returns an object URL.
 * Caller MUST revoke the URL with URL.revokeObjectURL when no longer needed.
 */
export const fetchAuthenticatedFileBlobUrl = async (
  fileId,
  { download = false, signal } = {}
) => {
  const response = await API.get(
    `/upload/file/${fileId}${download ? "?download=1" : ""}`,
    { responseType: "blob", signal }
  );
  return {
    url: URL.createObjectURL(response.data),
    type: response.data?.type || "",
  };
};

export default API;
