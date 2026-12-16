import fs from "fs";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

const MAX_PDF_PAGES = 150;

export const extractPDFText = async (filePath) => {
  let pdf;
  try {
    const buffer = fs.readFileSync(filePath);
    if (!buffer || buffer.length === 0) {
      const err = new Error("Uploaded PDF file is empty.");
      err.statusCode = 400;
      throw err;
    }

    const data = new Uint8Array(buffer);
    pdf = await pdfjsLib.getDocument({
      data,
      useSystemFonts: true,
      isEvalSupported: false,
      verbosity: 0,
    }).promise;

    const totalPages = Math.min(pdf.numPages, MAX_PDF_PAGES);
    let text = "";

    for (let i = 1; i <= totalPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items.map((item) => item.str || "");
      text += strings.join(" ") + "\n";
      page.cleanup?.();
    }

    return text.trim();
  } catch (error) {
    if (error.statusCode) throw error;
    const err = new Error(
      "Could not read PDF file. It may be corrupted, encrypted, or malformed."
    );
    err.statusCode = 400;
    throw err;
  } finally {
    if (pdf && typeof pdf.destroy === "function") {
      await pdf.destroy().catch(() => {});
    }
  }
};
