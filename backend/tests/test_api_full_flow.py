from decimal import Decimal
from io import BytesIO

from PIL import Image


def test_health_and_auth_guard(client, auth_headers):
    health = client.get("/health/")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    # Rota protegida sem token deve retornar 401
    unauth = client.get("/api/v1/materials")
    assert unauth.status_code == 401

    me = client.get("/api/v1/auth/me", headers=auth_headers)
    assert me.status_code == 200
    assert "@" in me.json()["email"]


def test_raw_materials_crud_and_stock_movements(client, auth_headers):
    create_resp = client.post(
        "/api/v1/materials",
        headers=auth_headers,
        json={
            "name": "Papel Fotográfico Glossy A4",
            "unit": "folha",
            "minimum_stock": "50.000",
            "average_cost": "0.8000",
            "initial_stock": "100.000",
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    mat = create_resp.json()
    assert Decimal(mat["current_stock"]) == Decimal("100.000")
    assert mat["is_low_stock"] is False

    # Duplicado case-insensitive deve retornar 409
    dup_resp = client.post(
        "/api/v1/materials",
        headers=auth_headers,
        json={
            "name": "  papel fotográfico glossy a4 ",
            "unit": "folha",
            "minimum_stock": "10",
        },
    )
    assert dup_resp.status_code == 409

    # Entrada com novo custo atualiza custo médio ponderado: (100*0.80 + 100*1.20)/200 = 1.0000
    entry_resp = client.post(
        f"/api/v1/materials/{mat['id']}/movements",
        headers=auth_headers,
        json={
            "movement_type": "entry",
            "quantity": "100.000",
            "unit_cost": "1.2000",
            "notes": "Compra fornecedor",
        },
    )
    assert entry_resp.status_code == 201, entry_resp.text

    updated_mat = client.get(f"/api/v1/materials/{mat['id']}", headers=auth_headers).json()
    assert Decimal(updated_mat["current_stock"]) == Decimal("200.000")
    assert Decimal(updated_mat["average_cost"]) == Decimal("1.0000")

    # Saída maior que saldo deve falhar com 400
    over_exit = client.post(
        f"/api/v1/materials/{mat['id']}/movements",
        headers=auth_headers,
        json={"movement_type": "exit", "quantity": "250.000"},
    )
    assert over_exit.status_code == 400

    # Saída válida deixa estoque baixo (200 - 160 = 40 <= 50)
    ok_exit = client.post(
        f"/api/v1/materials/{mat['id']}/movements",
        headers=auth_headers,
        json={"movement_type": "exit", "quantity": "160.000", "notes": "Ajuste produção"},
    )
    assert ok_exit.status_code == 201
    low_mat = client.get(f"/api/v1/materials/{mat['id']}", headers=auth_headers).json()
    assert Decimal(low_mat["current_stock"]) == Decimal("40.000")
    assert low_mat["is_low_stock"] is True

    # Exclusão lógica
    del_resp = client.delete(f"/api/v1/materials/{mat['id']}", headers=auth_headers)
    assert del_resp.status_code == 204
    assert len(client.get("/api/v1/materials", headers=auth_headers).json()) == 0
    all_list = client.get(
        "/api/v1/materials?include_inactive=true", headers=auth_headers
    ).json()
    assert len(all_list) == 1
    assert all_list[0]["is_active"] is False


def test_product_image_upload_validation(client, auth_headers):
    # Arquivo falso com extensão .png deve ser rejeitado com 400
    fake_resp = client.post(
        "/api/v1/products/upload-image",
        headers=auth_headers,
        files={"file": ("fake.png", b"isto nao e uma imagem", "image/png")},
    )
    assert fake_resp.status_code == 400

    # Imagem PNG real deve ser aceita e otimizada
    buf = BytesIO()
    Image.new("RGB", (64, 64), color=(10, 20, 59)).save(buf, format="PNG")
    ok_resp = client.post(
        "/api/v1/products/upload-image",
        headers=auth_headers,
        files={"file": ("produto.png", buf.getvalue(), "image/png")},
    )
    assert ok_resp.status_code == 200, ok_resp.text
    assert ok_resp.json()["image_url"].startswith("/uploads/products/")


def test_full_business_flow_store_quote_pdf_sale_production_cash_reports(client, auth_headers):
    customer = client.post(
        "/api/v1/customers",
        headers=auth_headers,
        json={"name": "Pão & Café Maria <VIP>", "phone": "11988887777", "email": "maria@exemplo.com"},
    ).json()

    supplier = client.post(
        "/api/v1/suppliers",
        headers=auth_headers,
        json={"name": "Distribuidora Papelaria SP", "phone": "1133334444"},
    ).json()
    assert supplier["name"] == "Distribuidora Papelaria SP"

    material = client.post(
        "/api/v1/materials",
        headers=auth_headers,
        json={
            "name": "Caneca Branca Sublimação 325ml",
            "unit": "un",
            "minimum_stock": "10",
            "average_cost": "12.50",
            "initial_stock": "30",
        },
    ).json()

    product = client.post(
        "/api/v1/products",
        headers=auth_headers,
        json={
            "name": "Caneca Personalizada <3 Foto & Nome",
            "category": "Canecas",
            "description": "Caneca de porcelana 325ml personalizada sob encomenda",
            "price": "45.00",
            "is_published": True,
        },
    ).json()

    pub_products = client.get("/api/v1/store/products").json()
    assert len(pub_products) == 1

    # Abrir caixa com R$ 100,00
    assert (
        client.post(
            "/api/v1/cash-register/open",
            headers=auth_headers,
            json={"opening_balance": "100.00", "notes": "Abertura manhã"},
        ).status_code
        == 201
    )

    # Impedir segundo caixa aberto
    assert (
        client.post(
            "/api/v1/cash-register/open",
            headers=auth_headers,
            json={"opening_balance": "50.00"},
        ).status_code
        == 409
    )

    # Criar orçamento com caracteres especiais (&, <, >) + item livre
    quote_resp = client.post(
        "/api/v1/quotes",
        headers=auth_headers,
        json={
            "customer_id": customer["id"],
            "customer_name": customer["name"],
            "customer_phone": customer["phone"],
            "status": "approved",
            "discount": "10.00",
            "notes": "Arte 100% personalizada & revisada <prazo 3 dias>",
            "items": [
                {
                    "product_id": product["id"],
                    "description": product["name"],
                    "quantity": "2",
                    "unit_price": "45.00",
                },
                {
                    "product_id": None,
                    "description": "Criação de arte exclusiva & vetorização",
                    "quantity": "1",
                    "unit_price": "25.00",
                },
            ],
        },
    )
    assert quote_resp.status_code == 201, quote_resp.text
    quote = quote_resp.json()
    assert Decimal(quote["total_amount"]) == Decimal("105.00")

    # Gerar PDF do orçamento (com escape de caracteres especiais + logo oficial)
    pdf_resp = client.get(f"/api/v1/quotes/{quote['id']}/pdf", headers=auth_headers)
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF-")

    # Converter orçamento em venda paga + ordem de produção automática
    conv_resp = client.post(
        f"/api/v1/quotes/{quote['id']}/convert-to-sale",
        headers=auth_headers,
        json={
            "channel": "whatsapp",
            "payment_method": "pix",
            "status": "paid",
            "create_production_order": True,
        },
    )
    assert conv_resp.status_code == 200, conv_resp.text
    sale = conv_resp.json()
    assert Decimal(sale["total_amount"]) == Decimal("105.00")

    # Gerar Recibo de Venda em PDF
    receipt_resp = client.get(f"/api/v1/sales/{sale['id']}/pdf", headers=auth_headers)
    assert receipt_resp.status_code == 200
    assert receipt_resp.headers["content-type"] == "application/pdf"
    assert receipt_resp.content.startswith(b"%PDF-")

    # Produto agora tem histórico de vendas -> DELETE deve desativar sem excluir fisicamente
    del_prod = client.delete(f"/api/v1/products/{product['id']}", headers=auth_headers)
    assert del_prod.status_code == 200
    assert del_prod.json()["action"] == "deactivated"
    fetched_prod = client.get(f"/api/v1/products/{product['id']}", headers=auth_headers).json()
    assert fetched_prod["is_active"] is False
    assert fetched_prod["has_sales"] is True

    # Produção: consumir 2 canecas de matéria-prima
    orders = client.get("/api/v1/production", headers=auth_headers).json()
    assert len(orders) == 1
    order = orders[0]
    consumed = client.post(
        f"/api/v1/production/{order['id']}/consume",
        headers=auth_headers,
        json={"raw_material_id": material["id"], "quantity": "2"},
    )
    assert consumed.status_code == 200
    assert len(consumed.json()["consumed_materials"]) == 1

    mat_after = client.get(f"/api/v1/materials/{material['id']}", headers=auth_headers).json()
    assert Decimal(mat_after["current_stock"]) == Decimal("28.000")

    # Caixa: 100 inicial + 105 venda - 15 despesa = 190
    client.post(
        "/api/v1/cash-register/movements",
        headers=auth_headers,
        json={
            "movement_type": "outflow",
            "category": "expense",
            "amount": "15.00",
            "payment_method": "cash",
            "description": "Fita térmica",
        },
    )
    current_cash = client.get("/api/v1/cash-register/current", headers=auth_headers).json()
    assert Decimal(current_cash["current_balance"]) == Decimal("190.00")

    closed = client.post(
        "/api/v1/cash-register/close",
        headers=auth_headers,
        json={"counted_closing_balance": "190.00", "closing_notes": "Caixa batido"},
    ).json()
    assert closed["status"] == "closed"
    assert Decimal(closed["difference"]) == Decimal("0.00")

    # Dashboard e Relatórios (usando fuso local America/Sao_Paulo)
    dash = client.get("/api/v1/reports/dashboard", headers=auth_headers).json()
    assert dash["revenue_month"] == 105.0
    assert dash["active_production_count"] == 1

    overview = client.get("/api/v1/reports/overview", headers=auth_headers).json()
    assert overview["total_revenue"] == 105.0
    assert overview["sales_count"] == 1
    assert overview["top_customers"][0]["customer_name"] == "Pão & Café Maria <VIP>"
