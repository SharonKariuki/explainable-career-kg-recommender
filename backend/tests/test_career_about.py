import json

import pytest
from rest_framework.test import APIClient

from pipeline import PROCESSED_DIR
from pipeline.about import build

pytestmark = pytest.mark.django_db

PASSWORD = 'career-guide-2026'
CODES = json.loads((PROCESSED_DIR / 'career_about.json').read_text(encoding='utf-8')).keys()


def career(code):
    client = APIClient()
    token = client.post('/api/auth/register/', {'username': 'amina', 'password': PASSWORD}, format='json').data['token']
    client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
    return client.get(f'/api/careers/{code}/').data


def test_every_career_has_information_about_it():
    assert len(CODES) == 24
    about = json.loads((PROCESSED_DIR / 'career_about.json').read_text(encoding='utf-8'))
    for code, a in about.items():
        assert a['tasks'] and a['tasks'][0]['core'], code
        assert [t['core'] for t in a['tasks']] == sorted((t['core'] for t in a['tasks']), reverse=True), code
        assert 3 <= len(a['titles']) <= 6, code
        assert a['preparation']['job_zone'] in (2, 3, 4, 5) and a['preparation']['education'], code
        assert len(a['knowledge']) == 3, code
        assert code not in a['related'] and set(a['related']) <= set(about), code


def test_the_career_page_describes_the_career_with_linked_related_careers():
    a = career('15-1252.00')['about']
    assert a['tasks'][0]['task'].startswith('Analyze user needs')
    assert 'Application Developer' in a['titles']
    assert a['preparation']['education'].startswith("Most of these occupations require a four-year bachelor's degree")
    assert a['knowledge'][0] == 'Computers and Electronics'
    assert 0 < len(a['related']) <= 4
    assert all(r['career_code'] and r['title'] for r in a['related'])
    assert a['sources'] == 'O*NET 31.0 and ESCO v1.1.0'


def test_a_career_without_reported_titles_takes_them_from_esco():
    assert 'Data scientist' in career('15-2051.00')['about']['titles']


@pytest.mark.skipif(not (PROCESSED_DIR.parent / 'raw' / 'onet' / 'db_31_0_text').exists(), reason='needs the raw O*NET files')
def test_the_committed_file_matches_the_pipeline():
    assert build() == json.loads((PROCESSED_DIR / 'career_about.json').read_text(encoding='utf-8'))
