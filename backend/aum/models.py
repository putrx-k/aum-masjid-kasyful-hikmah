"""Model data untuk website PRM / AUM SMP Muhammadiyah 1 Gatak."""

from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone
from django.utils.text import slugify


def generate_unique_slug(model_cls: type[models.Model], source: str, instance_pk=None) -> str:
    """Menghasilkan slug unik dari teks sumber; menambah sufiks angka jika sudah ada."""
    base_slug = slugify(source)[:200] or "item"
    candidate = base_slug
    counter = 2
    queryset = model_cls.objects.all()
    if instance_pk is not None:
        queryset = queryset.exclude(pk=instance_pk)

    while queryset.filter(slug=candidate).exists():
        suffix = f"-{counter}"
        candidate = f"{base_slug[: 200 - len(suffix)]}{suffix}"
        counter += 1
    return candidate


class Profil(models.Model):
    """Profil organisasi PRM/AUM (maksimal satu baris data)."""

    class JenisOrganisasi(models.TextChoices):
        PRM = "PRM", "PRM"
        AUM_PENDIDIKAN = "AUM pendidikan", "AUM pendidikan"
        AUM_KESEHATAN = "AUM kesehatan", "AUM kesehatan"
        AUM_SOSIAL = "AUM sosial", "AUM sosial"
        AUM_EKONOMI = "AUM ekonomi", "AUM ekonomi"
        AUM_LAINNYA = "AUM lainnya", "AUM lainnya"

    nama = models.CharField(max_length=200)
    nama_singkat = models.CharField(max_length=80)
    jenis = models.CharField(
        max_length=40,
        choices=JenisOrganisasi.choices,
        default=JenisOrganisasi.AUM_PENDIDIKAN,
    )
    organisasi_induk = models.CharField(max_length=200)
    tagline = models.CharField(max_length=255)
    tentang = models.TextField()
    sejarah = models.TextField()
    visi = models.TextField()
    misi = models.TextField(help_text="Satu misi per baris.")
    alamat = models.TextField()
    telepon = models.CharField(max_length=50, blank=True)
    email = models.EmailField(blank=True)
    jam_layanan = models.CharField(max_length=150, blank=True)
    gambar_utama = models.ImageField(upload_to="profil/", blank=True, null=True)

    angka_1_label = models.CharField(max_length=100)
    angka_1_nilai = models.CharField(max_length=50)
    angka_2_label = models.CharField(max_length=100)
    angka_2_nilai = models.CharField(max_length=50)
    angka_3_label = models.CharField(max_length=100)
    angka_3_nilai = models.CharField(max_length=50)

    diperbarui_pada = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Profil Organisasi"
        verbose_name_plural = "Profil Organisasi"

    def __str__(self) -> str:
        return self.nama

    def clean(self) -> None:
        if not self.pk and Profil.objects.exists():
            raise ValidationError("Hanya boleh ada satu data Profil organisasi.")

    def save(self, *args, **kwargs) -> None:
        self.full_clean()
        super().save(*args, **kwargs)


class Pengurus(models.Model):
    """Susunan pimpinan / pengurus organisasi."""

    nama = models.CharField(max_length=150)
    jabatan = models.CharField(max_length=150)
    periode = models.CharField(max_length=60)
    foto = models.ImageField(upload_to="pengurus/", blank=True, null=True)
    urutan = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["urutan", "id"]
        verbose_name = "Pengurus"
        verbose_name_plural = "Pengurus"

    def __str__(self) -> str:
        return f"{self.nama} ({self.jabatan})"


class Layanan(models.Model):
    """Layanan atau program unggulan AUM."""

    nama = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    ringkasan = models.TextField()
    deskripsi = models.TextField()
    gambar = models.ImageField(upload_to="layanan/", blank=True, null=True)
    urutan = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["urutan", "id"]
        verbose_name = "Layanan / Program"
        verbose_name_plural = "Layanan / Program"

    def __str__(self) -> str:
        return self.nama

    def save(self, *args, **kwargs) -> None:
        if not self.slug:
            self.slug = generate_unique_slug(Layanan, self.nama, self.pk)
        super().save(*args, **kwargs)


class BeritaQuerySet(models.QuerySet):
    """QuerySet kustom untuk memfilter berita yang sudah terbit dan tayang."""

    def published(self):
        return self.filter(
            status=Berita.StatusTerbit.TERBIT,
            tanggal_terbit__lte=timezone.now(),
        )


class BeritaManager(models.Manager):
    """Manager kustom Berita yang mengekspos method published()."""

    def get_queryset(self) -> BeritaQuerySet:
        return BeritaQuerySet(self.model, using=self._db)

    def published(self) -> BeritaQuerySet:
        return self.get_queryset().published()


class Berita(models.Model):
    """Artikel berita atau kabar kegiatan AUM."""

    class StatusTerbit(models.TextChoices):
        DRAF = "draf", "Draf"
        TERBIT = "terbit", "Terbit"

    judul = models.CharField(max_length=220)
    slug = models.SlugField(max_length=240, unique=True, blank=True)
    ringkasan = models.TextField()
    isi = models.TextField()
    gambar_sampul = models.ImageField(upload_to="berita/", blank=True, null=True)
    tanggal_terbit = models.DateTimeField(default=timezone.now)
    status = models.CharField(
        max_length=15,
        choices=StatusTerbit.choices,
        default=StatusTerbit.DRAF,
    )
    dibuat_pada = models.DateTimeField(auto_now_add=True)
    diperbarui_pada = models.DateTimeField(auto_now=True)

    objects = BeritaManager()

    class Meta:
        ordering = ["-tanggal_terbit", "-id"]
        verbose_name = "Berita"
        verbose_name_plural = "Berita"

    def __str__(self) -> str:
        return self.judul

    def save(self, *args, **kwargs) -> None:
        if not self.slug:
            self.slug = generate_unique_slug(Berita, self.judul, self.pk)
        super().save(*args, **kwargs)


class Agenda(models.Model):
    """Agenda kegiatan organisasi."""

    nama_kegiatan = models.CharField(max_length=220)
    waktu_mulai = models.DateTimeField()
    tempat = models.CharField(max_length=200)
    keterangan = models.TextField(blank=True)

    class Meta:
        ordering = ["waktu_mulai", "id"]
        verbose_name = "Agenda"
        verbose_name_plural = "Agenda"

    def __str__(self) -> str:
        return self.nama_kegiatan


class PesanMasuk(models.Model):
    """Pesan kontak yang dikirim pengunjung melalui formulir publik."""

    nama = models.CharField(max_length=120)
    email = models.EmailField()
    subjek = models.CharField(max_length=200)
    pesan = models.TextField()
    waktu_kirim = models.DateTimeField(auto_now_add=True)
    sudah_dibaca = models.BooleanField(default=False)

    class Meta:
        ordering = ["-waktu_kirim", "-id"]
        verbose_name = "Pesan Masuk"
        verbose_name_plural = "Pesan Masuk"

    def __str__(self) -> str:
        return f"{self.subjek} — {self.nama}"


class TautanTerkait(models.Model):
    """Tautan resmi ke struktur Muhammadiyah dan portal kelembagaan terkait."""

    nama = models.CharField(max_length=150)
    url = models.URLField()
    urutan = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["urutan", "id"]
        verbose_name = "Tautan Terkait"
        verbose_name_plural = "Tautan Terkait"

    def __str__(self) -> str:
        return self.nama
