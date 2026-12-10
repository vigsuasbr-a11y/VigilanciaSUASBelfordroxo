import PDFDocument from "pdfkit";

export async function renderPdf(draw: (document: PDFKit.PDFDocument) => void) {
  const document = new PDFDocument({ size: "A4", margin: 36 });
  const bytes = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);
  });
  draw(document);
  document.end();
  return new Uint8Array(await bytes);
}

export function privateDownload(body: Uint8Array<ArrayBuffer>, type: string, filename: string) {
  return new Response(body, { headers: {
    "Content-Type": type,
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store",
  } });
}
