#!/usr/bin/env bash
# Install system Chromium on Render (Debian/Ubuntu build image) for Puppeteer PDF generation.
# No-op on local Windows/macOS dev — local Chrome or @sparticuz/chromium is used instead.
set -euo pipefail

if ! command -v apt-get >/dev/null 2>&1; then
  echo "[render-install-chromium] apt-get not found — skipping (not a Debian build image)"
  exit 0
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends \
  chromium \
  fonts-liberation \
  fonts-noto-color-emoji \
  ca-certificates

if command -v chromium >/dev/null 2>&1; then
  echo "[render-install-chromium] chromium at $(command -v chromium)"
elif [ -x /usr/bin/chromium ]; then
  echo "[render-install-chromium] chromium at /usr/bin/chromium"
else
  echo "[render-install-chromium] WARNING: chromium package installed but binary not found"
fi
