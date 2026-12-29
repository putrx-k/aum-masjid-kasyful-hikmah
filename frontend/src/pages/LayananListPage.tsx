import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { fetchLayananList } from "../lib/api";
import { usePageMeta } from "../lib/usePageMeta";
import type { Layanan } from "../types";

export function LayananListPage() {
  const [items, setItems] = useState<Layanan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageMeta(
    "Layanan & Kegiatan — Masjid Kasyful Hikmah",
    "Daftar layanan ibadah, pengajian, pendidikan TPA, dan kegiatan sosial Masjid Kasyful Hikmah."
  );

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchLayananList());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar program dan layanan."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  return (
    <div className="container section">
      <div className="page-header">
        <h1 className="page-title">Layanan & Kegiatan</h1>
        <p className="page-subtitle">
          Layanan peribadatan, dakwah, pendidikan keagamaan, dan pemberdayaan
          masyarakat di Masjid Kasyful Hikmah.
        </p>
      </div>

      {loading ? (
        <LoadingState message="Memuat daftar program..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadData()} />
      ) : items.length === 0 ? (
        <EmptyState message="Belum ada program atau layanan yang dipublikasikan." />
      ) : (
        <div className="card-grid card-grid--3">
          {items.map((item) => (
            <article key={item.id} className="card">
              {item.gambar && (
                <img src={item.gambar} alt={item.nama} className="card-img" />
              )}
              <div className="card-body">
                <h2 className="card-title">{item.nama}</h2>
                <p className="card-text">{item.ringkasan}</p>
                <Link to={`/layanan/${item.slug}`} className="card-link">
                  Lihat detail →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
