# ADR 0002 — Controle de Estoque de Matérias-Primas por Movimentações

- **Status:** Aceito
- **Data:** 2026-12-04

## Contexto

Na produção de personalizados sob encomenda, o estoque relevante é de matérias-primas (papéis, canecas virgens, tintas, fitas). Manter apenas uma coluna editável `current_stock` em `raw_materials` faz perder rastreabilidade de onde veio cada alteração e dificulta auditoria.

## Decisão

- O saldo atual de cada matéria-prima é calculado dinamicamente pela soma das entradas menos saídas em `stock_movements`.
- Tipos suportados: `entry`, `exit`, `production_consumption`, `adjustment_in` e `adjustment_out`.
- Entradas com `unit_cost` recalculam automaticamente o **custo médio ponderado** em `raw_materials.average_cost`.
- O consumo registrado em uma `ProductionOrder` cria uma `StockMovement` vinculada à OP e bloqueia saídas maiores que o saldo disponível.

## Consequências

- Histórico completo e auditável de compras, ajustes e consumo por ordem de produção.
- Impossibilita "sumiço" silencioso de saldo.
- Em escalas muito altas (milhares de movimentações por item), poderá ser complementado futuramente por saldo em cache/snapshot mantendo o ledger como fonte da verdade.
