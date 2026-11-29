from io import StringIO

import pytest
from django.core.management import call_command

from apps.employees.management.commands import release
from apps.employees.models import Employee

from .factories import EmployeeFactory

pytestmark = pytest.mark.django_db


@pytest.fixture
def calls(monkeypatch):
    """Record sub-commands; skip real migrations (the test DB is already migrated)."""
    recorded: list[tuple[str, dict]] = []
    real_call_command = release.call_command

    def fake(name, *args, **kwargs):
        recorded.append((name, kwargs))
        if name != "migrate":
            real_call_command(name, *args, **kwargs)

    monkeypatch.setattr(release, "call_command", fake)
    return recorded


def run(monkeypatch, vercel_env: str | None, *args: str) -> str:
    if vercel_env is None:
        monkeypatch.delenv("VERCEL_ENV", raising=False)
    else:
        monkeypatch.setenv("VERCEL_ENV", vercel_env)
    out = StringIO()
    call_command("release", *args, stdout=out)
    return out.getvalue()


def test_production_build_migrates_and_seeds_an_empty_database(monkeypatch, calls):
    output = run(monkeypatch, "production", "--seed-count", "50")

    assert [name for name, _ in calls] == ["migrate", "seed_employees"]
    assert calls[0][1]["interactive"] is False
    assert Employee.objects.count() == 50
    assert "Seeded" in output


def test_existing_data_is_never_overwritten(monkeypatch, calls):
    EmployeeFactory()

    output = run(monkeypatch, "production")

    assert [name for name, _ in calls] == ["migrate"]
    assert Employee.objects.count() == 1
    assert "already has 1 employees" in output


def test_preview_builds_do_nothing(monkeypatch, calls):
    output = run(monkeypatch, "preview")

    assert calls == []
    assert "Skipping" in output


def test_runs_outside_vercel_for_manual_releases(monkeypatch, calls):
    run(monkeypatch, None, "--seed-count", "5")

    assert [name for name, _ in calls] == ["migrate", "seed_employees"]


def test_seed_can_be_disabled(monkeypatch, calls):
    run(monkeypatch, "production", "--no-seed")

    assert [name for name, _ in calls] == ["migrate"]
    assert Employee.objects.count() == 0
