from sqlalchemy import inspect, text
from sqlalchemy.schema import CreateColumn

from .extensions import db


def prepare_database():
    db.create_all()
    inspector = inspect(db.engine)
    for table in db.metadata.sorted_tables:
        existing = {column["name"] for column in inspector.get_columns(table.name)}
        for column in table.columns:
            if column.name not in existing:
                definition = CreateColumn(column).compile(dialect=db.engine.dialect)
                name = db.engine.dialect.identifier_preparer.quote(table.name)
                with db.engine.begin() as connection:
                    connection.execute(text(f"ALTER TABLE {name} ADD COLUMN {definition}"))
