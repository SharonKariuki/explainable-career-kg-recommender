import re

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework import serializers

from core import services
from core.models import GoogleAccount, SkillProfile, SkillProgress
from recommender.matching import SkillMatcher

User = get_user_model()


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    name = serializers.CharField(max_length=150, required=False, allow_blank=True)  # the full name, kept in first_name
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('That username is taken.')
        return value

    def validate(self, data):
        validate_password(data['password'], User(username=data['username'], email=data.get('email', '')))
        return data

    def create(self, data):
        return User.objects.create_user(data['username'], data.get('email', ''), data['password'],
                                        first_name=data.get('name', '').strip())


MAX_SKILLS = 30


class SkillProfileSerializer(serializers.Serializer):
    """Every field is optional on save: a request changes only the fields it sends."""

    skills = serializers.ListField(
        child=serializers.CharField(max_length=100, allow_blank=True), max_length=MAX_SKILLS, required=False,
    )
    education_level = serializers.ChoiceField(choices=SkillProfile.EDUCATION_LEVELS, allow_blank=True, required=False)
    field_of_study = serializers.CharField(max_length=200, allow_blank=True, required=False)
    interests = serializers.CharField(max_length=1000, allow_blank=True, required=False)
    experience = serializers.CharField(max_length=2000, allow_blank=True, required=False)
    updated_at = serializers.DateTimeField(read_only=True)

    def validate_skills(self, value):
        # Same cleaning the matcher applies: trimmed, no blanks, no repeats ignoring case.
        return SkillMatcher.clean(value)


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = authenticate(username=data['username'], password=data['password'])
        if user is None:
            raise serializers.ValidationError('Incorrect username or password.')
        data['user'] = user
        return data


def unique_username(email):
    """A free username built from the email's local part: amina, amina2, amina3..."""
    base = re.sub(r'[^\w.@+-]', '', email.split('@')[0])[:140] or 'user'
    username, n = base, 1
    while User.objects.filter(username__iexact=username).exists():
        n += 1
        username = f'{base}{n}'
    return username


class GoogleLoginSerializer(serializers.Serializer):
    """Signs in with a Google ID token, creating the account on first use.

    Accounts are linked by Google's stable subject id, never by email: emails on
    password accounts are unverified, so matching on them would let anyone who
    typed someone else's address take over that person's Google sign-in.
    """

    credential = serializers.CharField(write_only=True)

    def validate(self, data):
        if not settings.GOOGLE_CLIENT_ID:
            raise serializers.ValidationError('Google sign-in is not set up.')
        try:
            claims = id_token.verify_oauth2_token(
                data['credential'], google_requests.Request(), settings.GOOGLE_CLIENT_ID,
            )
        except ValueError:
            raise serializers.ValidationError('Google could not confirm that sign-in. Please try again.')
        if not claims.get('email_verified'):
            raise serializers.ValidationError('Your Google email address is not verified.')

        data['user'] = self.user_for(claims)
        if not data['user'].is_active:
            raise serializers.ValidationError('This account is disabled.')
        return data

    @staticmethod
    @transaction.atomic
    def user_for(claims):
        link = GoogleAccount.objects.select_related('user').filter(subject=claims['sub']).first()
        if link:
            return link.user
        user = User.objects.create_user(unique_username(claims['email']), claims['email'],  # no usable password
                                        first_name=claims.get('name', '')[:150])
        GoogleAccount.objects.create(user=user, subject=claims['sub'])
        return user


class AccountSerializer(serializers.Serializer):
    """Either field may be sent alone; the full name is kept in User.first_name."""

    email = serializers.EmailField(allow_blank=True, required=False)
    name = serializers.CharField(max_length=150, allow_blank=True, required=False)


class PasswordResetRequestSerializer(serializers.Serializer):
    login = serializers.CharField(max_length=254)


class PasswordResetSerializer(serializers.Serializer):
    """Sets a new password from a reset link; the view finds the user from uid and token."""

    uid = serializers.CharField(max_length=64)
    token = serializers.CharField(max_length=128)
    new_password = serializers.CharField(write_only=True)

    def validate_new_password(self, value):
        validate_password(value, self.context['user'])
        return value


class PasswordChangeSerializer(serializers.Serializer):
    """Changes the password. An account made with Google has none yet, so it may set one without the current."""

    current_password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    new_password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = self.context['user']
        if user.has_usable_password() and not user.check_password(data.get('current_password', '')):
            raise serializers.ValidationError({'current_password': 'Your current password is incorrect.'})
        validate_password(data['new_password'], user)
        return data


class DeleteAccountSerializer(serializers.Serializer):
    """Deleting is permanent, so the user retypes their username to confirm."""

    confirm = serializers.CharField()

    def validate_confirm(self, value):
        if value != self.context['user'].username:
            raise serializers.ValidationError('Type your username exactly to confirm.')
        return value


class SkillProgressSerializer(serializers.Serializer):
    TODO = 'todo'  # not stored: a skill with no progress row is still to do

    skill_id = serializers.CharField(max_length=255)
    status = serializers.ChoiceField(choices=[TODO, SkillProgress.LEARNING, SkillProgress.DONE])

    def validate_skill_id(self, value):
        if services.skill_label(value) is None:
            raise serializers.ValidationError('There is no such skill.')
        return value
