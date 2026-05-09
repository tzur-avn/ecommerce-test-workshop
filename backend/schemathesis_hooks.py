"""Schemathesis hooks — sharpen what the fuzzer does without writing test code.

Without these, schemathesis generates random integers for every {product_id} /
{order_id} / {item_id} path parameter. Most don't correspond to real resources,
so deep phases (coverage, fuzzing) repeatedly 404 and never reach the actual
business logic. The hooks below seed realistic values from the live DB so the
fuzzer can exercise the happy paths AND the edge cases.

Usage:
    SCHEMATHESIS_HOOKS=schemathesis_hooks schemathesis run …

Or via the contract_test.py wrapper, which sets the env var automatically.

Pattern:
    @schemathesis.hook
    def before_generate_path_parameters(context, strategy):
        return strategy.map(_inject_realistic_ids)

This is one step removed from full stateful testing (which would require
OpenAPI Link annotations chaining POST /products -> GET /products/{id}).
For a demo project, the hook approach is good enough; for production, add
links to the FastAPI responses so schemathesis can chain operations
automatically."""

from __future__ import annotations

import os
import urllib.request
import json

import schemathesis


# Cache realistic IDs from a single boot-time fetch — schemathesis will call
# the hook many times during a run; we don't want to hammer the DB.
_VALID_PRODUCT_IDS: list[int] = []
_API_BASE = os.environ.get("SCHEMATHESIS_HOOKS_API_BASE", "http://localhost:8000")


def _load_realistic_ids() -> None:
    """Best-effort fetch of valid product IDs from the running API.
    Silently no-op if the backend isn't reachable — schemathesis will
    just fall back to its random generation."""
    if _VALID_PRODUCT_IDS:
        return
    try:
        with urllib.request.urlopen(f"{_API_BASE}/api/v1/products?limit=100", timeout=5) as resp:
            body = json.loads(resp.read())
            _VALID_PRODUCT_IDS.extend(p["id"] for p in body.get("items", []))
    except Exception:
        pass


@schemathesis.hook
def before_generate_path_parameters(context, strategy):
    """Bias path-id generation toward IDs that exist in the DB.

    schemathesis still generates random IDs sometimes — that's the point of
    fuzzing. But mostly we want hits, not 404s, so the deeper phases reach
    the actual business logic (auth checks, ownership scoping, response shape).
    """
    _load_realistic_ids()
    if not _VALID_PRODUCT_IDS:
        return strategy

    operation = getattr(context, "operation", None)
    if operation is None:
        return strategy

    path = operation.path

    def inject(case_data):
        # case_data is a dict like {"product_id": 12345}; replace if it's an id
        # path-param on a route that uses one of our known ID names.
        if "product_id" in case_data:
            # 70% of the time use a real ID; 30% keep the random one to exercise
            # error paths (404, 422).
            import random
            if random.random() < 0.7:
                case_data["product_id"] = random.choice(_VALID_PRODUCT_IDS)
        return case_data

    return strategy.map(inject)
