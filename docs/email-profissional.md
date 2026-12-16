# Guia de E-mail Profissional (`contato@ktartes.com.br`) no Registro.br

Ter um e-mail com domínio próprio (como **`contato@ktartes.com.br`**) substitui o `@hotmail.com` no rodapé da loja e nos **PDFs de Orçamento e Recibo**, aumentando muito a credibilidade da marca.

> **Regra de ouro:** o site **`ktartes.com.br`** funciona pelos registros **`A`** (`216.198.79.1`) e **`CNAME`** (`www`) já configurados no Modo Avançado do Registro.br. **Nunca apague nem altere esses dois registros** ao configurar o e-mail!

---

## Opção recomendada (Gratuita): Zoho Mail (Plano Forever Free)

O **Zoho Mail** oferece até **5 contas de e-mail gratuitas** com domínio próprio (ex.: `contato@ktartes.com.br`, `financeiro@ktartes.com.br`), webmail limpo e aplicativo para celular (Android/iOS).

*(Alternativa paga: **Google Workspace**, caso prefira usar a interface do Gmail + Google Drive corporativo.)*

### Passo 1 — Criar a conta no Zoho Mail
1. Acesse [zoho.com/mail](https://www.zoho.com/mail/) → **Sign up now** → role até **Forever Free Plan** (até 5 usuários, 5 GB por caixa).
2. Escolha **"Sign up with a domain I already own"** e informe **`ktartes.com.br`**.
3. Crie sua primeira conta de e-mail: **`contato@ktartes.com.br`**.

### Passo 2 — Verificar propriedade do domínio no Registro.br
O Zoho vai gerar um código de verificação do tipo **TXT** (ex.: `zoho-verification=zb12345678.zmverify.zoho.com`).

1. Entre em [registro.br](https://registro.br) → clique em **`ktartes.com.br`** → **DNS** → **Configurar Zona DNS**.
2. Clique em **Nova entrada** e adicione:
   - **Tipo:** `TXT`
   - **Nome:** *(deixe em branco)*
   - **Dados:** cole o texto exato `zoho-verification=...` fornecido pelo Zoho.
3. Clique em **Adicionar** e depois em **Salvar alterações**.
4. Volte ao painel do Zoho e clique em **Verify TXT Record** *(pode levar 2 a 15 minutos para propagar)*.

### Passo 3 — Adicionar registros MX, SPF e DKIM (entrega sem cair no Spam)
Após a verificação, o Zoho mostrará os registros exatos da sua conta (use sempre os valores exibidos na tela do Zoho!). Em geral são:

1. **Registros `MX` (recebimento de e-mails)** — adicione as 3 entradas exibidas pelo Zoho:
   - **Tipo:** `MX` | **Nome:** *(em branco)* | **Prioridade:** `10` | **Servidor:** `mx.zoho.com`
   - **Tipo:** `MX` | **Nome:** *(em branco)* | **Prioridade:** `20` | **Servidor:** `mx2.zoho.com`
   - **Tipo:** `MX` | **Nome:** *(em branco)* | **Prioridade:** `50` | **Servidor:** `mx3.zoho.com`
2. **Registro `SPF` (evita que seus e-mails caiam no spam)**:
   - **Tipo:** `TXT` | **Nome:** *(em branco)* | **Dados:** `v=spf1 include:zoho.com ~all`
3. **Registro `DKIM` (assinatura criptográfica do remetente)**:
   - **Tipo:** `TXT` | **Nome:** o seletor informado pelo Zoho (ex.: `zmail._domainkey`) | **Dados:** o valor `v=DKIM1; k=rsa; p=...` gerado no painel do Zoho.
4. **Registro `DMARC` (proteção contra falsificação de e-mail)**:
   - **Tipo:** `TXT` | **Nome:** `_dmarc` | **Dados:** `v=DMARC1; p=none; rua=mailto:contato@ktartes.com.br`

Clique em **Salvar alterações** no Registro.br e valide tudo no painel do Zoho.

### Passo 4 — Atualizar na loja KT.artes (10 segundos)
Assim que testar enviar e receber um e-mail em `contato@ktartes.com.br`:

1. Abra **`https://ktartes.com.br/admin/configuracoes`**.
2. No campo **E-mail**, substitua o endereço antigo por **`contato@ktartes.com.br`**.
3. Clique em **Salvar Dados da Loja**.

Pronto! Automaticamente o rodapé da loja virtual, os metadados JSON-LD do Google e **todos os novos PDFs de Orçamento e Recibo** passarão a exibir `contato@ktartes.com.br`.
