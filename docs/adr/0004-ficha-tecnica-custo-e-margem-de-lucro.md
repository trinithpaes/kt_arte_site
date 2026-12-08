# ADR 0004 — Ficha Técnica de Produtos, Custo, Margem e Baixa Atômica na Produção

- **Status:** Aceito
- **Data:** 2026-12-08

## Contexto

Na produção de personalizados da KT.artes, definir preços sem visibilidade do custo real dos insumos gera risco de prejuízo e exige baixar cada matéria-prima manualmente durante a produção.

## Decisão

- Criar a tabela `product_materials` (`product_id`, `raw_material_id`, `quantity`, com unicidade por par) e adicionar `products.extra_cost` para custos unitários extras (tinta, energia, embalagem, mão de obra).
- Calcular dinamicamente em `ProductService`:
  - `unit_cost = Σ(quantity × raw_material.average_cost) + extra_cost`
  - `profit_amount = price - unit_cost`
  - `profit_margin_percent = (profit_amount / price) × 100`
  - Matérias-primas sem `average_cost` somam `0` e ativam `has_incomplete_cost = true` com alerta visual.
- Separar `PublicProductResponse` de `ProductResponse` para nunca expor custos internos ou margens na API pública da loja (`/api/v1/store/products`).
- Adicionar `production_orders.recipe_applied_at` e os endpoints `GET /api/v1/production/{id}/recipe-preview` e `POST /api/v1/production/{id}/apply-recipe` com **validação atômica (*tudo ou nada*)**: se qualquer insumo estiver sem saldo suficiente, nenhum material é debitado.
- Registrar `unit_cost = raw_material.average_cost` em `stock_movements` no momento do consumo para preservar o custo histórico nos relatórios de lucro.

## Consequências

- Precificação precisa com simulador de margem integrado ao cadastro de produtos.
- Baixa de estoque na produção em 1 clique com conferência de refugos e proteção contra baixa duplicada.
- Relatórios gerenciais passam a exibir custo de produção, lucro estimado e margem média do período.
