import { getBrowser } from "@/lib/services/scheda-pdf-service";

/**
 * PDF da un HTML già pronto (nessuna pagina da visitare): Chromium lo impagina
 * e lo restituisce a pezzi, così la risposta parte senza tenere tutto il file
 * in memoria. Usa lo stesso Chromium delle schede.
 *
 * L'HTML è nostro e senza script: JavaScript resta spento.
 */
export async function renderHtmlPdfStream(input: {
  html: string;
  /** Testo a sinistra nel piè di pagina; a destra «Pagina x di y». */
  footerLabel: string;
}): Promise<ReadableStream<Uint8Array>> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  const closePage = () => page.close().catch(() => undefined);

  try {
    await page.setJavaScriptEnabled(false);
    await page.setContent(input.html, { waitUntil: "load", timeout: 30_000 });

    const footerLabel = input.footerLabel
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const source = await page.createPDFStream({
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="width:100%;padding:0 11mm;display:flex;justify-content:space-between;font-family:Helvetica,Arial,sans-serif;font-size:7.5pt;color:#666;">
<span>${footerLabel}</span>
<span>Pagina <span class="pageNumber"></span> di <span class="totalPages"></span></span>
</div>`,
      timeout: 45_000
    });

    const reader = source.getReader();
    return new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            await closePage();
            return;
          }
          controller.enqueue(value);
        } catch (error) {
          controller.error(error);
          await closePage();
        }
      },
      async cancel(reason) {
        await reader.cancel(reason).catch(() => undefined);
        await closePage();
      }
    });
  } catch (error) {
    await closePage();
    throw error;
  }
}
