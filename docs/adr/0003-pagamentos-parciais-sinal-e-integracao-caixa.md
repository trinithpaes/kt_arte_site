# ADR 0003 — Sinal, Pagamentos Parciais (`sale_payments`) e Integração com Caixa

- **Status:** Aceito
- **Data:** 2026-12-04

## Contexto

Pedidos personalizados sob encomenda frequentemente recebem um **sinal** (ex.: 50%) na aprovação da arte e o **restante na entrega**, muitas vezes em datas e formas de pagamento diferentes (ex.: PIX na entrada e Dinheiro na retirada). Um modelo binário (`paid` / `pending`) distorcia o fechamento de caixa e o faturamento diário.

## Decisão

- Adicionar `amount_paid` em `sales` e criar a tabela `sale_payments` registrando cada recebimento individual (`amount`, `payment_method`, `notes`, `created_at`).
- Introduzir o status `partial` em `sales` quando `0 < amount_paid < total_amount`, com propriedade calculada `balance_due = total_amount - amount_paid`.
- Integrar cada pagamento ao caixa aberto pelo valor exato recebido naquele momento; em caso de cancelamento, estornar apenas `amount_paid`.
- Calcular o faturamento de hoje/mês no Dashboard a partir de `sale_payments` e o total a receber pela soma de `total_amount - amount_paid`.

## Consequências

- Caixa diário bate exatamente com o dinheiro/PIX recebido no dia.
- Recibo de Pedido em PDF exibe valor pago, saldo restante e histórico completo dos pagamentos.
- Prepara o terreno para relatórios futuros de contas a receber por vencimento.
