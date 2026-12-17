"""ASGI entrypoint. Used by Uvicorn/Daphne if the deployment moves off WSGI."""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.production")

application = get_asgi_application()
