# KT.artes — E-commerce & Sistema de Gestão Sob Encomenda

![KT.artes Logo](./frontend/public/logo-kt-artes.png)

[![Produção](https://img.shields.io/badge/Produ%C3%A7%C3%A3o-ktartes.com.br-0095FF?style=flat-square)](https://ktartes.com.br)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015%20%7C%20TypeScript-0A143B?style=flat-square)](./frontend)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python%203.11+-009688?style=flat-square)](./backend)
[![PostgreSQL](https://img.shields.io/badge/Banco-PostgreSQL%20%7C%20Alembic-336791?style=flat-square)](./backend/alembic)
[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-7C3AED?style=flat-square)](./.github/workflows/ci.yml)

Sistema web full-stack em produção desenvolvido para a **KT.artes**, unindo **loja virtual pública** e **painel administrativo (ERP sob medida)** para gestão completa de produtos personalizados, serviços gráficos e produção sob encomenda.

> **Site no ar:** [https://ktartes.com.br](https://ktartes.com.br)

---

## Visão Geral

Negócios de produtos personalizados enfrentam uma rotina complexa: cada pedido envolve variações, aprovação de arte, consumo fracionado de insumos, pagamento de sinal e controle de prazos de produção.

Este projeto substitui planilhas manuais por uma solução única em produção:

- **Vitrine pública** rápida e indexável (SSR), com carrinho que converte a solicitação formatada direto para o **WhatsApp** e página pública para o cliente acompanhar a produção pelo código do pedido.
- **Painel administrativo completo** com controle de estoque de matérias-primas por movimentações, ficha técnica com custo e margem real, orçamentos em PDF, controle de vendas (com sinal/parcial), ordens de produção e caixa diário.

---

## Funcionalidades Principais

### Loja Virtual Pública (`/`, `/produto/[id]`, `/acompanhar`)
- **Catálogo SSR + SEO**: renderização no servidor (`Next.js App Router`), metadados Open Graph dinâmicos por produto, `sitemap.xml`, `robots.txt` e dados estruturados **Schema.org JSON-LD** (`Store` e `Product`).
- **Galeria e variações**: múltiplas fotos por produto (carrossel), grupos de variações (ex.: tamanhos adulto e infantil mutuamente exclusivos) e **pedido mínimo configurável** por item (ex.: brindes corporativos a partir de 20 unidades).
- **Pedido via WhatsApp**: carrinho persistente que valida variações e quantidades mínimas e gera mensagem estruturada para atendimento direto.
- **Rastreio público (`/acompanhar/[code]`)**: timeline em tempo real por código único (`KT-XXXXXX`), mascarando sobrenome e ocultando notas internas do cliente.

### Painel Administrativo (`/admin`)
- **Dashboard em tempo real**: faturamento diário e mensal, vendas pendentes, orçamentos abertos, produção ativa, status do caixa e alertas de estoque mínimo.
- **Matérias-primas & movimentações**: saldo calculado exclusivamente por eventos (`entry`, `exit`, `production_consumption`, `adjustment_in`, `adjustment_out`), com bloqueio de saldo negativo e **custo médio ponderado**.
- **Produtos & ficha técnica**: vínculo de insumos por unidade, outros custos unitários, simulador de margem de lucro, gestão de categorias e upload de fotos validado com Pillow + Cloudinary.
- **Orçamentos & PDFs profissionais**: mistura itens cadastrados e serviços livres, gera **PDF institucional com ReportLab** e converte orçamento aprovado em venda + ordem de produção em 1 clique.
- **Vendas & pagamento parcial**: suporte a status `paid`, `partial` (sinal), `pending` e `cancelled`, com histórico em `sale_payments` e reflexo exato no caixa.
- **Controle de produção**: fluxo por etapas, geração automática de código `KT-XXXXXX` e **baixa atômica de insumos** em 1 clique a partir da ficha técnica.
- **Caixa único aberto**: abertura, suprimentos, sangrias e conferência de fechamento — garantido pela aplicação e por índice único parcial no PostgreSQL.
- **Relatórios gerenciais & CSV**: faturamento, custo efetivo, lucro estimado, ranking de produtos/clientes e exportação CSV compatível com Excel.

---

## Arquitetura e Decisões Técnicas

O backend segue separação explícita de responsabilidades em camadas:

```text
app/api/routes/      → Contratos HTTP, validação Pydantic e autenticação JWT
app/services/        → Regras de negócio, exceções de domínio e fronteira de transação
app/repositories/    → Consultas SQLAlchemy 2.x (add/flush sem commit)
app/models/          → Modelos tipados (Mapped, Numeric/Decimal, DateTime TZ)
app/schemas/         → Contratos de entrada (extra="forbid") e resposta (from_attributes)
```

### Destaques de Segurança e Integridade
- **Precisão financeira**: uso estrito de `Numeric`/`Decimal` no banco e na API (zero `float` em valores monetários ou estoque).
- **Desativação lógica (`is_active = false`)**: preserva integridade histórica de vendas, orçamentos e movimentações.
- **Proteções de API**: JWT com expiração configurável, *rate limiting* no login, `/docs` e `/openapi.json` desabilitados em produção, validação real de bytes de imagem com Pillow e *escape* XML em textos dinâmicos no ReportLab.
- **Qualidade e CI/CD**: testes de fluxo ponta a ponta com Pytest em banco isolado e pipeline no GitHub Actions validando `alembic upgrade head`, `pytest -v`, `tsc --noEmit` e `next build`.

### Documentação Complementar
- [Registros de Decisão Arquitetural (ADRs 0001–0005)](./docs/adr/README.md)
- [Glossário do Domínio](./docs/glossary.md)
- [Guia de Deploy em Produção](./docs/deploy-producao.md)
- [Pipeline CI (GitHub Actions)](./.github/workflows/ci.yml)

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Backend** | Python 3.11+, FastAPI, SQLAlchemy 2.x, Alembic, Pydantic v2, PyJWT, ReportLab, Pillow |
| **Banco de Dados** | PostgreSQL (local e Neon Serverless em produção), driver `psycopg` v3 |
| **Testes & Qualidade** | Pytest, TypeScript (`tsc --noEmit`), GitHub Actions |
| **Infraestrutura** | Vercel (Frontend + Serverless Python API), Cloudinary (Mídia), Registro.br |

---

## Como Executar Localmente

### Pré-requisitos
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+

### 1. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"

copy .env.example .env
# Configure DB_PASSWORD e SECRET_KEY no arquivo backend/.env

alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Acesse a loja em `http://localhost:3000` e o painel em `http://localhost:3000/admin`.

### 3. Testes e Verificação
```powershell
# Backend (Pytest em banco isolado kt_artes_test_db)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend (Checagem de tipos)
cd frontend
npx tsc --noEmit
```
