import fs from "fs";
import path from "path";
import chromium from "@sparticuz/chromium";
import puppeteer, { type Browser } from "puppeteer-core";

const LOW_MEMORY_ARGS = [
  "--no-sandbox",
  "--disable-setuid-sandbox",
  "--disable-dev-shm-usage",
  "--disable-gpu",
  "--disable-software-rasterizer",
  "--no-first-run",
  "--no-zygote",
];

function findLocalChrome(): string | null {
  if (process.platform === "win32") {
    const candidates = [
      path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "Application", "chrome.exe"),
      path.join(process.env.PROGRAMFILES || "C:\\Program Files", "Google", "Chrome", "Application", "chrome.exe"),
      path.join(process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)", "Google", "Chrome", "Application", "chrome.exe"),
      path.join(process.env.PROGRAMFILES || "C:\\Program Files", "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(process.env["PROGRAMFILES(X86)"] || "", "Microsoft", "Edge", "Application", "msedge.exe"),
    ].filter(Boolean) as string[];
    for (const p of candidates) {
      try {
        if (fs.existsSync(p)) return p;
      } catch {
        /* ignore */
      }
    }
  }
  if (process.platform === "darwin") {
    const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
    if (fs.existsSync(mac)) return mac;
  }
  for (const linuxPath of ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome-stable"]) {
    if (process.platform === "linux" && fs.existsSync(linuxPath)) return linuxPath;
  }
  return null;
}

function configureSparticuzChromium(): void {
  const maybeSet = (chromium as unknown as Record<string, unknown>).setGraphicsMode;
  if (typeof maybeSet === "function") {
    (maybeSet as (mode: string) => void)("false");
  }
}

export async function getPuppeteerLaunchOptions(): Promise<{
  executablePath: string;
  args: string[];
  defaultViewport: { width: number; height: number; deviceScaleFactor: number };
}> {
  const viewport = chromium.defaultViewport ?? { width: 1200, height: 1600, deviceScaleFactor: 1 };

  const envPath = process.env.PUPPETEER_EXECUTABLE_PATH || process.env.CHROME_PATH;
  if (envPath && fs.existsSync(envPath)) {
    return {
      executablePath: envPath,
      args: LOW_MEMORY_ARGS,
      defaultViewport: viewport,
    };
  }

  const local = findLocalChrome();
  if (local) {
    return {
      executablePath: local,
      args: LOW_MEMORY_ARGS,
      defaultViewport: viewport,
    };
  }

  configureSparticuzChromium();
  const execPath = await chromium.executablePath();
  return {
    executablePath: execPath,
    args: [...chromium.args, ...LOW_MEMORY_ARGS],
    defaultViewport: viewport,
  };
}

export function describePdfEngineError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/ENOENT|executable|Could not find Chrome|Failed to launch/i.test(msg)) {
    return "PDF engine (Chromium) is not installed on this server. On Render, redeploy after the latest build (installs system Chromium).";
  }
  if (/ENOMEM|out of memory|Target closed/i.test(msg)) {
    return "PDF engine ran out of memory. Try again, or upgrade the hosting plan.";
  }
  return msg || "Unknown PDF error";
}

let browserPromise: Promise<Browser> | null = null;
let idleCloseTimer: NodeJS.Timeout | null = null;

const IDLE_CLOSE_MS = 2 * 60 * 1000;

async function launchBrowser(): Promise<Browser> {
  const launchOpts = await getPuppeteerLaunchOptions();
  console.info(`[pdf] Launching Chromium at ${launchOpts.executablePath}`);
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: launchOpts.executablePath,
    args: launchOpts.args,
    defaultViewport: launchOpts.defaultViewport,
  });
  browser.on("disconnected", () => {
    browserPromise = null;
  });
  return browser;
}

function scheduleIdleClose() {
  if (idleCloseTimer) clearTimeout(idleCloseTimer);
  idleCloseTimer = setTimeout(async () => {
    idleCloseTimer = null;
    const current = browserPromise;
    browserPromise = null;
    if (!current) return;
    try {
      const browser = await current;
      await browser.close();
    } catch {
      /* already gone */
    }
  }, IDLE_CLOSE_MS);
  idleCloseTimer.unref?.();
}

export async function getSharedBrowser(): Promise<Browser> {
  if (idleCloseTimer) {
    clearTimeout(idleCloseTimer);
    idleCloseTimer = null;
  }
  if (!browserPromise) {
    browserPromise = launchBrowser();
  }
  let browser: Browser;
  try {
    browser = await browserPromise;
  } catch (err) {
    browserPromise = null;
    throw err;
  }
  scheduleIdleClose();
  return browser;
}
