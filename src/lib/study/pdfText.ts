/** Reads the text of a PDF in the browser. */
export async function readPdf(file: File): Promise<{ text: string; pages: number }> {
  const pdfjs = await import("pdfjs-dist");
  // Bundled with the app, so it always matches the installed pdfjs-dist version.
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const content = await (await pdf.getPage(i)).getTextContent();
      pages.push(content.items.map(item => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "")).join(""));
    }
    // Postgres text columns can't hold NUL characters.
    return { text: pages.join("\n").replace(/\u0000/g, "").trim(), pages: pdf.numPages };
  } finally {
    await task.destroy();
  }
}
