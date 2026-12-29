import { type FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { fetchBeritaList } from "../lib/api";
import { formatTanggal } from "../lib/formatDate";
import { usePageMeta } from "../lib/usePageMeta";
import type { Berita, PaginatedResponse } from "../types";

export function BeritaListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const query = searchParams.get("q") || "";

  const [inputSearch, setInputSearch] = useState(query);
  const [data, setData] = useState<PaginatedResponse<Berita> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageMeta(
    query
      ? `Cari Berita "${query}" — Masjid Kasyful Hikmah`
      : "Berita — Masjid Kasyful Hikmah",
    "Arsip berita dan informasi kegiatan Masjid Kasyful Hikmah Mandungan, Trangsan, Gatak."
  );

  useEffect(() => {
    setInputSearch(query);
  }, [query]);

  const loadBerita = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBeritaList({ page, search: query });
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat daftar berita."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBerita();
  }, [page, query]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (inputSearch.trim()) {
      next.set("q", inputSearch.trim());
    }
    next.set("page", "1");
    setSearchParams(next);
  };

  const goToPage = (targetPage: number) => {
    const next = new URLSearchParams();
    if (query.trim()) {
      next.set("q", query.trim());
    }
    next.set("page", String(targetPage));
    setSearchParams(next);
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 6)) : 1;

  return (
    <div className="container section">
      <div className="page-header">
        <h1 className="page-title">Berita & Kabar Masjid</h1>
        <p className="page-subtitle">
          Kabar kegiatan, pengajian, dan informasi kemakmuran Masjid Kasyful Hikmah.
        </p>
      </div>

      <form className="search-bar" onSubmit={handleSearch}>
        <input
          type="search"
          value={inputSearch}
          onChange={(e) => setInputSearch(e.target.value)}
          placeholder="Cari judul atau isi berita..."
          aria-label="Cari berita"
          className="input"
        />
        <button type="submit" className="btn btn--primary">
          Cari
        </button>
        {query && (
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => setSearchParams({})}
          >
            Reset
          </button>
        )}
      </form>

      {loading ? (
        <LoadingState message="Memuat daftar berita..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadBerita()} />
      ) : !data || data.results.length === 0 ? (
        <EmptyState
          message={
            query
              ? `Tidak ditemukan berita yang cocok dengan kata kunci "${query}".`
              : "Belum ada berita yang diterbitkan."
          }
        />
      ) : (
        <>
          <div className="card-grid card-grid--3">
            {data.results.map((item) => (
              <article key={item.id} className="card">
                {item.gambar_sampul && (
                  <img
                    src={item.gambar_sampul}
                    alt={item.judul}
                    className="card-img"
                  />
                )}
                <div className="card-body">
                  <time className="card-meta">
                    {formatTanggal(item.tanggal_terbit)}
                  </time>
                  <h2 className="card-title">{item.judul}</h2>
                  <p className="card-text">{item.ringkasan}</p>
                  <Link to={`/berita/${item.slug}`} className="card-link">
                    Baca selengkapnya →
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <nav className="pagination" aria-label="Navigasi halaman berita">
              <button
                type="button"
                className="btn btn--outline"
                disabled={!data.previous || page <= 1}
                onClick={() => goToPage(page - 1)}
              >
                ← Sebelumnya
              </button>
              <span className="pagination-info">
                Halaman {page} dari {totalPages}
              </span>
              <button
                type="button"
                className="btn btn--outline"
                disabled={!data.next || page >= totalPages}
                onClick={() => goToPage(page + 1)}
              >
                Berikutnya →
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
