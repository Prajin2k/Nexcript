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

// Attach Bearer JWT automatically on every request
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired/invalid sessions gracefully
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";
    const isAuthAttempt =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register");

    if (status === 401 && !isAuthAttempt) {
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
 * Fetches a protected file via authenticated request and returns an object URL.
 * Caller MUST revoke the URL with URL.revokeObjectURL when no longer needed.
 */
export const fetchAuthenticatedFileBlobUrl = async (
  fileId,
  { download = false } = {}
) => {
  const response = await API.get(
    `/upload/file/${fileId}${download ? "?download=1" : ""}`,
    { responseType: "blob" }
  );
  return {
    url: URL.createObjectURL(response.data),
    type: response.data?.type || "",
  };
};

export default API;
