"""
Entrada para Vercel.
Vercel ejecuta automáticamente cualquier archivo bajo /api/*.py
como una función serverless. Reexportamos la app FastAPI.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from tienda_app.app import app  # noqa: E402,F401
