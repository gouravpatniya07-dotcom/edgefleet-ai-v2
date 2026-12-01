// Central HTTP + WebSocket backend URL resolver for:
// 1. Local full-stack dev (same origin on localhost:3000)
// 2. Split cloud deployment (Frontend on Vercel + Backend on Render via VITE_BACKEND_URL)

function normalizeHttpBase(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

function readRuntimeOverride(): string {
  if (typeof window === "undefined") return "";
  try {
    const params = new URLSearchParams(window.location.search);
    const qp = params.get("backend");
    if (qp === "local" || qp === "same-origin") {
      localStorage.removeItem("edgefleet_backend_url");
      return "";
    }
    if (qp && /^https?:\/\//i.test(qp)) {
      const clean = normalizeHttpBase(qp);
      localStorage.setItem("edgefleet_backend_url", clean);
      return clean;
    }
    const saved = localStorage.getItem("edgefleet_backend_url");
    if (saved && /^https?:\/\//i.test(saved)) {
      return normalizeHttpBase(saved);
    }
  } catch {
    // Ignore storage access restrictions
  }
  return "";
}

const ENV_BACKEND_URL = normalizeHttpBase((import.meta as any).env?.VITE_BACKEND_URL || "");

export function getBackendHttpBase(): string {
  const override = readRuntimeOverride();
  if (override) return override;
  return ENV_BACKEND_URL;
}

export function isSplitDeployment(): boolean {
  return Boolean(getBackendHttpBase());
}

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const base = getBackendHttpBase();
  return base ? `${base}${cleanPath}` : cleanPath;
}

export function wsUrl(pathWithQuery: string): string {
  const cleanPath = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  const base = getBackendHttpBase();
  if (base) {
    const wsBase = base.replace(/^https:\/\//i, "wss://").replace(/^http:\/\//i, "ws://");
    return `${wsBase}${cleanPath}`;
  }
  const proto = typeof location !== "undefined" && location.protocol === "https:" ? "wss:" : "ws:";
  const host = typeof location !== "undefined" ? location.host : "localhost:3000";
  return `${proto}//${host}${cleanPath}`;
}

export function getMobileAppUrl(): string {
  if (typeof window === "undefined") return "/mobile";
  const base = getBackendHttpBase();
  const url = new URL("/mobile", window.location.origin);
  // Only append ?backend= when an explicit runtime override differs from the baked env var
  try {
    const saved = localStorage.getItem("edgefleet_backend_url");
    if (saved && base && saved === base && base !== ENV_BACKEND_URL) {
      url.searchParams.set("backend", base);
    }
  } catch {
    // Ignore storage error
  }
  return url.toString();
}

const apiBridge = {
  getBackendHttpBase,
  isSplitDeployment,
  apiUrl,
  wsUrl,
  getMobileAppUrl,
};

if (typeof window !== "undefined") {
  (window as any).__EDGEFLEET_API__ = apiBridge;
}

export default apiBridge;
