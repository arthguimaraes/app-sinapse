import os
import sqlite3
from contextlib import closing
from datetime import date
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("SINAPSE_DATA_DIR") or Path(os.environ["APPDATA"]) / "Sinapse")
DB_PATH = DATA_DIR / "sinapse.db"
BACKUP_DIR = DATA_DIR / "backups"
BACKUPS_KEPT = 7

engine = create_engine(f"sqlite:///{DB_PATH.as_posix()}")


@event.listens_for(engine, "connect")
def _set_pragmas(connection, _record):
    connection.execute("PRAGMA journal_mode=WAL")
    connection.execute("PRAGMA foreign_keys=ON")


def get_db():
    with Session(engine) as db:
        yield db


def backup():
    """Um backup por dia: várias aberturas no mesmo dia não apagam o histórico."""
    target = BACKUP_DIR / f"sinapse-{date.today().isoformat()}.db"
    if not DB_PATH.exists() or target.exists():
        return
    BACKUP_DIR.mkdir(exist_ok=True)
    # Grava em .tmp e renomeia: um backup interrompido nunca passa por completo.
    partial = target.with_suffix(".tmp")
    partial.unlink(missing_ok=True)
    with closing(sqlite3.connect(DB_PATH)) as source, closing(sqlite3.connect(partial)) as copy:
        source.backup(copy)
    partial.replace(target)
    for old in sorted(BACKUP_DIR.glob("sinapse-*.db"))[:-BACKUPS_KEPT]:
        old.unlink()


def prepare_database():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    backup()
    command.upgrade(Config(BACKEND_DIR / "alembic.ini"), "head")
