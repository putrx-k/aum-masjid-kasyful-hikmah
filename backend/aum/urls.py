"""Routing URL untuk REST API PRM / AUM."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AgendaViewSet,
    BeritaPublikViewSet,
    CustomTokenObtainPairView,
    JadwalSholatAPIView,
    KelolaAgendaViewSet,
    KelolaBeritaViewSet,
    KelolaLayananViewSet,
    KelolaPengurusViewSet,
    KelolaPesanViewSet,
    KelolaProfilViewSet,
    LayananViewSet,
    PengurusViewSet,
    PesanPublikViewSet,
    ProfilViewSet,
    TautanTerkaitViewSet,
)

router = DefaultRouter()
router.register("profil", ProfilViewSet, basename="profil")
router.register("pengurus", PengurusViewSet, basename="pengurus")
router.register("layanan", LayananViewSet, basename="layanan")
router.register("berita", BeritaPublikViewSet, basename="berita")
router.register("agenda", AgendaViewSet, basename="agenda")
router.register("tautan", TautanTerkaitViewSet, basename="tautan")
router.register("pesan", PesanPublikViewSet, basename="pesan")
router.register("kelola/berita", KelolaBeritaViewSet, basename="kelola-berita")
router.register("kelola/pesan", KelolaPesanViewSet, basename="kelola-pesan")
router.register("kelola/pengurus", KelolaPengurusViewSet, basename="kelola-pengurus")
router.register("kelola/layanan", KelolaLayananViewSet, basename="kelola-layanan")
router.register("kelola/agenda", KelolaAgendaViewSet, basename="kelola-agenda")
router.register("kelola/profil", KelolaProfilViewSet, basename="kelola-profil")

urlpatterns = [
    path("auth/token/", CustomTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("jadwal-sholat/", JadwalSholatAPIView.as_view(), name="jadwal-sholat"),
    path("", include(router.urls)),
]
