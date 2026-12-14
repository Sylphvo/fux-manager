"""Plugin bundled: đăng (upload) và quản lý video YouTube qua YouTube Data API v3.

Hỗ trợ:
  - yt_channel_info  (readonly): xem thông tin kênh đang kết nối
  - yt_list_videos   (readonly): liệt kê video gần đây trên kênh
  - yt_upload_video  (full):     tải video lên YouTube (resumable upload, mặc định private)
  - yt_update_video  (full):     cập nhật tiêu đề, mô tả, tags, chế độ hiển thị
  - yt_set_thumbnail (full):     đặt ảnh thu nhỏ (thumbnail) cho video
  - yt_delete_video  (full):     xoá vĩnh viễn một video

Xác thực bằng OAuth2 (client_id, client_secret, refresh_token) lưu mã hoá trong kết nối
"youtube-upload" (hoặc biến môi trường YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN).
"""
from __future__ import annotations

import json
import mimetypes
import os
import time
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

CONNECTOR_ID = "youtube-upload"
YT_API = "https://www.googleapis.com/youtube/v3"
YT_UPLOAD_API = "https://www.googleapis.com/upload/youtube/v3"
TOKEN_URL = "https://oauth2.googleapis.com/token"

_TOKEN_CACHE: Dict[str, Tuple[str, float]] = {}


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
        "client_id": str(sec.get("client_id") or os.getenv("YT_CLIENT_ID", "")).strip(),
        "client_secret": str(sec.get("client_secret") or os.getenv("YT_CLIENT_SECRET", "")).strip(),
        "refresh_token": str(sec.get("refresh_token") or os.getenv("YT_REFRESH_TOKEN", "")).strip(),
        "access_token": str(sec.get("access_token") or os.getenv("YT_ACCESS_TOKEN", "")).strip(),
    }


def _check() -> Optional[str]:
    c = _creds()
    if c["access_token"] or (c["client_id"] and c["client_secret"] and c["refresh_token"]):
        return None
    return (
        "Chưa kết nối YouTube Đăng Video. Vào trang Kết nối, chọn 'YouTube Đăng Video (Data API v3)', "
        "điền Client ID, Client Secret và Refresh Token (Google OAuth2 scope youtube.upload + youtube) rồi lưu."
    )


async def _get_access_token() -> Tuple[Optional[str], Optional[str]]:
    c = _creds()
    if c["client_id"] and c["client_secret"] and c["refresh_token"]:
        cache_key = f"{c['client_id']}:{c['refresh_token'][:12]}"
        cached = _TOKEN_CACHE.get(cache_key)
        if cached and cached[1] > time.time() + 60:
            return cached[0], None
        import httpx
        try:
            async with httpx.AsyncClient(timeout=20) as client:
                r = await client.post(
                    TOKEN_URL,
                    data={
                        "client_id": c["client_id"],
                        "client_secret": c["client_secret"],
                        "refresh_token": c["refresh_token"],
                        "grant_type": "refresh_token",
                    },
                )
            data = r.json() if r.content else {}
            if r.status_code != 200 or not data.get("access_token"):
                err = data.get("error_description") or data.get("error") or f"HTTP {r.status_code}"
                return None, f"ERROR: Không lấy được YouTube access_token: {err}"
            tok = str(data["access_token"])
            exp = time.time() + int(data.get("expires_in") or 3500)
            _TOKEN_CACHE[cache_key] = (tok, exp)
            return tok, None
        except Exception as e:
            return None, f"ERROR: Lỗi kết nối Google OAuth2: {type(e).__name__}: {e}"
    if c["access_token"]:
        return c["access_token"], None
    return None, "ERROR: " + (_check() or "chưa cấu hình YouTube OAuth2")


def _resolve_file(path_str: str, ctx: Any = None) -> Tuple[Optional[Path], Optional[str]]:
    raw = str(path_str or "").strip()
    if not raw:
        return None, "ERROR: Thiếu đường dẫn file."
    p = Path(raw)
    candidates = []
    if p.is_absolute():
        candidates.append(p)
    else:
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


def _fmt_err(r) -> str:
    try:
        j = r.json()
        e = j.get("error")
        if isinstance(e, dict):
            return f"ERROR: YouTube API ({r.status_code}): {e.get('message') or json.dumps(e, ensure_ascii=False)}"
        if e:
            return f"ERROR: YouTube API ({r.status_code}): {e}"
    except Exception:
        pass
    return f"ERROR: YouTube API ({r.status_code}): {r.text[:300]}"


async def _channel_info(args, ctx):
    tok, err = await _get_access_token()
    if err:
        return err
    import httpx
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            r = await client.get(
                f"{YT_API}/channels",
                params={"part": "snippet,statistics,contentDetails", "mine": "true"},
                headers={"Authorization": f"Bearer {tok}"},
            )
        if r.status_code != 200:
            return _fmt_err(r)
        items = (r.json() or {}).get("items") or []
        if not items:
            return "ERROR: Không tìm thấy kênh YouTube nào gắn với tài khoản này."
        out = []
        for ch in items:
            sn = ch.get("snippet") or {}
            st = ch.get("statistics") or {}
            out.append({
                "channel_id": ch.get("id"),
                "title": sn.get("title"),
                "custom_url": sn.get("customUrl"),
                "subscribers": st.get("subscriberCount"),
                "video_count": st.get("videoCount"),
                "view_count": st.get("viewCount"),
                "uploads_playlist": ((ch.get("contentDetails") or {}).get("relatedPlaylists") or {}).get("uploads"),
            })
        return json.dumps(out, ensure_ascii=False, indent=2)
    except Exception as e:
        return f"ERROR: {type(e).__name__}: {e}"


async def _list_videos(args, ctx):
    tok, err = await _get_access_token()
    if err:
        return err
    args = args or {}
    try:
        limit = max(1, min(50, int(args.get("limit") or 10)))
    except (TypeError, ValueError):
        limit = 10
    import httpx
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            ch_r = await client.get(
                f"{YT_API}/channels",
                params={"part": "contentDetails", "mine": "true"},
                headers={"Authorization": f"Bearer {tok}"},
            )
            if ch_r.status_code != 200:
                return _fmt_err(ch_r)
            ch_items = (ch_r.json() or {}).get("items") or []
            if not ch_items:
                return "[]"
            uploads_id = ((ch_items[0].get("contentDetails") or {}).get("relatedPlaylists") or {}).get("uploads")
            if not uploads_id:
                return "[]"
            pl_r = await client.get(
                f"{YT_API}/playlistItems",
                params={"part": "snippet,status", "playlistId": uploads_id, "maxResults": limit},
                headers={"Authorization": f"Bearer {tok}"},
            )
            if pl_r.status_code != 200:
                return _fmt_err(pl_r)
            vids = []
            for it in (pl_r.json() or {}).get("items") or []:
                sn = it.get("snippet") or {}
                vid_id = (sn.get("resourceId") or {}).get("videoId")
                vids.append({
                    "video_id": vid_id,
                    "title": sn.get("title"),
                    "published_at": sn.get("publishedAt"),
                    "privacy": (it.get("status") or {}).get("privacyStatus"),
                    "url": f"https://www.youtube.com/watch?v={vid_id}" if vid_id else "",
                })
        return json.dumps(vids, ensure_ascii=False, indent=2)
    except Exception as e:
        return f"ERROR: {type(e).__name__}: {e}"


async def _upload_video(args, ctx):
    tok, err = await _get_access_token()
    if err:
        return err
    args = args or {}
    file_path, ferr = _resolve_file(args.get("file_path") or args.get("video"), ctx)
    if ferr:
        return ferr
    title = str(args.get("title") or file_path.stem).strip()[:100]
    description = str(args.get("description") or "").strip()[:5000]
    raw_tags = args.get("tags") or []
    if isinstance(raw_tags, str):
        tags = [t.strip() for t in raw_tags.split(",") if t.strip()]
    else:
        tags = [str(t).strip() for t in raw_tags if str(t).strip()]
    category_id = str(args.get("category_id") or "22").strip()
    privacy = str(args.get("privacy") or "private").strip().lower()
    if privacy not in ("private", "unlisted", "public"):
        privacy = "private"
    made_for_kids = bool(args.get("made_for_kids", False))

    mime, _ = mimetypes.guess_type(str(file_path))
    mime = mime or "video/mp4"
    file_size = file_path.stat().st_size

    metadata = {
        "snippet": {
            "title": title,
            "description": description,
            "categoryId": category_id,
        },
        "status": {
            "privacyStatus": privacy,
            "selfDeclaredMadeForKids": made_for_kids,
        },
    }
    if tags:
        metadata["snippet"]["tags"] = tags

    import httpx
    try:
        async with httpx.AsyncClient(timeout=600) as client:
            init_r = await client.post(
                f"{YT_UPLOAD_API}/videos",
                params={"uploadType": "resumable", "part": "snippet,status"},
                headers={
                    "Authorization": f"Bearer {tok}",
                    "Content-Type": "application/json; charset=UTF-8",
                    "X-Upload-Content-Length": str(file_size),
                    "X-Upload-Content-Type": mime,
                },
                json=metadata,
            )
            if init_r.status_code not in (200, 201):
                return _fmt_err(init_r)
            upload_url = init_r.headers.get("Location")
            if not upload_url:
                return "ERROR: YouTube không trả về upload session URL (Location header)."

            data = file_path.read_bytes()
            up_r = await client.put(
                upload_url,
                headers={
                    "Authorization": f"Bearer {tok}",
                    "Content-Type": mime,
                    "Content-Length": str(len(data)),
                },
                content=data,
            )
            if up_r.status_code not in (200, 201):
                return _fmt_err(up_r)
            res = up_r.json() or {}
            vid_id = res.get("id", "")
            result = {
                "ok": True,
                "video_id": vid_id,
                "title": (res.get("snippet") or {}).get("title", title),
                "privacy": (res.get("status") or {}).get("privacyStatus", privacy),
                "url": f"https://www.youtube.com/watch?v={vid_id}" if vid_id else "",
            }
            if args.get("thumbnail") and vid_id:
                th_res = await _set_thumbnail({"video_id": vid_id, "image_path": args.get("thumbnail")}, ctx)
                result["thumbnail_result"] = th_res
            return json.dumps(result, ensure_ascii=False, indent=2)
    except Exception as e:
        return f"ERROR: Upload YouTube thất bại: {type(e).__name__}: {e}"


async def _update_video(args, ctx):
    tok, err = await _get_access_token()
    if err:
        return err
    args = args or {}
    vid_id = str(args.get("video_id") or "").strip()
    if not vid_id:
        return "ERROR: Thiếu video_id."
    import httpx
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            cur_r = await client.get(
                f"{YT_API}/videos",
                params={"part": "snippet,status", "id": vid_id},
                headers={"Authorization": f"Bearer {tok}"},
            )
            if cur_r.status_code != 200:
                return _fmt_err(cur_r)
            items = (cur_r.json() or {}).get("items") or []
            if not items:
                return f"ERROR: Không tìm thấy video '{vid_id}'."
            sn = items[0].get("snippet") or {}
            st = items[0].get("status") or {}
            if args.get("title"):
                sn["title"] = str(args["title"]).strip()[:100]
            if args.get("description") is not None:
                sn["description"] = str(args["description"]).strip()[:5000]
            if args.get("category_id"):
                sn["categoryId"] = str(args["category_id"]).strip()
            if args.get("tags") is not None:
                rt = args["tags"]
                sn["tags"] = [t.strip() for t in rt.split(",") if t.strip()] if isinstance(rt, str) else [str(t).strip() for t in rt if str(t).strip()]
            if args.get("privacy") in ("private", "unlisted", "public"):
                st["privacyStatus"] = args["privacy"]
            upd_r = await client.put(
                f"{YT_API}/videos",
                params={"part": "snippet,status"},
                headers={"Authorization": f"Bearer {tok}"},
                json={"id": vid_id, "snippet": sn, "status": {"privacyStatus": st.get("privacyStatus", "private")}},
            )
            if upd_r.status_code != 200:
                return _fmt_err(upd_r)
            res = upd_r.json() or {}
            return json.dumps({
                "ok": True,
                "video_id": vid_id,
                "title": (res.get("snippet") or {}).get("title"),
                "privacy": (res.get("status") or {}).get("privacyStatus"),
                "url": f"https://www.youtube.com/watch?v={vid_id}",
            }, ensure_ascii=False, indent=2)
    except Exception as e:
        return f"ERROR: {type(e).__name__}: {e}"


async def _set_thumbnail(args, ctx):
    tok, err = await _get_access_token()
    if err:
        return err
    args = args or {}
    vid_id = str(args.get("video_id") or "").strip()
    if not vid_id:
        return "ERROR: Thiếu video_id."
    img_path, ferr = _resolve_file(args.get("image_path") or args.get("thumbnail"), ctx)
    if ferr:
        return ferr
    mime, _ = mimetypes.guess_type(str(img_path))
    mime = mime or "image/jpeg"
    import httpx
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                f"{YT_UPLOAD_API}/thumbnails/set",
                params={"videoId": vid_id, "uploadType": "media"},
                headers={"Authorization": f"Bearer {tok}", "Content-Type": mime},
                content=img_path.read_bytes(),
            )
        if r.status_code not in (200, 201):
            return _fmt_err(r)
        return json.dumps({"ok": True, "video_id": vid_id, "thumbnail": str(img_path.name)}, ensure_ascii=False)
    except Exception as e:
        return f"ERROR: {type(e).__name__}: {e}"


async def _delete_video(args, ctx):
    tok, err = await _get_access_token()
    if err:
        return err
    vid_id = str((args or {}).get("video_id") or "").strip()
    if not vid_id:
        return "ERROR: Thiếu video_id."
    import httpx
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            r = await client.delete(
                f"{YT_API}/videos",
                params={"id": vid_id},
                headers={"Authorization": f"Bearer {tok}"},
            )
        if r.status_code not in (200, 204):
            return _fmt_err(r)
        return json.dumps({"ok": True, "deleted_video_id": vid_id}, ensure_ascii=False)
    except Exception as e:
        return f"ERROR: {type(e).__name__}: {e}"


def register(ctx):
    ctx.register_tool(
        name="yt_channel_info", min_mode="readonly", check_fn=_check, handler=_channel_info,
        description="Xem thông tin kênh YouTube đang kết nối (tên kênh, số đăng ký, số video, lượt xem).",
        schema={"type": "object", "properties": {}},
    )
    ctx.register_tool(
        name="yt_list_videos", min_mode="readonly", check_fn=_check, handler=_list_videos,
        description="Liệt kê các video gần đây trên kênh YouTube của bạn (video_id, tiêu đề, ngày đăng, chế độ hiển thị, link).",
        schema={"type": "object", "properties": {
            "limit": {"type": "integer", "description": "Số video tối đa (1-50, mặc định 10)"},
        }},
    )
    ctx.register_tool(
        name="yt_upload_video", min_mode="full", check_fn=_check, handler=_upload_video,
        description=(
            "ĐĂNG (upload) video lên YouTube qua YouTube Data API v3 - hành động THẬT. "
            "file_path = đường dẫn file video (.mp4/.mov...) trong vault hoặc máy. "
            "Mặc định privacy='private' để an toàn; truyền 'public' hoặc 'unlisted' nếu muốn công khai ngay."
        ),
        schema={"type": "object", "properties": {
            "file_path": {"type": "string", "description": "Đường dẫn file video cần upload"},
            "title": {"type": "string", "description": "Tiêu đề video (tối đa 100 ký tự)"},
            "description": {"type": "string", "description": "Mô tả video"},
            "tags": {"type": "array", "items": {"type": "string"}, "description": "Danh sách thẻ tag"},
            "category_id": {"type": "string", "description": "Mã danh mục YouTube (mặc định '22' - People & Blogs)"},
            "privacy": {"type": "string", "enum": ["private", "unlisted", "public"], "description": "Chế độ hiển thị (mặc định private)"},
            "made_for_kids": {"type": "boolean", "description": "Nội dung dành cho trẻ em hay không (mặc định false)"},
            "thumbnail": {"type": "string", "description": "Đường dẫn ảnh thumbnail tuỳ chọn (JPG/PNG)"},
        }, "required": ["file_path", "title"]},
    )
    ctx.register_tool(
        name="yt_update_video", min_mode="full", check_fn=_check, handler=_update_video,
        description="Cập nhật tiêu đề, mô tả, tags hoặc chế độ hiển thị (private/unlisted/public) của một video YouTube đã đăng.",
        schema={"type": "object", "properties": {
            "video_id": {"type": "string", "description": "ID video YouTube"},
            "title": {"type": "string", "description": "Tiêu đề mới"},
            "description": {"type": "string", "description": "Mô tả mới"},
            "tags": {"type": "array", "items": {"type": "string"}, "description": "Danh sách tag mới"},
            "category_id": {"type": "string", "description": "Mã danh mục mới"},
            "privacy": {"type": "string", "enum": ["private", "unlisted", "public"], "description": "Chế độ hiển thị mới"},
        }, "required": ["video_id"]},
    )
    ctx.register_tool(
        name="yt_set_thumbnail", min_mode="full", check_fn=_check, handler=_set_thumbnail,
        description="Đặt ảnh thu nhỏ (thumbnail) tuỳ chỉnh cho một video YouTube.",
        schema={"type": "object", "properties": {
            "video_id": {"type": "string", "description": "ID video YouTube"},
            "image_path": {"type": "string", "description": "Đường dẫn ảnh JPG/PNG"},
        }, "required": ["video_id", "image_path"]},
    )
    ctx.register_tool(
        name="yt_delete_video", min_mode="full", check_fn=_check, handler=_delete_video,
        description="XOÁ VĨNH VIỄN một video trên kênh YouTube - KHÔNG hoàn tác được. Chỉ gọi khi người dùng xác nhận rõ.",
        schema={"type": "object", "properties": {
            "video_id": {"type": "string", "description": "ID video cần xoá"},
        }, "required": ["video_id"]},
    )
