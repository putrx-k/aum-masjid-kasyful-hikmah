"""Suite pengujian APITestCase untuk seluruh endpoint publik dan kelola staf."""

from datetime import timedelta
from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from aum.models import (
    Agenda,
    Berita,
    Layanan,
    Pengurus,
    PesanMasuk,
    Profil,
    TautanTerkait,
)

User = get_user_model()


def _create_test_image(name: str = "test.png") -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new("RGB", (100, 100), color=(11, 110, 79)).save(buf, format="PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


class AumApiTestCase(APITestCase):
    """Menguji endpoint publik, autentikasi JWT, izin staf, filter, pagination, dan validasi."""

    def setUp(self):
        cache.clear()
        self.now = timezone.now()

        self.staff_user = User.objects.create_user(
            username="pengurus_staf",
            password="PasswordKuat123!",
            is_staff=True,
        )
        self.regular_user = User.objects.create_user(
            username="pengguna_biasa",
            password="PasswordKuat123!",
            is_staff=False,
        )

        self.profil = Profil.objects.create(
            nama="Masjid Kasyful Hikmah",
            nama_singkat="Masjid Kasyful Hikmah",
            jenis=Profil.JenisOrganisasi.AUM_LAINNYA,
            organisasi_induk="PCM Gatak / PDM Kabupaten Sukoharjo",
            tagline="Masjid Jami Bersejarah · Mandungan, Trangsan, Gatak",
            tentang="Masjid Jami di Mandungan, Trangsan, Kecamatan Gatak.",
            sejarah="Berdiri 1918 di atas tanah wakaf.",
            visi="Belum tersedia.",
            misi="Misi 1\nMisi 2",
            alamat="Mandungan RT.03 RW.10, Trangsan, Gatak, Sukoharjo",
            telepon="",
            email="",
            gambar_utama=_create_test_image("hero.png"),
            angka_1_label="Tahun Berdiri",
            angka_1_nilai="1918",
            angka_2_label="Pengurus",
            angka_2_nilai="15",
            angka_3_label="Remaja Masjid",
            angka_3_nilai="17",
        )
        self.pengurus = Pengurus.objects.create(
            nama="Takmir Masjid",
            jabatan="Ketua Takmir",
            periode="Aktif",
            urutan=1,
        )
        self.layanan = Layanan.objects.create(
            nama="Ibadah Sholat Fardhu & Sholat Jumat",
            ringkasan="Sholat lima waktu dan sholat Jumat rutin.",
            deskripsi="Pelayanan ibadah berjamaah bagi warga Mandungan.",
            urutan=1,
        )
        self.tautan = TautanTerkait.objects.create(
            nama="PP Muhammadiyah",
            url="https://muhammadiyah.or.id/",
            urutan=1,
        )

        self.berita_terbit = Berita.objects.create(
            judul="Kabar Pembiasaan Pagi SMP Muhsaga",
            ringkasan="Ringkasan pembiasaan pagi.",
            isi="Isi lengkap mengenai kegiatan pembiasaan pagi dan murojaah siswa di sekolah.",
            tanggal_terbit=self.now - timedelta(days=1),
            status=Berita.StatusTerbit.TERBIT,
            gambar_sampul=_create_test_image("cover.png"),
        )
        self.berita_draf = Berita.objects.create(
            judul="Berita Draf Internal",
            ringkasan="Ringkasan draf.",
            isi="Isi berita draf yang belum boleh tampil di endpoint publik.",
            tanggal_terbit=self.now - timedelta(days=1),
            status=Berita.StatusTerbit.DRAF,
        )
        self.berita_masa_depan = Berita.objects.create(
            judul="Berita Terjadwal Masa Depan",
            ringkasan="Ringkasan terjadwal.",
            isi="Isi berita terjadwal untuk masa depan yang belum boleh tampil publik.",
            tanggal_terbit=self.now + timedelta(days=3),
            status=Berita.StatusTerbit.TERBIT,
        )

        self.agenda_mendatang = Agenda.objects.create(
            nama_kegiatan="Agenda Mendatang Sekolah",
            waktu_mulai=self.now + timedelta(days=5),
            tempat="Masjid Sekolah",
        )
        self.agenda_selesai = Agenda.objects.create(
            nama_kegiatan="Agenda Selesai Sekolah",
            waktu_mulai=self.now - timedelta(days=5),
            tempat="Aula Sekolah",
        )

    def _get_token(self, username: str, password: str) -> str:
        resp = self.client.post(
            reverse("token_obtain_pair"),
            {"username": username, "password": password},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        return resp.data["access"]

    def test_semua_endpoint_publik_mengembalikan_200(self):
        public_urls = [
            reverse("profil-list"),
            reverse("pengurus-list"),
            reverse("layanan-list"),
            reverse("layanan-detail", kwargs={"slug": self.layanan.slug}),
            reverse("berita-list"),
            reverse("berita-detail", kwargs={"slug": self.berita_terbit.slug}),
            reverse("agenda-list"),
            reverse("tautan-list"),
            reverse("jadwal-sholat"),
            reverse("api-schema"),
            reverse("api-docs"),
        ]
        for url in public_urls:
            response = self.client.get(url)
            self.assertEqual(response.status_code, status.HTTP_200_OK, msg=f"Gagal di {url}")

        # Profil mengembalikan satu objek JSON (bukan list) dan URL gambar absolut
        profil_resp = self.client.get(reverse("profil-list"))
        self.assertIsInstance(profil_resp.data, dict)
        self.assertEqual(profil_resp.data["nama"], "Masjid Kasyful Hikmah")
        self.assertTrue(profil_resp.data["gambar_utama"].startswith("http"))

    def test_berita_draf_dan_masa_depan_tersembunyi_dan_detail_404(self):
        list_resp = self.client.get(reverse("berita-list"))
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        slugs = [item["slug"] for item in list_resp.data["results"]]
        self.assertIn(self.berita_terbit.slug, slugs)
        self.assertNotIn(self.berita_draf.slug, slugs)
        self.assertNotIn(self.berita_masa_depan.slug, slugs)

        draf_detail = self.client.get(
            reverse("berita-detail", kwargs={"slug": self.berita_draf.slug})
        )
        future_detail = self.client.get(
            reverse("berita-detail", kwargs={"slug": self.berita_masa_depan.slug})
        )
        self.assertEqual(draf_detail.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(future_detail.status_code, status.HTTP_404_NOT_FOUND)

    def test_berita_pagination_6_per_halaman_dan_pencarian(self):
        for i in range(7):
            Berita.objects.create(
                judul=f"Berita Tambahan {i} Muhsaga",
                ringkasan="Ringkasan tambahan.",
                isi="Konten berita tambahan untuk menguji pagination enam per halaman.",
                tanggal_terbit=self.now - timedelta(hours=i + 1),
                status=Berita.StatusTerbit.TERBIT,
            )

        page1 = self.client.get(reverse("berita-list"))
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page1.data["results"]), 6)
        self.assertIsNotNone(page1.data["next"])

        search_resp = self.client.get(reverse("berita-list"), {"search": "Pembiasaan Pagi"})
        self.assertEqual(search_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(search_resp.data["results"]), 1)
        self.assertEqual(search_resp.data["results"][0]["slug"], self.berita_terbit.slug)

    def test_agenda_filter_akan_datang_dan_selesai(self):
        upcoming = self.client.get(reverse("agenda-list"), {"waktu": "akan-datang"})
        finished = self.client.get(reverse("agenda-list"), {"waktu": "selesai"})
        self.assertEqual(upcoming.status_code, status.HTTP_200_OK)
        self.assertEqual(finished.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [item["nama_kegiatan"] for item in upcoming.data],
            ["Agenda Mendatang Sekolah"],
        )
        self.assertEqual(
            [item["nama_kegiatan"] for item in finished.data],
            ["Agenda Selesai Sekolah"],
        )

    def test_post_pesan_valid_201_dan_tersimpan(self):
        payload = {
            "nama": "Ahmad Fauzi",
            "email": "ahmad@example.com",
            "subjek": "Informasi PPDB",
            "pesan": "Assalamu'alaikum, mohon informasi jadwal pendaftaran peserta didik baru.",
        }
        resp = self.client.post(reverse("pesan-list"), payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PesanMasuk.objects.count(), 1)
        self.assertFalse(PesanMasuk.objects.first().sudah_dibaca)

    def test_post_pesan_tidak_valid_mengembalikan_400(self):
        payload = {
            "nama": "A",
            "email": "bukan-email",
            "subjek": "Hi",
            "pesan": "Terlalu pendek",
        }
        resp = self.client.post(reverse("pesan-list"), payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("nama", resp.data)
        self.assertIn("email", resp.data)
        self.assertIn("subjek", resp.data)
        self.assertIn("pesan", resp.data)

    @override_settings(
        REST_FRAMEWORK={
            "DEFAULT_AUTHENTICATION_CLASSES": (
                "rest_framework_simplejwt.authentication.JWTAuthentication",
            ),
            "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.AllowAny",),
            "DEFAULT_THROTTLE_RATES": {"pesan": "2/hour"},
        }
    )
    def test_post_pesan_throttling(self):
        payload = {
            "nama": "Budi Santoso",
            "email": "budi@example.com",
            "subjek": "Pertanyaan Jadwal",
            "pesan": "Mohon informasi mengenai jadwal pengajian rutin di Masjid Kasyful Hikmah.",
        }
        for _ in range(2):
            ok_resp = self.client.post(reverse("pesan-list"), payload, format="json")
            self.assertEqual(ok_resp.status_code, status.HTTP_201_CREATED)
        throttled_resp = self.client.post(reverse("pesan-list"), payload, format="json")
        self.assertEqual(throttled_resp.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_kelola_berita_tanpa_token_401(self):
        resp = self.client.get(reverse("kelola-berita-list"))
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_kelola_berita_non_staf_403_dan_staf_201_dengan_upload_gambar(self):
        # Non-staf harus 403
        user_token = self._get_token("pengguna_biasa", "PasswordKuat123!")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {user_token}")
        forbidden_resp = self.client.post(
            reverse("kelola-berita-list"),
            {
                "judul": "Percobaan Non Staf",
                "ringkasan": "Ringkasan",
                "isi": "Isi percobaan minimal dua puluh karakter.",
                "status": "terbit",
            },
            format="json",
        )
        self.assertEqual(forbidden_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Staf harus 201 dengan unggah gambar sampul (multipart)
        staff_token = self._get_token("pengurus_staf", "PasswordKuat123!")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {staff_token}")
        created_resp = self.client.post(
            reverse("kelola-berita-list"),
            {
                "judul": "Berita Baru Dari Staf",
                "ringkasan": "Ringkasan berita baru staf.",
                "isi": "Isi lengkap berita baru yang dibuat oleh pengguna staf melalui API.",
                "status": "terbit",
                "gambar_sampul": _create_test_image("upload_staf.png"),
            },
            format="multipart",
        )
        self.assertEqual(created_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(created_resp.data["gambar_sampul"].startswith("http"))

    def test_kelola_pesan_hanya_baca_dan_tandai_dibaca(self):
        pesan = PesanMasuk.objects.create(
            nama="Siti Aminah",
            email="siti@example.com",
            subjek="Tanya Jadwal",
            pesan="Assalamu'alaikum, kapan jadwal kunjungan sekolah dibuka untuk wali murid?",
        )
        staff_token = self._get_token("pengurus_staf", "PasswordKuat123!")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {staff_token}")

        # Tidak boleh membuat pesan lewat endpoint kelola
        create_attempt = self.client.post(
            reverse("kelola-pesan-list"),
            {
                "nama": "X",
                "email": "x@example.com",
                "subjek": "Test",
                "pesan": "Isi pesan percobaan minimal dua puluh karakter.",
            },
            format="json",
        )
        self.assertEqual(create_attempt.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

        # Menandai sudah dibaca via PATCH dan memastikan isi pesan tidak berubah
        patch_resp = self.client.patch(
            reverse("kelola-pesan-detail", kwargs={"pk": pesan.pk}),
            {"sudah_dibaca": True, "subjek": "Diubah Paksa"},
            format="json",
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        pesan.refresh_from_db()
        self.assertTrue(pesan.sudah_dibaca)
        self.assertEqual(pesan.subjek, "Tanya Jadwal")

    def test_slug_otomatis_unik_untuk_judul_sama(self):
        b1 = Berita.objects.create(
            judul="Judul Kembar Sekolah",
            ringkasan="Ringkasan 1.",
            isi="Isi berita pertama dengan judul kembar untuk pengujian slug.",
            status=Berita.StatusTerbit.TERBIT,
        )
        b2 = Berita.objects.create(
            judul="Judul Kembar Sekolah",
            ringkasan="Ringkasan 2.",
            isi="Isi berita kedua dengan judul kembar untuk pengujian slug.",
            status=Berita.StatusTerbit.TERBIT,
        )
        self.assertEqual(b1.slug, "judul-kembar-sekolah")
        self.assertEqual(b2.slug, "judul-kembar-sekolah-2")

    def test_profil_hanya_boleh_satu_baris(self):
        with self.assertRaises(ValidationError):
            Profil.objects.create(
                nama="Duplikat",
                nama_singkat="Dup",
                jenis=Profil.JenisOrganisasi.AUM_PENDIDIKAN,
                organisasi_induk="PCM Gatak",
                tagline="Tag",
                tentang="Tentang",
                sejarah="Sejarah",
                visi="Visi",
                misi="Misi",
                alamat="Alamat",
                telepon="0271",
                email="dup@example.com",
                angka_1_label="A",
                angka_1_nilai="1",
                angka_2_label="B",
                angka_2_nilai="2",
                angka_3_label="C",
                angka_3_nilai="3",
            )

    def test_kelola_pengurus_layanan_dan_agenda_khusus_staf(self):
        # Tanpa token harus 401
        self.assertEqual(
            self.client.get(reverse("kelola-pengurus-list")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get(reverse("kelola-layanan-list")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get(reverse("kelola-agenda-list")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Staf bisa menambah profil guru/pengurus, layanan/kegiatan, dan agenda
        staff_token = self._get_token("pengurus_staf", "PasswordKuat123!")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {staff_token}")

        guru_resp = self.client.post(
            reverse("kelola-pengurus-list"),
            {
                "nama": "Ustadz Pengampu Tahfidz",
                "jabatan": "Guru Tahfidz",
                "periode": "2025",
                "urutan": 2,
                "foto": _create_test_image("guru.png"),
            },
            format="multipart",
        )
        self.assertEqual(guru_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(guru_resp.data["foto"].startswith("http"))

        layanan_resp = self.client.post(
            reverse("kelola-layanan-list"),
            {
                "nama": "Ekstrakurikuler Hizbul Wathan",
                "ringkasan": "Kegiatan kepanduan Muhammadiyah untuk melatih kemandirian.",
                "deskripsi": "Pembinaan kepanduan Hizbul Wathan setiap pekan bagi peserta didik.",
                "urutan": 5,
            },
            format="json",
        )
        self.assertEqual(layanan_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(layanan_resp.data["slug"], "ekstrakurikuler-hizbul-wathan")

        agenda_resp = self.client.post(
            reverse("kelola-agenda-list"),
            {
                "nama_kegiatan": "Rapat Koordinasi Dewan Guru",
                "waktu_mulai": (self.now + timedelta(days=2)).isoformat(),
                "tempat": "Ruang Guru SMP Muhammadiyah 1 Gatak",
                "keterangan": "Koordinasi pembelajaran semester.",
            },
            format="json",
        )
        self.assertEqual(agenda_resp.status_code, status.HTTP_201_CREATED)

        profil_patch = self.client.patch(
            reverse("kelola-profil-detail", kwargs={"pk": self.profil.pk}),
            {"tagline": "Tagline Baru Masjid Kasyful Hikmah"},
            format="json",
        )
        self.assertEqual(profil_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(
            profil_patch.data["tagline"], "Tagline Baru Masjid Kasyful Hikmah"
        )
