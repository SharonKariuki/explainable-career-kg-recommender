"""Record the demo profile's journey through the real API for the frontend demo mode.

Runs the demo user through each profile stage, saves every response the app
asks for, and rolls the database back, so nothing is kept. The frontend's demo
mode (VITE_DEMO=1) replays the file instead of calling the server.

    python manage.py record_demo
"""

import json
from pathlib import Path

from django.conf import settings
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.core.serializers.json import DjangoJSONEncoder
from django.db import transaction
from rest_framework.test import APIClient

from core import services
from core.models import RecommendationRun

OUTPUT = Path(settings.BASE_DIR).parent / 'frontend' / 'src' / 'demo' / 'recording.json'

ACCOUNT = {'username': 'sharon.kariuki', 'name': 'Sharon Mugure Kariuki', 'email': 'sharon.kariuki@strathmore.edu'}

BACKGROUND = {
    'education_level': 'bachelor',
    'field_of_study': 'Computer Science',
    'interests': 'I enjoy building web applications and software, and analysing data to find insights.',
    'experience': 'Final-year project: a web app with a Python backend and a SQL database. '
                  'Internship analysing sales data with Python and SQL.',
}

GENERAL_SKILLS = [
    'Python Programming', 'SQL', 'JavaScript', 'HTML', 'CSS', 'Data Structures and Algorithms',
    'Database Management', 'Statistics', 'Problem Solving', 'Git and Version Control', 'Linux',
    'Networking Fundamentals', 'Machine Learning', 'Data Analysis',
]
SPECIFIC_SKILLS = ['pandas', 'scikit-learn', 'Django', 'React', 'PostgreSQL', 'Power BI', 'Docker']

# The `top` values the screens ask for: recommendations page, dashboard, plan.
TOPS = (10, 4, 3)


class Rollback(Exception):
    pass


class Command(BaseCommand):
    help = 'Record the demo journey from the real API into frontend/src/demo/recording.json.'

    def handle(self, *args, **options):
        settings.ALLOWED_HOSTS = ['testserver']
        recording = {}
        try:
            with transaction.atomic():
                recording = self.record()
                raise Rollback
        except Rollback:
            pass
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(json.dumps(recording, cls=DjangoJSONEncoder, separators=(',', ':')), encoding='utf-8')
        self.stdout.write(f'Wrote {OUTPUT} ({OUTPUT.stat().st_size // 1024} KB)')

    def record(self):
        User.objects.filter(username=ACCOUNT['username']).delete()
        client = APIClient()
        response = client.post('/api/auth/register/', {**ACCOUNT, 'password': 'Demo-recording-2026!'}, format='json')
        assert response.status_code == 201, response.json()
        client.credentials(HTTP_AUTHORIZATION=f"Token {response.json()['token']}")
        codes = [c['career_code'] for c in client.get('/api/careers/').json()['careers']]

        stages = {'empty': self.stage(client, codes)}
        for name, skills in (('general', GENERAL_SKILLS), ('specific', GENERAL_SKILLS + SPECIFIC_SKILLS)):
            RecommendationRun.objects.filter(user__username=ACCOUNT['username']).delete()
            profile = client.put('/api/profile/', {'skills': skills, **BACKGROUND}, format='json').json()
            stage = self.stage(client, codes)
            stage['profile'] = profile
            run_id = client.get('/api/history/').json()['runs'][0]['id']
            stage['run'] = client.get(f'/api/history/{run_id}/').json()
            stages[name] = stage

        graph = services.kg().graph
        skills = sorted([node, data['label'], graph.degree(node)]
                        for node, data in graph.nodes(data=True) if data['kind'] == 'skill')
        return {
            'account': ACCOUNT,
            'specific_skills': SPECIFIC_SKILLS,
            'stages': stages,
            'skills': skills,
        }

    def stage(self, client, codes):
        detail = {}
        for code in codes:
            response = client.get(f'/api/recommendations/{code}/')
            if response.status_code == 200:
                detail[code] = response.json()
        return {
            'profile': client.get('/api/profile/').json(),
            'recommendations': {top: client.get(f'/api/recommendations/?top={top}').json() for top in TOPS},
            'recommendation': detail,
            'careers': client.get('/api/careers/').json(),
            'career': {code: client.get(f'/api/careers/{code}/').json() for code in codes},
        }
