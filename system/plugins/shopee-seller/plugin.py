"""Plugin bundled: quản lý bán hàng Shopee qua Shopee Open Platform API v2.

Hỗ trợ:
  - shopee_shop_info      (readonly): xem thông tin gian hàng Shopee
  - shopee_list_products  (readonly): liệt kê sản phẩm kèm giá, tồn kho, trạng thái
  - shopee_list_orders    (readonly): liệt kê đơn hàng theo trạng thái và khoảng thời gian
  - shopee_upload_image   (full):     tải ảnh sản phẩm lên Media Space (trả về image_id)
  - shopee_create_product (full):     đăng sản phẩm mới lên Shopee (v2/product/add_item)
  - shopee_update_product (full):     cập nhật giá, tồn kho hoặc thông tin sản phẩm
  - shopee_ship_order     (full):     xác nhận giao hàng (pickup/dropoff)
  - shopee_refresh_token  (full):     gia hạn access_token bằng refresh_token

Ký request đúng chuẩn HMAC-SHA256 của Shopee Open Platform v2:
  - Shop API:   sign = HMAC_SHA256(partner_key, f"{partner_id}{path}{timestamp}{access_token}{shop_id}")
  - Public API: sign = HMAC_SHA256(partner_key, f"{partner_id}{path}{timestamp}")
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import time
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

CONNECTOR_ID = "shopee-seller"
PROD_HOST = "https://partner.shopeemobile.com"
SANDBOX_HOST = "https://partner.test-stable.shopeemobile.com"


def _connected_id() -> Optional[str]:
    try:
        import mcp_store
    except Exception:
        return None
    for c in mcp_store.list_connections():
        if c.get("connector_id") == CONNECTOR_ID:
            return c["id"]
    return None


def _creds() -> Dict[str, Any]:
    sec: Dict[str, Any] = {}
    cid = _connected_id()
    if cid:
        try:
            import mcp_store
            sec = mcp_store.connection_secrets(cid) or {}
        except Exception:
            sec = {}
    sandbox_raw = str(sec.get("sandbox") or os.getenv("SHOPEE_SANDBOX", "")).strip().lower()
    return {
        "partner_id": str(sec.get("partner_id") or os.getenv("SHOPEE_PARTNER_ID", "")).strip(),
        "partner_key": str(sec.get("partner_key") or os.getenv("SHOPEE_PARTNER_KEY", "")).strip(),
        "shop_id": str(sec.get("shop_id") or os.getenv("SHOPEE_SHOP_ID", "")).strip(),
        "access_token": str(sec.get("access_token") or os.getenv("SHOPEE_ACCESS_TOKEN", "")).strip(),
        "refresh_token": str(sec.get("refresh_token") or os.getenv("SHOPEE_REFRESH_TOKEN", "")).strip(),
        "sandbox": sandbox_raw in ("1", "true", "yes", "sandbox"),
    }


def _check() -> Optional[str]:
    c = _creds()
    if c["partner_id"] and c["partner_key"] and c["shop_id"] and c["access_token"]:
        return None
    return (
        "Chưa kết nối Shopee Bán Hàng. Vào trang Kết nối, chọn 'Shopee Bán Hàng (Open API v2)', "
        "điền Partner ID, Partner Key, Shop ID và Access Token từ Shopee Open Platform rồi lưu."
    )


def sign_shopee(partner_id: str, partner_key: str, path: str, timestamp: int,
                access_token: str = "", shop_id: str = "") -> str:
    """Tính chữ ký HMAC-SHA256 chuẩn Shopee Open Platform API v2."""
    base = f"{partner_id}{path}{timestamp}{access_token}{shop_id}"
    return hmac.new(partner_key.encode("utf-8"), base.encode("utf-8"), hashlib.sha256).hexdigest()


def _base_url(creds: Dict[str, Any]) -> str:
    return SANDBOX_HOST if creds.get("sandbox") else PROD_HOST


async def _call(method: str, path: str, *, params: Optional[Dict[str, Any]] = None,
                body: Optional[Dict[str, Any]] = None, files: Any = None,
                shop_level: bool = True) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    c = _creds()
    if not (c["partner_id"] and c["partner_key"]):
        return None, "ERROR: " + (_check() or "thiếu partner_id/partner_key")
    if shop_level and not (c["shop_id"] and c["access_token"]):
        return None, "ERROR: " + (_check() or "thiếu shop_id/access_token")

    ts = int(time.time())
    sign = sign_shopee(
        c["partner_id"], c["partner_key"], path, ts,
        access_token=c["access_token"] if shop_level else "",
        shop_id=c["shop_id"] if shop_level else "",
    )
    q: Dict[str, Any] = {
        "partner_id": int(c["partner_id"]) if c["partner_id"].isdigit() else c["partner_id"],
        "timestamp": ts,
        "sign": sign,
    }
    if shop_level:
        q["access_token"] = c["access_token"]
        q["shop_id"] = int(c["shop_id"]) if c["shop_id"].isdigit() else c["shop_id"]
    if params:
        q.update({k: v for k, v in params.items() if v is not None})

    import httpx
    url = _base_url(c) + path
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            if method.upper() == "GET":
                r = await client.get(url, params=q)
            elif files is not None:
                r = await client.post(url, params=q, files=files)
            else:
                r = await client.post(url, params=q, json=body or {})
        data = r.json() if r.content else {}
    except Exception as e:
        return None, f"ERROR: Shopee API lỗi kết nối: {type(e).__name__}: {e}"

    if isinstance(data, dict) and data.get("error"):
        return None, f"ERROR: Shopee API [{data.get('error')}]: {data.get('message') or json.dumps(data, ensure_ascii=False)}"
    return data, None


def _resolve_file(path_str: str, ctx: Any = None) -> Tuple[Optional[Path], Optional[str]]:
    raw = str(path_str or "").strip()
    if not raw:
        return None, "ERROR: Thiếu đường dẫn file."
    p = Path(raw)
    candidates = [p] if p.is_absolute() else []
    if not p.is_absolute():
        vault = getattr(ctx, "vault_root", None) if ctx else None
        if vault:
            candidates.append(Path(vault) / raw)
        candidates.append(Path.cwd() / raw)
    for cand in candidates:
        try:
            rp = cand.resolve()
            if rp.is_file():
                return rp, None
        except Exception:
            continue
    return None, f"ERROR: Không tìm thấy file '{raw}'."


async def _shop_info(args, ctx):
    data, err = await _call("GET", "/api/v2/shop/get_shop_info")
    if err:
        return err
    return json.dumps(data, ensure_ascii=False, indent=2)


async def _list_products(args, ctx):
    args = args or {}
    status = str(args.get("status") or "NORMAL").strip().upper()
    if status not in ("NORMAL", "BANNED", "DELETED", "UNLIST"):
        status = "NORMAL"
    try:
        limit = max(1, min(50, int(args.get("limit") or 20)))
        offset = max(0, int(args.get("offset") or 0))
    except (TypeError, ValueError):
        limit, offset = 20, 0

    data, err = await _call(
        "GET", "/api/v2/product/get_item_list",
        params={"offset": offset, "page_size": limit, "item_status": status},
    )
    if err:
        return err
    resp = (data or {}).get("response") or {}
    items = resp.get("item") or []
    ids = [str(it.get("item_id")) for it in items if it.get("item_id")]
    if not ids:
        return json.dumps({"total": resp.get("total_count", 0), "items": []}, ensure_ascii=False)

    detail, derr = await _call(
        "GET", "/api/v2/product/get_item_base_info",
        params={"item_id_list": ",".join(ids)},
    )
    if derr:
        return json.dumps({"total": resp.get("total_count", len(ids)), "items": items}, ensure_ascii=False, indent=2)

    out = []
    for it in ((detail or {}).get("response") or {}).get("item_list") or []:
        prices = it.get("price_info") or []
        stocks = (it.get("stock_info_v2") or {}).get("summary_info") or {}
        out.append({
            "item_id": it.get("item_id"),
            "item_name": it.get("item_name"),
            "item_status": it.get("item_status"),
            "category_id": it.get("category_id"),
            "price": prices[0].get("current_price") if prices else None,
            "currency": prices[0].get("currency") if prices else None,
            "stock": stocks.get("total_available_stock"),
        })
    return json.dumps({"total": resp.get("total_count", len(out)), "items": out}, ensure_ascii=False, indent=2)


async def _upload_image(args, ctx):
    args = args or {}
    fp, ferr = _resolve_file(args.get("image_path") or args.get("file_path"), ctx)
    if ferr:
        return ferr
    files = {"image": (fp.name, fp.read_bytes(), "image/jpeg")}
    data, err = await _call("POST", "/api/v2/media_space/upload_image", files=files, shop_level=False)
    if err:
        return err
    img_info = ((data or {}).get("response") or {}).get("image_info") or {}
    return json.dumps({
        "ok": True,
        "image_id": img_info.get("image_id"),
        "image_url_list": img_info.get("image_url_list"),
    }, ensure_ascii=False, indent=2)


async def _create_product(args, ctx):
    args = args or {}
    name = str(args.get("item_name") or "").strip()
    desc = str(args.get("description") or "").strip()
    if not name or not desc:
        return "ERROR: Cần ít nhất item_name và description."
    try:
        category_id = int(args["category_id"])
        price = float(args["original_price"])
        stock = int(args.get("normal_stock", 1))
        weight = float(args.get("weight", 0.5))
    except Exception:
        return "ERROR: category_id (int), original_price (number), normal_stock (int), weight (kg) không hợp lệ."

    image_ids = args.get("image_id_list") or []
    if not image_ids:
        return "ERROR: Cần image_id_list (gọi shopee_upload_image trước để lấy image_id)."

    status = str(args.get("item_status") or "UNLIST").strip().upper()
    if status not in ("NORMAL", "UNLIST"):
        status = "UNLIST"

    payload: Dict[str, Any] = {
        "item_name": name,
        "description": desc,
        "category_id": category_id,
        "original_price": price,
        "normal_stock": stock,
        "weight": weight,
        "item_status": status,
        "image": {"image_id_list": [str(i) for i in image_ids]},
        "logistic_info": args.get("logistic_info") or [{"logistic_id": 5001, "enabled": True}],
        "brand": args.get("brand") or {"brand_id": 0, "original_brand_name": "NoBrand"},
    }
    if args.get("item_sku"):
        payload["item_sku"] = str(args["item_sku"]).strip()

    data, err = await _call("POST", "/api/v2/product/add_item", body=payload)
    if err:
        return err
    return json.dumps({"ok": True, "response": (data or {}).get("response")}, ensure_ascii=False, indent=2)


async def _update_product(args, ctx):
    args = args or {}
    try:
        item_id = int(args["item_id"])
    except Exception:
        return "ERROR: Thiếu hoặc sai item_id (số nguyên)."

    results: Dict[str, Any] = {"ok": True, "item_id": item_id}
    if args.get("original_price") is not None:
        price_body = {"item_id": item_id, "price_list": [{"model_id": int(args.get("model_id") or 0), "original_price": float(args["original_price"])}]}
        d, e = await _call("POST", "/api/v2/product/update_price", body=price_body)
        if e:
            return e
        results["price_update"] = (d or {}).get("response")

    if args.get("normal_stock") is not None:
        stock_body = {"item_id": item_id, "stock_list": [{"model_id": int(args.get("model_id") or 0), "seller_stock": [{"stock": int(args["normal_stock"])}]}]}
        d, e = await _call("POST", "/api/v2/product/update_stock", body=stock_body)
        if e:
            return e
        results["stock_update"] = (d or {}).get("response")

    info_body: Dict[str, Any] = {"item_id": item_id}
    for k in ("item_name", "description", "item_status"):
        if args.get(k) is not None:
            info_body[k] = args[k]
    if len(info_body) > 1:
        d, e = await _call("POST", "/api/v2/product/update_item", body=info_body)
        if e:
            return e
        results["item_update"] = (d or {}).get("response")

    if len(results) == 2:
        return "ERROR: Cần truyền ít nhất một trường để cập nhật (original_price, normal_stock, item_name, description, item_status)."
    return json.dumps(results, ensure_ascii=False, indent=2)


async def _list_orders(args, ctx):
    args = args or {}
    now = int(time.time())
    try:
        days = max(1, min(15, int(args.get("days") or 7)))
        limit = max(1, min(50, int(args.get("limit") or 20)))
    except (TypeError, ValueError):
        days, limit = 7, 20

    params: Dict[str, Any] = {
        "time_range_field": "create_time",
        "time_from": now - days * 86400,
        "time_to": now,
        "page_size": limit,
    }
    if args.get("order_status"):
        params["order_status"] = str(args["order_status"]).strip().upper()

    data, err = await _call("GET", "/api/v2/order/get_order_list", params=params)
    if err:
        return err
    order_list = ((data or {}).get("response") or {}).get("order_list") or []
    sns = [o.get("order_sn") for o in order_list if o.get("order_sn")]
    if not sns:
        return json.dumps({"count": 0, "orders": []}, ensure_ascii=False)

    detail, derr = await _call(
        "GET", "/api/v2/order/get_order_detail",
        params={"order_sn_list": ",".join(sns), "response_optional_fields": "buyer_username,item_list,total_amount,shipping_carrier,order_status"},
    )
    if derr:
        return json.dumps({"count": len(sns), "orders": order_list}, ensure_ascii=False, indent=2)
    orders = ((detail or {}).get("response") or {}).get("order_list") or []
    return json.dumps({"count": len(orders), "orders": orders}, ensure_ascii=False, indent=2)


async def _ship_order(args, ctx):
    args = args or {}
    order_sn = str(args.get("order_sn") or "").strip()
    if not order_sn:
        return "ERROR: Thiếu order_sn."
    body: Dict[str, Any] = {"order_sn": order_sn}
    if args.get("pickup"):
        body["pickup"] = args["pickup"]
    elif args.get("dropoff"):
        body["dropoff"] = args["dropoff"]
    else:
        body["dropoff"] = {}
    data, err = await _call("POST", "/api/v2/logistics/ship_order", body=body)
    if err:
        return err
    return json.dumps({"ok": True, "order_sn": order_sn, "response": (data or {}).get("response")}, ensure_ascii=False, indent=2)


async def _refresh_token(args, ctx):
    c = _creds()
    rt = str((args or {}).get("refresh_token") or c.get("refresh_token") or "").strip()
    if not rt:
        return "ERROR: Thiếu refresh_token Shopee."
    body = {
        "refresh_token": rt,
        "partner_id": int(c["partner_id"]) if c["partner_id"].isdigit() else c["partner_id"],
        "shop_id": int(c["shop_id"]) if c["shop_id"].isdigit() else c["shop_id"],
    }
    data, err = await _call("POST", "/api/v2/auth/access_token/get", body=body, shop_level=False)
    if err:
        return err
    return json.dumps({
        "ok": True,
        "expire_in": (data or {}).get("expire_in"),
        "note": "Đã gia hạn token mới. Hãy cập nhật access_token/refresh_token mới vào kết nối Shopee Bán Hàng nếu cần lưu lâu dài.",
        "access_token_preview": str((data or {}).get("access_token") or "")[:10] + "...",
    }, ensure_ascii=False, indent=2)


def register(ctx):
    ctx.register_tool(
        name="shopee_shop_info", min_mode="readonly", check_fn=_check, handler=_shop_info,
        description="Xem thông tin gian hàng Shopee đang kết nối (tên shop, khu vực, trạng thái).",
        schema={"type": "object", "properties": {}},
    )
    ctx.register_tool(
        name="shopee_list_products", min_mode="readonly", check_fn=_check, handler=_list_products,
        description="Liệt kê sản phẩm trên Shopee kèm giá bán, tồn kho và trạng thái.",
        schema={"type": "object", "properties": {
            "status": {"type": "string", "enum": ["NORMAL", "UNLIST", "BANNED", "DELETED"], "description": "Trạng thái sản phẩm (mặc định NORMAL)"},
            "limit": {"type": "integer", "description": "Số sản phẩm tối đa (1-50, mặc định 20)"},
            "offset": {"type": "integer", "description": "Vị trí bắt đầu phân trang (mặc định 0)"},
        }},
    )
    ctx.register_tool(
        name="shopee_upload_image", min_mode="full", check_fn=_check, handler=_upload_image,
        description="Tải ảnh sản phẩm lên Shopee Media Space để lấy image_id dùng khi đăng sản phẩm.",
        schema={"type": "object", "properties": {
            "image_path": {"type": "string", "description": "Đường dẫn file ảnh trong vault hoặc máy"},
        }, "required": ["image_path"]},
    )
    ctx.register_tool(
        name="shopee_create_product", min_mode="full", check_fn=_check, handler=_create_product,
        description=(
            "ĐĂNG sản phẩm mới lên gian hàng Shopee - hành động THẬT. "
            "Mặc định item_status='UNLIST' (ẩn/nháp) cho an toàn; truyền 'NORMAL' để mở bán ngay."
        ),
        schema={"type": "object", "properties": {
            "item_name": {"type": "string", "description": "Tên sản phẩm"},
            "description": {"type": "string", "description": "Mô tả chi tiết sản phẩm"},
            "category_id": {"type": "integer", "description": "Mã danh mục Shopee (category_id)"},
            "original_price": {"type": "number", "description": "Giá bán gốc (VNĐ)"},
            "normal_stock": {"type": "integer", "description": "Số lượng tồn kho ban đầu"},
            "weight": {"type": "number", "description": "Khối lượng đóng gói (kg, mặc định 0.5)"},
            "image_id_list": {"type": "array", "items": {"type": "string"}, "description": "Danh sách image_id từ shopee_upload_image"},
            "item_status": {"type": "string", "enum": ["UNLIST", "NORMAL"], "description": "UNLIST (nháp/ẩn, mặc định) hoặc NORMAL (mở bán)"},
            "item_sku": {"type": "string", "description": "Mã SKU sản phẩm (tuỳ chọn)"},
            "logistic_info": {"type": "array", "description": "Cấu hình vận chuyển Shopee (tuỳ chọn)"},
            "brand": {"type": "object", "description": "Thông tin thương hiệu {brand_id, original_brand_name}"},
        }, "required": ["item_name", "description", "category_id", "original_price", "image_id_list"]},
    )
    ctx.register_tool(
        name="shopee_update_product", min_mode="full", check_fn=_check, handler=_update_product,
        description="Cập nhật giá bán, tồn kho, tên, mô tả hoặc trạng thái (NORMAL/UNLIST) của một sản phẩm Shopee.",
        schema={"type": "object", "properties": {
            "item_id": {"type": "integer", "description": "ID sản phẩm Shopee"},
            "model_id": {"type": "integer", "description": "ID phân loại (0 nếu không có phân loại)"},
            "original_price": {"type": "number", "description": "Giá mới"},
            "normal_stock": {"type": "integer", "description": "Tồn kho mới"},
            "item_name": {"type": "string", "description": "Tên sản phẩm mới"},
            "description": {"type": "string", "description": "Mô tả mới"},
            "item_status": {"type": "string", "enum": ["NORMAL", "UNLIST"], "description": "Trạng thái hiển thị"},
        }, "required": ["item_id"]},
    )
    ctx.register_tool(
        name="shopee_list_orders", min_mode="readonly", check_fn=_check, handler=_list_orders,
        description="Xem danh sách đơn hàng Shopee trong tối đa 15 ngày gần nhất kèm chi tiết sản phẩm & trạng thái.",
        schema={"type": "object", "properties": {
            "order_status": {"type": "string", "description": "Lọc trạng thái (vd: READY_TO_SHIP, PROCESSED, SHIPPED, COMPLETED, CANCELLED)"},
            "days": {"type": "integer", "description": "Số ngày gần nhất (1-15, mặc định 7)"},
            "limit": {"type": "integer", "description": "Số đơn tối đa (1-50, mặc định 20)"},
        }},
    )
    ctx.register_tool(
        name="shopee_ship_order", min_mode="full", check_fn=_check, handler=_ship_order,
        description="Xác nhận chuẩn bị/giao hàng cho một đơn Shopee (v2/logistics/ship_order).",
        schema={"type": "object", "properties": {
            "order_sn": {"type": "string", "description": "Mã đơn hàng Shopee (order_sn)"},
            "pickup": {"type": "object", "description": "Thông tin lấy hàng tại kho (tuỳ chọn)"},
            "dropoff": {"type": "object", "description": "Thông tin gửi tại bưu cục (tuỳ chọn)"},
        }, "required": ["order_sn"]},
    )
    ctx.register_tool(
        name="shopee_refresh_token", min_mode="full", check_fn=_check, handler=_refresh_token,
        description="Gia hạn access_token Shopee Open Platform bằng refresh_token.",
        schema={"type": "object", "properties": {
            "refresh_token": {"type": "string", "description": "Refresh token (bỏ trống sẽ lấy từ cấu hình kết nối)"},
        }},
    )
