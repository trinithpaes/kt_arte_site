#!/usr/bin/env sh
set -e

echo "Aplicando migracoes Alembic..."
alembic upgrade head

echo "Iniciando KT.artes API na porta ${PORT:-8000}..."
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
