"""Password reset by email: a one-time link to the frontend, made with Django's token generator.

The link holds the user id and a token that stops working once the password
changes or PASSWORD_RESET_TIMEOUT passes. Asking for a link answers the same
whether or not an account matches, so the form cannot be used to find accounts.
"""

import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db.models import Q
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

logger = logging.getLogger(__name__)

SENT = 'If an account matches, we have emailed it a link to choose a new password.'
INVALID_LINK = 'This reset link is invalid or has expired. Ask for a new one.'


def accounts_for(login):
    """Active accounts with this username or email (an email may be on several accounts)."""
    login = login.strip()
    users = get_user_model().objects.filter(Q(username__iexact=login) | Q(email__iexact=login), is_active=True)
    return [u for u in users if u.email]


def reset_link(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    return f"{settings.FRONTEND_URL.rstrip('/')}/#/reset-password/{uid}/{token}"


def message(user):
    hours = settings.PASSWORD_RESET_TIMEOUT // 3600
    return (
        f'Hello {user.first_name or user.username},\n\n'
        f'Someone asked to reset the password for your AjiraGuide account (username: {user.username}). '
        f'To choose a new password, open this link within {hours} hour{"s" if hours != 1 else ""}:\n\n'
        f'{reset_link(user)}\n\n'
        'If you did not ask for this, ignore this email; your password stays the same.\n\n'
        'AjiraGuide'
    )


def send_reset_emails(login):
    """Emails each matching account its link. A failed send is logged, not reported, so the
    answer stays the same for every login."""
    for user in accounts_for(login):
        try:
            send_mail('Reset your AjiraGuide password', message(user), None, [user.email])
        except Exception:
            logger.exception('Could not send the password reset email to user %s', user.pk)


def user_for(uid, token):
    """The user a reset link belongs to, or None when the link is invalid, used or expired."""
    try:
        user = get_user_model().objects.get(pk=force_str(urlsafe_base64_decode(uid)), is_active=True)
    except (ValueError, TypeError, OverflowError, get_user_model().DoesNotExist):
        return None
    return user if default_token_generator.check_token(user, token) else None
