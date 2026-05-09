from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.orm import Session

# Bound integer IDs so massive fuzz inputs don't overflow SQLite.
SafeId = Annotated[int, Path(ge=1, le=2**31 - 1)]

from app.database import get_db
from app.models.cart import Cart
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.user import User
from app.routers.auth import get_current_user
from app.schemas.order import CheckoutRequest, OrderListResponse, OrderResponse

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def checkout(
    body: CheckoutRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cart = db.query(Cart).filter(Cart.user_id == current_user.id).first()
    if not cart or not cart.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cart is empty")

    # Stock validation happens at checkout (per business rules)
    for item in cart.items:
        product = db.get(Product, item.product_id)
        if not product or not product.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{item.product_id}' is no longer available",
            )
        if product.stock_qty < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Insufficient stock for '{product.name}' (available: {product.stock_qty})",
            )

    # Snapshot prices at order time (per business rules — never re-fetch after order)
    total = sum(db.get(Product, i.product_id).price * i.quantity for i in cart.items)

    order = Order(
        user_id=current_user.id,
        total_price=total,
        status="pending",
        shipping_address=body.shipping_address.model_dump(),
    )
    db.add(order)
    db.flush()  # get order.id before inserting items

    for item in cart.items:
        product = db.get(Product, item.product_id)
        db.add(OrderItem(
            order_id=order.id,
            product_id=item.product_id,
            quantity=item.quantity,
            unit_price=product.price,  # price locked at order time
        ))
        product.stock_qty -= item.quantity  # decrement stock

    # Clear the cart after successful order
    for item in list(cart.items):
        db.delete(item)

    db.commit()
    db.refresh(order)
    return order


@router.get("", response_model=OrderListResponse)
def list_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    orders = (
        db.query(Order)
        .filter(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
        .all()
    )
    return OrderListResponse(items=orders, total=len(orders))


@router.get(
    "/{order_id}",
    response_model=OrderResponse,
    responses={404: {"description": "Order not found or not owned by the current user"}},
)
def get_order(
    order_id: SafeId,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.get(Order, order_id)
    if not order or order.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order
