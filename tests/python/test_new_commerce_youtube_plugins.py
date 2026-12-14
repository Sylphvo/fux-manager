"""Tests for the 3 newly added bundled plugins:
  - youtube-upload (YouTube Data API v3 upload & channel management)
  - shopee-seller  (Shopee Open Platform API v2 seller & orders)
  - tiktok-shop    (TikTok Shop Open API v2 & Affiliate)
"""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "server"))

import plugins_host


def _load_mod(slug: str):
    p = ROOT / "system" / "plugins" / slug / "plugin.py"
    spec = importlib.util.spec_from_file_location(f"test_{slug.replace('-', '_')}", p)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_catalog_has_all_three_connectors():
    data = json.loads((ROOT / "system" / "mcp-catalog.json").read_text(encoding="utf-8"))
    by_id = {c["id"]: c for c in data["connectors"]}
    for cid in ("youtube-upload", "shopee-seller", "tiktok-shop"):
        assert cid in by_id, f"Missing connector {cid} in mcp-catalog.json"
        c = by_id[cid]
        assert c["transport"] == "plugin"
        assert c["auth"]["fields"], f"Connector {cid} must define auth fields"
        tm = c["tool_meta"]
        assert tm.get("read") and (tm.get("write") or tm.get("danger"))


def test_plugins_host_loads_all_three_bundled_plugins():
    plugins_host.invalidate()
    desc = plugins_host.describe(vault_root=ROOT / "vault")
    by_slug = {p["slug"]: p for p in desc}
    expected = {
        "youtube-upload": {"yt_channel_info", "yt_list_videos", "yt_upload_video", "yt_update_video", "yt_set_thumbnail", "yt_delete_video"},
        "shopee-seller": {"shopee_shop_info", "shopee_list_products", "shopee_upload_image", "shopee_create_product", "shopee_update_product", "shopee_list_orders", "shopee_ship_order", "shopee_refresh_token"},
        "tiktok-shop": {"tiktok_shop_list_shops", "tiktok_shop_list_products", "tiktok_shop_create_product", "tiktok_shop_update_inventory", "tiktok_shop_list_orders", "tiktok_affiliate_search_products", "tiktok_affiliate_generate_link", "tiktok_affiliate_orders"},
    }
    for slug, tools in expected.items():
        assert slug in by_slug, f"Bundled plugin {slug} not discovered"
        p = by_slug[slug]
        assert not p.get("error"), f"Plugin {slug} had load error: {p.get('error')}"
        assert p["loaded"] is True and p["enabled"] is True
        assert set(p["tools"]) == tools


def test_shopee_hmac_signature():
    mod = _load_mod("shopee-seller")
    sig = mod.sign_shopee("2001234", "secret_key", "/api/v2/product/add_item", 1700000000, "tok_abc", "999")
    expected = hmac.new(
        b"secret_key",
        b"2001234/api/v2/product/add_item1700000000tok_abc999",
        hashlib.sha256,
    ).hexdigest()
    assert sig == expected


def test_tiktok_shop_hmac_signature():
    mod = _load_mod("tiktok-shop")
    params = {"timestamp": "1700000000", "app_key": "k123", "shop_cipher": "CIPH", "sign": "ignored", "access_token": "ignored"}
    raw_body = '{"title":"Test"}'
    sig = mod.sign_tiktok_shop("sec_xyz", "/product/202309/products", params, raw_body)
    expected_base = 'sec_xyz/product/202309/productsapp_keyk123shop_cipherCIPHtimestamp1700000000{"title":"Test"}sec_xyz'
    expected = hmac.new(b"sec_xyz", expected_base.encode("utf-8"), hashlib.sha256).hexdigest()
    assert sig == expected


def test_unconfigured_check_messages(monkeypatch):
    for var in (
        "YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN", "YT_ACCESS_TOKEN",
        "SHOPEE_PARTNER_ID", "SHOPEE_PARTNER_KEY", "SHOPEE_SHOP_ID", "SHOPEE_ACCESS_TOKEN",
        "TIKTOK_SHOP_APP_KEY", "TIKTOK_SHOP_APP_SECRET", "TIKTOK_SHOP_ACCESS_TOKEN",
    ):
        monkeypatch.delenv(var, raising=False)

    yt = _load_mod("youtube-upload")
    sh = _load_mod("shopee-seller")
    tt = _load_mod("tiktok-shop")
    monkeypatch.setattr(yt, "_connected_id", lambda: None)
    monkeypatch.setattr(sh, "_connected_id", lambda: None)
    monkeypatch.setattr(tt, "_connected_id", lambda: None)

    assert "YouTube" in (yt._check() or "")
    assert "Shopee" in (sh._check() or "")
    assert "TikTok" in (tt._check() or "")


def test_youtube_upload_missing_file_returns_error(monkeypatch):
    yt = _load_mod("youtube-upload")
    monkeypatch.setenv("YT_ACCESS_TOKEN", "dummy_tok")
    monkeypatch.setattr(yt, "_connected_id", lambda: None)
    res = asyncio.run(yt._upload_video({"file_path": "khong_ton_tai_12345.mp4", "title": "Demo"}, None))
    assert res.startswith("ERROR:")
