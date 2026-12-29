"""Konfigurasi pagination DRF untuk endpoint berita."""

from rest_framework.pagination import PageNumberPagination


class BeritaPagination(PageNumberPagination):
    """Menampilkan 6 berita per halaman sesuai ketentuan tugas."""

    page_size = 6
    page_query_param = "page"
    max_page_size = 24
