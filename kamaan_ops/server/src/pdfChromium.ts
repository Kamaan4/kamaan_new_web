import fs from "fs";
import path from "path";
import chromium from "@sparticuz/chromium";
import puppeteer, { type Browser } from "puppeteer-core";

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
  const linuxChrome = "/usr/bin/google-chrome-stable";
  if (process.platform === "linux" && fs.existsSync(linuxChrome)) return linuxChrome;
  const linuxChromium = "/usr/bin/chromium";
  if (process.platform === "linux" && fs.existsSync(linuxChromium)) return linuxChromium;
  return null;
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
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
      defaultViewport: viewport,
    };
  }

  const local = findLocalChrome();
  if (local) {
    return {
      executablePath: local,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
      defaultViewport: viewport,
    };
  }

  const execPath = await chromium.executablePath();
  return {
    executablePath: execPath,
    args: [...chromium.args, "--no-sandbox", "--disable-setuid-sandbox"],
    defaultViewport: viewport,
  };
}

let browserPromise: Promise<Browser> | null = null;
let idleCloseTimer: NodeJS.Timeout | null = null;

/** Close Chromium after this long with no PDF requests, so its ~150-300MB isn't held
 *  permanently on a memory-constrained instance (Render starter = 512MB total). */
const IDLE_CLOSE_MS = 2 * 60 * 1000;

async function launchBrowser(): Promise<Browser> {
  const launchOpts = await getPuppeteerLaunchOptions();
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
  // Don't let this timer keep the process alive on its own.
  idleCloseTimer.unref?.();
}

/**
 * A Chromium instance shared across PDF requests within a short burst window
 * (invoices/quotes/client reports) — launching a fresh browser per request was the
 * cause of the original Render OOM restarts, since each cold launch spikes memory well
 * beyond the instance limit. But holding it open forever trades that spike for a permanent
 * baseline increase, which is its own problem on a 512MB instance — so it auto-closes after
 * IDLE_CLOSE_MS with no activity and relaunches on the next request. Callers should
 * open/close a page per request but never close the browser itself.
 */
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
