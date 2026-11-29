"""Release step run during the Vercel production build (backend/vercel.json buildCommand).

Applies migrations, then seeds demo data only when the employee table is empty, so a redeploy
never overwrites data. Preview builds are skipped so they can't touch the production database.
"""

import os

from django.core.management import call_command
from django.core.management.base import BaseCommand

from apps.employees.models import Employee


class Command(BaseCommand):
    help = "Migrate the database and seed demo employees if it is empty (production builds only)."

    def add_arguments(self, parser):
        parser.add_argument("--seed-count", type=int, default=10_000)
        parser.add_argument("--no-seed", action="store_true", help="Only run migrations.")

    def handle(self, *args, seed_count: int, no_seed: bool, **options):
        vercel_env = os.environ.get("VERCEL_ENV")
        if vercel_env and vercel_env != "production":
            self.stdout.write(f"Skipping release: VERCEL_ENV={vercel_env} (production only).")
            return

        call_command("migrate", interactive=False, verbosity=1)

        if no_seed:
            return
        existing = Employee.objects.count()
        if existing:
            self.stdout.write(f"Database already has {existing} employees; not seeding.")
            return
        call_command("seed_employees", count=seed_count, seed=42, stdout=self.stdout)
        self.stdout.write(self.style.SUCCESS(f"Seeded {seed_count} demo employees."))
