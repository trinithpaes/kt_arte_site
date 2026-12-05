from fastapi import APIRouter

from app.api.routes import (
    auth,
    cash_register,
    customers,
    production,
    products,
    quotes,
    raw_materials,
    reports,
    sales,
    store,
    suppliers,
)

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(store.router)
api_router.include_router(raw_materials.router)
api_router.include_router(products.router)
api_router.include_router(customers.router)
api_router.include_router(suppliers.router)
api_router.include_router(quotes.router)
api_router.include_router(sales.router)
api_router.include_router(production.router)
api_router.include_router(cash_register.router)
api_router.include_router(reports.router)
