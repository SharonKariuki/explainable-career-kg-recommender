import re

import pytest
from django.core import mail
from django.core.cache import cache
from rest_framework.test import APIClient

from core.views import PasswordResetThrottle

pytestmark = pytest.mark.django_db

PASSWORD = 'career-guide-2026'
NEW_PASSWORD = 'pathways-to-tech-27'


@pytest.fixture(autouse=True)
def fresh_throttle(settings):
    settings.FRONTEND_URL = 'https://app.example'
    cache.clear()  # the reset throttle counts requests in the cache
    yield
    cache.clear()


def register(username='amina', email='amina@example.com'):
    response = APIClient().post('/api/auth/register/', {'username': username, 'password': PASSWORD, 'email': email},
                                format='json')
    return response.data['token']


def ask(login):
    return APIClient().post('/api/auth/password/reset/', {'login': login}, format='json')


def link_parts():
    uid, token = re.search(r'https://app\.example/#/reset-password/([\w-]+)/([\w-]+)', mail.outbox[-1].body).groups()
    return uid, token


def reset(uid, token, new_password=NEW_PASSWORD):
    return APIClient().post('/api/auth/password/reset/confirm/',
                            {'uid': uid, 'token': token, 'new_password': new_password}, format='json')


def signs_in(password):
    return APIClient().post('/api/auth/login/', {'username': 'amina', 'password': password}, format='json').status_code == 200


@pytest.mark.parametrize('login', ['amina@example.com', 'AMINA@example.com', 'amina', 'Amina'])
def test_asking_by_email_or_username_emails_a_link(login):
    register()
    response = ask(login)
    assert response.status_code == 200
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ['amina@example.com']
    assert 'username: amina' in mail.outbox[0].body


def test_the_answer_is_the_same_when_no_account_matches():
    register()
    known, unknown = ask('amina'), ask('nobody@example.com')
    assert unknown.status_code == known.status_code == 200
    assert unknown.data == known.data
    assert len(mail.outbox) == 1


def test_an_account_without_an_email_gets_nothing():
    register(email='')
    assert ask('amina').status_code == 200
    assert mail.outbox == []


def test_the_link_sets_a_new_password_signs_in_and_ends_old_sessions():
    old_token = register()
    ask('amina')
    response = reset(*link_parts())
    assert response.status_code == 200 and response.data['username'] == 'amina'

    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f'Token {old_token}')
    assert client.get('/api/auth/me/').status_code == 401
    client.credentials(HTTP_AUTHORIZATION=f"Token {response.data['token']}")
    assert client.get('/api/auth/me/').status_code == 200
    assert signs_in(NEW_PASSWORD) and not signs_in(PASSWORD)


def test_a_link_works_only_once():
    register()
    ask('amina')
    parts = link_parts()
    assert reset(*parts).status_code == 200
    again = reset(*parts, new_password='another-good-pass-28')
    assert again.status_code == 400 and 'expired' in again.data['detail']


@pytest.mark.parametrize('uid, token', [('bad', 'bad'), ('', ''), ('MQ', 'abc-123')])
def test_a_tampered_link_is_refused(uid, token):
    register()
    response = reset(uid, token)
    assert response.status_code == 400 and 'invalid' in response.data['detail']
    assert signs_in(PASSWORD)


def test_a_weak_new_password_is_refused_and_the_link_still_works():
    register()
    ask('amina')
    parts = link_parts()
    weak = reset(*parts, new_password='123')
    assert weak.status_code == 400 and 'new_password' in weak.data
    assert reset(*parts).status_code == 200


def test_asking_too_often_is_throttled(monkeypatch):
    monkeypatch.setattr(PasswordResetThrottle, 'THROTTLE_RATES', {'password_reset': '2/hour'})
    assert [ask('amina').status_code for _ in range(3)] == [200, 200, 429]
