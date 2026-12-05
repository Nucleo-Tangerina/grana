"""URLs do Grana: admin, saúde da API, auth JWT, media e o router do app."""
from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from apps.core.views import change_password, health, profile_view

urlpatterns = [
    path("admin/", admin.site.urls),
    # Infra
    path("api/health/", health, name="health"),
    # Perfil
    path("api/profile/", profile_view, name="profile"),
    path("api/profile/change-password/", change_password, name="change-password"),
    # Auth (JWT)
    path("api/auth/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # App
    path("api/", include("apps.finances.urls")),
    # Uploads (logos das fontes). Uso pessoal/poucos arquivos — serve direto
    # do Django mesmo, sem precisar de nginx ou storage externo.
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]
