from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError


class DomainError(Exception):
    status_code = status.HTTP_400_BAD_REQUEST

    def __init__(self, message: str):
        self.message = message
        super().__init__(message)


class NotFoundError(DomainError):
    status_code = status.HTTP_404_NOT_FOUND


class ConflictError(DomainError):
    status_code = status.HTTP_409_CONFLICT


class ValidationDomainError(DomainError):
    status_code = status.HTTP_400_BAD_REQUEST


class UnauthorizedError(DomainError):
    status_code = status.HTTP_401_UNAUTHORIZED


class TooManyRequestsError(DomainError):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(DomainError)
    async def domain_error_handler(_: Request, exc: DomainError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.message},
        )

    @app.exception_handler(IntegrityError)
    async def integrity_error_handler(_: Request, exc: IntegrityError) -> JSONResponse:
        err_msg = str(exc.orig).lower() if exc.orig else ""
        if "uq_cash_registers_single_open" in err_msg:
            detail = "Já existe um caixa aberto. Feche-o antes de abrir outro."
        elif "uq_raw_materials_active_name" in err_msg:
            detail = "Já existe uma matéria-prima ativa com esse nome."
        elif "unique" in err_msg or "duplicate" in err_msg:
            detail = "Registro duplicado: já existe um item com esses dados."
        elif "foreign key" in err_msg:
            detail = "Operação bloqueada: existem registros vinculados a este item."
        else:
            detail = "Não foi possível salvar os dados por uma restrição de integridade."
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={"detail": detail},
        )
