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

/**
 * One Chromium process shared across all PDF requests (invoices/quotes/client reports).
 * Launching a fresh browser per request was the cause of the Render OOM restarts —
 * each cold launch spikes memory well beyond the instance limit. Callers should open/close
 * a page per request but never close the browser itself.
 */
export async function getSharedBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = launchBrowser();
  }
  try {
    return await browserPromise;
  } catch (err) {
    browserPromise = null;
    throw err;
  }
}
