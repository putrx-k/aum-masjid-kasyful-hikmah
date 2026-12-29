import { useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "../components/StateViews";
import { fetchAgenda } from "../lib/api";
import { formatTanggalWaktu } from "../lib/formatDate";
import { usePageMeta } from "../lib/usePageMeta";
import type { Agenda } from "../types";

export function AgendaPage() {
  const [akanDatang, setAkanDatang] = useState<Agenda[]>([]);
  const [selesai, setSelesai] = useState<Agenda[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  usePageMeta(
    "Agenda — Masjid Kasyful Hikmah",
    "Jadwal agenda mendatang dan catatan kegiatan yang telah terlaksana di Masjid Kasyful Hikmah."
  );

  const loadAgenda = async () => {
    setLoading(true);
    setError(null);
    try {
      const [upcomingRes, finishedRes] = await Promise.all([
        fetchAgenda("akan-datang"),
        fetchAgenda("selesai"),
      ]);
      setAkanDatang(upcomingRes);
      setSelesai(finishedRes);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat daftar agenda."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAgenda();
  }, []);

  return (
    <div className="container section">
      <div className="page-header">
        <h1 className="page-title">Agenda Kegiatan</h1>
        <p className="page-subtitle">
          Informasi agenda kegiatan yang akan datang maupun yang telah
          terlaksana.
        </p>
      </div>

      {loading ? (
        <LoadingState message="Memuat daftar agenda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadAgenda()} />
      ) : (
        <div className="agenda-sections">
          <section>
            <h2 className="section-title">Agenda Akan Datang</h2>
            {akanDatang.length === 0 ? (
              <EmptyState message="Belum ada agenda mendatang yang dijadwalkan secara resmi." />
            ) : (
              <div className="agenda-list">
                {akanDatang.map((item) => (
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
          </section>

          <section>
            <h2 className="section-title">Agenda Sudah Terlaksana</h2>
            {selesai.length === 0 ? (
              <EmptyState message="Belum ada catatan agenda yang selesai." />
            ) : (
              <div className="agenda-list">
                {selesai.map((item) => (
                  <article
                    key={item.id}
                    className="agenda-item agenda-item--past"
                  >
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
          </section>
        </div>
      )}
    </div>
  );
}
