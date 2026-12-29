"""Custom throttling untuk membatasi pengiriman pesan kontak publik."""

from rest_framework.settings import api_settings
from rest_framework.throttling import AnonRateThrottle


class PesanRateThrottle(AnonRateThrottle):
    """Membatasi pengiriman pesan kontak maksimal 5 kali per jam per IP."""

    scope = "pesan"

    def get_rate(self):
        return api_settings.DEFAULT_THROTTLE_RATES.get(self.scope, "5/hour")
