import { Link } from "react-router-dom";
import { usePageMeta } from "../lib/usePageMeta";

export function NotFoundPage() {
  usePageMeta(
    "Halaman Tidak Ditemukan (404) — Masjid Kasyful Hikmah",
    "Halaman yang Anda cari tidak tersedia."
  );

  return (
    <div className="container section not-found">
      <p className="not-found-code">404</p>
      <h1 className="page-title">Halaman Tidak Ditemukan</h1>
      <p className="page-subtitle">
        Maaf, alamat atau konten yang Anda akses tidak tersedia atau sudah
        dipindahkan.
      </p>
      <Link to="/" className="btn btn--primary">
        Kembali ke Beranda
      </Link>
    </div>
  );
}
