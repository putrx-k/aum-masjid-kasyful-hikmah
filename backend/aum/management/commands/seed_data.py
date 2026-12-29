"""Management command untuk mengisi data riil Masjid Kasyful Hikmah Mandungan, Trangsan, Gatak."""

from datetime import datetime
from io import BytesIO
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw, ImageFilter

from aum.models import (
    Agenda,
    Berita,
    Layanan,
    Pengurus,
    Profil,
    TautanTerkait,
)

WIB = ZoneInfo("Asia/Jakarta")
SEED_ASSETS_DIR = Path(__file__).resolve().parent.parent.parent / "seed_assets"

KIBLAT_PHOTO_URL = (
    "https://pakarfisika.wordpress.com/wp-content/uploads/2009/07/"
    "arah_kiblat_masjid_kasyful_hikmah_mandungan_trngsan_gatak_sukoharjo_by_pakarfisika.jpg"
)

# Foto asli berlisensi terbuka (Wikimedia Commons, bebas wajah manusia)
WIKIMEDIA_PHOTOS = {
    "masjid_luar": (
        "https://upload.wikimedia.org/wikipedia/commons/a/ae/Masjid_Gedhe_Kauman_2022_-_from_outside.jpg",
        "foto-masjid-jawa-luar.jpg",
    ),
    "masjid_dalam": (
        "https://upload.wikimedia.org/wikipedia/commons/2/2e/Bagian_Dalam_Mesjid_Gedhe_Kauman_Yogya.jpg",
        "foto-masjid-interior-mimbar.jpg",
    ),
    "quran_mushaf": (
        "https://upload.wikimedia.org/wikipedia/commons/9/91/Quran-Mus%27haf_Al_Tajweed.jpg",
        "foto-alquran-tajwid.jpg",
    ),
    "kolam_wudhu": (
        "https://upload.wikimedia.org/wikipedia/commons/2/2d/Situs_Kolam_Wudlu_Bersejarah_Masjid_Agung_Demak.jpg",
        "foto-pelataran-wudhu-masjid.jpg",
    ),
}


def _download_photo(url: str, filename: str) -> ContentFile | None:
    """Mengunduh foto publik terverifikasi tanpa wajah; mengembalikan None jika gagal/offline."""
    try:
        req = Request(
            url,
            headers={
                "User-Agent": "AUM-Website-Seed/1.0 (https://github.com/tif1336; student project)"
            },
        )
        with urlopen(req, timeout=15) as response:
            if response.status == 200:
                return ContentFile(response.read(), name=filename)
    except (URLError, TimeoutError, OSError):
        return None
    return None


def _load_seed_asset(filename: str) -> ContentFile | None:
    """Membaca berkas gambar dari aum/seed_assets jika tersedia."""
    asset_path = SEED_ASSETS_DIR / filename
    if asset_path.is_file():
        return ContentFile(asset_path.read_bytes(), name=filename)
    return None


def _censor_faces_asset(
    source_filename: str,
    output_filename: str,
    boxes: list[tuple[float, float, float, float]],
) -> ContentFile | None:
    """Memuat foto asli Masjid Kasyful Hikmah dan menyensor area wajah/jamaah demi privasi."""
    asset_path = SEED_ASSETS_DIR / source_filename
    if not asset_path.is_file():
        return None

    with Image.open(asset_path) as img:
        rgb = img.convert("RGB")
        width, height = rgb.size
        for x1_r, y1_r, x2_r, y2_r in boxes:
            left = max(0, int(x1_r * width))
            top = max(0, int(y1_r * height))
            right = min(width, int(x2_r * width))
            bottom = min(height, int(y2_r * height))
            if right <= left or bottom <= top:
                continue
            region = rgb.crop((left, top, right, bottom))
            # Pixelate + blur agar wajah tidak dapat dikenali
            rw, rh = region.size
            blocks_w = max(4, rw // 24)
            blocks_h = max(4, rh // 24)
            censored = (
                region.resize((blocks_w, blocks_h), Image.Resampling.BILINEAR)
                .resize((rw, rh), Image.Resampling.NEAREST)
                .filter(ImageFilter.GaussianBlur(radius=10))
            )
            rgb.paste(censored, (left, top))

        out_buf = BytesIO()
        rgb.save(out_buf, format="JPEG", quality=88)
        return ContentFile(out_buf.getvalue(), name=output_filename)


REAL_MASJID_PHOTOS = {
    "gerbang": (
        "kasyful-gerbang.webp",
        "masjid-kasyful-hikmah-gerbang.jpg",
        [
            (0.62, 0.53, 1.00, 0.75),
            (0.22, 0.55, 0.58, 0.82),
        ],
    ),
    "interior": (
        "kasyful-interior.jpg",
        "masjid-kasyful-hikmah-interior.jpg",
        [
            (0.00, 0.48, 0.11, 0.62),
            (0.15, 0.48, 0.52, 0.65),
            (0.51, 0.44, 0.63, 0.60),
            (0.54, 0.49, 1.00, 0.68),
        ],
    ),
    "tpa": (
        "kasyful-tpa.jpg",
        "masjid-kasyful-hikmah-tpa.jpg",
        [
            (0.10, 0.33, 0.99, 0.59),
            (0.10, 0.46, 0.38, 0.66),
        ],
    ),
    "lingkungan": (
        "kasyful-gotong-royong.webp",
        "masjid-kasyful-hikmah-lingkungan.jpg",
        [
            (0.15, 0.38, 0.72, 0.59),
        ],
    ),
}


def _generate_banner_png(
    filename: str,
    width: int,
    height: int,
    bg_color: tuple[int, int, int],
    accent_color: tuple[int, int, int],
) -> ContentFile:
    """Membuat gambar PNG ilustratif bersih sebagai fallback offline."""
    img = Image.new("RGB", (width, height), bg_color)
    draw = ImageDraw.Draw(img)
    draw.polygon(
        [(0, height), (width * 0.45, height), (width * 0.2, 0), (0, 0)],
        fill=(
            max(0, bg_color[0] - 12),
            max(0, bg_color[1] - 18),
            max(0, bg_color[2] - 14),
        ),
    )
    draw.ellipse(
        (width - 260, -80, width + 80, 260),
        outline=accent_color,
        width=8,
    )
    draw.rectangle((48, height - 56, 240, height - 44), fill=accent_color)

    buffer = BytesIO()
    img.save(buffer, format="PNG")
    return ContentFile(buffer.getvalue(), name=filename)


class Command(BaseCommand):
    help = "Mengisi database dengan data riil Masjid Kasyful Hikmah (Mandungan, Trangsan, Gatak)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Hapus data konten lama sebelum mengisi ulang.",
        )

    def handle(self, *args, **options):
        if options["reset"]:
            Profil.objects.all().delete()
            Pengurus.objects.all().delete()
            Layanan.objects.all().delete()
            Berita.objects.all().delete()
            Agenda.objects.all().delete()
            TautanTerkait.objects.all().delete()
            self.stdout.write(self.style.WARNING("Data konten sebelumnya telah dihapus."))
        else:
            if Profil.objects.filter(nama="SMP Muhammadiyah 1 Gatak").exists():
                Profil.objects.all().delete()
                Pengurus.objects.all().delete()
                Layanan.objects.all().delete()
                Berita.objects.all().delete()
                Agenda.objects.all().delete()
                TautanTerkait.objects.all().delete()

        # 1. Profil (singleton) — bersumber dari SIMAS Kemenag ID 01.4.14.11.11.000109
        profil_defaults = {
            "nama": "Masjid Kasyful Hikmah",
            "nama_singkat": "Masjid Kasyful Hikmah",
            "jenis": Profil.JenisOrganisasi.AUM_LAINNYA,
            "organisasi_induk": "PCM Gatak / PDM Kabupaten Sukoharjo",
            "tagline": "Masjid Jami Bersejarah · Mandungan, Trangsan, Gatak",
            "tentang": (
                "Masjid Kasyful Hikmah adalah Masjid Jami yang berlokasi di Dukuh Mandungan "
                "RT 03 / RW 10, Desa Trangsan, Kecamatan Gatak, Kabupaten Sukoharjo, Provinsi Jawa Tengah. "
                "Berdasarkan data Sistem Informasi Masjid (SIMAS) Kementerian Agama RI dengan ID "
                "01.4.14.11.11.000109, masjid ini berdiri di atas tanah wakaf dan menyelenggarakan "
                "ibadah sholat fardhu, sholat Jumat, pengajian rutin, pendidikan TPA/Madrasah, "
                "kegiatan sosial ekonomi koperasi masjid, serta pemberdayaan ZISWAF."
            ),
            "sejarah": (
                "Berdasarkan pencatatan Sistem Informasi Masjid (SIMAS) Kementerian Agama RI, "
                "Masjid Kasyful Hikmah berdiri sejak tahun 1918 di atas tanah berstatus wakaf di "
                "Dukuh Mandungan, Desa Trangsan, Kecamatan Gatak, Kabupaten Sukoharjo. "
                "Dalam arsip kegiatan falakiyah Club Astronomi Santri Assalaam (CASA) tahun 2009 "
                "(yang juga mencatat sejarah pendirian bangunan pada era 1928), masjid bersejarah ini "
                "pernah menjalani pengukuran dan kalibrasi ulang arah kiblat guna menjaga ketepatan "
                "arah ibadah jamaah."
            ),
            "visi": (
                "Belum tersedia secara tertulis (menunggu konfirmasi resmi takmir Masjid Kasyful Hikmah)."
            ),
            "misi": "\n".join(
                [
                    "Menyelenggarakan ibadah sholat fardhu lima waktu dan sholat Jumat berjamaah secara tertib (sumber: SIMAS Kemenag).",
                    "Menyelenggarakan pengajian rutin, dakwah Islam/tabligh akbar, dan peringatan Hari Besar Islam (sumber: SIMAS Kemenag).",
                    "Mengelola pendidikan keagamaan TPA/Madrasah dan Pusat Kegiatan Belajar Masyarakat di ruang belajar masjid (sumber: SIMAS Kemenag).",
                    "Mengembangkan pemberdayaan Zakat, Infaq, Shodaqoh, Wakaf (ZISWAF) serta kegiatan sosial ekonomi koperasi masjid (sumber: SIMAS Kemenag).",
                ]
            ),
            "alamat": (
                "Dukuh Mandungan RT 03 / RW 10, Desa Trangsan, Kecamatan Gatak, "
                "Kabupaten Sukoharjo, Provinsi Jawa Tengah 57557"
            ),
            "telepon": "",
            "email": "",
            "jam_layanan": "Buka setiap waktu sholat fardhu (kontak resmi sekretariat menunggu konfirmasi takmir)",
            "angka_1_label": "Tahun Berdiri (SIMAS)",
            "angka_1_nilai": "1918",
            "angka_2_label": "Pengurus / Takmir",
            "angka_2_nilai": "15",
            "angka_3_label": "Remaja Masjid",
            "angka_3_nilai": "17",
        }

        profil = Profil.objects.first()
        if profil is None:
            profil = Profil.objects.create(**profil_defaults)
        else:
            for field, value in profil_defaults.items():
                setattr(profil, field, value)
            profil.save()

        # Hero mengutamakan foto asli Masjid Kasyful Hikmah (disensor wajah) lalu fallback Wikimedia/lokal
        src_g, out_g, boxes_g = REAL_MASJID_PHOTOS["gerbang"]
        hero_content = _censor_faces_asset(src_g, out_g, boxes_g)
        if hero_content is None:
            hero_url, hero_fname = WIKIMEDIA_PHOTOS["masjid_luar"]
            hero_content = _download_photo(hero_url, hero_fname) or _load_seed_asset(
                "masjid-kasyful-hikmah.jpg"
            )
        if hero_content is not None:
            profil.gambar_utama.save(
                getattr(hero_content, "name", out_g), hero_content, save=True
            )
        elif not profil.gambar_utama:
            profil.gambar_utama.save(
                "hero-masjid-kasyful-hikmah.png",
                _generate_banner_png(
                    "hero-masjid-kasyful-hikmah.png",
                    1200,
                    630,
                    bg_color=(26, 111, 168),
                    accent_color=(245, 200, 0),
                ),
                save=True,
            )

        # 2. Pengurus — tokoh yang tercatat pada dokumentasi publik (arsip CASA 2009 & spanduk Idulfitri 1442 H);
        # pengurus aktif lainnya dapat diperbarui lewat /kelola setelah konfirmasi resmi takmir masjid.
        pengurus_data = [
            {
                "nama": "KH. Drs. Djaiz Marjono (Mbah Kyai Jaiz Sardjono)",
                "jabatan": "Ketua Takmir (Tercatat pada Arsip 2009)",
                "periode": "Arsip 2009 (Konfirmasi Takmir Aktif)",
                "urutan": 1,
            },
            {
                "nama": "Bp. Sudarno, A.Ma",
                "jabatan": "Imam & Khatib (Sholat Idulfitri 1442 H)",
                "periode": "Mei 2021 (Dokumentasi Publik)",
                "urutan": 2,
            },
        ]
        for item in pengurus_data:
            Pengurus.objects.update_or_create(
                nama=item["nama"],
                defaults={
                    "jabatan": item["jabatan"],
                    "periode": item["periode"],
                    "urutan": item["urutan"],
                },
            )

        # 3. Layanan / Program (mengutamakan foto asli Masjid Kasyful Hikmah yang disensor wajahnya)
        layanan_data = [
            {
                "nama": "Ibadah Sholat Fardhu & Sholat Jumat",
                "ringkasan": (
                    "Pelayanan ibadah sholat fardhu lima waktu berjamaah dan sholat Jumat rutin "
                    "yang didukung 3 imam, 10 khatib, dan 2 muazin (data SIMAS Kemenag)."
                ),
                "deskripsi": (
                    "Berdasarkan data Sistem Informasi Masjid (SIMAS) Kementerian Agama RI, Masjid Kasyful "
                    "Hikmah secara rutin menyelenggarakan ibadah sholat fardhu dan sholat Jumat bagi masyarakat "
                    "Dukuh Mandungan dan sekitarnya.\n\n"
                    "Sarana ibadah dilengkapi tempat wudhu, kamar mandi/WC, penyejuk udara (AC), pembangkit "
                    "listrik/genset, serta sound system dan multimedia untuk menunjang kekhusyukan jamaah."
                ),
                "urutan": 1,
                "bg": (26, 111, 168),
                "real_key": "interior",
                "wiki_key": "masjid_dalam",
                "fallback": "ibadah-pagi.jpg",
            },
            {
                "nama": "Pengajian Rutin & Dakwah Islam",
                "ringkasan": (
                    "Penyelenggaraan pengajian rutin jamaah, tabligh akbar, serta peringatan Hari Besar "
                    "Islam (PHBI) di Masjid Kasyful Hikmah."
                ),
                "deskripsi": (
                    "Masjid Kasyful Hikmah berperan sebagai pusat pembinaan keislaman masyarakat Mandungan, "
                    "Desa Trangsan melalui kegiatan pengajian rutin, dakwah Islam/tabligh akbar, serta "
                    "peringatan Hari Besar Islam (PHBI) yang tercatat aktif dalam profil SIMAS Kemenag RI."
                ),
                "urutan": 2,
                "bg": (16, 94, 88),
                "real_key": "gerbang",
                "wiki_key": "masjid_luar",
                "fallback": "kultum-mimbar.jpg",
            },
            {
                "nama": "Pendidikan TPA, Madrasah & PKBM",
                "ringkasan": (
                    "Pembelajaran Al-Qur'an dan pendidikan keagamaan anak-remaja di ruang belajar "
                    "TPA/Madrasah serta Pusat Kegiatan Belajar Masyarakat."
                ),
                "deskripsi": (
                    "Masjid Kasyful Hikmah memiliki fasilitas ruang belajar (TPA/Madrasah) dan mencatat "
                    "kegiatan rutin pendidikan (TPA, Madrasah, serta Pusat Kegiatan Belajar Masyarakat) "
                    "yang melibatkan pembinaan generasi muda dan 17 remaja masjid menurut data SIMAS Kemenag."
                ),
                "urutan": 3,
                "bg": (22, 82, 104),
                "real_key": "tpa",
                "wiki_key": "quran_mushaf",
                "fallback": "kurikulum-kelas.jpg",
            },
            {
                "nama": "Pemberdayaan ZISWAF & Koperasi Masjid",
                "ringkasan": (
                    "Layanan pemberdayaan Zakat, Infaq, Shodaqoh, dan Wakaf (ZISWAF) serta kegiatan "
                    "sosial ekonomi berbasis koperasi masjid."
                ),
                "deskripsi": (
                    "Selain layanan peribadatan, SIMAS Kemenag mencatat bahwa Masjid Kasyful Hikmah "
                    "menyelenggarakan pemberdayaan Zakat, Infaq, Shodaqoh, dan Wakaf (ZISWAF) serta "
                    "kegiatan sosial ekonomi berupa koperasi masjid untuk mendukung kemaslahatan jamaah "
                    "dan warga sekitar."
                ),
                "urutan": 4,
                "bg": (34, 78, 65),
                "real_key": "lingkungan",
                "wiki_key": "kolam_wudhu",
                "fallback": "tahfidz-quran.jpg",
            },
        ]
        for idx, item in enumerate(layanan_data, start=1):
            layanan, _ = Layanan.objects.update_or_create(
                nama=item["nama"],
                defaults={
                    "ringkasan": item["ringkasan"],
                    "deskripsi": item["deskripsi"],
                    "urutan": item["urutan"],
                },
            )
            r_src, r_out, r_boxes = REAL_MASJID_PHOTOS[item["real_key"]]
            photo = _censor_faces_asset(r_src, r_out, r_boxes)
            if photo is None:
                wiki_url, wiki_fname = WIKIMEDIA_PHOTOS[item["wiki_key"]]
                photo = _download_photo(wiki_url, wiki_fname) or _load_seed_asset(
                    item["fallback"]
                )
            if photo is not None:
                layanan.gambar.save(getattr(photo, "name", r_out), photo, save=True)
            elif not layanan.gambar:
                fname = f"layanan-{idx}.png"
                layanan.gambar.save(
                    fname,
                    _generate_banner_png(
                        fname,
                        800,
                        500,
                        bg_color=item["bg"],
                        accent_color=(245, 200, 0),
                    ),
                    save=True,
                )

        # 4. Berita (foto real + citra falak resmi CASA WordPress)
        berita_data = [
            {
                "judul": "Profil Masjid Jami Kasyful Hikmah Mandungan Terdaftar di SIMAS Kemenag",
                "ringkasan": (
                    "Masjid Kasyful Hikmah di Mandungan RT 03/RW 10, Trangsan, Gatak tercatat sebagai "
                    "Masjid Jami berdiri tahun 1918 di atas tanah wakaf dengan 10 fasilitas dan 8 kegiatan rutin."
                ),
                "isi": (
                    "Berdasarkan data Sistem Informasi Masjid (SIMAS) Kementerian Agama Republik Indonesia "
                    "dengan nomor ID 01.4.14.11.11.000109, Masjid Kasyful Hikmah beralamat di Mandungan "
                    "RT.03 RW.10, Desa Trangsan, Kecamatan Gatak, Kabupaten Sukoharjo, Jawa Tengah.\n\n"
                    "Masjid bertipologi Masjid Jami ini tercatat berdiri sejak tahun 1918 di atas tanah "
                    "berstatus wakaf. Untuk menunjang kenyamanan jamaah, tersedia fasilitas sarana ibadah, "
                    "tempat wudhu, kamar mandi/WC, genset, sound system & multimedia, AC, ruang belajar "
                    "TPA/Madrasah, gudang, taman, dan area parkir.\n\n"
                    "Sumber: SIMAS Kemenag RI (simas.kemenag.go.id/profil/masjid/01.4.14.11.11.000109)."
                ),
                "tanggal_terbit": datetime(2025, 2, 10, 9, 0, tzinfo=WIB),
                "status": Berita.StatusTerbit.TERBIT,
                "bg": (26, 111, 168),
                "real_key": "interior",
                "photo_url": WIKIMEDIA_PHOTOS["masjid_dalam"][0],
                "photo_name": WIKIMEDIA_PHOTOS["masjid_dalam"][1],
                "fallback": "ibadah-pagi.jpg",
            },
            {
                "judul": "Sejarah Kalibrasi Arah Kiblat Masjid Kasyful Hikmah Bersama Tim Falak",
                "ringkasan": (
                    "Sebagai masjid bersejarah di Mandungan, Trangsan, Masjid Kasyful Hikmah pernah "
                    "menjalani pengukuran ulang arah kiblat bersama Club Astronomi Santri Assalaam (CASA)."
                ),
                "isi": (
                    "Dalam arsip dokumentasi falakiyah Club Astronomi Santri Assalaam (CASA) Surakarta "
                    "tanggal 4 Juli 2009, Masjid Kasyful Hikmah yang berlokasi di Dukuh Mandungan, Desa Trangsan, "
                    "Kecamatan Gatak menjadi lokasi praktik kajian ilmu falak dan pengukuran ulang arah kiblat.\n\n"
                    "Kegiatan tersebut diikuti bersama takmir masjid (KH. Drs. Djaiz Marjono) guna memastikan "
                    "ketepatan orientasi arah kiblat masjid bersejarah ini sesuai perhitungan astronomi dan geodesi Islam.\n\n"
                    "Sumber: Arsip Dokumentasi CASA Assalaam (pakarfisika.wordpress.com & blogcasa.wordpress.com)."
                ),
                "tanggal_terbit": datetime(2025, 1, 20, 10, 0, tzinfo=WIB),
                "status": Berita.StatusTerbit.TERBIT,
                "bg": (20, 90, 80),
                "real_key": None,
                "photo_url": KIBLAT_PHOTO_URL,
                "photo_name": "kiblat-masjid-kasyful-hikmah.jpg",
                "fallback": "tahfidz-quran.jpg",
            },
            {
                "judul": "Kegiatan Pendidikan TPA/Madrasah dan Pemberdayaan ZISWAF di Masjid Kasyful Hikmah",
                "ringkasan": (
                    "Selain ibadah harian, Masjid Kasyful Hikmah menjalankan kegiatan pendidikan "
                    "TPA/Madrasah, koperasi masjid, dan pengelolaan ZISWAF."
                ),
                "isi": (
                    "Dalam pencatatan SIMAS Kemenag RI, Masjid Kasyful Hikmah mengelola delapan ragam "
                    "kegiatan rutin kemakmuran masjid. Selain sholat fardhu, sholat Jumat, PHBI, dan "
                    "pengajian rutin, masjid juga membina pendidikan TPA/Madrasah dan PKBM.\n\n"
                    "Di bidang sosial-ekonomi umat, tercatat pula aktivitas pemberdayaan Zakat, Infaq, "
                    "Shodaqoh, dan Wakaf (ZISWAF) serta koperasi masjid yang melibatkan pengurus takmir "
                    "dan remaja masjid.\n\n"
                    "Sumber: SIMAS Kemenag RI (ID 01.4.14.11.11.000109)."
                ),
                "tanggal_terbit": datetime(2025, 1, 5, 8, 0, tzinfo=WIB),
                "status": Berita.StatusTerbit.TERBIT,
                "bg": (28, 76, 94),
                "real_key": "tpa",
                "photo_url": WIKIMEDIA_PHOTOS["quran_mushaf"][0],
                "photo_name": WIKIMEDIA_PHOTOS["quran_mushaf"][1],
                "fallback": "kurikulum-kelas.jpg",
            },
            {
                "judul": "Tipologi Masjid Jami Menurut Keputusan Menteri Agama dan SIMAS Kemenag",
                "ringkasan": (
                    "Masjid Kasyful Hikmah tercatat bertipologi Masjid Jami sesuai KMA No. 394 Tahun 2004 "
                    "sebagai pusat kegiatan keagamaan dan kemasyarakatan tingkat desa."
                ),
                "isi": (
                    "Berdasarkan informasi resmi pada portal Info Terkini SIMAS Kemenag RI, Kementerian Agama "
                    "mengklasifikasikan delapan tipologi masjid di Indonesia mengacu pada Keputusan Menteri Agama "
                    "(KMA) Nomor 394 Tahun 2004, mulai dari Masjid Negara, Masjid Nasional, Masjid Raya, Masjid Agung, "
                    "Masjid Besar, hingga Masjid Jami.\n\n"
                    "Masjid Kasyful Hikmah di Dukuh Mandungan, Desa Trangsan termasuk dalam tipologi Masjid Jami, "
                    "yakni masjid yang menjadi pusat peribadatan, sholat Jumat, serta pembinaan keislaman masyarakat "
                    "di wilayah desa/kelurahan.\n\n"
                    "Sumber: SIMAS Kemenag RI — Tipologi Masjid (simas.kemenag.go.id/page/news/5ece21abd370e)."
                ),
                "tanggal_terbit": datetime(2025, 1, 2, 9, 0, tzinfo=WIB),
                "status": Berita.StatusTerbit.TERBIT,
                "bg": (26, 111, 168),
                "real_key": "gerbang",
                "photo_url": WIKIMEDIA_PHOTOS["masjid_luar"][0],
                "photo_name": WIKIMEDIA_PHOTOS["masjid_luar"][1],
                "fallback": "kultum-mimbar.jpg",
            },
            {
                "judul": "Panduan SIMAS Kemenag: Verifikasi Arah Kiblat & Penggunaan Pengeras Suara",
                "ringkasan": (
                    "Rangkuman pedoman resmi Direktorat Urusan Agama Islam Kemenag RI mengenai verifikasi arah "
                    "kiblat oleh tim Kemenag serta penggunaan pengeras suara masjid."
                ),
                "isi": (
                    "Portal SIMAS Kemenag RI menyediakan panduan resmi bagi takmir masjid di seluruh Indonesia, "
                    "antara lain prosedur permohonan verifikasi arah kiblat oleh tim ahli Kemenag/Kanwil (menggunakan "
                    "teodolit, kompas, dan GPS), persyaratan pendaftaran Nomor ID Nasional Masjid melalui KUA setempat, "
                    "serta pedoman penggunaan pengeras suara berdasarkan SE Menteri Agama No. 5 Tahun 2022.\n\n"
                    "Masjid Kasyful Hikmah sendiri telah memiliki Nomor ID Nasional SIMAS 01.4.14.11.11.000109 "
                    "serta tercatat pernah menjalani pengukuran arah kiblat bersama tim falak.\n\n"
                    "Sumber: Info Terkini SIMAS Kemenag RI (simas.kemenag.go.id/page/news)."
                ),
                "tanggal_terbit": datetime(2024, 12, 20, 8, 30, tzinfo=WIB),
                "status": Berita.StatusTerbit.TERBIT,
                "bg": (16, 94, 88),
                "real_key": "lingkungan",
                "photo_url": WIKIMEDIA_PHOTOS["kolam_wudhu"][0],
                "photo_name": WIKIMEDIA_PHOTOS["kolam_wudhu"][1],
                "fallback": "tahfidz-quran.jpg",
            },
        ]
        for idx, item in enumerate(berita_data, start=1):
            berita, _ = Berita.objects.update_or_create(
                judul=item["judul"],
                defaults={
                    "ringkasan": item["ringkasan"],
                    "isi": item["isi"],
                    "tanggal_terbit": item["tanggal_terbit"],
                    "status": item["status"],
                },
            )
            photo = None
            if item["real_key"] is not None:
                r_src, r_out, r_boxes = REAL_MASJID_PHOTOS[item["real_key"]]
                photo = _censor_faces_asset(r_src, r_out, r_boxes)
            if photo is None:
                photo = _download_photo(
                    item["photo_url"], item["photo_name"]
                ) or _load_seed_asset(item["fallback"])
            if photo is not None:
                berita.gambar_sampul.save(
                    getattr(photo, "name", item["photo_name"]), photo, save=True
                )
            elif not berita.gambar_sampul:
                fname = f"berita-{idx}.png"
                berita.gambar_sampul.save(
                    fname,
                    _generate_banner_png(
                        fname,
                        1200,
                        630,
                        bg_color=item["bg"],
                        accent_color=(245, 200, 0),
                    ),
                    save=True,
                )

        # 5. Agenda (catatan kegiatan riil yang terverifikasi di Google Maps, YouTube & CASA Assalaam)
        agenda_data = [
            {
                "nama_kegiatan": "Sholat Idulfitri 1442 H Lingkungan Gersan – Mandungan",
                "waktu_mulai": datetime(2021, 5, 13, 6, 30, tzinfo=WIB),
                "tempat": "Masjid Kasyful Hikmah, Mandungan, Trangsan, Gatak",
                "keterangan": (
                    "Pelaksanaan Sholat Idulfitri 1442 H pukul 06.30 WIB dengan Imam & Khotib Bp. Sudarno, A.Ma "
                    "(khusus jamaah Lingkungan Gersan – Mandungan)."
                ),
            },
            {
                "nama_kegiatan": "Gerakan Bersih Masjid KUA Kecamatan Gatak di Masjid Kasyful Hikmah",
                "waktu_mulai": datetime(2020, 11, 11, 8, 0, tzinfo=WIB),
                "tempat": "Masjid Kasyful Hikmah, Mandungan, Trangsan, Gatak",
                "keterangan": (
                    "Kegiatan kerja bakti bersih masjid bersama KUA Kecamatan Gatak, Kabupaten Sukoharjo "
                    "(dokumentasi kanal YouTube Achmad Shobron)."
                ),
            },
            {
                "nama_kegiatan": "Pelaksanaan Sholat Idulfitri 1441 H (Protokol Pandemi)",
                "waktu_mulai": datetime(2020, 5, 24, 6, 30, tzinfo=WIB),
                "tempat": "Masjid Kasyful Hikmah, Mandungan, Trangsan, Gatak",
                "keterangan": (
                    "Pelaksanaan sholat Idulfitri 1441 H jamaah Mandungan pada masa pandemi "
                    "(dokumentasi kanal YouTube fahris Terapi herbal)."
                ),
            },
            {
                "nama_kegiatan": "Gotong Royong Rehabilitasi Atap & Lantai Masjid Kasyful Hikmah",
                "waktu_mulai": datetime(2020, 5, 19, 8, 0, tzinfo=WIB),
                "tempat": "Masjid Kasyful Hikmah, Mandungan, Trangsan, Gatak",
                "keterangan": (
                    "Renovasi bagian atap dan lantai masjid bersama warga dan jamaah Mandungan."
                ),
            },
            {
                "nama_kegiatan": "Doa Bersama Santri TPA Kasyful Hikmah",
                "waktu_mulai": datetime(2019, 11, 12, 16, 0, tzinfo=WIB),
                "tempat": "Ruang Belajar TPA Masjid Kasyful Hikmah, Mandungan",
                "keterangan": (
                    "Kegiatan doa bersama santri TPA Kasyful Hikmah (terdokumentasi November 2019)."
                ),
            },
            {
                "nama_kegiatan": "Pengukuran & Kalibrasi Ulang Arah Kiblat bersama CASA Assalaam",
                "waktu_mulai": datetime(2009, 7, 4, 9, 0, tzinfo=WIB),
                "tempat": "Masjid Kasyful Hikmah, Mandungan, Trangsan, Gatak",
                "keterangan": (
                    "Kajian ilmu falak dan kalibrasi arah kiblat bersama tim Club Astronomi Santri Assalaam (CASA)."
                ),
            },
        ]
        for item in agenda_data:
            Agenda.objects.update_or_create(
                nama_kegiatan=item["nama_kegiatan"],
                waktu_mulai=item["waktu_mulai"],
                defaults={
                    "tempat": item["tempat"],
                    "keterangan": item["keterangan"],
                },
            )

        # 6. Tautan Terkait (tautan resmi yang dapat dibuka)
        tautan_data = [
            {
                "nama": "Profil SIMAS Kemenag — Masjid Kasyful Hikmah",
                "url": "https://simas.kemenag.go.id/profil/masjid/01.4.14.11.11.000109",
                "urutan": 1,
            },
            {
                "nama": "Info Terkini & Pedoman Masjid (SIMAS Kemenag RI)",
                "url": "https://simas.kemenag.go.id/page/news",
                "urutan": 2,
            },
            {
                "nama": "Video Profil Masjid Kasyful Hikmah (YouTube)",
                "url": "https://www.youtube.com/watch?v=j30KmIoUj_w",
                "urutan": 3,
            },
            {
                "nama": "Pimpinan Pusat Muhammadiyah",
                "url": "https://muhammadiyah.or.id/",
                "urutan": 4,
            },
            {
                "nama": "PDM Kabupaten Sukoharjo",
                "url": "https://pdmsukoharjo.or.id/",
                "urutan": 5,
            },
        ]
        for item in tautan_data:
            TautanTerkait.objects.update_or_create(
                nama=item["nama"],
                defaults={
                    "url": item["url"],
                    "urutan": item["urutan"],
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                "Seed data Masjid Kasyful Hikmah (foto real & agenda terverifikasi) berhasil diisi."
            )
        )
