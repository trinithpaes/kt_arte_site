# ADR 0005 — Estratégia de Deploy em Nuvem (Tudo na Vercel) e Storage de Imagens (Cloudinary)

- **Status:** Aceito
- **Data:** 2026-12-09

## Contexto

Para disponibilizar a loja virtual e o painel administrativo da KT.artes na internet com custo inicial zero, HTTPS automático e sem a hibernação de 30–50s do plano gratuito do Render, precisamos unificar o deploy do frontend Next.js e do backend FastAPI contornando duas limitações serverless:
1. Serviços de nuvem fornecem `DATABASE_URL` única (`postgresql://...`).
2. O filesystem das Vercel Functions é somente leitura (`/var/task`), impedindo gravar uploads em `backend/uploads/`.

## Decisão

- Adotar **Tudo na Vercel** usando **Vercel Services (Beta)** configurado em `vercel.json` na raiz do monorepo (`frontend` Next.js + `backend` FastAPI `app.main:app` sob o mesmo domínio, com rewrites para `/api/*`, `/health`, `/docs` e `/openapi.json`).
- Usar **Neon Postgres** (via Vercel Marketplace ou conta Neon) com normalização automática de `postgres://`/`postgresql://` para `postgresql+psycopg://` em `app/database/connection.py`.
- Isolar o armazenamento de imagens em `app/services/storage_service.py`: valida e otimiza com Pillow; envia ao **Cloudinary** via API REST assinada com SHA-1 (`httpx`) em produção e mantém fallback em disco local no ambiente de desenvolvimento.
- Tornar `app/main.py` seguro para filesystem somente leitura quando `VERCEL` está definida, e fazer o frontend (`src/lib/api.ts`) usar URL relativa (`/api/v1/...`) automaticamente fora de `localhost`.

## Consequências

- Um único domínio, zero CORS, sem cold-sleep de 50s e deploy sincronizado de frontend e backend via `git push`.
- Migrações Alembic são aplicadas explicitamente contra o banco Neon antes/junto do release.
- Ambiente local (`iniciar-kt-artes.ps1`) continua funcionando sem alterações nem dependências externas.
