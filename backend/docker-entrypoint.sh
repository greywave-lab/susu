#!/bin/sh
# Container entrypoint: apply pending database migrations, then start the app.
#
# Runs on every release (and restart). `prisma migrate deploy` only applies
# migrations that haven't run yet and holds a database lock while it does, so
# running it again is safe. The app starts listening, and Render's health check
# passes, only after migrations succeed, so a release with a failing migration
# never takes traffic.
#
# RUN_MIGRATIONS=false skips the step, e.g. when a Render pre-deploy command
# runs the migrations instead.
set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  # With no DIRECT_URL, migrations use DATABASE_URL (prisma7.config.ts falls
  # back to it). That works for a direct or session-pooler URL, not for the
  # transaction pooler on port 6543.
  if [ -z "${DIRECT_URL:-}" ] && [ -z "${DATABASE_URL:-}" ]; then
    echo "DATABASE_URL is not set." >&2
    exit 1
  fi
  echo "Applying database migrations..."
  ./node_modules/.bin/prisma migrate deploy
fi

exec node dist/main.js
