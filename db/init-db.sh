#!/bin/bash
set -e

echo "Restoring Rajpal PostgreSQL database..."

psql -v ON_ERROR_STOP=1 \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB" <<'SQL'
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
SQL

pg_restore \
  --no-owner \
  --no-acl \
  --exit-on-error \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB" \
  /tmp/rajpal.dump

echo "Database restore completed."



