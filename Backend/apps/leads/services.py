"""
Lead intake and notification (§41, §44, §87).

── STORED FIRST, DELIVERED SECOND ───────────────────────────────────────────
The enquiry is written to the database before anything is sent anywhere, and
the request succeeds if that write succeeds. A notification channel is not the
record: an expired bot token, a deleted chat, an outage — none of them may cost
this business a customer's phone number. The delivery outcome is recorded on
the row instead, so the admin can show which enquiries were never announced.

── NO NETWORK CALLS INSIDE save() ───────────────────────────────────────────
Notification is an explicit step in this module, not a post_save signal (§88).
A signal would fire during migrations, during the seed command and during test
fixtures, and would make every one of them depend on an outbound socket.
"""

from __future__ import annotations

import json
import logging
import urllib.error
import urllib.request
from datetime import timedelta
from html import escape

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from common.utils import client_ip

from .models import Lead

logger = logging.getLogger("cleanmaster")

TELEGRAM_TIMEOUT = 5


def find_recent_duplicate(*, phone: str, service_id, ip: str | None) -> Lead | None:
    """
    Catch the double-click, not the returning customer (§44).

    A customer who enquires about two different services on the same day, or
    the same service again next month, is a real enquiry both times. Only the
    same phone, same service, same address inside a short window is treated as
    one submission that reached the server twice.
    """
    window = settings.LEAD_DUPLICATE_WINDOW_SECONDS
    if window <= 0:
        return None

    since = timezone.now() - timedelta(seconds=window)
    queryset = Lead.objects.filter(phone=phone, created_at__gte=since)
    if service_id is not None:
        queryset = queryset.filter(service_id=service_id)
    else:
        queryset = queryset.filter(service__isnull=True)
    if ip:
        queryset = queryset.filter(ip_address=ip)
    return queryset.order_by("-created_at").first()


@transaction.atomic
def create_lead(*, request=None, **fields) -> Lead:
    """Persist the enquiry. Notification happens after the commit."""
    lead = Lead.objects.create(ip_address=client_ip(request), **fields)
    # on_commit: a notification that arrives before the row is visible would
    # point the office at a lead the admin cannot open yet.
    transaction.on_commit(lambda: notify(lead))
    return lead


def _telegram_message(lead: Lead) -> str:
    lines = [
        "<b>Yangi so'rov — Clean Master</b>",
        "",
        f"<b>Ism:</b> {escape(lead.name)}",
        f"<b>Telefon:</b> {escape(lead.phone)}",
    ]
    if lead.service_label:
        lines.append(f"<b>Xizmat:</b> {escape(lead.service_label)}")
    if lead.object_type_snapshot:
        lines.append(f"<b>Obyekt turi:</b> {escape(lead.object_type_snapshot)}")
    if lead.area:
        lines.append(f"<b>Maydon:</b> {escape(lead.area)}")
    if lead.source_page:
        lines.append(f"<b>Sahifa:</b> {escape(lead.source_page)}")
    if lead.utm_source:
        lines.append(f"<b>UTM:</b> {escape(lead.utm_source)} / {escape(lead.utm_medium)}")
    lines.append(f"<b>Til:</b> {lead.locale}")
    return "\n".join(lines)


def notify(lead: Lead) -> bool:
    """
    Announce the lead. Returns whether it was delivered.

    The message deliberately omits the free-text `message` field: it goes to a
    group chat, and a customer's description of their premises does not need to
    be forwarded to every phone in it. The admin panel has the full record.
    """
    token = settings.TELEGRAM_BOT_TOKEN
    chat_id = settings.TELEGRAM_CHAT_ID
    if not token or not chat_id:
        logger.info("Telegram sozlanmagan — lead %s saqlandi, bildirishnoma yuborilmadi.", lead.pk)
        return False

    payload = json.dumps(
        {
            "chat_id": chat_id,
            "text": _telegram_message(lead),
            "parse_mode": "HTML",
            "disable_web_page_preview": True,
        }
    ).encode("utf-8")

    request = urllib.request.Request(
        f"https://api.telegram.org/bot{token}/sendMessage",
        data=payload,
        method="POST",
        headers={"Content-Type": "application/json"},
    )

    try:
        with urllib.request.urlopen(request, timeout=TELEGRAM_TIMEOUT) as response:
            delivered = 200 <= response.status < 300
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        # Logged without the token and without the payload (§98).
        logger.warning("Telegram bildirishnomasi yuborilmadi (lead %s): %s", lead.pk, exc)
        return False

    if delivered:
        Lead.objects.filter(pk=lead.pk).update(delivered=True)
    return delivered
