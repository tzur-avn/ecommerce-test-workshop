from decimal import Decimal

from pydantic import BaseModel


class CartItemProduct(BaseModel):
    id: int
    name: str
    price: Decimal
    image_url: str | None
    stock_qty: int

    model_config = {"from_attributes": True}


class CartItemResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    product: CartItemProduct

    model_config = {"from_attributes": True}


class CartResponse(BaseModel):
    id: int
    items: list[CartItemResponse]
    total: Decimal

    model_config = {"from_attributes": True}


class AddItemRequest(BaseModel):
    product_id: int
    quantity: int = 1


class UpdateItemRequest(BaseModel):
    quantity: int
