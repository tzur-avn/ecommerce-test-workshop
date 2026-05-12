"""Run once to insert demo products and a demo user: python seed.py"""
from app.core.security import hash_password
from app.database import Base, SessionLocal, apply_lightweight_migrations, engine
from app.models import *  # noqa: F401, F403 — registers all models
from app.models.product import Product
from app.models.user import User

Base.metadata.create_all(bind=engine)
apply_lightweight_migrations()

DEMO_PRODUCTS = [
    # ---------------- Electronics ----------------
    Product(
        name="Wireless Noise-Cancelling Headphones",
        description="Over-ear headphones with active noise cancellation, 30-hour battery life, and premium sound quality.",
        price=149.99,
        stock_qty=42,
        image_url="https://picsum.photos/seed/headphones/400/400",
        category="Electronics",
    ),
    Product(
        name="Smart Watch Series 9",
        description="Always-on Retina display, advanced health sensors, and all-day battery in a sleek aluminum case.",
        price=399.00,
        stock_qty=18,
        image_url="https://picsum.photos/seed/smartwatch/400/400",
        category="Electronics",
    ),
    Product(
        name="Portable Bluetooth Speaker",
        description="Waterproof IP67 speaker with 360-degree sound, 20-hour playback, and rugged outdoor design.",
        price=79.50,
        stock_qty=63,
        image_url="https://picsum.photos/seed/speaker/400/400",
        category="Electronics",
    ),

    # ---------------- Apparel ----------------
    Product(
        name="Classic Cotton T-Shirt",
        description="Heavyweight 100% organic cotton tee with a relaxed fit. Pre-shrunk and machine washable.",
        price=24.00,
        stock_qty=120,
        image_url="https://picsum.photos/seed/tshirt/400/400",
        category="Apparel",
    ),
    Product(
        name="Denim Jacket",
        description="Mid-wash selvedge denim jacket with copper hardware, classic six-button front, and chest pockets.",
        price=89.99,
        stock_qty=27,
        image_url="https://picsum.photos/seed/denim/400/400",
        category="Apparel",
    ),
    Product(
        name="Wool Beanie",
        description="Soft merino wool beanie in charcoal grey. Cuffed knit, one size fits most.",
        price=18.00,
        stock_qty=0,  # intentionally out of stock — exercises out-of-stock UI
        image_url="https://picsum.photos/seed/beanie/400/400",
        category="Apparel",
    ),

    # ---------------- Home ----------------
    Product(
        name="Ceramic Coffee Mug Set",
        description="Set of four hand-glazed stoneware mugs in muted earth tones. Dishwasher and microwave safe.",
        price=42.00,
        stock_qty=35,
        image_url="https://picsum.photos/seed/mugset/400/400",
        category="Home",
    ),
    Product(
        name="Linen Throw Pillow",
        description="Pure Belgian linen pillow cover with hidden zip closure. Includes 18\" feather-down insert.",
        price=58.00,
        stock_qty=22,
        image_url="https://picsum.photos/seed/pillow/400/400",
        category="Home",
    ),
    Product(
        name="Aromatic Soy Candle",
        description="60-hour burn time, hand-poured soy wax candle with notes of cedar, sandalwood, and vetiver.",
        price=32.00,
        stock_qty=48,
        image_url="https://picsum.photos/seed/candle/400/400",
        category="Home",
    ),

    # ---------------- Books ----------------
    Product(
        name="The Pragmatic Programmer",
        description="20th anniversary edition. Tips and tricks from your journey to mastery in software craftsmanship.",
        price=44.95,
        stock_qty=30,
        image_url="https://picsum.photos/seed/pragprog/400/400",
        category="Books",
    ),
    Product(
        name="Designing Data-Intensive Applications",
        description="Martin Kleppmann's deep dive into the architecture of reliable, scalable, and maintainable systems.",
        price=49.99,
        stock_qty=15,
        image_url="https://picsum.photos/seed/ddia/400/400",
        category="Books",
    ),
    Product(
        name="Clean Code",
        description="A handbook of agile software craftsmanship by Robert C. Martin. Required reading for any engineer.",
        price=39.99,
        stock_qty=24,
        image_url="https://picsum.photos/seed/cleancode/400/400",
        category="Books",
    ),
]

# WARNING: these are intentionally weak demo credentials for local development only.
# Change them (or delete these accounts) before exposing the app on any network.
DEMO_USERS = [
    {
        "email": "demo@store.com",
        "password": "demo1234",
        "full_name": "Demo User",
        "is_admin": False,
    },
    {
        "email": "admin@store.com",
        "password": "admin1234",
        "full_name": "Admin User",
        "is_admin": True,
    },
]


def seed() -> None:
    db = SessionLocal()
    products_inserted = 0
    users_inserted = 0
    try:
        for product in DEMO_PRODUCTS:
            exists = db.query(Product).filter(Product.name == product.name).first()
            if not exists:
                db.add(product)
                products_inserted += 1

        for u in DEMO_USERS:
            existing = db.query(User).filter(User.email == u["email"]).first()
            if not existing:
                db.add(User(
                    email=u["email"],
                    hashed_password=hash_password(u["password"]),
                    full_name=u["full_name"],
                    is_admin=u["is_admin"],
                ))
                users_inserted += 1

        db.commit()
    finally:
        db.close()

    if products_inserted == 0 and users_inserted == 0:
        print("Seeded 0 products and 0 users (all already present).")
    else:
        print(f"Seeded {products_inserted} product(s) and {users_inserted} user(s).")


if __name__ == "__main__":
    seed()
