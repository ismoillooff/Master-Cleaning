"""
The only way an audit entry is written.

Failures are swallowed on purpose: an audit write that raises would roll back
the action it was describing, which turns a logging problem into a data-loss
problem. A missing entry is logged loudly instead.
"""

from __future__ import annotations

import logging
from typing import Any

from common.enums import AuditAction
from common.utils import client_ip, truncate

from .models import AuditLog

logger = logging.getLogger("cleanmaster.security")


def record(
    *,
    user: Any = None,
    action: str,
    entity_type: str,
    entity_id: Any = "",
    summary: str = "",
    request: Any = None,
) -> AuditLog | None:
    """
    Write one entry.

    Never called with a password, a token or a lead's message body — the
    summary is a human label ("Fasad tozalash"), not the payload (§47, §98).
    """
    try:
        actor = user if getattr(user, "is_authenticated", False) else None
        return AuditLog.objects.create(
            user=actor,
            actor_label=str(actor) if actor else "",
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id or "")[:64],
            summary=truncate(summary, 250),
            ip_address=client_ip(request),
        )
    except Exception:  # pragma: no cover - logging must never break a request
        logger.exception("Audit yozuvini saqlab bo'lmadi (%s %s)", action, entity_type)
        return None


def record_login(user, request, *, success: bool) -> None:
    if success:
        record(
            user=user,
            action=AuditAction.LOGIN,
            entity_type="user",
            entity_id=user.pk,
            summary=user.email,
            request=request,
        )
    else:
        # No user row: a failed attempt must not confirm that an account
        # exists, so only the address is kept.
        logger.warning("Muvaffaqiyatsiz kirish urinishi (%s)", client_ip(request))
