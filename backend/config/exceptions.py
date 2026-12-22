"""Centralized DRF exception handling for consistent API error responses."""
import logging
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status

logger = logging.getLogger("quickride.api")


def custom_exception_handler(exc, context):
    """Return consistent JSON error payloads across all REST endpoints."""
    response = exception_handler(exc, context)

    if response is not None:
        detail = response.data
        if isinstance(detail, dict) and "detail" in detail:
            message = str(detail["detail"])
        elif isinstance(detail, dict):
            message = "Validation failed. Please review the highlighted fields."
        elif isinstance(detail, list) and detail:
            message = str(detail[0])
        else:
            message = "Request could not be processed."

        response.data = {
            "error": message,
            "status_code": response.status_code,
            "details": detail,
        }
        return response

    view = context.get("view")
    logger.exception("Unhandled server exception in view=%s", type(view).__name__ if view else "unknown")
    return Response(
        {
            "error": "An unexpected internal error occurred.",
            "status_code": status.HTTP_500_INTERNAL_SERVER_ERROR,
            "details": {},
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
