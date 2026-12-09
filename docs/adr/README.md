# Architecture Decision Records (ADRs) — KT.artes

Este diretório registra as principais decisões técnicas tomadas durante a evolução do sistema **KT.artes** (o contexto, a decisão e suas consequências).

## Índice

- [ADR 0001 — Stack Backend (FastAPI + SQLAlchemy + PostgreSQL) e Frontend (Next.js)](./0001-stack-fastapi-sqlalchemy-nextjs-postgresql.md)
- [ADR 0002 — Controle de Estoque de Matérias-Primas por Movimentações](./0002-estoque-de-materias-primas-por-movimentacoes.md)
- [ADR 0003 — Sinal, Pagamentos Parciais (`sale_payments`) e Integração com Caixa](./0003-pagamentos-parciais-sinal-e-integracao-caixa.md)
- [ADR 0004 — Ficha Técnica de Produtos, Custo, Margem e Baixa Atômica na Produção](./0004-ficha-tecnica-custo-e-margem-de-lucro.md)
- [ADR 0005 — Estratégia de Deploy em Nuvem e Storage de Imagens (Cloudinary)](./0005-estrategia-deploy-nuvem-e-storage-imagens.md)

## Como criar um novo ADR

1. Copie o modelo abaixo para `NNNN-titulo-curto.md`.
2. Documente **Contexto**, **Decisão** e **Consequências** de forma objetiva.
3. Atualize o índice acima.

```markdown
# ADR NNNN — Título da Decisão

- **Status:** Aceito
- **Data:** AAAA-MM-DD

## Contexto
Qual problema ou requisito motivou a decisão?

## Decisão
O que foi escolhido e por quê?

## Consequências
Benefícios, trade-offs e cuidados futuros.
```
