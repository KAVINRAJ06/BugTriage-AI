import logging

from app.core.config import settings
from app.services.email import send_email

logger = logging.getLogger(__name__)


async def notify_ticket_created(
    reporter_email: str,
    ticket_id: str,
    summary: str,
    severity: str,
) -> None:
    link = f"{settings.app_public_url}/report?ticket={ticket_id}"
    body = (
        f"Your bug report {ticket_id} has been received.\n\n"
        f"AI Summary: {summary}\n"
        f"Severity: {severity}\n\n"
        f"View details: {link}\n"
    )
    await send_email(reporter_email, f"[{ticket_id}] Bug report received", body)


async def notify_ticket_closed(
    reporter_email: str,
    ticket_id: str,
    status: str,
    resolution_note: str | None,
) -> None:
    note = resolution_note or "No additional resolution note provided."
    body = (
        f"Your bug report {ticket_id} is now {status}.\n\n"
        f"Resolution note:\n{note}\n"
    )
    await send_email(reporter_email, f"[{ticket_id}] Bug report {status}", body)
