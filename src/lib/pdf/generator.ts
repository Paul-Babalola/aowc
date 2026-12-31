import PDFDocument from "pdfkit";

export interface PdfRow {
  [key: string]: string | number | null | undefined;
}

export function buildReportPdf(title: string, rows: PdfRow[]): Buffer {
  const chunks: Buffer[] = [];
  const doc = new PDFDocument({ margin: 40, size: "A4" });

  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  doc.fontSize(18).fillColor("#440066").text(title, { align: "left" });
  doc.moveDown(0.5);
  doc
    .fontSize(10)
    .fillColor("#766D7D")
    .text(
      `Generated: ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`,
    );
  doc.moveDown(1);

  if (rows.length === 0) {
    doc.fontSize(11).fillColor("#211A26").text("No data.");
    doc.end();
    return Buffer.concat(chunks);
  }

  const headers = Object.keys(rows[0]);
  const colWidth = Math.min(120, (doc.page.width - 80) / headers.length);

  doc.fontSize(9).fillColor("#440066");
  let x = 40;
  const headerY = doc.y;
  for (const h of headers) {
    doc.text(h.replace(/_/g, " ").toUpperCase(), x, headerY, { width: colWidth, lineBreak: false });
    x += colWidth;
  }
  doc.moveDown(0.3);
  doc.moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).strokeColor("#E7E2EA").stroke();
  doc.moveDown(0.3);

  for (const row of rows) {
    if (doc.y > doc.page.height - 80) doc.addPage();
    x = 40;
    doc.fontSize(9).fillColor("#211A26");
    const rowY = doc.y;
    for (const h of headers) {
      const val = row[h];
      doc.text(val === null || val === undefined ? "—" : String(val), x, rowY, {
        width: colWidth,
        lineBreak: false,
      });
      x += colWidth;
    }
    doc.moveDown(0.5);
  }

  doc.end();
  return Buffer.concat(chunks);
}
