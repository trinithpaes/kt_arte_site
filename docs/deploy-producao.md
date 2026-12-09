# Guia de Deploy em Produção — KT.artes (R$ 0/mês)

Este guia coloca a **KT.artes** online com HTTPS usando:
- **PostgreSQL:** [Neon](https://neon.tech) *(plano gratuito sem expiração de 30 dias)*
- **Fotos dos produtos:** [Cloudinary](https://cloudinary.com) *(25 GB/mês grátis + CDN rápida)*
- **Backend FastAPI:** [Render](https://render.com) *(Blueprint pronto via `render.yaml`)*
- **Frontend Next.js:** [Vercel](https://vercel.com) *(link gratuito `https://kt-artes.vercel.app`)*

---

## Pré-requisito: subir o código para o GitHub

Antes de começar, certifique-se de enviar seus commits para o repositório no GitHub:

```powershell
git push origin main
```

---

## Passo 1 — Criar o banco PostgreSQL no Neon

1. Acesse [neon.tech](https://neon.tech) e crie uma conta gratuita (pode entrar com GitHub).
2. Clique em **New Project**:
   - Nome: `kt-artes`
   - Região: escolha a mais próxima (ex.: `South America (São Paulo)` se disponível, ou `US East`).
3. Na tela inicial do projeto, clique em **Connect** e copie a **Connection String** (ela começa com `postgresql://...` e termina com `?sslmode=require`).
4. Guarde essa URL — ela será o valor de `DATABASE_URL` no Render.

*(O backend converte automaticamente `postgresql://` para `postgresql+psycopg://` e aplica todas as migrações Alembic ao iniciar.)*

---

## Passo 2 — Criar conta no Cloudinary (fotos dos produtos)

1. Acesse [cloudinary.com](https://cloudinary.com) e crie uma conta gratuita.
2. No painel inicial (**Dashboard / API Keys**), copie os 3 valores:
   - **Cloud Name** → `CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`

---

## Passo 3 — Publicar o Backend no Render

1. Acesse [render.com](https://render.com) e entre com sua conta do GitHub.
2. Clique em **New +** → **Blueprint** (ou **Web Service** apontando para o repositório `kt-artes` com Root Directory `backend`).
   - Se usar **Blueprint**, o Render lê automaticamente o arquivo `render.yaml` na raiz do repositório!
3. Preencha as variáveis solicitadas:
   - `DATABASE_URL`: a connection string copiada do **Neon**
   - `ADMIN_EMAIL`: seu e-mail real de login (ex.: `contato@ktartes.com.br`)
   - `ADMIN_PASSWORD`: uma **senha forte** para o primeiro acesso
   - `STORE_WHATSAPP`: seu WhatsApp oficial no formato `55DDDNUMERO` (ex.: `5511999999999`)
   - `STORE_EMAIL`: seu e-mail de atendimento
   - `CORS_ORIGINS`: por enquanto coloque `http://localhost:3000` (vamos adicionar a URL da Vercel no Passo 5!)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: valores copiados no Passo 2
   - *(A variável `SECRET_KEY` é gerada automaticamente pelo Render com segurança.)*
4. Clique em **Apply / Deploy**.
5. Quando terminar, teste abrindo no navegador:
   `https://SEU-BACKEND.onrender.com/health/`
   Deve retornar `{"status":"ok","sistema":"KT.artes",...,"database":"connected"}`.

---

## Passo 4 — Publicar o Frontend na Vercel

1. Acesse [vercel.com](https://vercel.com) e entre com sua conta do GitHub.
2. Clique em **Add New…** → **Project** e importe o repositório `kt-artes`.
3. Em **Configure Project**:
   - **Root Directory:** clique em *Edit* e selecione **`frontend`** *(muito importante!)*.
   - **Framework Preset:** Next.js (detectado automaticamente).
   - **Environment Variables:** adicione:
     - `NEXT_PUBLIC_API_URL` = `https://SEU-BACKEND.onrender.com` *(sem barra `/` no final!)*.
4. Clique em **Deploy**.
5. Ao concluir, você receberá sua URL pública (ex.: `https://kt-artes.vercel.app`).

---

## Passo 5 — Conectar CORS e testar em produção

1. Volte no painel do **Render** → serviço `kt-artes-api` → aba **Environment**.
2. Atualize `CORS_ORIGINS` para a URL real da Vercel:
   ```text
   https://kt-artes.vercel.app
   ```
   *(Se quiser incluir domínio próprio depois, basta separar por vírgula: `https://kt-artes.vercel.app,https://ktartes.com.br,https://www.ktartes.com.br`.)*
3. Salve (o Render reinicia o serviço automaticamente em ~30 segundos).
4. Acesse sua loja em `https://kt-artes.vercel.app` e seu painel em `https://kt-artes.vercel.app/admin`:
   - Faça login com `ADMIN_EMAIL` e `ADMIN_PASSWORD`.
   - Cadastre um produto com foto e confirme que a imagem foi salva no Cloudinary (`https://res.cloudinary.com/...`).
   - Teste gerar um PDF de orçamento e enviar um pedido teste pelo WhatsApp!

---

## Dicas importantes para o dia a dia

- **Plano grátis do Render (hibernação):** após 15 minutos sem acessos, o backend entra em espera e leva ~25–40s na primeira requisição. A loja já mostra uma tela amigável com botão *Tentar novamente*. Se no futuro quiser resposta instantânea 24h, basta migrar apenas o Web Service para o plano pago do Render/Railway (~R$ 30/mês) sem mudar nada no código.
- **Domínio próprio (`ktartes.com.br`):** na Vercel, vá em *Settings → Domains*, adicione seu domínio e aponte o DNS no Registro.br. Depois adicione esse domínio em `CORS_ORIGINS` no Render.
- **Segurança:** nunca compartilhe nem commite `DATABASE_URL`, `SECRET_KEY` ou `CLOUDINARY_API_SECRET`.
