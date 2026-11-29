.PHONY: demo-db-migrate demo-db-reset setup backend-setup frontend-setup migrate seed run-backend run-frontend test test-backend test-frontend lint

PY := backend/.venv/bin/python

setup: backend-setup frontend-setup migrate seed ## Install everything, create DB, load 10k employees

backend-setup:
	python3 -m venv backend/.venv
	backend/.venv/bin/pip install -r backend/requirements/dev.txt

frontend-setup:
	npm --prefix frontend ci

migrate:
	$(PY) backend/manage.py migrate

seed: ## Replace employees with 10,000 deterministic dummy employees
	$(PY) backend/manage.py seed_employees --count 10000 --seed 42 --clear

run-backend:
	$(PY) backend/manage.py runserver 127.0.0.1:8000

run-frontend:
	npm --prefix frontend run dev

test: test-backend test-frontend

test-backend:
	cd backend && .venv/bin/pytest

test-frontend:
	npm --prefix frontend test

lint:
	cd backend && .venv/bin/ruff check . && .venv/bin/ruff format --check apps config
	npm --prefix frontend run lint
	npm --prefix frontend run typecheck

# Hosted demo database (Vercel + Neon). Export DATABASE_URL first; see backend/scripts/remote-manage.sh.
demo-db-migrate: ## Apply migrations to the hosted database
	backend/scripts/remote-manage.sh migrate --noinput

demo-db-reset: demo-db-migrate ## Reset the hosted demo to 10,000 fresh dummy employees
	backend/scripts/remote-manage.sh seed_employees --count 10000 --seed 42 --clear
