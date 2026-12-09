#!/bin/sh
set -eu

python3 -m alembic upgrade head
exec python3 -m uvicorn app.render_asgi:app \
  --host 0.0.0.0 \
  --port "${PORT:-10000}" \
  --no-proxy-headers \
  --no-server-header \
  --no-access-log \
  --workers 1
