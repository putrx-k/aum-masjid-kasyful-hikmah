export interface Profil {
  id: number;
  nama: string;
  nama_singkat: string;
  jenis: string;
  organisasi_induk: string;
  tagline: string;
  tentang: string;
  sejarah: string;
  visi: string;
  misi: string;
  alamat: string;
  telepon: string;
  email: string;
  jam_layanan: string;
  gambar_utama: string | null;
  angka_1_label: string;
  angka_1_nilai: string;
  angka_2_label: string;
  angka_2_nilai: string;
  angka_3_label: string;
  angka_3_nilai: string;
  diperbarui_pada: string;
}

export interface Pengurus {
  id: number;
  nama: string;
  jabatan: string;
  periode: string;
  foto: string | null;
  urutan: number;
}

export interface Layanan {
  id: number;
  nama: string;
  slug: string;
  ringkasan: string;
  deskripsi: string;
  gambar: string | null;
  urutan: number;
}

export interface Berita {
  id: number;
  judul: string;
  slug: string;
  ringkasan: string;
  isi: string;
  gambar_sampul: string | null;
  tanggal_terbit: string;
  status: "draf" | "terbit";
  dibuat_pada?: string;
  diperbarui_pada?: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Agenda {
  id: number;
  nama_kegiatan: string;
  waktu_mulai: string;
  tempat: string;
  keterangan: string;
}

export interface TautanTerkait {
  id: number;
  nama: string;
  url: string;
  urutan: number;
}

export interface PesanPayload {
  nama: string;
  email: string;
  subjek: string;
  pesan: string;
}

export interface PesanMasuk {
  id: number;
  nama: string;
  email: string;
  subjek: string;
  pesan: string;
  waktu_kirim: string;
  sudah_dibaca: boolean;
}

export interface AuthSession {
  access: string;
  refresh: string;
  username: string;
  is_staff: boolean;
}

export interface JadwalSholatHarian {
  tanggal: string;
  iso_date: string;
  hijriah: string;
  imsak: string;
  subuh: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
}

export interface JadwalSholatResponse {
  lokasi: string;
  bulan_label: string;
  koordinat: string;
  zona_waktu: string;
  sumber: string;
  hari_ini: string;
  jadwal: JadwalSholatHarian[];
}
