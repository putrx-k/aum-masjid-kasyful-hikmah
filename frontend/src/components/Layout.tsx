import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { fetchProfil, fetchTautan, getStoredAuth } from "../lib/api";
import type { Profil, TautanTerkait } from "../types";

const MUHAMMADIYAH_LOGO_URL =
  "https://commons.wikimedia.org/wiki/Special:FilePath/Muhammadiyah.svg";

const NAV_ITEMS = [
  { to: "/", label: "Beranda", end: true },
  { to: "/profil", label: "Profil" },
  { to: "/layanan", label: "Program & Layanan" },
  { to: "/berita", label: "Berita" },
  { to: "/agenda", label: "Agenda" },
  { to: "/kontak", label: "Kontak" },
];

const ROUTE_LABELS: Record<string, string> = {
  "/profil": "Profil Masjid",
  "/layanan": "Layanan & Kegiatan",
  "/berita": "Berita",
  "/agenda": "Agenda",
  "/kontak": "Kontak",
  "/masuk": "Masuk Pengurus",
  "/kelola": "Dashboard Kelola",
};

export interface LayoutOutletContext {
  profil: Profil | null;
  profilLoading: boolean;
  profilError: string | null;
  reloadProfil: () => void;
}

export function Layout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profil, setProfil] = useState<Profil | null>(null);
  const [profilLoading, setProfilLoading] = useState(true);
  const [profilError, setProfilError] = useState<string | null>(null);
  const [tautan, setTautan] = useState<TautanTerkait[]>([]);
  const [tautanError, setTautanError] = useState<string | null>(null);

  const isLoggedIn = Boolean(getStoredAuth()?.access);

  const loadLayoutData = async () => {
    setProfilLoading(true);
    setProfilError(null);
    setTautanError(null);

    try {
      const [profilRes, tautanRes] = await Promise.all([
        fetchProfil(),
        fetchTautan().catch((err: Error) => {
          setTautanError(err.message);
          return [] as TautanTerkait[];
        }),
      ]);
      setProfil(profilRes);
      setTautan(tautanRes);
    } catch (err) {
      setProfilError(
        err instanceof Error ? err.message : "Gagal memuat profil organisasi."
      );
    } finally {
      setProfilLoading(false);
    }
  };

  useEffect(() => {
    void loadLayoutData();
  }, []);

  return (
    <div className="app-shell">
      <div className="top-bar">
        <div className="container top-bar-inner">
          <span>
            {profil?.organisasi_induk || "PCM Gatak / PDM Kabupaten Sukoharjo"} ·
            SIMAS ID 01.4.14.11.11.000109
          </span>
          <span>
            {profil?.telepon || "Telepon: Belum tersedia"} ·{" "}
            {profil?.email || "Email: Belum tersedia"}
          </span>
        </div>
      </div>

      <header className="site-header">
        <div className="container header-inner">
          <Link
            to="/"
            className="brand"
            onClick={() => setMenuOpen(false)}
          >
            <img
              src={MUHAMMADIYAH_LOGO_URL}
              alt="Logo Muhammadiyah"
              className="brand-logo"
            />
            <div>
              <span className="brand-title">
                {profil?.nama_singkat || "Masjid Kasyful Hikmah"}
              </span>
              <span className="brand-subtitle">
                {profil?.organisasi_induk || "Mandungan, Trangsan, Gatak"}
              </span>
            </div>
          </Link>

          <button
            type="button"
            className="nav-toggle"
            aria-label="Buka atau tutup menu navigasi"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span />
            <span />
            <span />
          </button>

          <nav className={`main-nav ${menuOpen ? "main-nav--open" : ""}`}>
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `nav-link ${isActive ? "nav-link--active" : ""}`
                }
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to={isLoggedIn ? "/kelola" : "/masuk"}
              className={({ isActive }) =>
                `nav-link nav-link--cta ${isActive ? "nav-link--active" : ""}`
              }
              onClick={() => setMenuOpen(false)}
            >
              {isLoggedIn ? "Dashboard Kelola" : "Masuk Pengurus"}
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="main-content">
        {location.pathname !== "/" && (
          <div className="container breadcrumb-wrap">
            <nav className="breadcrumb-bar" aria-label="Breadcrumb">
              <Link to="/">Beranda</Link>
              <span aria-hidden="true">›</span>
              <span>
                {ROUTE_LABELS[location.pathname] ||
                  (location.pathname.startsWith("/berita/")
                    ? "Detail Berita"
                    : location.pathname.startsWith("/layanan/")
                    ? "Detail Layanan"
                    : "Halaman")}
              </span>
            </nav>
          </div>
        )}
        <Outlet
          context={
            {
              profil,
              profilLoading,
              profilError,
              reloadProfil: () => void loadLayoutData(),
            } satisfies LayoutOutletContext
          }
        />
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <h2 className="footer-heading">
              {profil?.nama || "Masjid Kasyful Hikmah"}
            </h2>
            <p className="footer-text">
              {profil?.alamat ||
                "Dukuh Mandungan RT 03 / RW 10, Desa Trangsan, Kecamatan Gatak, Kabupaten Sukoharjo, Jawa Tengah 57557"}
            </p>
            <p className="footer-text">
              Telepon: {profil?.telepon || "Belum tersedia"} · Email:{" "}
              {profil?.email || "Belum tersedia"}
            </p>
          </div>

          <div>
            <h3 className="footer-subheading">Tautan Terkait</h3>
            {tautanError ? (
              <p className="footer-muted">Tautan tidak dapat dimuat ({tautanError}).</p>
            ) : tautan.length === 0 ? (
              <p className="footer-muted">Belum ada tautan terkait.</p>
            ) : (
              <ul className="footer-links">
                {tautan.map((item) => (
                  <li key={item.id}>
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {item.nama}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="footer-subheading">Keterangan & Atribusi</h3>
            <p className="footer-muted">
              Website ini dibuat untuk tugas kuliah Pemrograman Web berbasis
              Framework, bukan website resmi Masjid Kasyful Hikmah Mandungan,
              Trangsan, Gatak.
            </p>
            <p className="footer-muted">
              Logo Muhammadiyah: K. H. Siradj Dahlan, vektor oleh Hibensis, via{" "}
              <a
                href="https://commons.wikimedia.org/wiki/File:Muhammadiyah.svg"
                target="_blank"
                rel="noopener noreferrer"
              >
                Wikimedia Commons
              </a>
              , lisensi CC BY-SA 4.0. Foto dokumentasi asli Masjid Kasyful
              Hikmah bersumber dari galeri publik Google Maps (wajah jamaah dan
              santri disensor untuk melindungi privasi sesuai ketentuan tugas),
              serta citra arah kiblat oleh CASA/WordPress.
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="container">
            <span>
              © {new Date().getFullYear()}{" "}
              {profil?.nama || "Masjid Kasyful Hikmah"} · Mandungan, Trangsan,
              Gatak
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
