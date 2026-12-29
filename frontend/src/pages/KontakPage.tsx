import { type FormEvent, useState } from "react";
import { useOutletContext } from "react-router-dom";
import type { LayoutOutletContext } from "../components/Layout";
import { ErrorState, LoadingState } from "../components/StateViews";
import { ApiError, submitPesan } from "../lib/api";
import { usePageMeta } from "../lib/usePageMeta";

const INITIAL_FORM = {
  nama: "",
  email: "",
  subjek: "",
  pesan: "",
};

export function KontakPage() {
  const { profil, profilLoading, profilError, reloadProfil } =
    useOutletContext<LayoutOutletContext>();

  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  usePageMeta(
    "Kontak — Masjid Kasyful Hikmah",
    "Alamat, informasi kontak resmi, dan formulir kirim pesan masyarakat ke takmir Masjid Kasyful Hikmah."
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    setSuccessMsg(null);

    try {
      await submitPesan(form);
      setForm(INITIAL_FORM);
      setSuccessMsg(
        "Terima kasih, pesan Anda telah terkirim dan tersimpan untuk ditindaklanjuti pengurus."
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError(
          err instanceof Error ? err.message : "Gagal mengirim pesan."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (profilLoading && !profil) {
    return (
      <div className="container section">
        <LoadingState message="Memuat informasi kontak..." />
      </div>
    );
  }

  if (profilError && !profil) {
    return (
      <div className="container section">
        <ErrorState message={profilError} onRetry={reloadProfil} />
      </div>
    );
  }

  return (
    <div className="container section">
      <div className="page-header">
        <h1 className="page-title">Hubungi Kami</h1>
        <p className="page-subtitle">
          Informasi kontak resmi dan formulir penyampaian pesan atau pertanyaan.
        </p>
      </div>

      <div className="contact-grid">
        <section className="panel">
          <h2>Informasi Kontak</h2>
          <dl className="contact-details">
            <div>
              <dt>Alamat</dt>
              <dd>{profil?.alamat}</dd>
            </div>
            <div>
              <dt>Telepon</dt>
              <dd>{profil?.telepon || "Belum tersedia"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{profil?.email || "Belum tersedia"}</dd>
            </div>
            <div>
              <dt>Jam Layanan</dt>
              <dd>{profil?.jam_layanan || "Belum tersedia"}</dd>
            </div>
          </dl>

          <div className="map-box">
            <iframe
              title="Peta Masjid Kasyful Hikmah"
              src="https://www.openstreetmap.org/export/embed.html?bbox=110.7310%2C-7.5855%2C110.7398%2C-7.5791&layer=mapnik&marker=-7.5823096%2C110.7354287"
              className="contact-map-iframe"
              loading="lazy"
            />
            <p className="muted-text small-text">
              Lokasi: Dukuh Mandungan RT 03 / RW 10, Desa Trangsan, Kecamatan
              Gatak, Kabupaten Sukoharjo.
            </p>
            <a
              href="https://www.google.com/maps/place/Masjid+Kasyful+Hikmah/@-7.5823096,110.7354287,17z/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--pill btn--outline"
            >
              Buka di Google Maps ↗
            </a>
          </div>
        </section>

        <section className="panel">
          <h2>Kirim Pesan</h2>
          {successMsg && (
            <div className="alert alert--success" role="status">
              {successMsg}
            </div>
          )}
          {formError && (
            <div className="alert alert--error" role="alert">
              {formError}
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="kontak-nama">Nama Lengkap</label>
              <input
                id="kontak-nama"
                type="text"
                className="input"
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                required
              />
              {fieldErrors.nama?.map((msg, i) => (
                <p key={i} className="field-error">
                  {msg}
                </p>
              ))}
            </div>

            <div className="form-group">
              <label htmlFor="kontak-email">Email</label>
              <input
                id="kontak-email"
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
              {fieldErrors.email?.map((msg, i) => (
                <p key={i} className="field-error">
                  {msg}
                </p>
              ))}
            </div>

            <div className="form-group">
              <label htmlFor="kontak-subjek">Subjek</label>
              <input
                id="kontak-subjek"
                type="text"
                className="input"
                value={form.subjek}
                onChange={(e) => setForm({ ...form, subjek: e.target.value })}
                required
              />
              {fieldErrors.subjek?.map((msg, i) => (
                <p key={i} className="field-error">
                  {msg}
                </p>
              ))}
            </div>

            <div className="form-group">
              <label htmlFor="kontak-pesan">Isi Pesan (minimal 20 karakter)</label>
              <textarea
                id="kontak-pesan"
                rows={5}
                className="input"
                value={form.pesan}
                onChange={(e) => setForm({ ...form, pesan: e.target.value })}
                required
              />
              {fieldErrors.pesan?.map((msg, i) => (
                <p key={i} className="field-error">
                  {msg}
                </p>
              ))}
            </div>

            <button
              type="submit"
              className="btn btn--primary"
              disabled={submitting}
            >
              {submitting ? "Mengirim..." : "Kirim Pesan"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
