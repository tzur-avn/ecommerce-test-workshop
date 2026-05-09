from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.orm import Session

# Bound integer IDs so 200-digit fuzz inputs don't overflow SQLite.
SafeId = Annotated[int, Path(ge=1, le=2**31 - 1)]

from app.database import get_db
from app.models.cart import Cart, CartItem
from app.models.product import Product
from app.models.user import User
from app.routers.auth import get_current_user
from app.schemas.cart import AddItemRequest, CartResponse, UpdateItemRequest

router = APIRouter(prefix="/cart", tags=["cart"])


def _get_or_create_cart(user: User, db: Session) -> Cart:
    """One cart per user — reuse existing or create a new one."""
    cart = db.query(Cart).filter(Cart.user_id == user.id).first()
    if not cart:
        cart = Cart(user_id=user.id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
    return cart


def _cart_total(cart: Cart) -> Decimal:
    return sum(
        item.product.price * item.quantity
        for item in cart.items
        if item.product and item.product.is_active
    )


@router.get("", response_model=CartResponse)
def get_cart(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cart = _get_or_create_cart(current_user, db)
    return CartResponse(id=cart.id, items=cart.items, total=_cart_total(cart))


@router.post("/items", response_model=CartResponse, status_code=status.HTTP_201_CREATED)
def add_item(
    body: AddItemRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    product = db.get(Product, body.product_id)
    if not product or not product.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    if body.quantity < 1:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Quantity must be at least 1")

    cart = _get_or_create_cart(current_user, db)

    existing = next((i for i in cart.items if i.product_id == body.product_id), None)
    if existing:
        existing.quantity += body.quantity
    else:
        db.add(CartItem(cart_id=cart.id, product_id=body.product_id, quantity=body.quantity))

    db.commit()
    db.refresh(cart)
    return CartResponse(id=cart.id, items=cart.items, total=_cart_total(cart))


@router.patch(
    "/items/{item_id}",
    response_model=CartResponse,
    responses={404: {"description": "Cart item not found"}},
)
def update_item(
    item_id: SafeId,
    body: UpdateItemRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cart = _get_or_create_cart(current_user, db)
    item = next((i for i in cart.items if i.id == item_id), None)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found")
    if body.quantity < 1:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Quantity must be at least 1")

    item.quantity = body.quantity
    db.commit()
    db.refresh(cart)
    return CartResponse(id=cart.id, items=cart.items, total=_cart_total(cart))


@router.delete(
    "/items/{item_id}",
    response_model=CartResponse,
    responses={404: {"description": "Cart item not found"}},
)
def remove_item(
    item_id: SafeId,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cart = _get_or_create_cart(current_user, db)
    item = next((i for i in cart.items if i.id == item_id), None)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found")

    db.delete(item)
    db.commit()
    db.refresh(cart)
    return CartResponse(id=cart.id, items=cart.items, total=_cart_total(cart))


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def clear_cart(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cart = _get_or_create_cart(current_user, db)
    for item in list(cart.items):
        db.delete(item)
    db.commit()
