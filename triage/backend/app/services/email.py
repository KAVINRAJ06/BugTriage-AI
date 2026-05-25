import logging

import aiosmtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


class EmailDeliveryError(RuntimeError):
    pass


async def send_email(to_email: str, subject: str, body: str) -> None:
    if settings.dev_log_otp and not settings.smtp_configured:
        logger.info("DEV EMAIL to=%s subject=%s\n%s", to_email, subject, body)
        return

    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(body)

    try:
        await aiosmtplib.send(
            message,
            hostname=settings.smtp_host,
            port=settings.smtp_port,
            username=settings.smtp_user or None,
            password=settings.smtp_password or None,
            start_tls=True,
        )
    except aiosmtplib.SMTPException as exc:
        if settings.dev_log_otp and not settings.smtp_configured:
            logger.exception(
                "Email delivery failed; falling back to DEV EMAIL log for to=%s subject=%s\n%s",
                to_email,
                subject,
                body,
            )
            return
        logger.exception("Email delivery failed for to=%s subject=%s", to_email, subject)
        raise EmailDeliveryError("Email delivery failed") from exc


async def send_otp_email(to_email: str, otp: str) -> None:
    body = (
        f"Your one-time verification code is: {otp}\n\n"
        f"This code expires in {settings.otp_expire_minutes} minutes.\n"
        "If you did not request this, ignore this email."
    )
    await send_email(to_email, "Your verification code", body)
