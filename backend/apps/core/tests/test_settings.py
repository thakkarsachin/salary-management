"""Deploy-time settings behaviour (production on Vercel, local fallbacks)."""

import importlib
import sys

import pytest
from django.core.exceptions import ImproperlyConfigured


def load_settings(module: str, monkeypatch, **env):
    for key in (
        "DJANGO_SECRET_KEY",
        "VERCEL_URL",
        "VERCEL_BRANCH_URL",
        "VERCEL_PROJECT_PRODUCTION_URL",
        "DB_CONN_MAX_AGE",
        "DJANGO_ALLOWED_HOSTS",
    ):
        monkeypatch.delenv(key, raising=False)
    for key, value in env.items():
        monkeypatch.setenv(key, value)
    for name in ("config.settings.base", module):
        sys.modules.pop(name, None)
    return importlib.import_module(module)


def test_production_trusts_vercel_deployment_hosts(monkeypatch):
    settings = load_settings(
        "config.settings.production",
        monkeypatch,
        DJANGO_SECRET_KEY="x" * 50,
        VERCEL_URL="salary-api-abc123.vercel.app",
        VERCEL_PROJECT_PRODUCTION_URL="salary-api.vercel.app",
    )

    assert "salary-api-abc123.vercel.app" in settings.ALLOWED_HOSTS
    assert "salary-api.vercel.app" in settings.ALLOWED_HOSTS
    assert settings.DEBUG is False


def test_production_does_not_keep_db_connections_by_default(monkeypatch):
    # Serverless instances are short-lived; pooling belongs to the DB provider.
    settings = load_settings("config.settings.production", monkeypatch, DJANGO_SECRET_KEY="x" * 50)

    assert settings.DATABASES["default"]["CONN_MAX_AGE"] == 0
    assert settings.DATABASES["default"]["CONN_HEALTH_CHECKS"] is True


def test_production_requires_a_secret_key(monkeypatch):
    with pytest.raises(ImproperlyConfigured, match="DJANGO_SECRET_KEY"):
        load_settings("config.settings.production", monkeypatch)


def test_local_falls_back_to_dev_key_when_secret_is_blank(monkeypatch):
    settings = load_settings("config.settings.local", monkeypatch, DJANGO_SECRET_KEY="")

    assert settings.SECRET_KEY.startswith("insecure-dev-only")


@pytest.fixture(autouse=True)
def _restore_modules():
    yield
    for name in ("config.settings.base", "config.settings.production", "config.settings.local"):
        sys.modules.pop(name, None)
