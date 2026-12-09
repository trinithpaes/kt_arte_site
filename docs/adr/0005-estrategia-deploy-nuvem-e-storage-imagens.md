# ADR 0005 — Estratégia de Deploy em Nuvem e Storage de Imagens (Cloudinary)

- **Status:** Aceito
- **Data:** 2026-12-09

## Contexto

Para disponibilizar a loja virtual e o painel administrativo da KT.artes na internet com custo inicial zero e HTTPS automático, precisamos contornar duas limitações típicas de plataformas PaaS:
1. Serviços de nuvem fornecem `DATABASE_URL` única (`postgresql://...`) em vez de variáveis separadas `DB_*`.
2. Sistemas de arquivos de containers PaaS são efêmeros: imagens salvas em `backend/uploads/` são perdidas a cada redeploy.

## Decisão

- Adotar arquitetura de produção **Vercel (Next.js) + Render (FastAPI) + Neon (PostgreSQL) + Cloudinary (Imagens)** com Blueprint declarativo em `render.yaml` e suporte a `Dockerfile` + `start.sh`.
- Suportar `DATABASE_URL` em `app/core/config.py` e `app/database/connection.py`, normalizando automaticamente `postgres://` e `postgresql://` para `postgresql+psycopg://`, mantendo compatibilidade total com `DB_*` no ambiente local e nos testes (`kt_artes_test_db`).
- Isolar o armazenamento de imagens em `app/services/storage_service.py`: valida e otimiza com Pillow; envia ao Cloudinary via API REST assinada com SHA-1 (`httpx`) quando as credenciais estão configuradas, mantendo fallback para disco local em desenvolvimento.
- Executar `alembic upgrade head` no comando de inicialização de produção antes de subir o `uvicorn`.

## Consequências

- Deploy reproduzível com custo R$ 0/mês inicial e migração trivial para planos pagos ou domínio próprio sem alterar código.
- Fotos dos produtos entregues via CDN global HTTPS e preservadas entre deploys.
- Ambiente de desenvolvimento local continua funcionando offline sem exigir conta no Cloudinary ou Neon.
