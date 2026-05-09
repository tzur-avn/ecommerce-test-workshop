"""Locust load test for the e-commerce API.

Simulates a realistic user journey:
  1. Register or log in
  2. Browse the catalogue (list + filter + open a few products)
  3. Add a couple of items to cart
  4. (Some users) check out

Run:
  pip install -r loadtest/requirements.txt
  locust -f loadtest/locustfile.py --host=http://localhost:8000

Then open http://localhost:8089 to set users / spawn rate and watch live charts.

Headless run with charts:
  locust -f loadtest/locustfile.py --host=http://localhost:8000 \\
         --users 50 --spawn-rate 5 --run-time 60s --headless --html report.html
"""

import random
import time
from uuid import uuid4

from locust import HttpUser, between, task


SHIPPING_ADDRESS = {
    "full_name": "Load Test User",
    "street": "1 Loop Lane",
    "city": "Cupertino",
    "state": "CA",
    "postal_code": "95014",
    "country": "USA",
}


class Shopper(HttpUser):
    """Models a typical shopper: browses, fills the cart, sometimes checks out.

    Each simulated user gets a fresh email so they don't fight over a shared cart.
    """

    wait_time = between(0.5, 2.0)

    def on_start(self):
        """Register a unique user, then keep the access token for the session."""
        suffix = uuid4().hex[:8]
        self.email = f"load_{suffix}_{int(time.time())}@example.com"
        self.password = "LoadTestPass1!"

        with self.client.post(
            "/api/v1/auth/register",
            json={"email": self.email, "password": self.password, "full_name": f"User {suffix}"},
            catch_response=True,
            name="POST /auth/register",
        ) as resp:
            if resp.status_code == 201:
                self.token = resp.json()["access_token"]
                resp.success()
            else:
                resp.failure(f"register failed: {resp.status_code} {resp.text[:120]}")
                self.token = None

        self.product_ids: list[int] = []

    @property
    def auth_header(self) -> dict:
        return {"Authorization": f"Bearer {self.token}"} if self.token else {}

    @task(5)
    def browse_catalogue(self):
        """Most common action — listing products."""
        with self.client.get("/api/v1/products", catch_response=True, name="GET /products") as resp:
            if resp.status_code == 200:
                items = resp.json().get("items", [])
                self.product_ids = [p["id"] for p in items[:10]]  # remember a few for later
                resp.success()
            else:
                resp.failure(f"list failed: {resp.status_code}")

    @task(2)
    def view_product_detail(self):
        if not self.product_ids:
            return
        product_id = random.choice(self.product_ids)
        self.client.get(f"/api/v1/products/{product_id}", name="GET /products/:id")

    @task(2)
    def filter_by_category(self):
        category = random.choice(["Electronics", "Apparel", "Home", "Books"])
        self.client.get(
            f"/api/v1/products?category={category}",
            name="GET /products?category=…",
        )

    @task(3)
    def add_to_cart(self):
        if not self.token or not self.product_ids:
            return
        product_id = random.choice(self.product_ids)
        self.client.post(
            "/api/v1/cart/items",
            json={"product_id": product_id, "quantity": 1},
            headers=self.auth_header,
            name="POST /cart/items",
        )

    @task(1)
    def view_cart(self):
        if not self.token:
            return
        self.client.get("/api/v1/cart", headers=self.auth_header, name="GET /cart")

    @task(1)
    def maybe_checkout(self):
        """One in five times we'll actually try to check out."""
        if not self.token or random.random() > 0.2:
            return

        # Make sure there's at least one item in the cart
        if self.product_ids:
            self.client.post(
                "/api/v1/cart/items",
                json={"product_id": random.choice(self.product_ids), "quantity": 1},
                headers=self.auth_header,
                name="POST /cart/items (pre-checkout)",
            )

        with self.client.post(
            "/api/v1/orders",
            json={"shipping_address": SHIPPING_ADDRESS},
            headers=self.auth_header,
            catch_response=True,
            name="POST /orders (checkout)",
        ) as resp:
            # 400 = empty cart — fine, just means random cart timing
            # 409 = insufficient stock — fine under load
            if resp.status_code in (201, 400, 409):
                resp.success()
            else:
                resp.failure(f"checkout failed: {resp.status_code} {resp.text[:120]}")
