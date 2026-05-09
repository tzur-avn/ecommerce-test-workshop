# Import all models here so SQLAlchemy's metadata knows about them
# (needed for Base.metadata.create_all to work correctly)
from app.models.user import User
from app.models.product import Product
from app.models.cart import Cart, CartItem
from app.models.order import Order, OrderItem

__all__ = ["User", "Product", "Cart", "CartItem", "Order", "OrderItem"]
