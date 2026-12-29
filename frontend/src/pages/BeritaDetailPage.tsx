import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "../components/StateViews";
import { ApiError, fetchBeritaDetail, fetchBeritaList } from "../lib/api";
import { formatTanggal } from "../lib/formatDate";
import { usePageMeta } from "../lib/usePageMeta";
import type { Berita } from "../types";
import { NotFoundPage } from "./NotFoundPage";

export function BeritaDetailPage() {
  const { slug = "" } = useParams();
  const [berita, setBerita] = useState<Berita | null>(null);
  const [lainnya, setLainnya] = useState<Berita[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePageMeta(
    berita
      ? `${berita.judul} — Masjid Kasyful Hikmah`
      : "Detail Berita — Masjid Kasyful Hikmah",
    berita?.ringkasan || "Detail berita Masjid Kasyful Hikmah."
  );

  const loadBerita = async () => {
    setLoading(true);
    setNotFound(false);
    setError(null);
    try {
      const [detail, list] = await Promise.all([
        fetchBeritaDetail(slug),
        fetchBeritaList({ page: 1 }).catch(() => ({
          count: 0,
          next: null,
          previous: null,
          results: [] as Berita[],
        })),
      ]);
      setBerita(detail);
      setLainnya(list.results.filter((b) => b.slug !== slug).slice(0, 3));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(
          err instanceof Error ? err.message : "Gagal memuat detail berita."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBerita();
  }, [slug]);

  if (loading) {
    return (
      <div className="container section">
        <LoadingState message="Memuat berita..." />
      </div>
    );
  }

  if (notFound) {
    return <NotFoundPage />;
  }

  if (error || !berita) {
    return (
      <div className="container section">
        <ErrorState
          message={error || "Berita tidak ditemukan."}
          onRetry={() => void loadBerita()}
        />
      </div>
    );
  }

  return (
    <div className="container section">
      <Link to="/berita" className="back-link">
        ← Kembali ke daftar berita
      </Link>

      <div className="detail-layout">
        <article className="detail-article">
          <time className="card-meta">
            Diterbitkan {formatTanggal(berita.tanggal_terbit)}
          </time>
          <h1 className="page-title">{berita.judul}</h1>
          <p className="lead-text">{berita.ringkasan}</p>
          {berita.gambar_sampul && (
            <img
              src={berita.gambar_sampul}
              alt={berita.judul}
              className="detail-img"
            />
          )}
          <div className="detail-content">
            {berita.isi.split(/\n\n+/).map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
        </article>

        <aside className="sidebar">
          <h2 className="sidebar-title">Berita Lainnya</h2>
          {lainnya.length === 0 ? (
            <p className="muted-text">Belum ada berita lainnya.</p>
          ) : (
            <div className="sidebar-list">
              {lainnya.map((item) => (
                <Link
                  key={item.id}
                  to={`/berita/${item.slug}`}
                  className="sidebar-card"
                >
                  <time className="card-meta">
                    {formatTanggal(item.tanggal_terbit)}
                  </time>
                  <h3>{item.judul}</h3>
                </Link>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
