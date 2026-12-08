# ADR 0001 — Stack Backend (FastAPI + SQLAlchemy + PostgreSQL) e Frontend (Next.js)

- **Status:** Aceito
- **Data:** 2026-12-04

## Contexto

A KT.artes precisa de um sistema web confiável para uso real na administração da loja (orçamentos, vendas, caixa, produção e estoque) e exposição de catálogo online, servindo também como projeto prático de aprendizado em Engenharia de Software.

## Decisão

Adotar arquitetura desacoplada em dois módulos no mesmo repositório (monorepo):
- **Backend (`backend/`)**: Python 3.11 + FastAPI + SQLAlchemy 2.x + Alembic + PostgreSQL 19.
- **Frontend (`frontend/`)**: Next.js 15 (App Router) + TypeScript + Tailwind CSS v4.
- **Testes automatizados**: `pytest` + `TestClient` rodando contra banco PostgreSQL dedicado (`kt_artes_test_db`), evitando divergências de SQLite.

## Consequências

- Separação clara entre API REST (`/api/v1`) e interface web, facilitando futura evolução (ex.: app mobile ou integrações).
- Tipagem forte de ponta a ponta (Pydantic/SQLAlchemy no backend e TypeScript no frontend).
- Exige rodar dois processos em desenvolvimento local (automatizado por `iniciar-kt-artes.ps1`).
