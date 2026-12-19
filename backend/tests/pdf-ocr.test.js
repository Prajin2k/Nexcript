import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { extractPDFText } from "../services/pdfService.js";
import { extractImageText } from "../services/ocrService.js";

const buildTextPdf = (pagesText) => {
  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
  ];
  const kidsRefs = [];
  let objId = 3;
  const pageObjs = [];
  const fontObjId = 3 + pagesText.length * 2;

  for (const text of pagesText) {
    const pageId = objId++;
    const contentId = objId++;
    kidsRefs.push(`${pageId} 0 R`);
    const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
    pageObjs.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontObjId} 0 R >> >> >>\nendobj\n`
    );
    pageObjs.push(
      `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  objs.push(`2 0 obj\n<< /Type /Pages /Kids [${kidsRefs.join(" ")}] /Count ${pagesText.length} >>\nendobj\n`);
  objs.push(...pageObjs);
  objs.push(`${fontObjId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const o of objs) {
    offsets.push(pdf.length);
    pdf += o;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
};

describe("PDF.js 6.x extraction & edge cases", () => {
  it("extracts text from single-page and multi-page PDFs", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pdf6-"));
    const singlePath = path.join(tmpDir, "single.pdf");
    const multiPath = path.join(tmpDir, "multi.pdf");

    try {
      fs.writeFileSync(singlePath, buildTextPdf(["Nexcript PDF extraction check"]));
      fs.writeFileSync(
        multiPath,
        buildTextPdf(["Page one content", "Page two content"])
      );

      const metadata = {};
      const t1 = await extractPDFText(singlePath,metadata);
      assert.equal(metadata.coverage,100);
      assert.equal(metadata.processedPages,1);
      assert.match(t1, /Nexcript PDF extraction check/);

      const t2 = await extractPDFText(multiPath);
      assert.match(t2, /Page one content/);
      assert.match(t2, /Page two content/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("handles scanned/empty-text PDFs gracefully and rejects 0-byte or corrupted PDFs with 400", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pdf6-err-"));
    const emptyPath = path.join(tmpDir, "empty.pdf");
    const corruptPath = path.join(tmpDir, "corrupt.pdf");
    const blankPagePath = path.join(tmpDir, "scanned.pdf");

    try {
      fs.writeFileSync(emptyPath, Buffer.alloc(0));
      fs.writeFileSync(corruptPath, Buffer.from("%PDF-1.4\ncorrupted-bytes"));
      fs.writeFileSync(blankPagePath, buildTextPdf([""]));

      await assert.rejects(() => extractPDFText(emptyPath), (err) => err.statusCode === 400);
      await assert.rejects(() => extractPDFText(corruptPath), (err) => err.statusCode === 400);

      const scanned = await extractPDFText(blankPagePath);
      assert.equal(scanned, "");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("Tesseract OCR error resilience", () => {
  it("rejects corrupted JPEG safely with 400 without crashing the Node process", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ocr-err-"));
    const badJpeg = path.join(tmpDir, "corrupt.jpg");
    try {
      // Same bad-Huffman-code JPEG that previously crashed createWorker
      fs.writeFileSync(
        badJpeg,
        Buffer.from([
          0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46,0x00,0x01,0x01,0x01,0x00,0x48,0x00,0x48,0x00,0x00,
          0xff,0xdb,0x00,0x43,0x00,0x03,0x02,0x02,0x03,0x02,0x02,0x03,0x03,0x03,0x03,0x04,0x03,0x03,0x04,0x05,
          0x08,0x05,0x05,0x04,0x04,0x05,0x0a,0x07,0x07,0x06,0x08,0x0c,0x0a,0x0c,0x0c,0x0b,0x0a,0x0b,0x0b,0x0d,
          0x0e,0x12,0x10,0x0d,0x0e,0x11,0x0e,0x0b,0x0b,0x10,0x16,0x10,0x11,0x13,0x14,0x15,0x15,0x15,0x0c,0x0f,
          0x17,0x18,0x16,0x14,0x18,0x12,0x14,0x15,0x14,0xff,0xc0,0x00,0x0b,0x08,0x00,0x01,0x00,0x01,0x01,0x01,
          0x11,0x00,0xff,0xc4,0x00,0x14,0x00,0x01,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,
          0x00,0x00,0x00,0x09,0xff,0xc4,0x00,0x14,0x10,0x01,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,
          0x00,0x00,0x00,0x00,0x00,0x00,0xff,0xda,0x00,0x08,0x01,0x01,0x00,0x00,0x3f,0x00,0xd2,0xcf,0x20,0xff,0xd9
        ])
      );
      await assert.rejects(() => extractImageText(badJpeg), (err) => err.statusCode === 400);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
