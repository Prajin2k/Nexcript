import { bounded, setting } from "../utils/concurrency.js";
import fs from "fs";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

const MAX_PDF_PAGES = 150;

export const extractPDFText = (filePath, metadata = {}, parent, visit) =>
  bounded(
    async (signal) => {
      let task;
      const stop = () => task?.destroy().catch(() => {});
      signal.addEventListener("abort", stop);
      let pdf;
      try {
        const buffer = fs.readFileSync(filePath);
        if (!buffer || buffer.length === 0) {
          const err = new Error("Uploaded PDF file is empty.");
          err.statusCode = 400;
          throw err;
        }

        const data = new Uint8Array(buffer);
        task = pdfjsLib.getDocument({
          data,
          useSystemFonts: true,
          isEvalSupported: false,
          verbosity: 0,
        });
        pdf = await task.promise;
        let processedPages = 0,
          failedPages = 0;

        const totalPages = Math.min(pdf.numPages, MAX_PDF_PAGES);
        let text = "";

        for (let i = 1; i <= totalPages; i++) {
          signal.throwIfAborted();
          let page,
            value = "",
            failed = false;
          try {
            page = await pdf.getPage(i);
            const content = await page.getTextContent();
            const strings = content.items.map((item) => item.str || "");
            value = strings.join(" ");
            if (!visit) text += value + "\n";
            if (strings.join("").trim()) processedPages++;
          } catch {
            failedPages++;
            failed = true;
          } finally {
            try {
              if (visit) {
                try{await visit(page,value,i,pdf.numPages,failed);}
                catch(error){if(!error.statusCode)error.statusCode=503;throw error;}
              }
            } finally {
              page?.cleanup?.();
            }
          }
        }

        signal.throwIfAborted();
        const truncated = totalPages < pdf.numPages;
        const skippedPages = pdf.numPages - processedPages - failedPages;
        Object.assign(metadata, {
          totalPages: pdf.numPages,
          processedPages,
          failedPages,
          skippedPages,
          truncated,
          coverage: Math.floor((100 * processedPages) / pdf.numPages),
          warnings: [
            ...(truncated
              ? ["Only the first 150 PDF pages were inspected."]
              : []),
            ...(failedPages || processedPages < totalPages
              ? ["Some pages failed or had no selectable text."]
              : []),
          ],
        });
        return text.trim();
      } catch (error) {
        if (error.statusCode) throw error;
        const err = new Error(
          "Could not read PDF file. It may be corrupted, encrypted, or malformed.",
        );
        err.statusCode = 400;
        throw err;
      } finally {
        signal.removeEventListener("abort", stop);
        if (!signal.aborted) await stop();
      }
    },
    visit ? setting("JOB_MS", 240000, 900000) : setting("PDF_MS", 45000),
    parent,
  );
