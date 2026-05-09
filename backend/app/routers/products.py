from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from sqlalchemy.orm import Session

# Bounds for any incoming integer ID. Without an upper bound, schemathesis-style
# fuzzers can pass 200-digit ints that overflow SQLite's 64-bit INTEGER and
# crash SQLAlchemy with an unhandled OverflowError. With Annotated[int, Path(...)]
# FastAPI rejects out-of-range values with a documented 422 instead.
SafeId = Annotated[int, Path(ge=1, le=2**31 - 1)]

from app.database import get_db
from app.models.product import Product
from app.models.user import User
from app.routers.auth import get_current_admin
from app.schemas.product import (
    ProductAdminDetail,
    ProductAdminListResponse,
    ProductCreate,
    ProductDetail,
    ProductListResponse,
    ProductUpdate,
)

router = APIRouter(prefix="/products", tags=["products"])


# ---------------------------------------------------------------------------
# Public endpoints — only return is_active=True products
# ---------------------------------------------------------------------------

@router.get("", response_model=ProductListResponse)
def list_products(
    search: str | None = Query(default=None, description="Filter by name (case-insensitive)"),
    category: str | None = Query(default=None, description="Filter by category"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = db.query(Product).filter(Product.is_active == True)  # noqa: E712

    if search:
        q = q.filter(Product.name.ilike(f"%{search}%"))
    if category:
        q = q.filter(Product.category == category)

    total = q.count()
    items = q.order_by(Product.id).offset(skip).limit(limit).all()

    return ProductListResponse(items=items, total=total)


@router.get("/categories", response_model=list[str])
def list_categories(db: Session = Depends(get_db)):
    rows = (
        db.query(Product.category)
        .filter(Product.is_active == True, Product.category != None)  # noqa: E712, E711
        .distinct()
        .order_by(Product.category)
        .all()
    )
    return [r.category for r in rows]


# ---------------------------------------------------------------------------
# Admin endpoints — must be declared BEFORE /{product_id} so literal "admin"
# isn't captured as an int parameter.
# ---------------------------------------------------------------------------

@router.get("/admin", response_model=ProductAdminListResponse)
def list_products_admin(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    """Admin view — returns ALL products including soft-deleted (is_active=False)."""
    items = db.query(Product).order_by(Product.id).all()
    return ProductAdminListResponse(items=items, total=len(items))


@router.post("", response_model=ProductAdminDetail, status_code=status.HTTP_201_CREATED)
def create_product(
    body: ProductCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    product = Product(**body.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.patch(
    "/{product_id}",
    response_model=ProductAdminDetail,
    responses={404: {"description": "Product not found"}},
)
def update_product(
    product_id: SafeId,
    body: ProductUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    # exclude_unset: only fields the client actually sent are updated
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(product, field, value)

    db.commit()
    db.refresh(product)
    return product


@router.delete(
    "/{product_id}",
    response_model=ProductAdminDetail,
    responses={404: {"description": "Product not found"}},
)
def soft_delete_product(
    product_id: SafeId,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    """Soft delete — sets is_active=False. NEVER hard-deletes (existing orders reference products)."""
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    product.is_active = False
    db.commit()
    db.refresh(product)
    return product


@router.get(
    "/{product_id}",
    response_model=ProductDetail,
    responses={404: {"description": "Product not found or has been soft-deleted"}},
)
def get_product(product_id: SafeId, db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if not product or not product.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


# Also document 404 for the admin-only PATCH and DELETE — same pattern.
# We do this by patching the existing decorators above. (FastAPI doesn't let
# us set responses dict on a route that already exists, so the source above
# is updated directly.)
