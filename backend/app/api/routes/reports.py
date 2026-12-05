from datetime import date, datetime, time, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.config import settings
from app.database.connection import get_db
from app.models.customer import Customer
from app.models.product import Product
from app.models.production_order import ProductionOrder
from app.models.quote import Quote
from app.models.sale import Sale, SaleItem, SalePayment
from app.services.operations_service import CashRegisterService
from app.services.raw_material_service import RawMaterialService

router = APIRouter(
    prefix="/reports",
    tags=["Dashboard e Relatórios"],
    dependencies=[Depends(get_current_admin)],
)


def _local_tz() -> ZoneInfo:
    return ZoneInfo(settings.APP_TIMEZONE)


@router.get("/dashboard")
def get_dashboard(db: Session = Depends(get_db)):
    tz = _local_tz()
    now_local = datetime.now(tz)
    start_of_today = datetime.combine(now_local.date(), time.min, tzinfo=tz).astimezone(
        timezone.utc
    )
    start_of_month = datetime(now_local.year, now_local.month, 1, tzinfo=tz).astimezone(
        timezone.utc
    )

    revenue_today = db.scalar(
        select(func.coalesce(func.sum(SalePayment.amount), Decimal("0")))
        .join(Sale, SalePayment.sale_id == Sale.id)
        .where(Sale.status != "cancelled", SalePayment.created_at >= start_of_today)
    ) or Decimal("0")

    revenue_month = db.scalar(
        select(func.coalesce(func.sum(SalePayment.amount), Decimal("0")))
        .join(Sale, SalePayment.sale_id == Sale.id)
        .where(Sale.status != "cancelled", SalePayment.created_at >= start_of_month)
    ) or Decimal("0")

    sales_month_count = (
        db.scalar(
            select(func.count(Sale.id)).where(
                Sale.status != "cancelled", Sale.created_at >= start_of_month
            )
        )
        or 0
    )

    pending_sales_total = db.scalar(
        select(
            func.coalesce(func.sum(Sale.total_amount - Sale.amount_paid), Decimal("0"))
        ).where(Sale.status.in_(["pending", "partial"]))
    ) or Decimal("0")

    open_quotes_count = (
        db.scalar(
            select(func.count(Quote.id)).where(Quote.status.in_(["draft", "sent", "approved"]))
        )
        or 0
    )

    active_production_count = (
        db.scalar(
            select(func.count(ProductionOrder.id)).where(
                ProductionOrder.status.in_(["pending", "in_production"])
            )
        )
        or 0
    )

    published_products_count = (
        db.scalar(
            select(func.count(Product.id)).where(
                Product.is_active.is_(True), Product.is_published.is_(True)
            )
        )
        or 0
    )

    customers_count = (
        db.scalar(select(func.count(Customer.id)).where(Customer.is_active.is_(True))) or 0
    )

    low_stock_materials = RawMaterialService(db).list_materials(low_stock_only=True)

    cash_service = CashRegisterService(db)
    open_cash = cash_service.get_open_register()
    cash_summary = None
    if open_cash:
        resp = cash_service.to_response(open_cash)
        cash_summary = {
            "id": str(resp.id),
            "status": resp.status,
            "opened_at": resp.opened_at.isoformat(),
            "current_balance": float(resp.current_balance),
            "total_inflows": float(resp.total_inflows),
            "total_outflows": float(resp.total_outflows),
        }

    recent_sales = db.scalars(
        select(Sale).order_by(Sale.created_at.desc()).limit(6)
    ).all()

    return {
        "revenue_today": float(revenue_today),
        "revenue_month": float(revenue_month),
        "sales_month_count": sales_month_count,
        "pending_sales_total": float(pending_sales_total),
        "open_quotes_count": open_quotes_count,
        "active_production_count": active_production_count,
        "published_products_count": published_products_count,
        "customers_count": customers_count,
        "low_stock_count": len(low_stock_materials),
        "low_stock_materials": [
            {
                "id": str(m.id),
                "name": m.name,
                "unit": m.unit,
                "current_stock": float(m.current_stock),
                "minimum_stock": float(m.minimum_stock),
            }
            for m in low_stock_materials[:8]
        ],
        "cash_register": cash_summary,
        "recent_sales": [
            {
                "id": str(s.id),
                "sale_number": s.sale_number,
                "customer_name": s.customer_name,
                "channel": s.channel,
                "payment_method": s.payment_method,
                "status": s.status,
                "total_amount": float(s.total_amount),
                "created_at": s.created_at.isoformat(),
            }
            for s in recent_sales
        ],
    }


@router.get("/overview")
def get_reports_overview(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    tz = _local_tz()
    filters = [Sale.status.in_(["paid", "partial"])]
    if start_date:
        filters.append(
            Sale.created_at
            >= datetime.combine(start_date, time.min, tzinfo=tz).astimezone(timezone.utc)
        )
    if end_date:
        filters.append(
            Sale.created_at
            <= datetime.combine(end_date, time.max, tzinfo=tz).astimezone(timezone.utc)
        )

    total_revenue = db.scalar(
        select(func.coalesce(func.sum(Sale.amount_paid), Decimal("0"))).where(*filters)
    ) or Decimal("0")

    sales_count = db.scalar(select(func.count(Sale.id)).where(*filters)) or 0
    avg_ticket = (total_revenue / sales_count) if sales_count > 0 else Decimal("0")

    by_channel_rows = db.execute(
        select(
            Sale.channel,
            func.count(Sale.id),
            func.coalesce(func.sum(Sale.amount_paid), Decimal("0")),
        )
        .where(*filters)
        .group_by(Sale.channel)
        .order_by(func.sum(Sale.amount_paid).desc())
    ).all()

    by_payment_rows = db.execute(
        select(
            Sale.payment_method,
            func.count(Sale.id),
            func.coalesce(func.sum(Sale.amount_paid), Decimal("0")),
        )
        .where(*filters)
        .group_by(Sale.payment_method)
        .order_by(func.sum(Sale.amount_paid).desc())
    ).all()

    top_products_rows = db.execute(
        select(
            SaleItem.description,
            func.sum(SaleItem.quantity).label("total_qty"),
            func.sum(SaleItem.subtotal).label("total_revenue"),
        )
        .join(Sale, SaleItem.sale_id == Sale.id)
        .where(*filters)
        .group_by(SaleItem.description)
        .order_by(func.sum(SaleItem.subtotal).desc())
        .limit(10)
    ).all()

    top_customers_rows = db.execute(
        select(
            Sale.customer_name,
            func.count(Sale.id).label("orders_count"),
            func.sum(Sale.amount_paid).label("total_spent"),
        )
        .where(*filters)
        .group_by(Sale.customer_name)
        .order_by(func.sum(Sale.amount_paid).desc())
        .limit(10)
    ).all()

    day_expr = func.date(func.timezone(settings.APP_TIMEZONE, Sale.created_at))
    daily_rows = db.execute(
        select(
            day_expr.label("day"),
            func.count(Sale.id),
            func.coalesce(func.sum(Sale.amount_paid), Decimal("0")),
        )
        .where(*filters)
        .group_by(day_expr)
        .order_by(day_expr.asc())
    ).all()

    return {
        "total_revenue": float(total_revenue),
        "sales_count": sales_count,
        "average_ticket": float(avg_ticket.quantize(Decimal("0.01"))),
        "by_channel": [
            {"channel": ch, "count": cnt, "total": float(tot)}
            for ch, cnt, tot in by_channel_rows
        ],
        "by_payment_method": [
            {"payment_method": pm, "count": cnt, "total": float(tot)}
            for pm, cnt, tot in by_payment_rows
        ],
        "top_products": [
            {
                "description": desc,
                "quantity": float(qty),
                "total_revenue": float(rev),
            }
            for desc, qty, rev in top_products_rows
        ],
        "top_customers": [
            {
                "customer_name": name,
                "orders_count": cnt,
                "total_spent": float(tot),
            }
            for name, cnt, tot in top_customers_rows
        ],
        "daily_revenue": [
            {"date": str(day), "count": cnt, "total": float(tot)}
            for day, cnt, tot in daily_rows
        ],
    }
