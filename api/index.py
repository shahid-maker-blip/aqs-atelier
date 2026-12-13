# Vercel serverless entry point: exposes the FastAPI app from backend/main.py.
# If the backend cannot even be imported, a tiny fallback app explains why,
# instead of a blank FUNCTION_INVOCATION_FAILED page.
import json
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

_problem = ""
try:
    from backend.main import app as _backend_app
except Exception:  # only hit on broken deployments
    _backend_app = None
    _lines = traceback.format_exc().strip().splitlines()
    _problem = "Backend failed to load: " + " | ".join(_lines[-3:])
    print(_problem)


async def _fallback_app(scope, receive, send):
    if scope["type"] != "http":
        return
    body = json.dumps({"status": "error", "problem": _problem[:600]}).encode()
    await send({"type": "http.response.start", "status": 503,
                "headers": [(b"content-type", b"application/json")]})
    await send({"type": "http.response.body", "body": body})


# Vercel looks for a top-level `app` assignment in this file.
app = _backend_app if _backend_app is not None else _fallback_app
