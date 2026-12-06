import axios from "axios";

export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const API = axios.create({ baseURL: API_BASE });

export function getUser() {
  try {
    return JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export function logout() {
  sessionStorage.clear();
  window.location.href = "/login";
}

API.interceptors.request.use((config) => {
  const token = getUser()?.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  (res) => res,
  (err) => {
    // Expired or invalid session: send the user back to login.
    if (err.response?.status === 401 && !err.config.url.startsWith("/auth/")) {
      sessionStorage.clear();
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export function errorMessage(err, fallback = "Something went wrong. Please try again.") {
  return err?.response?.data?.error || fallback;
}

/** Download a protected file (sends the login token, which a plain link cannot). */
export async function downloadFile(path, filename) {
  const res = await API.get(path, { responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function formatSlot(date, start, end) {
  if (!start) return "-";
  const d = date
    ? new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
        weekday: "short", day: "numeric", month: "short", year: "numeric",
      })
    : "";
  return `${d ? d + ", " : ""}${start} – ${end}`;
}

export default API;
