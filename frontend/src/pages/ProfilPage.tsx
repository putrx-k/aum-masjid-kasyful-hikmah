import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import type { LayoutOutletContext } from "../components/Layout";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { fetchPengurus } from "../lib/api";
import { usePageMeta } from "../lib/usePageMeta";
import type { Pengurus } from "../types";

export function ProfilPage() {
  const { profil, profilLoading, profilError, reloadProfil } =
    useOutletContext<LayoutOutletContext>();

  const [pengurus, setPengurus] = useState<Pengurus[]>([]);
  const [loadingPengurus, setLoadingPengurus] = useState(true);
  const [errorPengurus, setErrorPengurus] = useState<string | null>(null);

  usePageMeta(
    profil ? `Profil — ${profil.nama}` : "Profil — Masjid Kasyful Hikmah",
    "Tentang, sejarah, visi, misi, dan susunan takmir Masjid Kasyful Hikmah Mandungan, Trangsan, Gatak."
  );

  const loadPengurus = async () => {
    setLoadingPengurus(true);
    setErrorPengurus(null);
    try {
      const data = await fetchPengurus();
      setPengurus(data);
    } catch (err) {
      setErrorPengurus(
        err instanceof Error ? err.message : "Gagal memuat daftar pengurus."
      );
    } finally {
      setLoadingPengurus(false);
    }
  };

  useEffect(() => {
    void loadPengurus();
  }, []);

  if (profilLoading && !profil) {
    return (
      <div className="container section">
        <LoadingState message="Memuat profil organisasi..." />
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

  const misiItems = (profil?.misi || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="container section">
      <div className="page-header">
        <span className="badge">{profil?.jenis}</span>
        <h1 className="page-title">{profil?.nama}</h1>
        <p className="page-subtitle">
          {profil?.organisasi_induk} · {profil?.tagline}
        </p>
      </div>

      <div className="prose-grid">
        <section className="panel">
          <h2>Tentang Kami</h2>
          <p>{profil?.tentang}</p>

          <h2>Sejarah</h2>
          <p>{profil?.sejarah}</p>
        </section>

        <section className="panel panel--accent">
          <h2>Visi</h2>
          <blockquote className="vision-quote">{profil?.visi}</blockquote>

          <h2>Misi</h2>
          {misiItems.length === 0 ? (
            <p>Belum tersedia.</p>
          ) : (
            <ol className="mission-list">
              {misiItems.map((misi, index) => (
                <li key={index}>{misi}</li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="section-inner">
        <h2 className="section-title">Takmir & Pengurus</h2>
        <p className="muted-text small-text">
          Berdasarkan SIMAS Kemenag RI (ID 01.4.14.11.11.000109), tercatat 15
          pengurus takmir, 3 imam, 10 khatib, 2 muazin, dan 17 remaja masjid.
          Daftar nama dan foto individu ditampilkan sesuai data yang telah
          dikonfirmasi resmi.
        </p>
        {loadingPengurus ? (
          <LoadingState message="Memuat data pengurus..." />
        ) : errorPengurus ? (
          <ErrorState
            message={errorPengurus}
            onRetry={() => void loadPengurus()}
          />
        ) : pengurus.length === 0 ? (
          <EmptyState message="Data pengurus belum tersedia." />
        ) : (
          <div className="card-grid card-grid--3">
            {pengurus.map((item) => (
              <article key={item.id} className="card card--person">
                {item.foto ? (
                  <img
                    src={item.foto}
                    alt={item.nama}
                    className="person-avatar"
                  />
                ) : (
                  <div className="person-avatar-placeholder" aria-hidden="true">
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
      </section>
    </div>
  );
}
