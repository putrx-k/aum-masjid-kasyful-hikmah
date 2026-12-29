"""ViewSet DRF untuk endpoint publik dan dashboard kelola staf."""

from django.http import Http404
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import filters, mixins, status, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import (
    Agenda,
    Berita,
    Layanan,
    Pengurus,
    PesanMasuk,
    Profil,
    TautanTerkait,
)
from .pagination import BeritaPagination
from .permissions import IsActiveStaffUser
from .prayer_times import get_monthly_prayer_schedule
from .serializers import (
    AgendaSerializer,
    BeritaKelolaSerializer,
    BeritaPublikSerializer,
    CustomTokenObtainPairSerializer,
    LayananSerializer,
    PengurusSerializer,
    PesanKelolaSerializer,
    PesanKelolaUpdateSerializer,
    PesanMasukSerializer,
    ProfilSerializer,
    TautanTerkaitSerializer,
)
from .throttles import PesanRateThrottle


class CustomTokenObtainPairView(TokenObtainPairView):
    """Endpoint login JWT yang mengembalikan access/refresh token beserta info staf."""

    serializer_class = CustomTokenObtainPairSerializer


class ProfilViewSet(viewsets.ReadOnlyModelViewSet):
    """Endpoint publik profil organisasi (mengembalikan satu objek JSON)."""

    queryset = Profil.objects.all()
    serializer_class = ProfilSerializer
    permission_classes = [AllowAny]
    pagination_class = None

    @extend_schema(responses=ProfilSerializer)
    def list(self, request, *args, **kwargs):
        profil = self.get_queryset().first()
        if profil is None:
            raise Http404("Data profil organisasi belum tersedia.")
        serializer = self.get_serializer(profil)
        return Response(serializer.data)


class PengurusViewSet(viewsets.ReadOnlyModelViewSet):
    """Daftar pengurus organisasi diurutkan berdasarkan field urutan."""

    queryset = Pengurus.objects.all()
    serializer_class = PengurusSerializer
    permission_classes = [AllowAny]
    pagination_class = None


class LayananViewSet(viewsets.ReadOnlyModelViewSet):
    """Daftar dan detail layanan/program unggulan sekolah."""

    queryset = Layanan.objects.all()
    serializer_class = LayananSerializer
    permission_classes = [AllowAny]
    pagination_class = None
    lookup_field = "slug"


class BeritaPublikViewSet(viewsets.ReadOnlyModelViewSet):
    """Daftar dan detail berita terbit dengan pagination (6/halaman) dan pencarian."""

    serializer_class = BeritaPublikSerializer
    permission_classes = [AllowAny]
    pagination_class = BeritaPagination
    filter_backends = [filters.SearchFilter]
    search_fields = ["judul", "isi"]
    lookup_field = "slug"

    def get_queryset(self):
        return Berita.objects.published()


class AgendaViewSet(viewsets.ReadOnlyModelViewSet):
    """Daftar agenda dengan filter ?waktu=akan-datang atau ?waktu=selesai."""

    serializer_class = AgendaSerializer
    permission_classes = [AllowAny]
    pagination_class = None

    @extend_schema(
        parameters=[
            OpenApiParameter(
                name="waktu",
                type=str,
                location=OpenApiParameter.QUERY,
                required=False,
                enum=["akan-datang", "selesai"],
                description="Filter agenda mendatang atau yang sudah terlaksana.",
            )
        ]
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    def get_queryset(self):
        now = timezone.now()
        waktu = self.request.query_params.get("waktu")
        qs = Agenda.objects.all()
        if waktu == "akan-datang":
            return qs.filter(waktu_mulai__gte=now).order_by("waktu_mulai", "id")
        if waktu == "selesai":
            return qs.filter(waktu_mulai__lt=now).order_by("-waktu_mulai", "-id")
        return qs.order_by("waktu_mulai", "id")


class TautanTerkaitViewSet(viewsets.ReadOnlyModelViewSet):
    """Daftar tautan resmi terkait."""

    queryset = TautanTerkait.objects.all()
    serializer_class = TautanTerkaitSerializer
    permission_classes = [AllowAny]
    pagination_class = None


class PesanPublikViewSet(mixins.CreateModelMixin, viewsets.GenericViewSet):
    """Endpoint publik pengiriman pesan kontak dengan pembatasan throttle."""

    queryset = PesanMasuk.objects.all()
    serializer_class = PesanMasukSerializer
    permission_classes = [AllowAny]
    throttle_classes = [PesanRateThrottle]


class KelolaBeritaViewSet(viewsets.ModelViewSet):
    """CRUD penuh berita untuk staf termasuk draf dan unggah gambar sampul."""

    queryset = Berita.objects.all().order_by("-tanggal_terbit", "-id")
    serializer_class = BeritaKelolaSerializer
    permission_classes = [IsActiveStaffUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    pagination_class = BeritaPagination
    filter_backends = [filters.SearchFilter]
    search_fields = ["judul", "isi"]


class KelolaPesanViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Daftar pesan masuk untuk staf serta menandai pesan sudah dibaca."""

    queryset = PesanMasuk.objects.all().order_by("-waktu_kirim", "-id")
    permission_classes = [IsActiveStaffUser]
    pagination_class = None
    http_method_names = ["get", "patch", "put", "head", "options"]

    def get_serializer_class(self):
        if self.action in ("update", "partial_update"):
            return PesanKelolaUpdateSerializer
        return PesanKelolaSerializer

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        read_serializer = PesanKelolaSerializer(instance, context=self.get_serializer_context())
        return Response(read_serializer.data, status=status.HTTP_200_OK)


class KelolaPengurusViewSet(viewsets.ModelViewSet):
    """CRUD profil guru dan pengurus untuk staf dengan unggah foto."""

    queryset = Pengurus.objects.all().order_by("urutan", "id")
    serializer_class = PengurusSerializer
    permission_classes = [IsActiveStaffUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    pagination_class = None


class KelolaLayananViewSet(viewsets.ModelViewSet):
    """CRUD program dan kegiatan sekolah untuk staf dengan unggah gambar."""

    queryset = Layanan.objects.all().order_by("urutan", "id")
    serializer_class = LayananSerializer
    permission_classes = [IsActiveStaffUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    pagination_class = None


class KelolaAgendaViewSet(viewsets.ModelViewSet):
    """CRUD agenda kegiatan sekolah untuk staf."""

    queryset = Agenda.objects.all().order_by("-waktu_mulai", "-id")
    serializer_class = AgendaSerializer
    permission_classes = [IsActiveStaffUser]
    pagination_class = None


class KelolaProfilViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Melihat dan memperbarui profil organisasi (singleton) oleh staf."""

    queryset = Profil.objects.all()
    serializer_class = ProfilSerializer
    permission_classes = [IsActiveStaffUser]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    pagination_class = None

    def list(self, request, *args, **kwargs):
        profil = self.get_queryset().first()
        if profil is None:
            raise Http404("Data profil organisasi belum tersedia.")
        serializer = self.get_serializer(profil)
        return Response(serializer.data)


class JadwalSholatAPIView(APIView):
    """Mengembalikan jadwal sholat bulanan wilayah Masjid Kasyful Hikmah Gatak."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: dict})
    def get(self, request):
        return Response(get_monthly_prayer_schedule(), status=status.HTTP_200_OK)
