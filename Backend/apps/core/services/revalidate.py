"""
Telling the Next.js frontend that published content changed (§86).

The frontend renders public pages statically. Without this, an edit would sit
invisible until the next deploy or the next ISR window — so the backend pings a
revalidation route after a publish.

Two properties make this safe:

  · It is a SIGNED request to a URL the backend knows from its own environment.
    There is no admin-editable webhook target, because "let the admin POST to
    any URL" is a server-side request forgery primitive, not a feature (§122).
  · It cannot fail an admin action. It runs after the transaction commits, has
    a short timeout, and every error is logged rather than raised.

Doing the HTTP call inline is a deliberate phase-1 choice: it costs the admin
request a few hundred milliseconds after a publish and needs no broker. Moving
it to Celery is a drop-in replacement for `_send`.
"""

from __future__ import annotations

import json
import logging
import urllib.error
import urllib.request

from django.conf import settings
from django.db import transaction

logger = logging.getLogger("cleanmaster")

TIMEOUT_SECONDS = 5


def _send(payload: dict) -> None:
    url = settings.FRONTEND_REVALIDATE_URL
    secret = settings.FRONTEND_REVALIDATE_SECRET
    if not url or not secret:
        return

    body = json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            # A shared secret in a header, not in the query string — query
            # strings end up in access logs and browser history.
            "X-Revalidate-Secret": secret,
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            if response.status >= 400:
                logger.warning("Revalidate rad etildi: HTTP %s", response.status)
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        logger.warning("Revalidate so'rovi bajarilmadi: %s", exc)


def trigger(entity: str = "content", *, paths: list[str] | None = None) -> None:
    """
    Queue a revalidation for after the current transaction commits.

    On commit, because a revalidation fired mid-transaction can arrive before
    the row it is about is visible — and the frontend would then cache the old
    page for another full window.
    """
    if not settings.FRONTEND_REVALIDATE_URL or not settings.FRONTEND_REVALIDATE_SECRET:
        return
    payload = {"entity": entity, "paths": paths or []}
    transaction.on_commit(lambda: _send(payload))
