import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import {
  ApiError,
  AuthExpiredError,
  clearStoredAuth,
  createKelolaAgenda,
  createKelolaBerita,
  createKelolaLayanan,
  createKelolaPengurus,
  deleteKelolaAgenda,
  deleteKelolaBerita,
  deleteKelolaLayanan,
  deleteKelolaPengurus,
  fetchKelolaAgenda,
  fetchKelolaBerita,
  fetchKelolaLayanan,
  fetchKelolaPengurus,
  fetchKelolaPesan,
  fetchKelolaProfil,
  getStoredAuth,
  markPesanAsRead,
  prepareImageForUpload,
  updateKelolaAgenda,
  updateKelolaBerita,
  updateKelolaLayanan,
  updateKelolaPengurus,
  updateKelolaProfil,
} from "../lib/api";
import { formatTanggalWaktu } from "../lib/formatDate";
import { usePageMeta } from "../lib/usePageMeta";
import type {
  Agenda,
  Berita,
  Layanan,
  PaginatedResponse,
  Pengurus,
  PesanMasuk,
  Profil,
} from "../types";

type ActiveTab = "berita" | "pesan" | "pengurus" | "layanan" | "agenda" | "profil";

interface BeritaFormState {
  judul: string;
  ringkasan: string;
  isi: string;
  status: "draf" | "terbit";
  tanggal_terbit: string;
  gambarFile: File | null;
}

interface PengurusFormState {
  nama: string;
  jabatan: string;
  periode: string;
  urutan: string;
  fotoFile: File | null;
}

interface LayananFormState {
  nama: string;
  ringkasan: string;
  deskripsi: string;
  urutan: string;
  gambarFile: File | null;
}

interface AgendaFormState {
  nama_kegiatan: string;
  waktu_mulai: string;
  tempat: string;
  keterangan: string;
}

function toLocalDatetimeInput(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const emptyBeritaForm = (): BeritaFormState => ({
  judul: "",
  ringkasan: "",
  isi: "",
  status: "terbit",
  tanggal_terbit: toLocalDatetimeInput(),
  gambarFile: null,
});

const emptyPengurusForm = (): PengurusFormState => ({
  nama: "",
  jabatan: "",
  periode: "2025",
  urutan: "1",
  fotoFile: null,
});

const emptyLayananForm = (): LayananFormState => ({
  nama: "",
  ringkasan: "",
  deskripsi: "",
  urutan: "1",
  gambarFile: null,
});

const emptyAgendaForm = (): AgendaFormState => ({
  nama_kegiatan: "",
  waktu_mulai: toLocalDatetimeInput(),
  tempat: "",
  keterangan: "",
});

export function KelolaPage() {
  const navigate = useNavigate();
  const auth = getStoredAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>("berita");
  const [beritaData, setBeritaData] =
    useState<PaginatedResponse<Berita> | null>(null);
  const [beritaPage, setBeritaPage] = useState(1);
  const [pesanList, setPesanList] = useState<PesanMasuk[]>([]);
  const [pengurusList, setPengurusList] = useState<Pengurus[]>([]);
  const [layananList, setLayananList] = useState<Layanan[]>([]);
  const [agendaList, setAgendaList] = useState<Agenda[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  // Berita form
  const [editingBeritaId, setEditingBeritaId] = useState<number | null>(null);
  const [showBeritaForm, setShowBeritaForm] = useState(false);
  const [beritaForm, setBeritaForm] = useState<BeritaFormState>(emptyBeritaForm);

  // Pengurus / Guru form
  const [editingPengurusId, setEditingPengurusId] = useState<number | null>(null);
  const [showPengurusForm, setShowPengurusForm] = useState(false);
  const [pengurusForm, setPengurusForm] =
    useState<PengurusFormState>(emptyPengurusForm);

  // Layanan / Kegiatan form
  const [editingLayananId, setEditingLayananId] = useState<number | null>(null);
  const [showLayananForm, setShowLayananForm] = useState(false);
  const [layananForm, setLayananForm] =
    useState<LayananFormState>(emptyLayananForm);

  // Agenda form
  const [editingAgendaId, setEditingAgendaId] = useState<number | null>(null);
  const [showAgendaForm, setShowAgendaForm] = useState(false);
  const [agendaForm, setAgendaForm] = useState<AgendaFormState>(emptyAgendaForm);

  // Profil masjid form
  const [profilData, setProfilData] = useState<Profil | null>(null);
  const [profilTagline, setProfilTagline] = useState("");
  const [profilTentang, setProfilTentang] = useState("");
  const [profilSejarah, setProfilSejarah] = useState("");
  const [profilVisi, setProfilVisi] = useState("");
  const [profilMisi, setProfilMisi] = useState("");
  const [profilTelepon, setProfilTelepon] = useState("");
  const [profilEmail, setProfilEmail] = useState("");
  const [profilJamLayanan, setProfilJamLayanan] = useState("");
  const [profilHeroFile, setProfilHeroFile] = useState<File | null>(null);

  const [markingId, setMarkingId] = useState<number | null>(null);

  usePageMeta(
    "Dashboard Kelola — Masjid Kasyful Hikmah",
    "Dashboard takmir/pengurus untuk mengelola berita, pesan masuk, pengurus, kegiatan, dan agenda."
  );

  const handleExpired = useCallback(() => {
    clearStoredAuth();
    navigate("/masuk", {
      replace: true,
      state: { reason: "Sesi login telah kedaluwarsa. Silakan masuk kembali." },
    });
  }, [navigate]);

  const loadDashboard = useCallback(
    async (page = beritaPage) => {
      setLoading(true);
      setError(null);
      try {
        const [
          beritaRes,
          pesanRes,
          pengurusRes,
          layananRes,
          agendaRes,
          profilRes,
        ] = await Promise.all([
          fetchKelolaBerita(page),
          fetchKelolaPesan(),
          fetchKelolaPengurus(),
          fetchKelolaLayanan(),
          fetchKelolaAgenda(),
          fetchKelolaProfil(),
        ]);
        setBeritaData(beritaRes);
        setPesanList(pesanRes);
        setPengurusList(pengurusRes);
        setLayananList(layananRes);
        setAgendaList(agendaRes);
        setProfilData(profilRes);
        setProfilTagline(profilRes.tagline);
        setProfilTentang(profilRes.tentang);
        setProfilSejarah(profilRes.sejarah);
        setProfilVisi(profilRes.visi);
        setProfilMisi(profilRes.misi);
        setProfilTelepon(profilRes.telepon);
        setProfilEmail(profilRes.email);
        setProfilJamLayanan(profilRes.jam_layanan);
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleExpired();
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat data dashboard pengurus."
        );
      } finally {
        setLoading(false);
      }
    },
    [beritaPage, handleExpired]
  );

  useEffect(() => {
    if (auth?.access && auth.is_staff) {
      void loadDashboard(beritaPage);
    }
  }, [auth?.access, auth?.is_staff, beritaPage, loadDashboard]);

  if (!auth?.access || !auth.is_staff) {
    return <Navigate to="/masuk" replace />;
  }

  const resetFeedback = () => {
    setFormError(null);
    setFieldErrors({});
    setNotice(null);
  };

  const handleActionError = (err: unknown, fallback: string) => {
    if (err instanceof AuthExpiredError) {
      handleExpired();
      return;
    }
    if (err instanceof ApiError) {
      setFieldErrors(err.fieldErrors);
      setFormError(err.message);
    } else {
      setFormError(err instanceof Error ? err.message : fallback);
    }
  };

  const handleLogout = () => {
    clearStoredAuth();
    navigate("/masuk", { replace: true });
  };

  // --- Handlers: Berita ---
  const handleSaveBerita = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    resetFeedback();
    try {
      const fd = new FormData();
      fd.append("judul", beritaForm.judul);
      fd.append("ringkasan", beritaForm.ringkasan);
      fd.append("isi", beritaForm.isi);
      fd.append("status", beritaForm.status);
      if (beritaForm.tanggal_terbit) {
        fd.append(
          "tanggal_terbit",
          new Date(beritaForm.tanggal_terbit).toISOString()
        );
      }
      if (beritaForm.gambarFile) {
        fd.append(
          "gambar_sampul",
          await prepareImageForUpload(beritaForm.gambarFile)
        );
      }

      if (editingBeritaId !== null) {
        await updateKelolaBerita(editingBeritaId, fd);
        setNotice("Berita berhasil diperbarui.");
      } else {
        await createKelolaBerita(fd);
        setNotice("Berita baru berhasil ditambahkan.");
      }
      setShowBeritaForm(false);
      setEditingBeritaId(null);
      setBeritaForm(emptyBeritaForm());
      await loadDashboard(beritaPage);
    } catch (err) {
      handleActionError(err, "Gagal menyimpan berita.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBerita = async (item: Berita) => {
    if (!window.confirm(`Hapus berita "${item.judul}"?`)) return;
    resetFeedback();
    try {
      await deleteKelolaBerita(item.id);
      setNotice(`Berita "${item.judul}" berhasil dihapus.`);
      await loadDashboard(beritaPage);
    } catch (err) {
      handleActionError(err, "Gagal menghapus berita.");
    }
  };

  // --- Handlers: Guru & Pengurus ---
  const handleSavePengurus = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    resetFeedback();
    try {
      const fd = new FormData();
      fd.append("nama", pengurusForm.nama);
      fd.append("jabatan", pengurusForm.jabatan);
      fd.append("periode", pengurusForm.periode);
      fd.append("urutan", pengurusForm.urutan || "1");
      if (pengurusForm.fotoFile) {
        fd.append("foto", await prepareImageForUpload(pengurusForm.fotoFile));
      }

      if (editingPengurusId !== null) {
        await updateKelolaPengurus(editingPengurusId, fd);
        setNotice("Data guru/pengurus berhasil diperbarui.");
      } else {
        await createKelolaPengurus(fd);
        setNotice("Data guru/pengurus baru berhasil ditambahkan.");
      }
      setShowPengurusForm(false);
      setEditingPengurusId(null);
      setPengurusForm(emptyPengurusForm());
      await loadDashboard(beritaPage);
    } catch (err) {
      handleActionError(err, "Gagal menyimpan data guru/pengurus.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePengurus = async (item: Pengurus) => {
    if (!window.confirm(`Hapus "${item.nama}" dari daftar guru/pengurus?`)) return;
    resetFeedback();
    try {
      await deleteKelolaPengurus(item.id);
      setNotice(`"${item.nama}" berhasil dihapus.`);
      await loadDashboard(beritaPage);
    } catch (err) {
      handleActionError(err, "Gagal menghapus data guru/pengurus.");
    }
  };

  // --- Handlers: Program & Kegiatan ---
  const handleSaveLayanan = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    resetFeedback();
    try {
      const fd = new FormData();
      fd.append("nama", layananForm.nama);
      fd.append("ringkasan", layananForm.ringkasan);
      fd.append("deskripsi", layananForm.deskripsi);
      fd.append("urutan", layananForm.urutan || "1");
      if (layananForm.gambarFile) {
        fd.append("gambar", await prepareImageForUpload(layananForm.gambarFile));
      }

      if (editingLayananId !== null) {
        await updateKelolaLayanan(editingLayananId, fd);
        setNotice("Program/kegiatan berhasil diperbarui.");
      } else {
        await createKelolaLayanan(fd);
        setNotice("Program/kegiatan baru berhasil ditambahkan.");
      }
      setShowLayananForm(false);
      setEditingLayananId(null);
      setLayananForm(emptyLayananForm());
      await loadDashboard(beritaPage);
    } catch (err) {
      handleActionError(err, "Gagal menyimpan program/kegiatan.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLayanan = async (item: Layanan) => {
    if (!window.confirm(`Hapus program "${item.nama}"?`)) return;
    resetFeedback();
    try {
      await deleteKelolaLayanan(item.id);
      setNotice(`Program "${item.nama}" berhasil dihapus.`);
      await loadDashboard(beritaPage);
    } catch (err) {
      handleActionError(err, "Gagal menghapus program/kegiatan.");
    }
  };

  // --- Handlers: Agenda ---
  const handleSaveAgenda = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    resetFeedback();
    try {
      const payload = {
        nama_kegiatan: agendaForm.nama_kegiatan,
        waktu_mulai: new Date(agendaForm.waktu_mulai).toISOString(),
        tempat: agendaForm.tempat,
        keterangan: agendaForm.keterangan,
      };
      if (editingAgendaId !== null) {
        await updateKelolaAgenda(editingAgendaId, payload);
        setNotice("Agenda kegiatan berhasil diperbarui.");
      } else {
        await createKelolaAgenda(payload);
        setNotice("Agenda kegiatan baru berhasil ditambahkan.");
      }
      setShowAgendaForm(false);
      setEditingAgendaId(null);
      setAgendaForm(emptyAgendaForm());
      await loadDashboard(beritaPage);
    } catch (err) {
      handleActionError(err, "Gagal menyimpan agenda.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAgenda = async (item: Agenda) => {
    if (!window.confirm(`Hapus agenda "${item.nama_kegiatan}"?`)) return;
    resetFeedback();
    try {
      await deleteKelolaAgenda(item.id);
      setNotice(`Agenda "${item.nama_kegiatan}" berhasil dihapus.`);
      await loadDashboard(beritaPage);
    } catch (err) {
      handleActionError(err, "Gagal menghapus agenda.");
    }
  };

  // --- Handler: Pesan ---
  const handleMarkRead = async (pesan: PesanMasuk) => {
    setMarkingId(pesan.id);
    try {
      const updated = await markPesanAsRead(pesan.id, true);
      setPesanList((prev) =>
        prev.map((item) => (item.id === pesan.id ? updated : item))
      );
    } catch (err) {
      handleActionError(err, "Gagal memperbarui status pesan.");
    } finally {
      setMarkingId(null);
    }
  };

  // --- Handler: Profil Masjid ---
  const handleSaveProfil = async (e: FormEvent) => {
    e.preventDefault();
    if (!profilData) return;
    setSaving(true);
    resetFeedback();
    try {
      const fd = new FormData();
      fd.append("tagline", profilTagline);
      fd.append("tentang", profilTentang);
      fd.append("sejarah", profilSejarah);
      fd.append("visi", profilVisi);
      fd.append("misi", profilMisi);
      fd.append("telepon", profilTelepon);
      fd.append("email", profilEmail);
      fd.append("jam_layanan", profilJamLayanan);
      if (profilHeroFile) {
        fd.append(
          "gambar_utama",
          await prepareImageForUpload(profilHeroFile)
        );
      }
      const updated = await updateKelolaProfil(profilData.id, fd);
      setProfilData(updated);
      setProfilHeroFile(null);
      setNotice("Profil masjid berhasil diperbarui.");
    } catch (err) {
      handleActionError(err, "Gagal memperbarui profil masjid.");
    } finally {
      setSaving(false);
    }
  };

  const unreadCount = pesanList.filter((p) => !p.sudah_dibaca).length;
  const totalPages = beritaData
    ? Math.max(1, Math.ceil(beritaData.count / 6))
    : 1;

  return (
    <div className="container section">
      <div className="dashboard-header">
        <div>
          <h1 className="page-title">Dashboard Pengurus</h1>
          <p className="page-subtitle">
            Masuk sebagai <strong>{auth.username}</strong>
          </p>
        </div>
        <div className="dashboard-actions">
          <button
            type="button"
            className="btn btn--outline"
            onClick={handleLogout}
          >
            Keluar
          </button>
        </div>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Menu kelola konten">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "berita"}
          className={`tab-btn ${activeTab === "berita" ? "tab-btn--active" : ""}`}
          onClick={() => {
            resetFeedback();
            setActiveTab("berita");
          }}
        >
          Berita ({beritaData?.count ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "pesan"}
          className={`tab-btn ${activeTab === "pesan" ? "tab-btn--active" : ""}`}
          onClick={() => {
            resetFeedback();
            setActiveTab("pesan");
          }}
        >
          Pesan Masuk ({unreadCount} baru)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "pengurus"}
          className={`tab-btn ${activeTab === "pengurus" ? "tab-btn--active" : ""}`}
          onClick={() => {
            resetFeedback();
            setActiveTab("pengurus");
          }}
        >
          Takmir & Pengurus ({pengurusList.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "layanan"}
          className={`tab-btn ${activeTab === "layanan" ? "tab-btn--active" : ""}`}
          onClick={() => {
            resetFeedback();
            setActiveTab("layanan");
          }}
        >
          Layanan & Kegiatan ({layananList.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "agenda"}
          className={`tab-btn ${activeTab === "agenda" ? "tab-btn--active" : ""}`}
          onClick={() => {
            resetFeedback();
            setActiveTab("agenda");
          }}
        >
          Agenda ({agendaList.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "profil"}
          className={`tab-btn ${activeTab === "profil" ? "tab-btn--active" : ""}`}
          onClick={() => {
            resetFeedback();
            setActiveTab("profil");
          }}
        >
          Profil Masjid
        </button>
      </div>

      {notice && (
        <div className="alert alert--success" role="status">
          {notice}
        </div>
      )}
      {formError && (
        <div className="alert alert--error" role="alert">
          {formError}
        </div>
      )}

      {loading ? (
        <LoadingState message="Memuat data dashboard pengurus..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => void loadDashboard(beritaPage)}
        />
      ) : (
        <>
          {/* TAB 1: BERITA */}
          {activeTab === "berita" && (
            <div className="dashboard-stack">
              <div className="section-head">
                <h2>Kelola Berita</h2>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    resetFeedback();
                    setEditingBeritaId(null);
                    setBeritaForm(emptyBeritaForm());
                    setShowBeritaForm(true);
                  }}
                >
                  + Tambah Berita
                </button>
              </div>

              {showBeritaForm && (
                <section className="panel dashboard-form-panel">
                  <div className="section-head">
                    <h3>
                      {editingBeritaId !== null
                        ? "Ubah Berita"
                        : "Tambah Berita Baru"}
                    </h3>
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setShowBeritaForm(false)}
                    >
                      Tutup
                    </button>
                  </div>
                  <form className="form-stack" onSubmit={handleSaveBerita}>
                    <div className="form-group">
                      <label htmlFor="berita-judul">Judul Berita</label>
                      <input
                        id="berita-judul"
                        type="text"
                        className="input"
                        value={beritaForm.judul}
                        onChange={(e) =>
                          setBeritaForm({ ...beritaForm, judul: e.target.value })
                        }
                        required
                      />
                      {fieldErrors.judul?.map((m, i) => (
                        <p key={i} className="field-error">
                          {m}
                        </p>
                      ))}
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="berita-status">Status Terbit</label>
                        <select
                          id="berita-status"
                          className="input"
                          value={beritaForm.status}
                          onChange={(e) =>
                            setBeritaForm({
                              ...beritaForm,
                              status: e.target.value as "draf" | "terbit",
                            })
                          }
                        >
                          <option value="terbit">Terbit</option>
                          <option value="draf">Draf</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label htmlFor="berita-tanggal">Tanggal Terbit</label>
                        <input
                          id="berita-tanggal"
                          type="datetime-local"
                          className="input"
                          value={beritaForm.tanggal_terbit}
                          onChange={(e) =>
                            setBeritaForm({
                              ...beritaForm,
                              tanggal_terbit: e.target.value,
                            })
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="berita-ringkasan">Ringkasan</label>
                      <textarea
                        id="berita-ringkasan"
                        rows={2}
                        className="input"
                        value={beritaForm.ringkasan}
                        onChange={(e) =>
                          setBeritaForm({
                            ...beritaForm,
                            ringkasan: e.target.value,
                          })
                        }
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="berita-isi">
                        Isi Berita (minimal 20 karakter)
                      </label>
                      <textarea
                        id="berita-isi"
                        rows={5}
                        className="input"
                        value={beritaForm.isi}
                        onChange={(e) =>
                          setBeritaForm({ ...beritaForm, isi: e.target.value })
                        }
                        required
                      />
                      {fieldErrors.isi?.map((m, i) => (
                        <p key={i} className="field-error">
                          {m}
                        </p>
                      ))}
                    </div>

                    <div className="form-group">
                      <label htmlFor="berita-gambar">
                        Gambar Sampul (opsional)
                      </label>
                      <input
                        id="berita-gambar"
                        type="file"
                        accept="image/*"
                        className="input"
                        onChange={(e) =>
                          setBeritaForm({
                            ...beritaForm,
                            gambarFile: e.target.files?.[0] ?? null,
                          })
                        }
                      />
                    </div>

                    <div className="dashboard-actions">
                      <button
                        type="submit"
                        className="btn btn--primary"
                        disabled={saving}
                      >
                        {saving ? "Menyimpan..." : "Simpan Berita"}
                      </button>
                      <button
                        type="button"
                        className="btn btn--outline"
                        onClick={() => setShowBeritaForm(false)}
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="panel">
                {!beritaData || beritaData.results.length === 0 ? (
                  <EmptyState message="Belum ada berita di database." />
                ) : (
                  <>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Sampul</th>
                            <th>Judul</th>
                            <th>Status</th>
                            <th>Tanggal Terbit</th>
                            <th>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {beritaData.results.map((item) => (
                            <tr key={item.id}>
                              <td>
                                {item.gambar_sampul ? (
                                  <img
                                    src={item.gambar_sampul}
                                    alt={item.judul}
                                    className="table-thumb"
                                  />
                                ) : (
                                  <span className="muted-text">—</span>
                                )}
                              </td>
                              <td>
                                <strong>{item.judul}</strong>
                                <div className="muted-text small-text">
                                  /{item.slug}
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`status-pill ${
                                    item.status === "terbit"
                                      ? "status-pill--published"
                                      : "status-pill--draft"
                                  }`}
                                >
                                  {item.status === "terbit" ? "Terbit" : "Draf"}
                                </span>
                              </td>
                              <td>{formatTanggalWaktu(item.tanggal_terbit)}</td>
                              <td>
                                <div className="table-actions">
                                  <button
                                    type="button"
                                    className="btn btn--sm btn--outline"
                                    onClick={() => {
                                      resetFeedback();
                                      setEditingBeritaId(item.id);
                                      setBeritaForm({
                                        judul: item.judul,
                                        ringkasan: item.ringkasan,
                                        isi: item.isi,
                                        status: item.status,
                                        tanggal_terbit: toLocalDatetimeInput(
                                          item.tanggal_terbit
                                        ),
                                        gambarFile: null,
                                      });
                                      setShowBeritaForm(true);
                                    }}
                                  >
                                    Ubah
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--sm btn--danger"
                                    onClick={() => void handleDeleteBerita(item)}
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {totalPages > 1 && (
                      <div className="pagination">
                        <button
                          type="button"
                          className="btn btn--outline"
                          disabled={!beritaData.previous || beritaPage <= 1}
                          onClick={() => setBeritaPage((p) => p - 1)}
                        >
                          ← Sebelumnya
                        </button>
                        <span className="pagination-info">
                          Halaman {beritaPage} dari {totalPages}
                        </span>
                        <button
                          type="button"
                          className="btn btn--outline"
                          disabled={!beritaData.next || beritaPage >= totalPages}
                          onClick={() => setBeritaPage((p) => p + 1)}
                        >
                          Berikutnya →
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          )}

          {/* TAB 2: PESAN MASUK */}
          {activeTab === "pesan" && (
            <section className="panel">
              <h2>
                Pesan Masuk ({pesanList.length}) ·{" "}
                <span className="unread-count">
                  {unreadCount} belum dibaca
                </span>
              </h2>
              {pesanList.length === 0 ? (
                <EmptyState message="Belum ada pesan masuk dari masyarakat." />
              ) : (
                <div className="message-list">
                  {pesanList.map((pesan) => (
                    <article
                      key={pesan.id}
                      className={`message-card ${
                        !pesan.sudah_dibaca ? "message-card--unread" : ""
                      }`}
                    >
                      <div className="message-head">
                        <div>
                          <span
                            className={`status-pill ${
                              pesan.sudah_dibaca
                                ? "status-pill--read"
                                : "status-pill--unread"
                            }`}
                          >
                            {pesan.sudah_dibaca
                              ? "Sudah dibaca"
                              : "Belum dibaca"}
                          </span>
                          <h3 className="message-subject">{pesan.subjek}</h3>
                          <p className="muted-text small-text">
                            Dari: <strong>{pesan.nama}</strong> ({pesan.email})
                            · {formatTanggalWaktu(pesan.waktu_kirim)}
                          </p>
                        </div>
                        {!pesan.sudah_dibaca && (
                          <button
                            type="button"
                            className="btn btn--sm btn--primary"
                            disabled={markingId === pesan.id}
                            onClick={() => void handleMarkRead(pesan)}
                          >
                            {markingId === pesan.id
                              ? "Menyimpan..."
                              : "Tandai Sudah Dibaca"}
                          </button>
                        )}
                      </div>
                      <p className="message-body">{pesan.pesan}</p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: GURU & PENGURUS */}
          {activeTab === "pengurus" && (
            <div className="dashboard-stack">
              <div className="section-head">
                <h2>Profil Takmir & Pengurus Masjid</h2>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    resetFeedback();
                    setEditingPengurusId(null);
                    setPengurusForm(emptyPengurusForm());
                    setShowPengurusForm(true);
                  }}
                >
                  + Tambah Pengurus
                </button>
              </div>

              {showPengurusForm && (
                <section className="panel dashboard-form-panel">
                  <div className="section-head">
                    <h3>
                      {editingPengurusId !== null
                        ? "Ubah Profil Takmir / Pengurus"
                        : "Tambah Profil Takmir / Pengurus"}
                    </h3>
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setShowPengurusForm(false)}
                    >
                      Tutup
                    </button>
                  </div>
                  <form className="form-stack" onSubmit={handleSavePengurus}>
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="guru-nama">Nama Lengkap & Gelar</label>
                        <input
                          id="guru-nama"
                          type="text"
                          className="input"
                          value={pengurusForm.nama}
                          onChange={(e) =>
                            setPengurusForm({
                              ...pengurusForm,
                              nama: e.target.value,
                            })
                          }
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="guru-jabatan">
                          Jabatan / Amanah
                        </label>
                        <input
                          id="guru-jabatan"
                          type="text"
                          className="input"
                          placeholder="Contoh: Ketua Takmir / Imam / Pengajar TPA"
                          value={pengurusForm.jabatan}
                          onChange={(e) =>
                            setPengurusForm({
                              ...pengurusForm,
                              jabatan: e.target.value,
                            })
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="guru-periode">Periode</label>
                        <input
                          id="guru-periode"
                          type="text"
                          className="input"
                          value={pengurusForm.periode}
                          onChange={(e) =>
                            setPengurusForm({
                              ...pengurusForm,
                              periode: e.target.value,
                            })
                          }
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="guru-urutan">Urutan Tampil</label>
                        <input
                          id="guru-urutan"
                          type="number"
                          min={1}
                          className="input"
                          value={pengurusForm.urutan}
                          onChange={(e) =>
                            setPengurusForm({
                              ...pengurusForm,
                              urutan: e.target.value,
                            })
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="guru-foto">
                        Foto Resmi (opsional, pastikan ada izin)
                      </label>
                      <input
                        id="guru-foto"
                        type="file"
                        accept="image/*"
                        className="input"
                        onChange={(e) =>
                          setPengurusForm({
                            ...pengurusForm,
                            fotoFile: e.target.files?.[0] ?? null,
                          })
                        }
                      />
                    </div>

                    <div className="dashboard-actions">
                      <button
                        type="submit"
                        className="btn btn--primary"
                        disabled={saving}
                      >
                        {saving ? "Menyimpan..." : "Simpan Data"}
                      </button>
                      <button
                        type="button"
                        className="btn btn--outline"
                        onClick={() => setShowPengurusForm(false)}
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="panel">
                {pengurusList.length === 0 ? (
                  <EmptyState message="Belum ada data guru atau pengurus." />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Urutan</th>
                          <th>Foto</th>
                          <th>Nama</th>
                          <th>Jabatan / Mapel</th>
                          <th>Periode</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pengurusList.map((item) => (
                          <tr key={item.id}>
                            <td>{item.urutan}</td>
                            <td>
                              {item.foto ? (
                                <img
                                  src={item.foto}
                                  alt={item.nama}
                                  className="table-thumb"
                                />
                              ) : (
                                <span className="muted-text">—</span>
                              )}
                            </td>
                            <td>
                              <strong>{item.nama}</strong>
                            </td>
                            <td>{item.jabatan}</td>
                            <td>{item.periode}</td>
                            <td>
                              <div className="table-actions">
                                <button
                                  type="button"
                                  className="btn btn--sm btn--outline"
                                  onClick={() => {
                                    resetFeedback();
                                    setEditingPengurusId(item.id);
                                    setPengurusForm({
                                      nama: item.nama,
                                      jabatan: item.jabatan,
                                      periode: item.periode,
                                      urutan: String(item.urutan),
                                      fotoFile: null,
                                    });
                                    setShowPengurusForm(true);
                                  }}
                                >
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--sm btn--danger"
                                  onClick={() =>
                                    void handleDeletePengurus(item)
                                  }
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 4: PROGRAM & KEGIATAN */}
          {activeTab === "layanan" && (
            <div className="dashboard-stack">
              <div className="section-head">
                <h2>Layanan & Kegiatan Masjid</h2>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    resetFeedback();
                    setEditingLayananId(null);
                    setLayananForm(emptyLayananForm());
                    setShowLayananForm(true);
                  }}
                >
                  + Tambah Layanan / Kegiatan
                </button>
              </div>

              {showLayananForm && (
                <section className="panel dashboard-form-panel">
                  <div className="section-head">
                    <h3>
                      {editingLayananId !== null
                        ? "Ubah Layanan / Kegiatan"
                        : "Tambah Layanan / Kegiatan Baru"}
                    </h3>
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setShowLayananForm(false)}
                    >
                      Tutup
                    </button>
                  </div>
                  <form className="form-stack" onSubmit={handleSaveLayanan}>
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="layanan-nama">
                          Nama Layanan / Kegiatan
                        </label>
                        <input
                          id="layanan-nama"
                          type="text"
                          className="input"
                          value={layananForm.nama}
                          onChange={(e) =>
                            setLayananForm({
                              ...layananForm,
                              nama: e.target.value,
                            })
                          }
                          required
                        />
                        {fieldErrors.nama?.map((m, i) => (
                          <p key={i} className="field-error">
                            {m}
                          </p>
                        ))}
                      </div>
                      <div className="form-group">
                        <label htmlFor="layanan-urutan">Urutan Tampil</label>
                        <input
                          id="layanan-urutan"
                          type="number"
                          min={1}
                          className="input"
                          value={layananForm.urutan}
                          onChange={(e) =>
                            setLayananForm({
                              ...layananForm,
                              urutan: e.target.value,
                            })
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="layanan-ringkasan">Ringkasan</label>
                      <textarea
                        id="layanan-ringkasan"
                        rows={2}
                        className="input"
                        value={layananForm.ringkasan}
                        onChange={(e) =>
                          setLayananForm({
                            ...layananForm,
                            ringkasan: e.target.value,
                          })
                        }
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="layanan-deskripsi">
                        Deskripsi Lengkap
                      </label>
                      <textarea
                        id="layanan-deskripsi"
                        rows={4}
                        className="input"
                        value={layananForm.deskripsi}
                        onChange={(e) =>
                          setLayananForm({
                            ...layananForm,
                            deskripsi: e.target.value,
                          })
                        }
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="layanan-gambar">Gambar (opsional)</label>
                      <input
                        id="layanan-gambar"
                        type="file"
                        accept="image/*"
                        className="input"
                        onChange={(e) =>
                          setLayananForm({
                            ...layananForm,
                            gambarFile: e.target.files?.[0] ?? null,
                          })
                        }
                      />
                    </div>

                    <div className="dashboard-actions">
                      <button
                        type="submit"
                        className="btn btn--primary"
                        disabled={saving}
                      >
                        {saving ? "Menyimpan..." : "Simpan Program"}
                      </button>
                      <button
                        type="button"
                        className="btn btn--outline"
                        onClick={() => setShowLayananForm(false)}
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="panel">
                {layananList.length === 0 ? (
                  <EmptyState message="Belum ada program atau kegiatan." />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Urutan</th>
                          <th>Gambar</th>
                          <th>Nama Program / Kegiatan</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {layananList.map((item) => (
                          <tr key={item.id}>
                            <td>{item.urutan}</td>
                            <td>
                              {item.gambar ? (
                                <img
                                  src={item.gambar}
                                  alt={item.nama}
                                  className="table-thumb"
                                />
                              ) : (
                                <span className="muted-text">—</span>
                              )}
                            </td>
                            <td>
                              <strong>{item.nama}</strong>
                              <div className="muted-text small-text">
                                {item.ringkasan}
                              </div>
                            </td>
                            <td>
                              <div className="table-actions">
                                <button
                                  type="button"
                                  className="btn btn--sm btn--outline"
                                  onClick={() => {
                                    resetFeedback();
                                    setEditingLayananId(item.id);
                                    setLayananForm({
                                      nama: item.nama,
                                      ringkasan: item.ringkasan,
                                      deskripsi: item.deskripsi,
                                      urutan: String(item.urutan),
                                      gambarFile: null,
                                    });
                                    setShowLayananForm(true);
                                  }}
                                >
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--sm btn--danger"
                                  onClick={() => void handleDeleteLayanan(item)}
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 5: AGENDA */}
          {activeTab === "agenda" && (
            <div className="dashboard-stack">
              <div className="section-head">
                <h2>Jadwal Agenda Kegiatan</h2>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    resetFeedback();
                    setEditingAgendaId(null);
                    setAgendaForm(emptyAgendaForm());
                    setShowAgendaForm(true);
                  }}
                >
                  + Tambah Agenda
                </button>
              </div>

              {showAgendaForm && (
                <section className="panel dashboard-form-panel">
                  <div className="section-head">
                    <h3>
                      {editingAgendaId !== null
                        ? "Ubah Agenda"
                        : "Tambah Agenda Baru"}
                    </h3>
                    <button
                      type="button"
                      className="btn btn--outline"
                      onClick={() => setShowAgendaForm(false)}
                    >
                      Tutup
                    </button>
                  </div>
                  <form className="form-stack" onSubmit={handleSaveAgenda}>
                    <div className="form-group">
                      <label htmlFor="agenda-nama">Nama Kegiatan</label>
                      <input
                        id="agenda-nama"
                        type="text"
                        className="input"
                        value={agendaForm.nama_kegiatan}
                        onChange={(e) =>
                          setAgendaForm({
                            ...agendaForm,
                            nama_kegiatan: e.target.value,
                          })
                        }
                        required
                      />
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="agenda-waktu">Waktu Mulai</label>
                        <input
                          id="agenda-waktu"
                          type="datetime-local"
                          className="input"
                          value={agendaForm.waktu_mulai}
                          onChange={(e) =>
                            setAgendaForm({
                              ...agendaForm,
                              waktu_mulai: e.target.value,
                            })
                          }
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="agenda-tempat">Tempat</label>
                        <input
                          id="agenda-tempat"
                          type="text"
                          className="input"
                          value={agendaForm.tempat}
                          onChange={(e) =>
                            setAgendaForm({
                              ...agendaForm,
                              tempat: e.target.value,
                            })
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="agenda-ket">Keterangan (opsional)</label>
                      <textarea
                        id="agenda-ket"
                        rows={3}
                        className="input"
                        value={agendaForm.keterangan}
                        onChange={(e) =>
                          setAgendaForm({
                            ...agendaForm,
                            keterangan: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="dashboard-actions">
                      <button
                        type="submit"
                        className="btn btn--primary"
                        disabled={saving}
                      >
                        {saving ? "Menyimpan..." : "Simpan Agenda"}
                      </button>
                      <button
                        type="button"
                        className="btn btn--outline"
                        onClick={() => setShowAgendaForm(false)}
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="panel">
                {agendaList.length === 0 ? (
                  <EmptyState message="Belum ada data agenda." />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Waktu</th>
                          <th>Nama Kegiatan</th>
                          <th>Tempat</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {agendaList.map((item) => (
                          <tr key={item.id}>
                            <td>{formatTanggalWaktu(item.waktu_mulai)}</td>
                            <td>
                              <strong>{item.nama_kegiatan}</strong>
                              {item.keterangan && (
                                <div className="muted-text small-text">
                                  {item.keterangan}
                                </div>
                              )}
                            </td>
                            <td>{item.tempat}</td>
                            <td>
                              <div className="table-actions">
                                <button
                                  type="button"
                                  className="btn btn--sm btn--outline"
                                  onClick={() => {
                                    resetFeedback();
                                    setEditingAgendaId(item.id);
                                    setAgendaForm({
                                      nama_kegiatan: item.nama_kegiatan,
                                      waktu_mulai: toLocalDatetimeInput(
                                        item.waktu_mulai
                                      ),
                                      tempat: item.tempat,
                                      keterangan: item.keterangan,
                                    });
                                    setShowAgendaForm(true);
                                  }}
                                >
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--sm btn--danger"
                                  onClick={() => void handleDeleteAgenda(item)}
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 6: PROFIL MASJID */}
          {activeTab === "profil" && (
            <section className="panel">
              <h2>Pengaturan Profil & Foto Masjid</h2>
              <p className="muted-text small-text">
                Perbarui visi, misi, informasi kontak resmi, serta unggah foto
                tampak depan masjid untuk latar belakang halaman utama.
              </p>
              <form className="form-stack" onSubmit={handleSaveProfil}>
                <div className="form-group">
                  <label htmlFor="profil-tagline">Tagline / Slogan</label>
                  <input
                    id="profil-tagline"
                    type="text"
                    className="input"
                    value={profilTagline}
                    onChange={(e) => setProfilTagline(e.target.value)}
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="profil-telepon">Telepon Sekretariat</label>
                    <input
                      id="profil-telepon"
                      type="text"
                      className="input"
                      value={profilTelepon}
                      onChange={(e) => setProfilTelepon(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="profil-email">Email Resmi</label>
                    <input
                      id="profil-email"
                      type="email"
                      className="input"
                      value={profilEmail}
                      onChange={(e) => setProfilEmail(e.target.value)}
                    />
                    {fieldErrors.email?.map((m, i) => (
                      <p key={i} className="field-error">
                        {m}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="profil-jam">Jam Layanan</label>
                  <input
                    id="profil-jam"
                    type="text"
                    className="input"
                    value={profilJamLayanan}
                    onChange={(e) => setProfilJamLayanan(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="profil-tentang">Tentang Masjid</label>
                  <textarea
                    id="profil-tentang"
                    rows={3}
                    className="input"
                    value={profilTentang}
                    onChange={(e) => setProfilTentang(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="profil-sejarah">Sejarah Singkat</label>
                  <textarea
                    id="profil-sejarah"
                    rows={3}
                    className="input"
                    value={profilSejarah}
                    onChange={(e) => setProfilSejarah(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="profil-visi">Visi</label>
                  <textarea
                    id="profil-visi"
                    rows={2}
                    className="input"
                    value={profilVisi}
                    onChange={(e) => setProfilVisi(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="profil-misi">Misi (satu misi per baris)</label>
                  <textarea
                    id="profil-misi"
                    rows={4}
                    className="input"
                    value={profilMisi}
                    onChange={(e) => setProfilMisi(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="profil-hero">
                    Foto Utama / Background Beranda (tanpa wajah orang tanpa izin)
                  </label>
                  <input
                    id="profil-hero"
                    type="file"
                    accept="image/*"
                    className="input"
                    onChange={(e) =>
                      setProfilHeroFile(e.target.files?.[0] ?? null)
                    }
                  />
                </div>

                <div className="dashboard-actions">
                  <button
                    type="submit"
                    className="btn btn--primary"
                    disabled={saving}
                  >
                    {saving ? "Menyimpan..." : "Simpan Perubahan Profil"}
                  </button>
                </div>
              </form>
            </section>
          )}
        </>
      )}
    </div>
  );
}
