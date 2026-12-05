"""Serializer do perfil do usuário (dados do User + avatar do Profile)."""
from rest_framework import serializers

from apps.core.models import Profile


class ProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", required=False, allow_blank=True)
    first_name = serializers.CharField(source="user.first_name", required=False, allow_blank=True)
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = Profile
        fields = ["username", "email", "first_name", "avatar", "avatar_url"]

    def get_avatar_url(self, obj):
        if not obj.avatar:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.avatar.url) if request else obj.avatar.url

    def update(self, instance, validated_data):
        # Campos aninhados (source="user.*") precisam ser salvos no User.
        user_data = validated_data.pop("user", {})
        for attr in ("email", "first_name"):
            if attr in user_data:
                setattr(instance.user, attr, user_data[attr])
        instance.user.save(update_fields=["email", "first_name"])
        return super().update(instance, validated_data)
