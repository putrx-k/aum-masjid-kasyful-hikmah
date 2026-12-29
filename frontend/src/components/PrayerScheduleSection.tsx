import { useMemo, useState } from "react";
import type { JadwalSholatHarian, JadwalSholatResponse } from "../types";
import { ClockIcon, CopyIcon } from "./Icons";

export interface NextPrayerCountdown {
  name: string;
  time: string;
  hours: number;
  minutes: number;
  seconds: number;
  shortText: string;
  longText: string;
  digitalText: string;
}

export function computeNextPrayer(
  todayRow: JadwalSholatHarian | undefined,
  now: Date
): NextPrayerCountdown | null {
  if (!todayRow) return null;
  const slots: Array<{ name: string; time: string }> = [
    { name: "Imsak", time: todayRow.imsak },
    { name: "Subuh", time: todayRow.subuh },
    { name: "Dzuhur", time: todayRow.dzuhur },
    { name: "Ashar", time: todayRow.ashar },
    { name: "Maghrib", time: todayRow.maghrib },
    { name: "Isya'", time: todayRow.isya },
  ];

  const nowSeconds =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  let targetSlot: { name: string; time: string; diffSeconds: number } | null =
    null;

  for (const slot of slots) {
    const [hh, mm] = slot.time.split(":").map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
    const slotSeconds = hh * 3600 + mm * 60;
    if (slotSeconds > nowSeconds) {
      targetSlot = {
        name: slot.name,
        time: slot.time,
        diffSeconds: slotSeconds - nowSeconds,
      };
      break;
    }
  }

  if (!targetSlot) {
    const [subuhH, subuhM] = todayRow.subuh.split(":").map(Number);
    if (!Number.isNaN(subuhH) && !Number.isNaN(subuhM)) {
      const diffSeconds = 24 * 3600 - nowSeconds + subuhH * 3600 + subuhM * 60;
      targetSlot = {
        name: "Subuh",
        time: todayRow.subuh,
        diffSeconds,
      };
    }
  }

  if (!targetSlot) return null;

  const total = targetSlot.diffSeconds;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  const digitalText = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const shortText =
    hours > 0 ? `${hours}j ${minutes}m lagi` : `${minutes}m ${seconds}d lagi`;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} jam`);
  if (minutes > 0 || hours > 0) parts.push(`${minutes} menit`);
  parts.push(`${seconds} detik`);

  return {
    name: targetSlot.name,
    time: targetSlot.time,
    hours,
    minutes,
    seconds,
    shortText,
    longText: `kurang ${parts.join(" ")}`,
    digitalText,
  };
}

function formatDateHeading(now: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
}

function formatClockOnly(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(
    now.getSeconds()
  )}`;
}

interface PrayerScheduleSectionProps {
  jadwalData: JadwalSholatResponse;
  todayRow: JadwalSholatHarian;
  nextPrayer: NextPrayerCountdown | null;
  nowTick: Date;
}

export function PrayerScheduleSection({
  jadwalData,
  todayRow,
  nextPrayer,
  nowTick,
}: PrayerScheduleSectionProps) {
  const [showFullMonth, setShowFullMonth] = useState(false);
  const [copied, setCopied] = useState(false);

  const displayedSchedule = useMemo(() => {
    if (showFullMonth) return jadwalData.jadwal;
    const todayIdx = jadwalData.jadwal.findIndex(
      (row) => row.iso_date === jadwalData.hari_ini
    );
    const start = Math.max(0, todayIdx === -1 ? 0 : todayIdx - 1);
    return jadwalData.jadwal.slice(start, start + 7);
  }, [jadwalData, showFullMonth]);

  const handleCopySchedule = async () => {
    const text = [
      `Jadwal Sholat & Adzan — Masjid Kasyful Hikmah`,
      `Mandungan, Trangsan, Gatak, Sukoharjo (${todayRow.tanggal})`,
      `• Imsak   : ${todayRow.imsak} WIB`,
      `• Subuh   : ${todayRow.subuh} WIB`,
      `• Dzuhur  : ${todayRow.dzuhur} WIB`,
      `• Ashar   : ${todayRow.ashar} WIB`,
      `• Maghrib : ${todayRow.maghrib} WIB`,
      `• Isya'   : ${todayRow.isya} WIB`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="jadwal-sholat" className="dkm-section dkm-section-white">
      <div className="container">
        <div className="dkm-center-head">
          <span className="dkm-eyebrow">Waktu Adzan & Sholat</span>
          <h2 className="dkm-section-title">
            Jadwal Sholat Masjid Kasyful Hikmah
          </h2>
          <div className="dkm-divider dkm-divider--center" />
          <p className="muted-text small-text">
            Wilayah Kec. Gatak, Kab. Sukoharjo · Koordinat {jadwalData.koordinat}
          </p>
        </div>

        {/* Jam Besar & Hitung Mundur Adzan ala NU Online */}
        <div className="nu-clock-board" role="status" aria-live="polite">
          <div className="nu-clock-main">
            <span className="nu-clock-eyebrow">Waktu Setempat (WIB)</span>
            <div className="nu-clock-time">
              {formatClockOnly(nowTick)} <span className="nu-clock-zone">WIB</span>
            </div>
            <div className="nu-clock-date">
              {formatDateHeading(nowTick)}
              {todayRow.hijriah !== "—" ? ` · ${todayRow.hijriah}` : ""}
            </div>
          </div>

          {nextPrayer && (
            <div className="nu-countdown-panel">
              <div className="nu-countdown-head">
                <ClockIcon width={18} height={18} />
                <span>
                  Menuju Adzan <strong>{nextPrayer.name}</strong> ({nextPrayer.time} WIB)
                </span>
              </div>
              <div className="nu-countdown-digits">-{nextPrayer.digitalText}</div>
              <div className="nu-countdown-footer">
                <span className="nu-countdown-words">
                  {nextPrayer.name} {nextPrayer.longText}
                </span>
                <button
                  type="button"
                  className="btn btn--pill btn--outline btn--sm adzan-copy-btn"
                  onClick={() => void handleCopySchedule()}
                >
                  <CopyIcon width={14} height={14} />
                  <span>{copied ? "Jadwal Tersalin" : "Salin Jadwal"}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="prayer-today-grid">
          {[
            { key: "Imsak", val: todayRow.imsak },
            { key: "Subuh", val: todayRow.subuh },
            { key: "Dzuhur", val: todayRow.dzuhur },
            { key: "Ashar", val: todayRow.ashar },
            { key: "Maghrib", val: todayRow.maghrib },
            { key: "Isya'", val: todayRow.isya },
          ].map((item) => {
            const isNext = nextPrayer?.name === item.key;
            return (
              <div
                key={item.key}
                className={`prayer-card ${isNext ? "prayer-card--active" : ""}`}
              >
                <span className="prayer-name">{item.key}</span>
                <span className="prayer-time">{item.val}</span>
                {isNext ? (
                  <span className="prayer-badge">-{nextPrayer?.digitalText}</span>
                ) : (
                  <span className="prayer-unit">WIB</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="dkm-prayer-table-wrap">
          <div className="dkm-prayer-banner">
            <strong>{jadwalData.bulan_label}</strong>
            <span>
              {todayRow.hijriah !== "—" ? todayRow.hijriah : "Kalender Masehi"}
            </span>
          </div>
          <div className="dkm-prayer-subbanner">
            <span>
              {jadwalData.lokasi} · Sumber: {jadwalData.sumber}
            </span>
          </div>
          <div className="table-wrap">
            <table className="dkm-prayer-table">
              <thead>
                <tr>
                  <th>Tgl Masehi</th>
                  <th>Hijriah</th>
                  <th>Imsak</th>
                  <th>Shubuh</th>
                  <th>Dzuhur</th>
                  <th>Ashar</th>
                  <th>Maghrib</th>
                  <th>Isya&apos;</th>
                </tr>
              </thead>
              <tbody>
                {displayedSchedule.map((row) => {
                  const isToday = row.iso_date === jadwalData.hari_ini;
                  return (
                    <tr
                      key={row.iso_date}
                      className={isToday ? "today-row" : undefined}
                    >
                      <td>
                        <strong>{row.tanggal}</strong>
                        {isToday && <span className="today-tag">Hari Ini</span>}
                      </td>
                      <td>{row.hijriah}</td>
                      <td>{row.imsak}</td>
                      <td>{row.subuh}</td>
                      <td>{row.dzuhur}</td>
                      <td>{row.ashar}</td>
                      <td>{row.maghrib}</td>
                      <td>{row.isya}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="dkm-table-toggle">
          <button
            type="button"
            className="btn btn--pill btn--outline"
            onClick={() => setShowFullMonth((prev) => !prev)}
          >
            {showFullMonth
              ? "Ringkas Jadwal (7 Hari)"
              : `Tampilkan Jadwal Bulan Ini (${jadwalData.jadwal.length} hari)`}
          </button>
        </div>
      </div>
    </section>
  );
}
