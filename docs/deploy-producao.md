# Guia de Deploy em Produção — KT.artes (Tudo na Vercel + Neon + Cloudinary)

Este guia coloca a **KT.artes** 100% online com HTTPS (custo inicial **R$ 0/mês**) usando:
- **Frontend (Next.js) + Backend (FastAPI):** [Vercel](https://vercel.com) via **Vercel Services (Beta)** configurado em `vercel.json` na raiz do repositório.
- **Banco de Dados PostgreSQL:** [Neon](https://neon.tech) (direto pelo Vercel Marketplace ou conta Neon).
- **Fotos dos Produtos:** [Cloudinary](https://cloudinary.com) (plano gratuito 25 GB/mês + CDN global).

---

## Como funciona o roteamento na Vercel (`vercel.json`)

Tudo roda sob o **mesmo domínio** (ex.: `https://kt-artes.vercel.app`), sem problemas de CORS e sem hibernação:
- `/api/*`, `/health`, `/docs`, `/openapi.json` → **Backend FastAPI (`backend/app/main.py`)**
- `/*` (todas as demais rotas) → **Frontend Next.js (`frontend/`)**

---

## Passo 1 — Criar conta no Cloudinary (fotos dos produtos)

1. Acesse [cloudinary.com](https://cloudinary.com) e crie uma conta gratuita.
2. No **Dashboard / API Keys**, anote os 3 valores:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`

---

## Passo 2 — Criar o banco PostgreSQL (Neon)

Você pode fazer de duas formas:
- **Pelo Vercel Marketplace (mais rápido):** no painel do projeto na Vercel, vá em **Storage → Browse Marketplace → Neon → Connect** (ele cria o banco e injeta `DATABASE_URL` automaticamente na Vercel!).
- **Ou direto em [neon.tech](https://neon.tech):** crie um projeto `kt-artes`, copie a **Connection String** (`postgresql://...?sslmode=require`) e salve como variável `DATABASE_URL` na Vercel.

---

## Passo 3 — Variáveis de Ambiente na Vercel

No projeto da Vercel (**Settings → Environment Variables**), configure para **Production** (e Preview se desejar):

| Variável | Exemplo / Observação |
|---|---|
| `APP_ENV` | `production` |
| `APP_TIMEZONE` | `America/Sao_Paulo` |
| `DATABASE_URL` | Injetada automaticamente pelo Neon (ou colada manualmente) |
| `SECRET_KEY` | String aleatória forte com **32+ caracteres** |
| `ADMIN_NAME` | `Administrador KT.artes` |
| `ADMIN_EMAIL` | Seu e-mail de login do painel |
| `ADMIN_PASSWORD` | Senha forte para criação inicial do admin |
| `STORE_NAME` | `KT.artes` |
| `STORE_WHATSAPP` | `55DDDNUMERO` (ex.: `5511999999999`) |
| `STORE_INSTAGRAM` | `@kt.artes` |
| `STORE_EMAIL` | Seu e-mail de atendimento |
| `CLOUDINARY_CLOUD_NAME` | Copiado no Passo 1 |
| `CLOUDINARY_API_KEY` | Copiado no Passo 1 |
| `CLOUDINARY_API_SECRET` | Copiado no Passo 1 |
| `CLOUDINARY_FOLDER` | `kt-artes/products` |

*(Não precisa definir `NEXT_PUBLIC_API_URL` na Vercel: o frontend detecta automaticamente que está fora de `localhost` e chama `/api/v1/...` no mesmo domínio!)*

---

## Passo 4 — Aplicar as Migrações Alembic no Banco Neon

Na primeira vez (e sempre que criar novas migrações), execute o Alembic apontando para a `DATABASE_URL` do Neon no seu terminal local:

```powershell
cd backend
$env:DATABASE_URL="postgresql://SEU_USUARIO:SUA_SENHA@SEU_HOST.neon.tech/neondb?sslmode=require"
.\.venv\Scripts\alembic.exe upgrade head
Remove-Item Env:DATABASE_URL
```

---

## Passo 5 — Validar o Site Online

1. Acesse `https://SEU-PROJETO.vercel.app/health` → deve responder `{"status":"ok",...,"database":"connected"}`.
2. Acesse `https://SEU-PROJETO.vercel.app` → Loja Virtual da KT.artes.
3. Acesse `https://SEU-PROJETO.vercel.app/admin` → faça login com `ADMIN_EMAIL` e `ADMIN_PASSWORD`, cadastre um produto com foto (verifique a URL `res.cloudinary.com`) e teste gerar um PDF de orçamento!
