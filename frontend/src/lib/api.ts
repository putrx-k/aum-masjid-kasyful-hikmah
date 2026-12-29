import type {
  Agenda,
  AuthSession,
  Berita,
  JadwalSholatResponse,
  Layanan,
  PaginatedResponse,
  Pengurus,
  PesanMasuk,
  PesanPayload,
  Profil,
  TautanTerkait,
} from "../types";

const RAW_API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? "";
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, "");

const AUTH_STORAGE_KEY = "aum_kasyful_hikmah_auth";

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string[]> = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export class AuthExpiredError extends Error {
  constructor(message = "Sesi login telah berakhir. Silakan masuk kembali.") {
    super(message);
    this.name = "AuthExpiredError";
  }
}

export function getStoredAuth(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.access) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredAuth(session: AuthSession): void {
  sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredAuth(): void {
  sessionStorage.removeItem(AUTH_STORAGE_KEY);
}

function buildUrl(path: string): string {
  if (!API_BASE_URL) {
    throw new ApiError(
      "VITE_API_URL belum dikonfigurasi pada environment frontend.",
      0
    );
  }
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let detailMessage = `Permintaan gagal dengan status ${response.status}.`;
  const fieldErrors: Record<string, string[]> = {};

  try {
    const data = (await response.json()) as Record<string, unknown>;
    if (typeof data.detail === "string") {
      detailMessage = data.detail;
    } else {
      for (const [key, val] of Object.entries(data)) {
        if (Array.isArray(val)) {
          fieldErrors[key] = val.map(String);
        } else if (typeof val === "string") {
          fieldErrors[key] = [val];
        }
      }
      if (Object.keys(fieldErrors).length > 0 && response.status === 400) {
        detailMessage = "Periksa kembali data yang Anda masukkan.";
      }
    }
  } catch {
    // Abaikan jika respons bukan JSON
  }

  if (response.status === 429) {
    detailMessage =
      "Terlalu banyak pesan dikirim dari alamat Anda. Silakan coba lagi nanti.";
  }

  return new ApiError(detailMessage, response.status, fieldErrors);
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(buildUrl(path), options);
  } catch {
    throw new ApiError(
      "Tidak dapat terhubung ke server API. Periksa koneksi atau status backend.",
      0
    );
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

async function refreshAccessToken(): Promise<string | null> {
  const session = getStoredAuth();
  if (!session?.refresh) {
    clearStoredAuth();
    return null;
  }

  try {
    const res = await fetch(buildUrl("/api/auth/token/refresh/"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: session.refresh }),
    });
    if (!res.ok) {
      clearStoredAuth();
      return null;
    }
    const data = (await res.json()) as { access: string };
    const updated: AuthSession = { ...session, access: data.access };
    setStoredAuth(updated);
    return data.access;
  } catch {
    return null;
  }
}

async function authFetchJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const session = getStoredAuth();
  if (!session?.access) {
    throw new AuthExpiredError();
  }

  const doRequest = (token: string) => {
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return fetch(buildUrl(path), { ...options, headers });
  };

  let response: Response;
  try {
    response = await doRequest(session.access);
  } catch {
    throw new ApiError(
      "Tidak dapat terhubung ke server API. Periksa koneksi atau status backend.",
      0
    );
  }

  if (response.status === 401) {
    const newAccess = await refreshAccessToken();
    if (!newAccess) {
      throw new AuthExpiredError();
    }
    try {
      response = await doRequest(newAccess);
    } catch {
      throw new ApiError("Gagal menghubungi server API setelah refresh token.", 0);
    }
    if (response.status === 401) {
      clearStoredAuth();
      throw new AuthExpiredError();
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

// --- Endpoint Publik ---

export const fetchProfil = () => requestJson<Profil>("/api/profil/");

export const fetchPengurus = () => requestJson<Pengurus[]>("/api/pengurus/");

export const fetchLayananList = () => requestJson<Layanan[]>("/api/layanan/");

export const fetchLayananDetail = (slug: string) =>
  requestJson<Layanan>(`/api/layanan/${encodeURIComponent(slug)}/`);

export const fetchBeritaList = (params: { page?: number; search?: string } = {}) => {
  const qs = new URLSearchParams();
  if (params.page && params.page > 1) qs.set("page", String(params.page));
  if (params.search && params.search.trim()) qs.set("search", params.search.trim());
  const query = qs.toString();
  return requestJson<PaginatedResponse<Berita>>(
    `/api/berita/${query ? `?${query}` : ""}`
  );
};

export const fetchBeritaDetail = (slug: string) =>
  requestJson<Berita>(`/api/berita/${encodeURIComponent(slug)}/`);

export const fetchAgenda = (waktu?: "akan-datang" | "selesai") => {
  const qs = waktu ? `?waktu=${encodeURIComponent(waktu)}` : "";
  return requestJson<Agenda[]>(`/api/agenda/${qs}`);
};

export const fetchTautan = () => requestJson<TautanTerkait[]>("/api/tautan/");

export const fetchJadwalSholat = () =>
  requestJson<JadwalSholatResponse>("/api/jadwal-sholat/");

export const submitPesan = (payload: PesanPayload) =>
  requestJson<PesanMasuk>("/api/pesan/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

// --- Autentikasi & Kelola Staf ---

export async function loginStaff(
  username: string,
  password: string
): Promise<AuthSession> {
  const data = await requestJson<AuthSession>("/api/auth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  if (!data.is_staff) {
    throw new ApiError(
      "Akun Anda bukan pengguna staf (is_staff=True) sehingga tidak dapat mengakses dashboard pengelola.",
      403
    );
  }

  setStoredAuth(data);
  return data;
}

export const fetchKelolaBerita = (page = 1) =>
  authFetchJson<PaginatedResponse<Berita>>(`/api/kelola/berita/?page=${page}`);

export const createKelolaBerita = (formData: FormData) =>
  authFetchJson<Berita>("/api/kelola/berita/", {
    method: "POST",
    body: formData,
  });

export const updateKelolaBerita = (id: number, formData: FormData) =>
  authFetchJson<Berita>(`/api/kelola/berita/${id}/`, {
    method: "PATCH",
    body: formData,
  });

export const deleteKelolaBerita = (id: number) =>
  authFetchJson<void>(`/api/kelola/berita/${id}/`, {
    method: "DELETE",
  });

export const fetchKelolaPesan = () =>
  authFetchJson<PesanMasuk[]>("/api/kelola/pesan/");

export const markPesanAsRead = (id: number, sudahDibaca = true) =>
  authFetchJson<PesanMasuk>(`/api/kelola/pesan/${id}/`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sudah_dibaca: sudahDibaca }),
  });

export const fetchKelolaPengurus = () =>
  authFetchJson<Pengurus[]>("/api/kelola/pengurus/");

export const createKelolaPengurus = (formData: FormData) =>
  authFetchJson<Pengurus>("/api/kelola/pengurus/", {
    method: "POST",
    body: formData,
  });

export const updateKelolaPengurus = (id: number, formData: FormData) =>
  authFetchJson<Pengurus>(`/api/kelola/pengurus/${id}/`, {
    method: "PATCH",
    body: formData,
  });

export const deleteKelolaPengurus = (id: number) =>
  authFetchJson<void>(`/api/kelola/pengurus/${id}/`, {
    method: "DELETE",
  });

export const fetchKelolaLayanan = () =>
  authFetchJson<Layanan[]>("/api/kelola/layanan/");

export const createKelolaLayanan = (formData: FormData) =>
  authFetchJson<Layanan>("/api/kelola/layanan/", {
    method: "POST",
    body: formData,
  });

export const updateKelolaLayanan = (id: number, formData: FormData) =>
  authFetchJson<Layanan>(`/api/kelola/layanan/${id}/`, {
    method: "PATCH",
    body: formData,
  });

export const deleteKelolaLayanan = (id: number) =>
  authFetchJson<void>(`/api/kelola/layanan/${id}/`, {
    method: "DELETE",
  });

export const fetchKelolaAgenda = () =>
  authFetchJson<Agenda[]>("/api/kelola/agenda/");

export const createKelolaAgenda = (payload: Omit<Agenda, "id">) =>
  authFetchJson<Agenda>("/api/kelola/agenda/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

export const updateKelolaAgenda = (id: number, payload: Omit<Agenda, "id">) =>
  authFetchJson<Agenda>(`/api/kelola/agenda/${id}/`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

export const deleteKelolaAgenda = (id: number) =>
  authFetchJson<void>(`/api/kelola/agenda/${id}/`, {
    method: "DELETE",
  });

export const fetchKelolaProfil = () =>
  authFetchJson<Profil>("/api/kelola/profil/");

export const updateKelolaProfil = (id: number, formData: FormData) =>
  authFetchJson<Profil>(`/api/kelola/profil/${id}/`, {
    method: "PATCH",
    body: formData,
  });

/**
 * Mengompres gambar besar di sisi klien agar aman dari batas upload 4,5 MB
 * pada platform serverless seperti Vercel.
 */
export async function prepareImageForUpload(file: File): Promise<File> {
  const MAX_BYTES = 3.5 * 1024 * 1024;
  if (file.size <= MAX_BYTES) {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const maxWidth = 1400;
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.82)
  );
  if (!blob) {
    return file;
  }

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}
