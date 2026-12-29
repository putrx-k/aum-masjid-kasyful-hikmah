"""Konfigurasi URL utama backend API SMP Muhammadiyah 1 Gatak."""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

admin.site.site_header = "Admin Website Masjid Kasyful Hikmah"
admin.site.site_title = "Admin Masjid Kasyful Hikmah"
admin.site.index_title = "Pengelolaan Konten Website Masjid"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("aum.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="api-schema"),
        name="api-docs",
    ),
]

if not settings.USE_S3_STORAGE:
    urlpatterns += [
        re_path(
            r"^media/(?P<path>.*)$",
            serve,
            {"document_root": settings.MEDIA_ROOT},
        ),
    ]
