import puppeteer, { type Browser } from "puppeteer-core";

/**
 * PDF della scheda fatto dal server: Chromium apre la pagina di stampa
 * (`/schede/[id]/stampa`) e la salva come PDF. Così il foglio è identico
 * ovunque — web, app, telefono — e l'impaginazione resta una sola.
 *
 * Su Vercel (Linux) usa il Chromium di `@sparticuz/chromium`; in locale il
 * Chrome installato (o `PDF_CHROMIUM_PATH`).
 */

const LOCAL_CHROME_PATHS: Partial<Record<NodeJS.Platform, string>> = {
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  win32: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
};

let browserPromise: Promise<Browser> | null = null;

async function launchBrowser(): Promise<Browser> {
  const localPath = process.env.PDF_CHROMIUM_PATH ?? LOCAL_CHROME_PATHS[process.platform];

  if (process.platform !== "linux" || process.env.PDF_CHROMIUM_PATH) {
    if (!localPath) {
      throw new Error("Chrome non trovato: imposta PDF_CHROMIUM_PATH.");
    }
    return puppeteer.launch({ executablePath: localPath, headless: true });
  }

  const { default: chromium } = await import("@sparticuz/chromium");
  // Niente WebGL: serve solo impaginare, e l'avvio è più rapido.
  chromium.setGraphicsMode = false;
  return puppeteer.launch({
    args: chromium.args,
    executablePath: await chromium.executablePath(),
    headless: "shell"
  });
}

/** Un solo Chromium per istanza: le stampe successive non pagano l'avvio. */
export async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const browser = await browserPromise.catch(() => null);
    if (browser?.connected) {
      return browser;
    }
  }
  browserPromise = launchBrowser();
  return browserPromise;
}

export type SchedaPdf = { pdf: Uint8Array; title: string };

export async function renderSchedaPdf(input: {
  /** Indirizzo completo della pagina di stampa, token incluso. */
  url: string;
}): Promise<SchedaPdf> {
  const browser = await getBrowser();
  const page = await browser.newPage();

  try {
    // Le anteprime Vercel sono protette: il server si presenta con il segreto
    // di bypass, ma solo verso il proprio indirizzo (mai verso lo storage foto).
    const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    if (bypass) {
      const origin = new URL(input.url).origin;
      await page.setRequestInterception(true);
      page.on("request", (request) => {
        const sameOrigin = request.url().startsWith(origin);
        void request.continue(
          sameOrigin
            ? { headers: { ...request.headers(), "x-vercel-protection-bypass": bypass } }
            : {}
        );
      });
    }

    const response = await page.goto(input.url, { waitUntil: "networkidle0", timeout: 45_000 });
    if (!response || !response.ok()) {
      throw new Error(`Pagina di stampa non disponibile (${response?.status() ?? "nessuna risposta"}).`);
    }

    // Tutte le foto al loro posto (quelle fallite ripiegano sull'originale).
    await page.waitForFunction(
      () =>
        Array.from(document.querySelectorAll<HTMLImageElement>(".stampa-sheet img")).every(
          (img) => img.complete && !img.hasAttribute("data-pending")
        ),
      { timeout: 30_000 }
    );
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const title = await page.title();
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    return { pdf, title };
  } finally {
    await page.close().catch(() => undefined);
  }
}
