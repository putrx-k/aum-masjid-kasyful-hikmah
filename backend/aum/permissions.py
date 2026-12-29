"""Custom permission classes untuk kontrol akses API PRM / AUM."""

from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsActiveStaffUser(BasePermission):
    """Mengizinkan akses hanya untuk pengguna aktif dengan status is_staff=True."""

    message = "Anda tidak memiliki izin staf untuk mengakses endpoint ini."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)


class IsStaffOrReadOnly(BasePermission):
    """Mengizinkan baca publik, sementara modifikasi hanya untuk pengguna staf."""

    def has_permission(self, request, view) -> bool:
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)
