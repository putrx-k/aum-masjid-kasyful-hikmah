import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "../components/StateViews";
import { ApiError, fetchLayananDetail } from "../lib/api";
import { usePageMeta } from "../lib/usePageMeta";
import type { Layanan } from "../types";
import { NotFoundPage } from "./NotFoundPage";

export function LayananDetailPage() {
  const { slug = "" } = useParams();
  const [item, setItem] = useState<Layanan | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePageMeta(
    item
      ? `${item.nama} — Masjid Kasyful Hikmah`
      : "Detail Layanan — Masjid Kasyful Hikmah",
    item?.ringkasan || "Detail layanan dan kegiatan Masjid Kasyful Hikmah."
  );

  const loadDetail = async () => {
    setLoading(true);
    setNotFound(false);
    setError(null);
    try {
      setItem(await fetchLayananDetail(slug));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(
          err instanceof Error ? err.message : "Gagal memuat detail program."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetail();
  }, [slug]);

  if (loading) {
    return (
      <div className="container section">
        <LoadingState message="Memuat detail program..." />
      </div>
    );
  }

  if (notFound) {
    return <NotFoundPage />;
  }

  if (error || !item) {
    return (
      <div className="container section">
        <ErrorState
          message={error || "Program tidak ditemukan."}
          onRetry={() => void loadDetail()}
        />
      </div>
    );
  }

  return (
    <div className="container section narrow">
      <Link to="/layanan" className="back-link">
        ← Kembali ke daftar program & layanan
      </Link>

      <article className="detail-article">
        <h1 className="page-title">{item.nama}</h1>
        <p className="lead-text">{item.ringkasan}</p>
        {item.gambar && (
          <img src={item.gambar} alt={item.nama} className="detail-img" />
        )}
        <div className="detail-content">
          {item.deskripsi.split(/\n\n+/).map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>
      </article>
    </div>
  );
}
