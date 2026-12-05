"""URLs do Grana: admin, saúde da API, auth JWT e o router do app."""
from django.contrib import admin
from django.urls import include, path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from apps.core.views import health

urlpatterns = [
    path("admin/", admin.site.urls),
    # Infra
    path("api/health/", health, name="health"),
    # Auth (JWT)
    path("api/auth/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # App
    path("api/", include("apps.finances.urls")),
]
