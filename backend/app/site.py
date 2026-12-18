"""App pronto (npm start): a mesma API em /api e as telas já compiladas na raiz."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.main import app as api

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

# A sub-app montada não roda o próprio lifespan: este liga o banco no lugar dela.
site = FastAPI(lifespan=api.router.lifespan_context)
site.mount("/api", api)
site.mount("/", StaticFiles(directory=DIST, html=True))
