"""Ponto de entrada do servidor empacotado (instalador): a API e as telas na porta 8765."""
import uvicorn

from app.site import site

if __name__ == "__main__":
    uvicorn.run(site, host="127.0.0.1", port=8765, log_level="warning")
