"""Build hook executado pela Vercel após instalar dependências Python.

Em produção (VERCEL_ENV=production), aplica automaticamente as migrações
Alembic no banco Neon e garante o cadastro inicial do admin e da loja.
"""

import os
import subprocess
import sys


def main() -> None:
    vercel_env = os.getenv("VERCEL_ENV", "")
    has_db = bool(
        os.getenv("DATABASE_URL_UNPOOLED", "").strip()
        or os.getenv("DATABASE_URL", "").strip()
    )

    if vercel_env != "production" or not has_db:
        print(
            f"[vercel_build] Pulando migrações (VERCEL_ENV={vercel_env!r}, has_db={has_db})."
        )
        return

    print("[vercel_build] Aplicando migrações Alembic no banco de produção...")
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        check=True,
    )

    print("[vercel_build] Garantindo dados iniciais (admin e configurações da loja)...")
    from app.database.connection import SessionLocal
    from app.services.bootstrap_service import ensure_initial_data

    with SessionLocal() as db:
        ensure_initial_data(db)

    print("[vercel_build] Banco pronto para produção!")


if __name__ == "__main__":
    main()
