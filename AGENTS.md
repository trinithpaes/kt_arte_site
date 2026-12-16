# AGENTS.md — Guia de Engenharia da KT.artes

Este repositório contém o sistema completo da **KT.artes** (loja virtual pública + painel administrativo de gestão para produtos personalizados, serviços gráficos e produção sob encomenda).

O projeto tem dupla finalidade: **uso real no dia a dia da loja** e **aprendizado prático de Engenharia de Software**.

---

## 1. Stack e Estrutura

- **Backend (`backend/`)**: Python 3.11+, FastAPI, SQLAlchemy 2.x, Alembic, Pydantic v2, `psycopg` (v3), PyJWT, ReportLab, Pillow, Pytest.
- **Banco de Dados**: PostgreSQL 19 (`kt_artes_db` principal; `kt_artes_test_db` isolado para testes).
- **Frontend (`frontend/`)**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons.
- **Scripts na raiz**:
  - `iniciar-kt-artes.ps1` — inicia backend (`127.0.0.1:8000`) e frontend (`localhost:3000`).
  - `backup-banco.ps1` — gera backup datado (`pg_dump`) em `backups/` (ignorado pelo Git).

---

## 2. Regras de Negócio Inegociáveis

1. **Estoque focado em matérias-primas**: o saldo nunca é um campo editável solto; é calculado a partir de `stock_movements` (`entry`, `exit`, `production_consumption`, `adjustment_in`, `adjustment_out`). Saídas não podem deixar saldo negativo, e entradas com custo atualizam o **custo médio ponderado**.
2. **Loja pública sem checkout online**: clientes montam o carrinho na loja virtual (`/`) e enviam a solicitação formatada pelo **WhatsApp**.
3. **Orçamentos flexíveis**: podem combinar produtos cadastrados (`product_id`) e itens/serviços livres (`product_id = null`), geram **PDF com a logo oficial KT.artes** e convertem-se em venda + ordem de produção.
4. **Sinal e pagamento parcial**: vendas suportam status `paid` (quitada), `partial` (sinal pago), `pending` e `cancelled`, com histórico em `sale_payments`. Cada recebimento entra no caixa aberto pelo **valor efetivamente recebido naquele momento**; cancelamento estorna apenas `amount_paid`.
5. **Desativação lógica obrigatória**: matérias-primas, produtos, clientes e fornecedores são desativados (`is_active = false`), preservando histórico de vendas, orçamentos e movimentações.
6. **Caixa único aberto**: apenas um `cash_register` pode estar `open` por vez (garantido em aplicação e por índice único parcial no PostgreSQL).
7. **Fuso horário de negócio**: cálculos de "hoje", "mês atual", filtros de relatório e datas em PDF usam `America/Sao_Paulo` (`APP_TIMEZONE`).

---

## 3. Convenções de Arquitetura e Código

- **Camadas no Backend**:
  - `app/api/routes/` — apenas contrato HTTP (status codes, schemas, dependências). Sem regra de negócio pesada.
  - `app/services/` — regras de negócio, exceções de domínio (`app/core/exceptions.py`) e fronteira de transação (`commit`/`rollback`).
  - `app/repositories/` — consultas SQLAlchemy (`add`/`flush`, sem `commit`).
  - `app/models/` — SQLAlchemy 2.x com `Mapped`, `mapped_column`, `UUID`, `Numeric`/`Decimal` (nunca `float` para valores financeiros ou quantidades) e `DateTime(timezone=True)`.
  - `app/schemas/` — Pydantic v2 com `extra="forbid"` em payloads de entrada e `from_attributes=True` em respostas.
- **Migrações Alembic**:
  - Nunca editar migrações já aplicadas em produção/local.
  - Sempre revisar arquivos gerados por `--autogenerate` antes de rodar `alembic upgrade head`.
- **PDFs (ReportLab)**:
  - Sempre escapar textos dinâmicos com `xml.sax.saxutils.escape` antes de passar para `Paragraph(...)`.
- **Identidade Visual KT.artes**:
  - Logo oficial em `frontend/public/logo-kt-artes.png` e `backend/app/assets/logo-kt-artes.png`.
  - Paleta: Deep Navy (`#0A143B`), Rosa Magenta (`#EC2D94`), Violeta (`#7C3AED`), Azul Ciano (`#0095FF`) e superfície clara (`#F6F8FC`).

---

## 4. Segurança e Higiene

- **Nunca** ler, imprimir, commitar ou expor `backend/.env`, `frontend/.env.local`, senhas ou tokens.
- **Nunca** executar operações destrutivas (`DROP`, `TRUNCATE`, `DELETE` sem filtro) no banco principal `kt_artes_db` sem autorização explícita.
- Em `APP_ENV=production`, `SECRET_KEY` forte (>= 32 chars) é obrigatória.
- Uploads de imagem devem sempre validar bytes reais com Pillow antes de gravar em disco.

---

## 5. Verificação Obrigatória Antes de Concluir Tarefas

- **Backend**:
  ```powershell
  cd backend
  .\.venv\Scripts\pytest.exe -v
  ```
- **Frontend** (use `tsc --noEmit` se `npm run dev` estiver ativo para não sobrescrever `.next/`):
  ```powershell
  cd frontend
  npx tsc --noEmit
  ```
  *(Para validar build completo de produção, pare `npm run dev` antes de rodar `npm run build`.)*

---

## 6. Documentação Complementar

- Glossário do domínio: [docs/glossary.md](./docs/glossary.md)
- Registros de Decisão Arquitetural (ADRs): [docs/adr/README.md](./docs/adr/README.md)
- Guia de e-mail profissional: [docs/email-profissional.md](./docs/email-profissional.md)
