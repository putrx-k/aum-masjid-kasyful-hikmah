"""Layanan jadwal sholat harian dan bulanan Masjid Kasyful Hikmah (Mandungan, Trangsan, Gatak)."""

import json
import math
from calendar import monthrange
from datetime import date, datetime, timedelta
from urllib.error import URLError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

from django.core.cache import cache

LATITUDE = -7.5823096
LONGITUDE = 110.7354287
TIMEZONE_OFFSET = 7  # WIB (GMT+7)
WIB = ZoneInfo("Asia/Jakarta")

NAMA_BULAN_ID = [
    "",
    "JANUARI",
    "FEBRUARI",
    "MARET",
    "APRIL",
    "MEI",
    "JUNI",
    "JULI",
    "AGUSTUS",
    "SEPTEMBER",
    "OKTOBER",
    "NOVEMBER",
    "DESEMBER",
]


def _clean_time(raw: str) -> str:
    """Membersihkan suffix zona waktu seperti '04:12 (WIB)' menjadi '04:12'."""
    return raw.split(" ")[0].strip()[:5]


def _format_hours(hours: float) -> str:
    hours = (hours % 24 + 24) % 24
    total_minutes = round(hours * 60) % (24 * 60)
    hh = total_minutes // 60
    mm = total_minutes % 60
    return f"{hh:02d}:{mm:02d}"


def _compute_solar_times(target_date: date) -> dict[str, str]:
    """Menghitung perkiraan jadwal sholat Kemenag RI (Subuh 20°, Isya 18°) secara offline."""
    # Julian date pada tengah hari lokal
    y = target_date.year
    m = target_date.month
    d = target_date.day
    if m <= 2:
        y -= 1
        m += 12
    a = y // 100
    b = 2 - a + (a // 4)
    jd = int(365.25 * (y + 4716)) + int(30.6001 * (m + 1)) + d + b - 1524.5

    days_since_j2000 = jd - 2451545.0
    g = math.radians((357.529 + 0.98560028 * days_since_j2000) % 360)
    q = (280.459 + 0.98564736 * days_since_j2000) % 360
    l_sun = math.radians((q + 1.915 * math.sin(g) + 0.020 * math.sin(2 * g)) % 360)
    e = math.radians(23.439 - 0.00000036 * days_since_j2000)

    ra = math.degrees(math.atan2(math.cos(e) * math.sin(l_sun), math.cos(l_sun))) / 15.0
    ra = (ra % 24 + 24) % 24
    eq_time = (q / 15.0) - ra
    if eq_time > 12:
        eq_time -= 24
    elif eq_time < -12:
        eq_time += 24

    decl = math.asin(math.sin(e) * math.sin(l_sun))
    lat_rad = math.radians(LATITUDE)

    noon = 12.0 + TIMEZONE_OFFSET - (LONGITUDE / 15.0) - eq_time

    def _hour_angle(angle_deg: float) -> float:
        cos_val = (
            -math.sin(math.radians(angle_deg)) - math.sin(lat_rad) * math.sin(decl)
        ) / (math.cos(lat_rad) * math.cos(decl))
        cos_val = max(-1.0, min(1.0, cos_val))
        return math.degrees(math.acos(cos_val)) / 15.0

    # Ashar Shafi'i (panjang bayangan = 1 + tan(|lat - decl|))
    asr_alt = math.atan(1.0 / (1.0 + math.tan(abs(lat_rad - decl))))
    cos_asr = (math.sin(asr_alt) - math.sin(lat_rad) * math.sin(decl)) / (
        math.cos(lat_rad) * math.cos(decl)
    )
    cos_asr = max(-1.0, min(1.0, cos_asr))
    asr_ha = math.degrees(math.acos(cos_asr)) / 15.0

    # Ihtiyat standar Kemenag (+2 menit pada waktu sholat, maghrib 0.833° + 2 menit)
    subuh = noon - _hour_angle(20.0) + (2.0 / 60.0)
    imsak = subuh - (10.0 / 60.0)
    dzuhur = noon + (2.0 / 60.0)
    ashar = noon + asr_ha + (2.0 / 60.0)
    maghrib = noon + _hour_angle(0.833) + (2.0 / 60.0)
    isya = noon + _hour_angle(18.0) + (2.0 / 60.0)

    return {
        "imsak": _format_hours(imsak),
        "subuh": _format_hours(subuh),
        "dzuhur": _format_hours(dzuhur),
        "ashar": _format_hours(ashar),
        "maghrib": _format_hours(maghrib),
        "isya": _format_hours(isya),
    }


def _fetch_aladhan_month(year: int, month: int) -> list[dict] | None:
    url = (
        f"https://api.aladhan.com/v1/calendar/{year}/{month}"
        f"?latitude={LATITUDE}&longitude={LONGITUDE}&method=20"
    )
    try:
        req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urlopen(req, timeout=5) as resp:
            if resp.status != 200:
                return None
            payload = json.loads(resp.read().decode("utf-8"))
    except (URLError, TimeoutError, OSError, ValueError):
        return None

    rows = payload.get("data")
    if not isinstance(rows, list):
        return None

    result: list[dict] = []
    for item in rows:
        timings = item.get("timings", {})
        date_info = item.get("date", {})
        greg = date_info.get("gregorian", {})
        hijri = date_info.get("hijri", {})
        hijri_month = hijri.get("month", {}).get("en", "")
        result.append(
            {
                "tanggal": f"{greg.get('day', '').zfill(2)}-{greg.get('month', {}).get('number', month):02d}-{greg.get('year', year)}",
                "iso_date": f"{greg.get('year', year)}-{int(greg.get('month', {}).get('number', month)):02d}-{int(greg.get('day', 1)):02d}",
                "hijriah": f"{hijri.get('day', '')} {hijri_month} {hijri.get('year', '')}".strip(),
                "imsak": _clean_time(timings.get("Imsak", "")),
                "subuh": _clean_time(timings.get("Fajr", "")),
                "dzuhur": _clean_time(timings.get("Dhuhr", "")),
                "ashar": _clean_time(timings.get("Asr", "")),
                "maghrib": _clean_time(timings.get("Maghrib", "")),
                "isya": _clean_time(timings.get("Isha", "")),
            }
        )
    return result


def get_monthly_prayer_schedule(year: int | None = None, month: int | None = None) -> dict:
    """Mengembalikan jadwal sholat bulanan dengan cache + fallback astronomis offline."""
    now = datetime.now(WIB)
    target_year = year or now.year
    target_month = month or now.month
    cache_key = f"jadwal_sholat_{target_year}_{target_month}"

    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    days = _fetch_aladhan_month(target_year, target_month)
    source = "Kemenag RI (via Aladhan API)"

    if not days:
        source = "Perhitungan Astronomis Kemenag RI (Subuh 20°, Isya 18°)"
        num_days = monthrange(target_year, target_month)[1]
        days = []
        for day_num in range(1, num_days + 1):
            d = date(target_year, target_month, day_num)
            times = _compute_solar_times(d)
            days.append(
                {
                    "tanggal": f"{day_num:02d}-{target_month:02d}-{target_year}",
                    "iso_date": d.isoformat(),
                    "hijriah": "—",
                    **times,
                }
            )

    payload = {
        "lokasi": "Masjid Kasyful Hikmah, Mandungan, Trangsan, Gatak, Sukoharjo",
        "bulan_label": f"{NAMA_BULAN_ID[target_month]} {target_year}",
        "koordinat": f"{LATITUDE}, {LONGITUDE}",
        "zona_waktu": "WIB (GMT+7)",
        "sumber": source,
        "hari_ini": now.date().isoformat(),
        "jadwal": days,
    }
    cache.set(cache_key, payload, timeout=60 * 60 * 6)
    return payload
