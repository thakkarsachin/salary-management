#!/usr/bin/env bash
# Run a manage.py command against the hosted (Vercel + Neon) database from your machine.
#
# Neon's variables on Vercel are marked sensitive, so `vercel env pull` can't fetch them.
# Copy the *direct* (unpooled) connection string from the Neon console instead:
#   export DATABASE_URL='postgresql://…'   # Vercel → Storage → your Neon DB → Open in Neon → Connect
#   make demo-db-reset
#
# For convenience it also reads backend/.env.vercel if DATABASE_URL isn't already exported.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${DATABASE_URL:-}" && -f .env.vercel ]]; then
  set -a
  source .env.vercel
  set +a
  DATABASE_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:-}}"
fi

if [[ "${DATABASE_URL:-}" != postgres* ]]; then
  echo "Set DATABASE_URL to the Neon connection string first (see the comment at the top of this script)." >&2
  exit 1
fi

export DATABASE_URL
export DJANGO_SETTINGS_MODULE=config.settings.local
exec .venv/bin/python manage.py "$@"
