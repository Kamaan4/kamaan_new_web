"""Capture primary monitor as JPEG bytes (optional deps: mss, Pillow)."""

from __future__ import annotations

import io
import logging

log = logging.getLogger(__name__)

_MAX_WIDTH = 1280
_JPEG_QUALITY = 68


def capture_primary_jpeg() -> tuple[bytes, int, int]:
    try:
        import mss  # type: ignore
        from PIL import Image
    except ImportError as e:
        raise RuntimeError("Install mss and Pillow for screenshots: pip install mss Pillow") from e

    with mss.mss() as sct:
        mon = sct.monitors[1] if len(sct.monitors) > 1 else sct.monitors[0]
        raw = sct.grab(mon)
        img = Image.frombytes("RGB", raw.size, raw.bgra, "raw", "BGRX")
        w, h = img.size
        if w > _MAX_WIDTH:
            nh = int(h * (_MAX_WIDTH / w))
            img = img.resize((_MAX_WIDTH, nh), Image.Resampling.LANCZOS)
            w, h = img.size
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=_JPEG_QUALITY, optimize=True)
        return buf.getvalue(), w, h
