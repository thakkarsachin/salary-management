import time

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from apps.employees.models import Employee
from apps.employees.seeding import EmployeeGenerator
from apps.geography.models import Country

BATCH_SIZE = 1_000


class Command(BaseCommand):
    help = "Generate realistic dummy employees (default 10,000) for demos and load checks."

    def add_arguments(self, parser):
        parser.add_argument("--count", type=int, default=10_000, help="Employees to create.")
        parser.add_argument(
            "--seed", type=int, default=None, help="Random seed for repeatable data."
        )
        parser.add_argument(
            "--clear", action="store_true", help="Delete all existing employees first."
        )

    def handle(self, *args, count: int, seed: int | None, clear: bool, **options):
        if count <= 0:
            raise CommandError("--count must be a positive integer.")

        started = time.perf_counter()
        countries = list(Country.objects.select_related("currency"))
        generator = EmployeeGenerator(countries, seed=seed, today=timezone.localdate())

        with transaction.atomic():
            if clear:
                deleted, _ = Employee.objects.all().delete()
                self.stdout.write(f"Deleted {deleted} existing employees.")
            start = (Employee.objects.aggregate(last=Max("id"))["last"] or 0) + 1
            Employee.objects.bulk_create(
                generator.generate(count, start=start), batch_size=BATCH_SIZE
            )

        elapsed = time.perf_counter() - started
        self.stdout.write(self.style.SUCCESS(f"Created {count} employees in {elapsed:.1f}s."))
