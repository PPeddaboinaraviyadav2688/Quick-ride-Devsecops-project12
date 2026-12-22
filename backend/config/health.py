"""Health-check endpoint for QuickRide backend and database verification."""
import logging
from django.db import connection
from django.db.utils import OperationalError
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger("quickride.health")


class HealthCheckView(APIView):
    """Verifies API availability and primary database connectivity."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
            db_status = "connected"
            http_status = status.HTTP_200_OK
            overall = "ok"
        except OperationalError as exc:
            logger.error("Health check database failure: %s", exc)
            db_status = "disconnected"
            http_status = status.HTTP_503_SERVICE_UNAVAILABLE
            overall = "degraded"

        return Response(
            {
                "status": overall,
                "service": "quickride-api",
                "database": db_status,
                "timestamp": timezone.now().isoformat(),
            },
            status=http_status,
        )
