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
            "gallery_images": [
                "https://cdn.exemplo.com/caneca-frente.png",
                "https://cdn.exemplo.com/caneca-costas.png",
                "https://cdn.exemplo.com/caneca-detalhe.png",
            ],
            "variations": [
                {"name": "Tamanho", "options": ["P", "M", "G", "GG"]},
            ],
            "variation_note": "Cores disponíveis sob consulta pelo WhatsApp.",
            "is_published": True,
        },
    ).json()
    assert product["image_url"] == "https://cdn.exemplo.com/caneca-frente.png"
    assert len(product["gallery_images"]) == 3
    assert product["variations"] == [{"name": "Tamanho", "options": ["P", "M", "G", "GG"]}]
    assert product["variation_note"] == "Cores disponíveis sob consulta pelo WhatsApp."

    pub_products = client.get("/api/v1/store/products").json()
    assert len(pub_products) == 1

    pub_detail = client.get(f"/api/v1/store/products/{product['id']}")
    assert pub_detail.status_code == 200
    assert pub_detail.json()["name"] == product["name"]
    assert pub_detail.json()["variations"] == [{"name": "Tamanho", "options": ["P", "M", "G", "GG"]}]
    assert pub_detail.json()["variation_note"] == "Cores disponíveis sob consulta pelo WhatsApp."
    assert pub_detail.json()["gallery_images"] == [
        "https://cdn.exemplo.com/caneca-frente.png",
        "https://cdn.exemplo.com/caneca-costas.png",
        "https://cdn.exemplo.com/caneca-detalhe.png",
    ]
    assert "unit_cost" not in pub_detail.json()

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

    # Produção: consumir 2 canecas de matéria-prima e testar rastreio público
    orders = client.get("/api/v1/production", headers=auth_headers).json()
    assert len(orders) == 1
    order = orders[0]
    assert order["tracking_code"].startswith("KT-")

    track_resp = client.get(f"/api/v1/store/track/{order['tracking_code'].lower()}")
    assert track_resp.status_code == 200, track_resp.text
    track_data = track_resp.json()
    assert track_data["tracking_code"] == order["tracking_code"]
    assert track_data["status"] == "pending"
    assert "notes" not in track_data
    assert client.get("/api/v1/store/track/KT-NAOEXISTE").status_code == 404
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


def test_partial_payment_signal_and_final_settlement(client, auth_headers):
    # Abre caixa com R$ 50,00
    assert (
        client.post(
            "/api/v1/cash-register/open",
            headers=auth_headers,
            json={"opening_balance": "50.00"},
        ).status_code
        == 201
    )

    # Cria venda de R$ 200,00 com sinal de 50% (R$ 100,00) via PIX
    sale_resp = client.post(
        "/api/v1/sales",
        headers=auth_headers,
        json={
            "customer_name": "João Personalizados",
            "channel": "whatsapp",
            "payment_method": "pix",
            "status": "partial",
            "initial_payment": "100.00",
            "items": [
                {
                    "product_id": None,
                    "description": "Kit Festa 50 peças",
                    "quantity": "1",
                    "unit_price": "200.00",
                }
            ],
        },
    )
    assert sale_resp.status_code == 201, sale_resp.text
    sale = sale_resp.json()
    assert sale["status"] == "partial"
    assert Decimal(sale["amount_paid"]) == Decimal("100.00")
    assert Decimal(sale["balance_due"]) == Decimal("100.00")
    assert len(sale["payments"]) == 1

    # Caixa deve ter 50 + 100 = 150
    cash1 = client.get("/api/v1/cash-register/current", headers=auth_headers).json()
    assert Decimal(cash1["current_balance"]) == Decimal("150.00")

    # Dashboard: faturamento hoje = 100, pendente a receber = 100
    dash1 = client.get("/api/v1/reports/dashboard", headers=auth_headers).json()
    assert dash1["revenue_today"] == 100.0
    assert dash1["pending_sales_total"] == 100.0

    # Recibo PDF parcial deve gerar corretamente
    pdf_partial = client.get(f"/api/v1/sales/{sale['id']}/pdf", headers=auth_headers)
    assert pdf_partial.status_code == 200
    assert pdf_partial.content.startswith(b"%PDF-")

    # Tentar pagar mais que o saldo restante deve retornar 400
    over_pay = client.post(
        f"/api/v1/sales/{sale['id']}/payments",
        headers=auth_headers,
        json={"amount": "150.00", "payment_method": "cash"},
    )
    assert over_pay.status_code == 400

    # Receber os R$ 100,00 restantes na entrega via Dinheiro
    settle_resp = client.post(
        f"/api/v1/sales/{sale['id']}/payments",
        headers=auth_headers,
        json={
            "amount": "100.00",
            "payment_method": "cash",
            "notes": "Restante na entrega",
        },
    )
    assert settle_resp.status_code == 200, settle_resp.text
    settled = settle_resp.json()
    assert settled["status"] == "paid"
    assert Decimal(settled["amount_paid"]) == Decimal("200.00")
    assert Decimal(settled["balance_due"]) == Decimal("0.00")
    assert len(settled["payments"]) == 2

    # Caixa agora deve ter 150 + 100 = 250; Dashboard pendente = 0 e receita hoje = 200
    cash2 = client.get("/api/v1/cash-register/current", headers=auth_headers).json()
    assert Decimal(cash2["current_balance"]) == Decimal("250.00")

    dash2 = client.get("/api/v1/reports/dashboard", headers=auth_headers).json()
    assert dash2["revenue_today"] == 200.0
    assert dash2["pending_sales_total"] == 0.0


def test_product_recipe_cost_margin_and_atomic_production_deduction(client, auth_headers):
    # 1. Cadastrar 2 matérias-primas: uma com custo médio e outra sem custo ainda (e com saldo menor)
    caneca = client.post(
        "/api/v1/materials",
        headers=auth_headers,
        json={
            "name": "Caneca Virgem 325ml",
            "unit": "un",
            "minimum_stock": "5",
            "average_cost": "10.0000",
            "initial_stock": "10",
        },
    ).json()

    papel = client.post(
        "/api/v1/materials",
        headers=auth_headers,
        json={
            "name": "Folha Sublimática A4",
            "unit": "folha",
            "minimum_stock": "5",
            "average_cost": None,
            "initial_stock": "2",
        },
    ).json()

    # 2. Cadastrar produto com ficha técnica (1 caneca + 1 folha) + R$ 2,00 de extra_cost, preço R$ 40,00
    prod_resp = client.post(
        "/api/v1/products",
        headers=auth_headers,
        json={
            "name": "Caneca Premium KT",
            "category": "Canecas",
            "price": "40.00",
            "extra_cost": "2.00",
            "is_published": True,
            "recipe_items": [
                {"raw_material_id": caneca["id"], "quantity": "1"},
                {"raw_material_id": papel["id"], "quantity": "1"},
            ],
        },
    )
    assert prod_resp.status_code == 201, prod_resp.text
    prod = prod_resp.json()
    assert prod["has_incomplete_cost"] is True
    assert "Folha Sublimática A4" in prod["missing_cost_materials"]
    assert Decimal(prod["materials_cost"]) == Decimal("10.00")
    assert Decimal(prod["unit_cost"]) == Decimal("12.00")
    assert Decimal(prod["profit_amount"]) == Decimal("28.00")
    assert Decimal(prod["profit_margin_percent"]) == Decimal("70.0")

    # Loja pública NÃO pode expor custo interno nem ficha técnica
    public_prods = client.get("/api/v1/store/products").json()
    assert len(public_prods) == 1
    assert "unit_cost" not in public_prods[0]
    assert "recipe_items" not in public_prods[0]

    # 3. Informar custo médio do papel (R$ 1,00) -> custo unitário vira 10 + 1 + 2 = 13,00
    client.patch(
        f"/api/v1/materials/{papel['id']}",
        headers=auth_headers,
        json={"average_cost": "1.0000"},
    )
    prod_updated = client.get(f"/api/v1/products/{prod['id']}", headers=auth_headers).json()
    assert prod_updated["has_incomplete_cost"] is False
    assert Decimal(prod_updated["unit_cost"]) == Decimal("13.00")
    assert Decimal(prod_updated["profit_amount"]) == Decimal("27.00")

    # 4. Criar venda de 3 unidades com OP automática (precisará de 3 canecas e 3 folhas, mas só há 2 folhas!)
    sale_resp = client.post(
        "/api/v1/sales",
        headers=auth_headers,
        json={
            "customer_name": "Ana Cliente",
            "channel": "whatsapp",
            "payment_method": "pix",
            "status": "paid",
            "create_production_order": True,
            "items": [
                {
                    "product_id": prod["id"],
                    "description": prod["name"],
                    "quantity": "3",
                    "unit_price": "40.00",
                }
            ],
        },
    )
    assert sale_resp.status_code == 201, sale_resp.text

    orders = client.get("/api/v1/production", headers=auth_headers).json()
    assert len(orders) == 1
    order = orders[0]

    # 5. Preview deve mostrar que falta 1 folha e can_apply_all = False
    preview = client.get(
        f"/api/v1/production/{order['id']}/recipe-preview", headers=auth_headers
    ).json()
    assert preview["already_applied"] is False
    assert preview["can_apply_all"] is False
    assert len(preview["items"]) == 2

    # 6. Tentar aplicar ficha sem estoque suficiente -> erro 400 e NENHUM material debitado (atômico!)
    fail_apply = client.post(
        f"/api/v1/production/{order['id']}/apply-recipe",
        headers=auth_headers,
        json={
            "items": [
                {"raw_material_id": caneca["id"], "quantity": "3"},
                {"raw_material_id": papel["id"], "quantity": "3"},
            ]
        },
    )
    assert fail_apply.status_code == 400
    assert Decimal(
        client.get(f"/api/v1/materials/{caneca['id']}", headers=auth_headers).json()[
            "current_stock"
        ]
    ) == Decimal("10.000")

    # 7. Dar entrada de 5 folhas -> aplicar ficha técnica com sucesso
    client.post(
        f"/api/v1/materials/{papel['id']}/movements",
        headers=auth_headers,
        json={"movement_type": "entry", "quantity": "5", "unit_cost": "1.0000"},
    )
    ok_apply = client.post(
        f"/api/v1/production/{order['id']}/apply-recipe",
        headers=auth_headers,
        json={
            "items": [
                {"raw_material_id": caneca["id"], "quantity": "3"},
                {"raw_material_id": papel["id"], "quantity": "3"},
            ]
        },
    )
    assert ok_apply.status_code == 200, ok_apply.text
    applied_order = ok_apply.json()
    assert applied_order["recipe_applied_at"] is not None
    assert len(applied_order["consumed_materials"]) == 2

    # Saldos atualizados: 10 - 3 = 7 canecas; 2 + 5 - 3 = 4 folhas
    assert Decimal(
        client.get(f"/api/v1/materials/{caneca['id']}", headers=auth_headers).json()[
            "current_stock"
        ]
    ) == Decimal("7.000")
    assert Decimal(
        client.get(f"/api/v1/materials/{papel['id']}", headers=auth_headers).json()[
            "current_stock"
        ]
    ) == Decimal("4.000")

    # 8. Reaplicar sem allow_reapply=True deve retornar 409 Conflict
    dup_apply = client.post(
        f"/api/v1/production/{order['id']}/apply-recipe",
        headers=auth_headers,
        json={"items": [{"raw_material_id": caneca["id"], "quantity": "1"}]},
    )
    assert dup_apply.status_code == 409

    # 9. Relatório gerencial: faturamento = 120, custo consumido = 3*10 + 3*1 = 33, lucro = 87
    overview = client.get("/api/v1/reports/overview", headers=auth_headers).json()
    assert overview["total_revenue"] == 120.0
    assert overview["production_consumed_cost"] == 33.0
    assert overview["estimated_recipe_cost"] == 39.0
    assert overview["estimated_profit"] == 87.0
    assert overview["top_products"][0]["estimated_profit"] == 81.0


def test_database_url_normalization_and_cloudinary_upload(client, auth_headers, monkeypatch):
    from pydantic import SecretStr

    from app.core.config import settings
    from app.database.connection import normalize_database_url
    from app.services import storage_service

    # 1. Normalização de DATABASE_URL (Render / Neon / Supabase)
    u1 = normalize_database_url("postgres://user:pass@ep-123.neon.tech/neondb?sslmode=require")
    assert u1.drivername == "postgresql+psycopg"
    assert u1.database == "neondb"
    u2 = normalize_database_url("postgresql://user:pass@ep-123.neon.tech/neondb")
    assert u2.drivername == "postgresql+psycopg"

    # 2. Assinatura SHA-1 Cloudinary determinística
    sig = storage_service.sign_cloudinary_params(
        {"folder": "kt-artes/products", "timestamp": "1700000000"},
        "secret123",
    )
    assert len(sig) == 40

    # 3. Upload com Cloudinary habilitado (mock de httpx.post)
    monkeypatch.setattr(settings, "CLOUDINARY_CLOUD_NAME", "demo-cloud")
    monkeypatch.setattr(settings, "CLOUDINARY_API_KEY", "key-123")
    monkeypatch.setattr(settings, "CLOUDINARY_API_SECRET", SecretStr("secret-123"))

    class FakeResponse:
        status_code = 200

        def json(self):
            return {
                "secure_url": "https://res.cloudinary.com/demo-cloud/image/upload/v1/kt-artes/products/ok.png"
            }

    captured = {}

    def fake_post(url, data=None, files=None, timeout=None):
        captured["url"] = url
        captured["data"] = data
        return FakeResponse()

    monkeypatch.setattr(storage_service.httpx, "post", fake_post)

    buf = BytesIO()
    Image.new("RGB", (32, 32), color=(236, 45, 148)).save(buf, format="PNG")
    resp = client.post(
        "/api/v1/products/upload-image",
        headers=auth_headers,
        files={"file": ("caneca.png", buf.getvalue(), "image/png")},
    )
    assert resp.status_code == 200, resp.text
    assert (
        resp.json()["image_url"]
        == "https://res.cloudinary.com/demo-cloud/image/upload/v1/kt-artes/products/ok.png"
    )
    assert captured["url"] == "https://api.cloudinary.com/v1_1/demo-cloud/image/upload"
    assert captured["data"]["folder"] == "kt-artes/products"


def test_product_category_delete_and_reassignment(client, auth_headers):
    # Categoria sem produtos pode ser removida sem replacement_category
    empty_del = client.post(
        "/api/v1/products/categories/delete",
        headers=auth_headers,
        json={"category": "Categoria Vazia"},
    )
    assert empty_del.status_code == 200, empty_del.text
    assert empty_del.json()["reassigned_count"] == 0

    prod = client.post(
        "/api/v1/products",
        headers=auth_headers,
        json={
            "name": "Camisa Teste Categoria",
            "category": "Camisas Antigas",
            "price": "35.00",
            "is_published": True,
        },
    ).json()

    # Tentar excluir categoria em uso sem substituta deve falhar com 400
    fail_resp = client.post(
        "/api/v1/products/categories/delete",
        headers=auth_headers,
        json={"category": "Camisas Antigas"},
    )
    assert fail_resp.status_code == 400

    # Excluir informando categoria substituta reatribui os produtos e remove da loja
    ok_resp = client.post(
        "/api/v1/products/categories/delete",
        headers=auth_headers,
        json={
            "category": "camisas antigas",
            "replacement_category": "Camisetas",
        },
    )
    assert ok_resp.status_code == 200, ok_resp.text
    assert ok_resp.json()["reassigned_count"] == 1
    assert ok_resp.json()["replacement_category"] == "Camisetas"

    updated_prod = client.get(
        f"/api/v1/products/{prod['id']}", headers=auth_headers
    ).json()
    assert updated_prod["category"] == "Camisetas"

    pub_cats = client.get("/api/v1/store/categories").json()
    assert "Camisas Antigas" not in pub_cats
    assert "Camisetas" in pub_cats


def test_product_category_rename(client, auth_headers):
    prod = client.post(
        "/api/v1/products",
        headers=auth_headers,
        json={
            "name": "Camisa Renomear",
            "category": "Camisetas",
            "price": "39.90",
            "is_published": True,
        },
    ).json()

    same_resp = client.post(
        "/api/v1/products/categories/rename",
        headers=auth_headers,
        json={"old_category": "Camisetas", "new_category": "Camisetas"},
    )
    assert same_resp.status_code == 400

    ok_resp = client.post(
        "/api/v1/products/categories/rename",
        headers=auth_headers,
        json={
            "old_category": "Camisetas",
            "new_category": "Camisetas Personalizadas",
        },
    )
    assert ok_resp.status_code == 200, ok_resp.text
    assert ok_resp.json()["updated_count"] == 1
    assert ok_resp.json()["new_category"] == "Camisetas Personalizadas"

    updated_prod = client.get(
        f"/api/v1/products/{prod['id']}", headers=auth_headers
    ).json()
    assert updated_prod["category"] == "Camisetas Personalizadas"

    pub_cats = client.get("/api/v1/store/categories").json()
    assert "Camisetas" not in pub_cats
    assert "Camisetas Personalizadas" in pub_cats


def test_product_min_order_quantity(client, auth_headers):
    # Sem informar min_order_quantity, o padrão deve ser 1
    default_prod = client.post(
        "/api/v1/products",
        headers=auth_headers,
        json={
            "name": "Chaveiro Avulso",
            "category": "Brindes",
            "price": "8.00",
            "is_published": True,
        },
    )
    assert default_prod.status_code == 201, default_prod.text
    assert default_prod.json()["min_order_quantity"] == 1

    # Valor 0 deve ser rejeitado na validação (422)
    invalid_resp = client.post(
        "/api/v1/products",
        headers=auth_headers,
        json={
            "name": "Caneta Inválida",
            "category": "Brindes",
            "price": "5.00",
            "min_order_quantity": 0,
        },
    )
    assert invalid_resp.status_code == 422

    # Criar produto com pedido mínimo de 20 unidades
    pen_resp = client.post(
        "/api/v1/products",
        headers=auth_headers,
        json={
            "name": "Caneta Personalizada DTF UV",
            "category": "Brindes",
            "price": "6.50",
            "min_order_quantity": 20,
            "is_published": True,
        },
    )
    assert pen_resp.status_code == 201, pen_resp.text
    pen = pen_resp.json()
    assert pen["min_order_quantity"] == 20

    # Loja pública deve retornar min_order_quantity corretamente
    pub_detail = client.get(f"/api/v1/store/products/{pen['id']}")
    assert pub_detail.status_code == 200
    assert pub_detail.json()["min_order_quantity"] == 20

    # Atualizar pedido mínimo para 50 unidades e rejeitar 0 no PATCH
    assert (
        client.patch(
            f"/api/v1/products/{pen['id']}",
            headers=auth_headers,
            json={"min_order_quantity": 0},
        ).status_code
        == 422
    )
    patched = client.patch(
        f"/api/v1/products/{pen['id']}",
        headers=auth_headers,
        json={"min_order_quantity": 50},
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["min_order_quantity"] == 50

