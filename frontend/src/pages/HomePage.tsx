import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  CalendarIcon,
  CheckCircleIcon,
  CrescentIcon,
  MapPinIcon,
  MosqueIcon,
  UsersIcon,
} from "../components/Icons";
import type { LayoutOutletContext } from "../components/Layout";
import {
  computeNextPrayer,
  PrayerScheduleSection,
} from "../components/PrayerScheduleSection";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import {
  fetchAgenda,
  fetchBeritaList,
  fetchJadwalSholat,
  fetchLayananList,
  fetchPengurus,
} from "../lib/api";
import { formatTanggal, formatTanggalWaktu } from "../lib/formatDate";
import { usePageMeta } from "../lib/usePageMeta";
import type {
  Agenda,
  Berita,
  JadwalSholatResponse,
  Layanan,
  Pengurus,
} from "../types";

const GOOGLE_MAPS_URL =
  "https://www.google.com/maps/place/Masjid+Kasyful+Hikmah/@-7.5823096,110.7354287,17z/";
const OSM_EMBED_URL =
  "https://www.openstreetmap.org/export/embed.html?bbox=110.7310%2C-7.5855%2C110.7398%2C-7.5791&layer=mapnik&marker=-7.5823096%2C110.7354287";

const FASILITAS_SIMAS = [
  "Sarana Ibadah Utama",
  "Tempat Wudhu",
  "Kamar Mandi / WC",
  "Pembangkit Listrik / Genset",
  "Sound System & Multimedia",
  "Penyejuk Udara / AC",
  "Ruang Belajar (TPA / Madrasah)",
  "Gudang Perlengkapan",
  "Taman Masjid",
  "Area Parkir Jamaah",
];

export function HomePage() {
  const { profil, profilLoading, profilError, reloadProfil } =
    useOutletContext<LayoutOutletContext>();

  const [layanan, setLayanan] = useState<Layanan[]>([]);
  const [berita, setBerita] = useState<Berita[]>([]);
  const [agenda, setAgenda] = useState<Agenda[]>([]);
  const [pengurus, setPengurus] = useState<Pengurus[]>([]);
  const [jadwalData, setJadwalData] = useState<JadwalSholatResponse | null>(
    null
  );
  const [nowTick, setNowTick] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageMeta(
    profil ? `${profil.nama} — Beranda` : "Masjid Kasyful Hikmah — Beranda",
    profil?.tagline ||
      "Website informasi Masjid Kasyful Hikmah, Mandungan, Trangsan, Gatak, Sukoharjo."
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadHomeData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [layananRes, beritaRes, agendaRes, pengurusRes, jadwalRes] =
        await Promise.all([
          fetchLayananList(),
          fetchBeritaList({ page: 1 }),
          fetchAgenda("akan-datang"),
          fetchPengurus(),
          fetchJadwalSholat().catch(() => null),
        ]);
      setLayanan(layananRes.slice(0, 3));
      setBerita(beritaRes.results.slice(0, 3));
      setAgenda(agendaRes.slice(0, 3));
      setPengurus(pengurusRes);
      setJadwalData(jadwalRes);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat konten beranda."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHomeData();
  }, []);

  const todayRow = useMemo(() => {
    if (!jadwalData?.jadwal?.length) return undefined;
    return (
      jadwalData.jadwal.find((row) => row.iso_date === jadwalData.hari_ini) ||
      jadwalData.jadwal[0]
    );
  }, [jadwalData]);

  const nextPrayer = useMemo(
    () => computeNextPrayer(todayRow, nowTick),
    [todayRow, nowTick]
  );

  if (profilLoading && !profil) {
    return (
      <div className="container section">
        <LoadingState message="Memuat profil masjid..." />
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
    <>
      <section
        className="dkm-hero"
        style={
          profil?.gambar_utama
            ? {
                backgroundImage: `linear-gradient(to bottom, rgba(26, 111, 168, 0.45) 0%, rgba(10, 40, 80, 0.9) 100%), url("${profil.gambar_utama}")`,
              }
            : undefined
        }
      >
        <div className="container dkm-hero-inner">
          <div className="dkm-hero-avatar" aria-hidden="true">
            <MosqueIcon width={42} height={42} />
          </div>
          <div className="dkm-hero-content">
            <div className="dkm-hero-pills">
              <span className="glass-pill">Masjid Jami · Tanah Wakaf</span>
              <span className="glass-pill">
                Berdiri {profil?.angka_1_nilai || "1918"}
              </span>
              {nextPrayer ? (
                <span className="glass-pill glass-pill--green">
                  {nextPrayer.name} {nextPrayer.time} · {nextPrayer.shortText}
                </span>
              ) : (
                <span className="glass-pill glass-pill--green">
                  {profil?.organisasi_induk || "PCM Gatak / PDM Sukoharjo"}
                </span>
              )}
            </div>

            <h1 className="hero-title">{profil?.nama}</h1>
            <p className="hero-address">{profil?.alamat}</p>

            <div className="hero-actions">
              <a href="#jadwal-sholat" className="btn btn--pill btn--sky">
                Jadwal Sholat
              </a>
              <a href="#tentang" className="btn btn--pill btn--outline-light">
                Tentang Masjid
              </a>
              <Link to="/kontak" className="btn btn--pill btn--outline-light">
                Hubungi Takmir
              </Link>
            </div>
          </div>
        </div>
      </section>

      {profil && (
        <section className="dkm-stats-strip" aria-label="Ringkasan Data Masjid">
          <div className="container dkm-stats-grid">
            <div className="dkm-stat-item">
              <div className="dkm-stat-icon" aria-hidden="true">
                <CalendarIcon width={22} height={22} />
              </div>
              <div>
                <span className="stat-value">{profil.angka_1_nilai}</span>
                <span className="stat-label">{profil.angka_1_label}</span>
              </div>
            </div>
            <div className="dkm-stat-item">
              <div className="dkm-stat-icon" aria-hidden="true">
                <UsersIcon width={22} height={22} />
              </div>
              <div>
                <span className="stat-value">{profil.angka_2_nilai}</span>
                <span className="stat-label">{profil.angka_2_label}</span>
              </div>
            </div>
            <div className="dkm-stat-item">
              <div className="dkm-stat-icon" aria-hidden="true">
                <CrescentIcon width={22} height={22} />
              </div>
              <div>
                <span className="stat-value">{profil.angka_3_nilai}</span>
                <span className="stat-label">{profil.angka_3_label}</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {profil && (
        <section id="tentang" className="dkm-section dkm-section-desc">
          <div className="container dkm-desc-grid">
            <div>
              <span className="dkm-eyebrow">Tentang Masjid</span>
              <h2 className="dkm-section-title">Profil {profil.nama}</h2>
              <div className="dkm-divider" />
              <p className="dkm-desc-body">{profil.tentang}</p>
              <p className="dkm-desc-body">{profil.sejarah}</p>
            </div>

            <aside className="dkm-desc-callout">
              <div className="dkm-callout-icon" aria-hidden="true">
                <MapPinIcon width={24} height={24} />
              </div>
              <h3>Informasi Resmi SIMAS</h3>
              <p className="muted-text">
                Terdaftar pada Sistem Informasi Masjid (SIMAS) Kementerian Agama
                RI dengan nomor ID <strong>01.4.14.11.11.000109</strong>.
              </p>
              <hr className="dkm-hr" />
              <ul className="dkm-meta-list">
                <li>
                  <strong>Tipologi:</strong> Masjid Jami (Tanah Wakaf)
                </li>
                <li>
                  <strong>Personel SIMAS:</strong> 15 Pengurus · 3 Imam · 10
                  Khatib · 2 Muazin
                </li>
                <li>
                  <strong>Jam Layanan:</strong>{" "}
                  {profil.jam_layanan || "Setiap waktu sholat fardhu"}
                </li>
              </ul>
              <div className="dkm-callout-actions">
                <Link to="/profil" className="btn btn--pill btn--sky btn--sm">
                  Profil & Takmir
                </Link>
                <a
                  href={GOOGLE_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--pill btn--outline btn--sm"
                >
                  Google Maps ↗
                </a>
              </div>
            </aside>
          </div>
        </section>
      )}

      {loading ? (
        <div className="container section">
          <LoadingState message="Memuat jadwal sholat, layanan, berita, dan agenda..." />
        </div>
      ) : error ? (
        <div className="container section">
          <ErrorState message={error} onRetry={() => void loadHomeData()} />
        </div>
      ) : (
        <>
          {jadwalData && todayRow && (
            <PrayerScheduleSection
              jadwalData={jadwalData}
              todayRow={todayRow}
              nextPrayer={nextPrayer}
              nowTick={nowTick}
            />
          )}

          {/* ARAH KIBLAT & FASILITAS MASJID */}
          <section id="fasilitas" className="dkm-section dkm-section-tinted">
            <div className="container dkm-kf-grid">
              <div className="panel qibla-card">
                <span className="dkm-eyebrow">Orientasi Kiblat</span>
                <h2 className="dkm-section-title">Arah Kiblat Masjid</h2>
                <div className="dkm-divider" />
                <div className="qibla-body">
                  <svg
                    viewBox="0 0 200 200"
                    className="qibla-compass"
                    role="img"
                    aria-label="Kompas Arah Kiblat 294.5 derajat Barat Laut"
                  >
                    <circle
                      cx="100"
                      cy="100"
                      r="90"
                      fill="#f0f8ff"
                      stroke="#cfe4f5"
                      strokeWidth="4"
                    />
                    <circle
                      cx="100"
                      cy="100"
                      r="74"
                      fill="none"
                      stroke="#d6eef9"
                      strokeDasharray="4 4"
                      strokeWidth="2"
                    />
                    <text
                      x="100"
                      y="24"
                      textAnchor="middle"
                      className="compass-label"
                    >
                      U
                    </text>
                    <text
                      x="180"
                      y="105"
                      textAnchor="middle"
                      className="compass-label"
                    >
                      T
                    </text>
                    <text
                      x="100"
                      y="186"
                      textAnchor="middle"
                      className="compass-label"
                    >
                      S
                    </text>
                    <text
                      x="20"
                      y="105"
                      textAnchor="middle"
                      className="compass-label"
                    >
                      B
                    </text>
                    <g transform="rotate(294.5 100 100)">
                      <polygon points="100,28 108,100 92,100" fill="#1a6fa8" />
                      <polygon points="100,172 106,100 94,100" fill="#cbd5e1" />
                    </g>
                    <circle cx="100" cy="100" r="10" fill="#1a2840" />
                  </svg>
                  <div>
                    <div className="qibla-deg">294,5°</div>
                    <p className="muted-text small-text">
                      <strong>Barat Laut</strong> menuju Ka&apos;bah dari
                      Mandungan, Trangsan, Gatak (-7.5823, 110.7354). Pernah
                      menjalani pengukuran ulang arah kiblat bersama tim falak
                      CASA Assalaam.
                    </p>
                  </div>
                </div>
              </div>

              <div className="panel">
                <span className="dkm-eyebrow">Data SIMAS Kemenag</span>
                <h2 className="dkm-section-title">Fasilitas Masjid</h2>
                <div className="dkm-divider" />
                <div className="facility-grid">
                  {FASILITAS_SIMAS.map((nama) => (
                    <div key={nama} className="facility-pill">
                      <span className="facility-icon" aria-hidden="true">
                        <CheckCircleIcon width={17} height={17} />
                      </span>
                      <span>{nama}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* KETUA MASJID & TAKMIR */}
          <section className="dkm-section dkm-section-white">
            <div className="container">
              <div className="section-head">
                <div>
                  <span className="dkm-eyebrow">Kepengurusan</span>
                  <h2 className="dkm-section-title">Ketua Masjid & Takmir</h2>
                  <div className="dkm-divider" />
                </div>
                <Link to="/profil" className="link-more">
                  Profil lengkap →
                </Link>
              </div>

              {pengurus.length === 0 ? (
                <EmptyState message="Data pengurus takmir sedang dikonfirmasi." />
              ) : (
                <div className="card-grid card-grid--3">
                  {pengurus.slice(0, 3).map((item) => (
                    <article key={item.id} className="card card--person">
                      {item.foto ? (
                        <img
                          src={item.foto}
                          alt={item.nama}
                          className="person-avatar"
                        />
                      ) : (
                        <div
                          className="person-avatar-placeholder"
                          aria-hidden="true"
                        >
                          {item.nama.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="card-body">
                        <h3 className="card-title">{item.nama}</h3>
                        <p className="person-role">{item.jabatan}</p>
                        <p className="card-meta">Periode: {item.periode}</p>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <div className="takmir-summary-box">
                <div className="takmir-summary-head">
                  <h3>Struktur Personel Masjid (Data SIMAS Kemenag)</h3>
                  <p className="muted-text small-text">
                    SIMAS Kemenag mencatat 15 pengurus takmir secara jumlah.
                    Nama lengkap serta foto masing-masing pengurus dapat
                    dilengkapi melalui halaman <Link to="/kelola">Kelola</Link>{" "}
                    setelah konfirmasi resmi dengan takmir masjid.
                  </p>
                </div>
                <div className="takmir-counts-grid">
                  <div className="takmir-count-pill">
                    <strong>15 Orang</strong>
                    <span>Pengurus / Takmir</span>
                  </div>
                  <div className="takmir-count-pill">
                    <strong>3 Orang</strong>
                    <span>Imam Masjid</span>
                  </div>
                  <div className="takmir-count-pill">
                    <strong>10 Orang</strong>
                    <span>Khatib Jumat</span>
                  </div>
                  <div className="takmir-count-pill">
                    <strong>2 Orang</strong>
                    <span>Muazin</span>
                  </div>
                  <div className="takmir-count-pill">
                    <strong>17 Orang</strong>
                    <span>Remaja Masjid</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* LAYANAN & KEGIATAN */}
          <section className="dkm-section dkm-section-tinted">
            <div className="container">
              <div className="section-head">
                <div>
                  <span className="dkm-eyebrow">Aktivitas & Ibadah</span>
                  <h2 className="dkm-section-title">
                    Layanan & Kegiatan Masjid
                  </h2>
                  <div className="dkm-divider" />
                </div>
                <Link to="/layanan" className="link-more">
                  Lihat semua →
                </Link>
              </div>
              {layanan.length === 0 ? (
                <EmptyState message="Belum ada data layanan/kegiatan." />
              ) : (
                <div className="card-grid card-grid--3">
                  {layanan.map((item) => (
                    <article key={item.id} className="card">
                      {item.gambar && (
                        <img
                          src={item.gambar}
                          alt={item.nama}
                          className="card-img"
                        />
                      )}
                      <div className="card-body">
                        <h3 className="card-title">{item.nama}</h3>
                        <p className="card-text">{item.ringkasan}</p>
                        <Link
                          to={`/layanan/${item.slug}`}
                          className="card-link"
                        >
                          Selengkapnya →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="container dkm-quran-wrap">
            <div className="dkm-quran-box">
              <p className="dkm-quran-arabic" dir="rtl" lang="ar">
                إِنَّمَا يَعْمُرُ مَسَاجِدَ اللَّهِ مَنْ آمَنَ بِاللَّهِ وَالْيَوْمِ الْآخِرِ
              </p>
              <p className="dkm-quran-trans">
                “Sesungguhnya yang memakmurkan masjid-masjid Allah hanyalah
                orang-orang yang beriman kepada Allah dan hari akhir...” (QS.
                At-Taubah: 18)
              </p>
            </div>
          </section>

          {/* BERITA TERBARU */}
          <section className="dkm-section dkm-section-white">
            <div className="container">
              <div className="section-head">
                <div>
                  <span className="dkm-eyebrow">Kabar Terkini</span>
                  <h2 className="dkm-section-title">Berita & Dokumentasi</h2>
                  <div className="dkm-divider" />
                </div>
                <Link to="/berita" className="link-more">
                  Semua berita →
                </Link>
              </div>
              {berita.length === 0 ? (
                <EmptyState message="Belum ada berita yang diterbitkan." />
              ) : (
                <div className="card-grid card-grid--3">
                  {berita.map((item) => (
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
                        <h3 className="card-title">{item.judul}</h3>
                        <p className="card-text">{item.ringkasan}</p>
                        <Link
                          to={`/berita/${item.slug}`}
                          className="card-link"
                        >
                          Baca berita →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* AGENDA MENDATANG */}
          <section className="dkm-section dkm-section-tinted">
            <div className="container">
              <div className="section-head">
                <div>
                  <span className="dkm-eyebrow">Jadwal</span>
                  <h2 className="dkm-section-title">Agenda Mendatang</h2>
                  <div className="dkm-divider" />
                </div>
                <Link to="/agenda" className="link-more">
                  Lihat semua agenda →
                </Link>
              </div>
              {agenda.length === 0 ? (
                <EmptyState message="Belum ada agenda mendatang yang dijadwalkan. Takmir dapat menambahkan jadwal melalui halaman Kelola." />
              ) : (
                <div className="agenda-list">
                  {agenda.map((item) => (
                    <article key={item.id} className="agenda-item">
                      <div className="agenda-date">
                        {formatTanggalWaktu(item.waktu_mulai)}
                      </div>
                      <div>
                        <h3 className="agenda-title">{item.nama_kegiatan}</h3>
                        <p className="agenda-place">Tempat: {item.tempat}</p>
                        {item.keterangan && (
                          <p className="agenda-desc">{item.keterangan}</p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* LOKASI & PETA */}
          <section id="lokasi" className="dkm-section dkm-section-map">
            <div className="container dkm-map-grid">
              <div className="dkm-map-wrapper">
                <iframe
                  title="Peta Lokasi Masjid Kasyful Hikmah Mandungan Trangsan Gatak"
                  src={OSM_EMBED_URL}
                  className="dkm-map-iframe"
                  loading="lazy"
                />
              </div>

              <div className="dkm-address-card">
                <span className="dkm-eyebrow">Lokasi & Arah</span>
                <h2 className="dkm-section-title">Kunjungi Masjid</h2>
                <div className="dkm-divider" />
                <p className="dkm-desc-body">{profil?.alamat}</p>
                <p className="muted-text small-text">
                  Koordinat: -7.5823, 110.7354 · Kecamatan Gatak, Kabupaten
                  Sukoharjo
                </p>
                <div className="dkm-address-actions">
                  <a
                    href={GOOGLE_MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn--pill btn--sky"
                  >
                    Buka di Google Maps ↗
                  </a>
                  <Link to="/kontak" className="btn btn--pill btn--outline">
                    Kirim Pesan ke Takmir
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
