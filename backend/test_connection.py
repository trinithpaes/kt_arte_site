
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.database.connection import engine


def testar_conexao():
    try:
        with engine.connect() as connection:
            resultado = connection.execute(
                text("SELECT current_database(), version()")
            )

            banco, versao = resultado.one()

            print("Conexão realizada com sucesso!")
            print(f"Banco conectado: {banco}")
            print(f"Versão: {versao}")

    except SQLAlchemyError as erro:
        print("Erro ao conectar ao PostgreSQL.")
        print(f"Tipo do erro: {type(erro).__name__}")


if __name__ == "__main__":
    testar_conexao()

