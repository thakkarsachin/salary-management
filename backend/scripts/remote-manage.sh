#!/usr/bin/env bash
# Run a manage.py command against the hosted (Vercel + Neon) database.
#
# Needs backend/.env.vercel, created with:
#   cd backend && npx vercel env pull .env.vercel --environment production
#
# Uses the direct (unpooled) connection when available, which is what migrations want.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ ! -f .env.vercel ]]; then
  echo "backend/.env.vercel not found. Run: cd backend && npx vercel env pull .env.vercel --environment production" >&2
  exit 1
fi

set -a
source .env.vercel
set +a

export DATABASE_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:?DATABASE_URL missing from .env.vercel}}"
export DJANGO_SETTINGS_MODULE=config.settings.local
exec .venv/bin/python manage.py "$@"
