# Glossário de Domínio — KT.artes

Vocabulário oficial usado no código, banco de dados, telas e documentação do sistema **KT.artes**.

| Termo (Negócio) | Termo no Código / Banco | Definição |
|---|---|---|
| **Matéria-Prima (Insumo)** | `RawMaterial` / `raw_materials` | Insumo utilizado na produção (ex.: papel fotográfico, caneca branca, tinta, fita). Não é vendido diretamente na loja. |
| **Movimentação de Estoque** | `StockMovement` / `stock_movements` | Evento imutável de entrada, saída, consumo em produção ou ajuste de inventário que compõe o saldo real da matéria-prima. |
| **Produto (Catálogo)** | `Product` / `products` | Item final oferecido aos clientes (ex.: Caneca Personalizada). Aparece na Loja Virtual quando `is_active = true` e `is_published = true`. |
| **Ficha Técnica (Receita)** | `ProductMaterial` / `product_materials` | Lista de matérias-primas e quantidades usadas por unidade de um produto, somadas a `extra_cost` para cálculo de custo, margem e baixa em 1 clique na produção. |
| **Cliente** | `Customer` / `customers` | Pessoa física ou jurídica atendida pela KT.artes. Orçamentos e vendas podem referenciar um cliente cadastrado ou usar nome avulso. |
| **Fornecedor** | `Supplier` / `suppliers` | Empresa ou vendedor de matérias-primas vinculado opcionalmente às entradas de estoque. |
| **Orçamento** | `Quote` / `quotes` + `quote_items` | Proposta comercial numerada (`#0001`) com produtos cadastrados e/ou itens livres. Gera PDF oficial e pode ser convertido em Venda. |
| **Item Livre** | `product_id = null` em `quote_items` / `sale_items` | Produto ou serviço gráfico sob demanda não cadastrado previamente no catálogo (ex.: criação de arte exclusiva). |
| **Venda / Pedido** | `Sale` / `sales` + `sale_items` | Venda confirmada presencialmente, pelo WhatsApp ou convertida de orçamento. |
| **Sinal / Pagamento Parcial** | `SalePayment` / `sale_payments` (`status = partial`) | Pagamento de entrada (comumente 50%) para iniciar a produção, mantendo saldo restante (`balance_due`) a receber na entrega. |
| **Ordem de Produção (OP)** | `ProductionOrder` / `production_orders` | Controle interno de fabricação de pedidos personalizados (`pending` → `in_production` → `finished` → `delivered`), onde é registrado o consumo real de matérias-primas. |
| **Caixa** | `CashRegister` / `cash_registers` | Turno financeiro com saldo inicial, movimentações (`cash_movements`) e conferência de fechamento (`expected` vs. `counted`). Apenas um caixa pode ficar aberto por vez. |
| **Configurações da Loja** | `StoreSettings` / `store_settings` | Dados institucionais da KT.artes (nome, slogan, WhatsApp, Instagram, e-mail, endereço) usados na Loja Virtual e no rodapé/cabeçalho dos PDFs. |
