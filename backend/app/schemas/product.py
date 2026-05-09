from decimal import Decimal

from pydantic import BaseModel, Field, field_validator


class ProductCreate(BaseModel):
    name: str = Field(..., max_length=255)
    description: str | None = None
    price: Decimal = Field(..., gt=0, decimal_places=2)
    stock_qty: int = Field(default=0, ge=0)
    image_url: str | None = Field(default=None, max_length=512)
    category: str | None = Field(default=None, max_length=100)


class ProductUpdate(BaseModel):
    """All fields optional — used for PATCH. Includes is_active so admins can soft-restore products.
    Note: Pydantic v2 doesn't support gt/decimal_places on Optional[Decimal] in Field(); the DB
    column (Numeric(10,2)) still enforces precision, and we sanity-check positivity below."""
    name: str | None = Field(default=None, max_length=255)
    description: str | None = None
    price: Decimal | None = None
    stock_qty: int | None = Field(default=None, ge=0)
    image_url: str | None = Field(default=None, max_length=512)
    category: str | None = Field(default=None, max_length=100)
    is_active: bool | None = None

    @field_validator("price")
    @classmethod
    def _price_must_be_positive(cls, v: Decimal | None) -> Decimal | None:
        if v is not None and v <= 0:
            raise ValueError("price must be greater than 0")
        return v


class ProductSummary(BaseModel):
    id: int
    name: str
    price: Decimal
    image_url: str | None
    category: str | None
    stock_qty: int

    model_config = {"from_attributes": True}


class ProductDetail(ProductSummary):
    description: str | None


class ProductAdminDetail(ProductDetail):
    """Admin view — exposes is_active so the admin UI can show/edit soft-deleted products."""
    is_active: bool


class ProductListResponse(BaseModel):
    items: list[ProductSummary]
    total: int


class ProductAdminListResponse(BaseModel):
    items: list[ProductAdminDetail]
    total: int
