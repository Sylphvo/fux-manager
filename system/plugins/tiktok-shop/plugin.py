"""Plugin bundled: quản lý TikTok Shop & TikTok Affiliate qua TikTok Shop Open API v2.

Hỗ trợ:
  - tiktok_shop_list_shops           (readonly): lấy danh sách shop & shop_cipher đã uỷ quyền
  - tiktok_shop_list_products        (readonly): tìm/liệt kê sản phẩm trên TikTok Shop
  - tiktok_shop_create_product       (full):     đăng sản phẩm mới lên TikTok Shop (mặc định AS_DRAFT)
  - tiktok_shop_update_inventory     (full):     cập nhật tồn kho hoặc giá SKU
  - tiktok_shop_list_orders          (readonly): liệt kê đơn hàng TikTok Shop
  - tiktok_affiliate_search_products (readonly): tìm sản phẩm Affiliate mở (Open Collaboration / Showcase)
  - tiktok_affiliate_generate_link   (full):     tạo link tiếp thị liên kết (Affiliate promotion link)
  - tiktok_affiliate_orders          (readonly): xem đơn hàng & hoa hồng TikTok Affiliate

Ký request đúng chuẩn HMAC-SHA256 của TikTok Shop Open API v2:
  1. Bỏ `sign` và `access_token` khỏi query params, sắp xếp key tăng dần, ghép `k + v`.
  2. `base = app_secret + path + sorted_params + raw_body + app_secret`
  3. `sign = HMAC_SHA256(app_secret, base).hexdigest()`
  4. Header `x-tts-access-token: <access_token>`
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import time
from typing import Any, Dict, Optional, Tuple

CONNECTOR_ID = "tiktok-shop"
DEFAULT_API_BASE = "https://open-api.tiktokglobalshop.com"


def _connected_id() -> Optional[str]:
    try:
        import mcp_store
    except Exception:
        return None
    for c in mcp_store.list_connections():
        if c.get("connector_id") == CONNECTOR_ID:
            return c["id"]
    return None


def _creds() -> Dict[str, str]:
    sec: Dict[str, Any] = {}
    cid = _connected_id()
    if cid:
        try:
            import mcp_store
            sec = mcp_store.connection_secrets(cid) or {}
        except Exception:
            sec = {}
    return {
        "app_key": str(sec.get("app_key") or os.getenv("TIKTOK_SHOP_APP_KEY", "")).strip(),
        "app_secret": str(sec.get("app_secret") or os.getenv("TIKTOK_SHOP_APP_SECRET", "")).strip(),
        "access_token": str(sec.get("access_token") or os.getenv("TIKTOK_SHOP_ACCESS_TOKEN", "")).strip(),
        "shop_cipher": str(sec.get("shop_cipher") or os.getenv("TIKTOK_SHOP_CIPHER", "")).strip(),
        "api_base": str(sec.get("api_base") or os.getenv("TIKTOK_SHOP_API_BASE", DEFAULT_API_BASE)).strip().rstrip("/"),
    }


def _check() -> Optional[str]:
    c = _creds()
    if c["app_key"] and c["app_secret"] and c["access_token"]:
        return None
    return (
        "Chưa kết nối TikTok Shop & Affiliate. Vào trang Kết nối, chọn 'TikTok Shop & Affiliate (Open API v2)', "
        "điền App Key, App Secret, Access Token (và Shop Cipher nếu thao tác shop) từ TikTok Shop Partner Center rồi lưu."
    )


def sign_tiktok_shop(app_secret: str, path: str, params: Dict[str, Any], raw_body: str = "") -> str:
    """Tính chữ ký HMAC-SHA256 chuẩn TikTok Shop Open API v2."""
    filtered = {
        k: str(v)
        for k, v in (params or {}).items()
        if k not in ("sign", "access_token") and v is not None
    }
    concat = "".join(f"{k}{filtered[k]}" for k in sorted(filtered.keys()))
    base = f"{app_secret}{path}{concat}{raw_body}{app_secret}"
    return hmac.new(app_secret.encode("utf-8"), base.encode("utf-8"), hashlib.sha256).hexdigest()


async def _call(method: str, path: str, *, params: Optional[Dict[str, Any]] = None,
                body: Optional[Dict[str, Any]] = None, need_shop_cipher: bool = False,
                shop_cipher_override: str = "") -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    c = _creds()
    if not (c["app_key"] and c["app_secret"] and c["access_token"]):
        return None, "ERROR: " + (_check() or "thiếu thông tin TikTok Shop")

    cipher = str(shop_cipher_override or c["shop_cipher"]).strip()
    if need_shop_cipher and not cipher:
        return None, "ERROR: Thiếu shop_cipher. Hãy gọi tiktok_shop_list_shops để lấy shop_cipher hoặc điền trong trang Kết nối."

    q: Dict[str, Any] = {
        "app_key": c["app_key"],
        "timestamp": str(int(time.time())),
    }
    if cipher and need_shop_cipher:
        q["shop_cipher"] = cipher
    if params:
        for k, v in params.items():
            if v is not None and v != "":
                q[k] = str(v)

    raw_body = ""
    if body is not None and method.upper() != "GET":
        raw_body = json.dumps(body, separators=(",", ":"), ensure_ascii=False)

    q["sign"] = sign_tiktok_shop(c["app_secret"], path, q, raw_body)
    headers = {
        "x-tts-access-token": c["access_token"],
        "Content-Type": "application/json",
    }

    import httpx
    url = c["api_base"] + path
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            if method.upper() == "GET":
                r = await client.get(url, params=q, headers=headers)
            else:
                r = await client.post(url, params=q, headers=headers, content=raw_body.encode("utf-8"))
        data = r.json() if r.content else {}
    except Exception as e:
        return None, f"ERROR: TikTok Shop API lỗi kết nối: {type(e).__name__}: {e}"

    if isinstance(data, dict) and data.get("code") not in (0, None, "0"):
        return None, f"ERROR: TikTok Shop API [{data.get('code')}]: {data.get('message') or json.dumps(data, ensure_ascii=False)}"
    return data, None


async def _list_shops(args, ctx):
    data, err = await _call("GET", "/authorization/202309/shops", need_shop_cipher=False)
    if err:
        return err
    return json.dumps((data or {}).get("data") or data, ensure_ascii=False, indent=2)


async def _list_products(args, ctx):
    args = args or {}
    try:
        page_size = max(1, min(100, int(args.get("limit") or 20)))
    except (TypeError, ValueError):
        page_size = 20
    body: Dict[str, Any] = {}
    if args.get("status"):
        body["status"] = str(args["status"]).strip().upper()
    if args.get("keyword"):
        body["search_key"] = str(args["keyword"]).strip()
    data, err = await _call(
        "POST", "/product/202312/products/search",
        params={"page_size": page_size},
        body=body,
        need_shop_cipher=True,
        shop_cipher_override=str(args.get("shop_cipher") or ""),
    )
    if err:
        return err
    return json.dumps((data or {}).get("data") or data, ensure_ascii=False, indent=2)


async def _create_product(args, ctx):
    args = args or {}
    title = str(args.get("title") or "").strip()
    desc = str(args.get("description") or "").strip()
    cat_id = str(args.get("category_id") or "").strip()
    if not (title and desc and cat_id):
        return "ERROR: Cần title, description và category_id."
    save_mode = str(args.get("save_mode") or "AS_DRAFT").strip().upper()
    if save_mode not in ("AS_DRAFT", "LISTING"):
        save_mode = "AS_DRAFT"

    body: Dict[str, Any] = {
        "save_mode": save_mode,
        "title": title,
        "description": desc,
        "category_id": cat_id,
        "main_images": args.get("main_images") or [],
        "skus": args.get("skus") or [],
        "package_weight": args.get("package_weight") or {"value": "0.5", "unit": "KILOGRAM"},
    }
    if args.get("brand_id"):
        body["brand_id"] = str(args["brand_id"]).strip()

    data, err = await _call(
        "POST", "/product/202309/products",
        body=body,
        need_shop_cipher=True,
        shop_cipher_override=str(args.get("shop_cipher") or ""),
    )
    if err:
        return err
    return json.dumps({"ok": True, "data": (data or {}).get("data")}, ensure_ascii=False, indent=2)


async def _update_inventory(args, ctx):
    args = args or {}
    product_id = str(args.get("product_id") or "").strip()
    if not product_id:
        return "ERROR: Thiếu product_id."
    cipher = str(args.get("shop_cipher") or "")
    results: Dict[str, Any] = {"ok": True, "product_id": product_id}

    if args.get("inventory_skus"):
        d, e = await _call(
            "POST", f"/product/202309/products/{product_id}/inventory/update",
            body={"skus": args["inventory_skus"]},
            need_shop_cipher=True, shop_cipher_override=cipher,
        )
        if e:
            return e
        results["inventory_update"] = (d or {}).get("data")

    if args.get("price_skus"):
        d, e = await _call(
            "POST", f"/product/202309/products/{product_id}/prices/update",
            body={"skus": args["price_skus"]},
            need_shop_cipher=True, shop_cipher_override=cipher,
        )
        if e:
            return e
        results["price_update"] = (d or {}).get("data")

    if len(results) == 2:
        return "ERROR: Cần truyền inventory_skus và/hoặc price_skus."
    return json.dumps(results, ensure_ascii=False, indent=2)


async def _list_orders(args, ctx):
    args = args or {}
    now = int(time.time())
    try:
        days = max(1, min(30, int(args.get("days") or 7)))
        page_size = max(1, min(100, int(args.get("limit") or 20)))
    except (TypeError, ValueError):
        days, page_size = 7, 20

    body: Dict[str, Any] = {
        "create_time_ge": now - days * 86400,
        "create_time_lt": now,
    }
    if args.get("order_status"):
        body["order_status"] = str(args["order_status"]).strip().upper()

    data, err = await _call(
        "POST", "/order/202309/orders/search",
        params={"page_size": page_size},
        body=body,
        need_shop_cipher=True,
        shop_cipher_override=str(args.get("shop_cipher") or ""),
    )
    if err:
        return err
    return json.dumps((data or {}).get("data") or data, ensure_ascii=False, indent=2)


async def _affiliate_search(args, ctx):
    args = args or {}
    try:
        page_size = max(1, min(50, int(args.get("limit") or 20)))
    except (TypeError, ValueError):
        page_size = 20
    body: Dict[str, Any] = {}
    if args.get("keyword"):
        body["title_keywords"] = [str(args["keyword"]).strip()]
    if args.get("category_id"):
        body["category_id"] = str(args["category_id"]).strip()

    data, err = await _call(
        "POST", "/affiliate_creator/202405/products/search",
        params={"page_size": page_size},
        body=body,
        need_shop_cipher=False,
    )
    if err:
        return err
    return json.dumps((data or {}).get("data") or data, ensure_ascii=False, indent=2)


async def _affiliate_generate_link(args, ctx):
    args = args or {}
    product_id = str(args.get("product_id") or "").strip()
    if not product_id:
        return "ERROR: Thiếu product_id cần tạo link Affiliate."
    body: Dict[str, Any] = {}
    if args.get("tags"):
        body["tags"] = args["tags"]
    data, err = await _call(
        "POST", f"/affiliate_creator/202407/products/{product_id}/promotion_link/generate",
        body=body,
        need_shop_cipher=False,
    )
    if err:
        return err
    return json.dumps({"ok": True, "product_id": product_id, "data": (data or {}).get("data")}, ensure_ascii=False, indent=2)


async def _affiliate_orders(args, ctx):
    args = args or {}
    now = int(time.time())
    try:
        days = max(1, min(30, int(args.get("days") or 7)))
        page_size = max(1, min(50, int(args.get("limit") or 20)))
    except (TypeError, ValueError):
        days, page_size = 7, 20
    body: Dict[str, Any] = {
        "create_time_ge": now - days * 86400,
        "create_time_lt": now,
    }
    data, err = await _call(
        "POST", "/affiliate_creator/202410/orders/search",
        params={"page_size": page_size},
        body=body,
        need_shop_cipher=False,
    )
    if err:
        return err
    return json.dumps((data or {}).get("data") or data, ensure_ascii=False, indent=2)


def register(ctx):
    ctx.register_tool(
        name="tiktok_shop_list_shops", min_mode="readonly", check_fn=_check, handler=_list_shops,
        description="Lấy danh sách gian hàng TikTok Shop đã uỷ quyền kèm shop_cipher để dùng cho các tool quản lý shop.",
        schema={"type": "object", "properties": {}},
    )
    ctx.register_tool(
        name="tiktok_shop_list_products", min_mode="readonly", check_fn=_check, handler=_list_products,
        description="Tìm và liệt kê sản phẩm trên TikTok Shop của bạn theo trạng thái hoặc từ khoá.",
        schema={"type": "object", "properties": {
            "keyword": {"type": "string", "description": "Từ khoá tên sản phẩm (tuỳ chọn)"},
            "status": {"type": "string", "description": "Trạng thái (vd: ACTIVATE, SELLER_DEACTIVATED, DRAFT)"},
            "limit": {"type": "integer", "description": "Số sản phẩm tối đa (1-100, mặc định 20)"},
            "shop_cipher": {"type": "string", "description": "shop_cipher (tuỳ chọn nếu đã lưu trong kết nối)"},
        }},
    )
    ctx.register_tool(
        name="tiktok_shop_create_product", min_mode="full", check_fn=_check, handler=_create_product,
        description=(
            "ĐĂNG sản phẩm mới lên TikTok Shop - hành động THẬT. "
            "Mặc định save_mode='AS_DRAFT' (nháp) cho an toàn; truyền 'LISTING' để mở bán ngay."
        ),
        schema={"type": "object", "properties": {
            "title": {"type": "string", "description": "Tên sản phẩm"},
            "description": {"type": "string", "description": "Mô tả HTML/văn bản của sản phẩm"},
            "category_id": {"type": "string", "description": "Mã danh mục TikTok Shop"},
            "main_images": {"type": "array", "description": "Danh sách ảnh [{uri: ...}]"},
            "skus": {"type": "array", "description": "Danh sách SKU [{price: {amount, currency}, inventory: [{warehouse_id, quantity}]}]"},
            "package_weight": {"type": "object", "description": "Khối lượng {value, unit} (mặc định 0.5 KILOGRAM)"},
            "save_mode": {"type": "string", "enum": ["AS_DRAFT", "LISTING"], "description": "AS_DRAFT (nháp, mặc định) hoặc LISTING"},
            "brand_id": {"type": "string", "description": "ID thương hiệu (tuỳ chọn)"},
            "shop_cipher": {"type": "string", "description": "shop_cipher (tuỳ chọn)"},
        }, "required": ["title", "description", "category_id"]},
    )
    ctx.register_tool(
        name="tiktok_shop_update_inventory", min_mode="full", check_fn=_check, handler=_update_inventory,
        description="Cập nhật số lượng tồn kho (inventory_skus) và/hoặc giá bán (price_skus) cho sản phẩm TikTok Shop.",
        schema={"type": "object", "properties": {
            "product_id": {"type": "string", "description": "ID sản phẩm TikTok Shop"},
            "inventory_skus": {"type": "array", "description": "Danh sách [{id, inventory: [{warehouse_id, quantity}]}]"},
            "price_skus": {"type": "array", "description": "Danh sách [{id, price: {amount, currency}}]"},
            "shop_cipher": {"type": "string", "description": "shop_cipher (tuỳ chọn)"},
        }, "required": ["product_id"]},
    )
    ctx.register_tool(
        name="tiktok_shop_list_orders", min_mode="readonly", check_fn=_check, handler=_list_orders,
        description="Xem danh sách đơn hàng TikTok Shop trong tối đa 30 ngày gần nhất.",
        schema={"type": "object", "properties": {
            "order_status": {"type": "string", "description": "Lọc trạng thái (vd: UNPAID, AWAITING_SHIPMENT, IN_TRANSIT, COMPLETED)"},
            "days": {"type": "integer", "description": "Số ngày gần nhất (1-30, mặc định 7)"},
            "limit": {"type": "integer", "description": "Số đơn tối đa (1-100, mặc định 20)"},
            "shop_cipher": {"type": "string", "description": "shop_cipher (tuỳ chọn)"},
        }},
    )
    ctx.register_tool(
        name="tiktok_affiliate_search_products", min_mode="readonly", check_fn=_check, handler=_affiliate_search,
        description="Tìm sản phẩm TikTok Affiliate (hoa hồng, giá, sản phẩm mở tiếp thị liên kết) theo từ khoá hoặc danh mục.",
        schema={"type": "object", "properties": {
            "keyword": {"type": "string", "description": "Từ khoá tìm kiếm sản phẩm Affiliate"},
            "category_id": {"type": "string", "description": "Mã danh mục (tuỳ chọn)"},
            "limit": {"type": "integer", "description": "Số sản phẩm tối đa (1-50, mặc định 20)"},
        }},
    )
    ctx.register_tool(
        name="tiktok_affiliate_generate_link", min_mode="full", check_fn=_check, handler=_affiliate_generate_link,
        description="Tạo link tiếp thị liên kết (TikTok Affiliate promotion link) cho một product_id.",
        schema={"type": "object", "properties": {
            "product_id": {"type": "string", "description": "ID sản phẩm cần tạo link Affiliate"},
            "tags": {"type": "array", "items": {"type": "string"}, "description": "Tag theo dõi chiến dịch (tuỳ chọn)"},
        }, "required": ["product_id"]},
    )
    ctx.register_tool(
        name="tiktok_affiliate_orders", min_mode="readonly", check_fn=_check, handler=_affiliate_orders,
        description="Xem danh sách đơn hàng & hoa hồng TikTok Affiliate trong tối đa 30 ngày gần nhất.",
        schema={"type": "object", "properties": {
            "days": {"type": "integer", "description": "Số ngày gần nhất (1-30, mặc định 7)"},
            "limit": {"type": "integer", "description": "Số đơn tối đa (1-50, mặc định 20)"},
        }},
    )
