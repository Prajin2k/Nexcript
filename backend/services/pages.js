import { createCanvas, loadImage } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import {
  getImageDimensions,
  MAX_IMAGE_DIMENSION,
} from "../utils/fileValidation.js";
import { extractImageText } from "./ocrService.js";
import { extractPDFText } from "./pdfService.js";
import { env } from "../config/env.js";

function preview(source) {
  const k = Math.min(1, 220 / Math.max(source.width, source.height));
  const out = createCanvas(
    Math.max(1, Math.round(source.width * k)),
    Math.max(1, Math.round(source.height * k)),
  );
  out.getContext("2d").drawImage(source, 0, 0, out.width, out.height);
  return out.toBuffer("image/jpeg", 72);
}
async function recognize(canvas, path, signal, info) {
  const ctx = canvas.getContext("2d");
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = frame.data;
  for (let i = 0; i < data.length; i += 4) {
    const y =
      (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 - 128) *
        1.2 +
      128;
    data[i] = data[i + 1] = data[i + 2] = y;
  }
  ctx.putImageData(frame, 0, 0);
  await writeFile(path, canvas.toBuffer("image/png"));
  return extractImageText(path, signal, info);
}
export async function pages(path, type, signal, progress) {
  const processing = {
    warnings: [],
    ocr: false,
    ocrPages: 0,
    emptyPages: 0,
    failedPages: 0,
    processedPages: 0,
    totalPages: 1,
    truncated: false,
  };
  const records = [];
  let text = "",
    thumbnail;
  const image = type === "image";
  const finish = async (page, native, number, total, failed = false) => {
    signal.throwIfAborted();
    processing.totalPages = total;
    const info = { number, method: image ? "ocr" : "native" };
    let value = native.trim();
    const sparse = image || value.replace(/\s/g, "").length < 16;
    await progress({
      stage: sparse ? "ocr" : "extracting",
      totalPages: total,
      visited: number - 1,
    });
    if (page && (sparse || number === 1)) {
      try {
        let canvas;
        if (image) canvas = page;
        else {
          const { width, height } = page.getViewport({ scale: 1 });
          const scale = Math.min(
            sparse ? 2 : 1,
            MAX_IMAGE_DIMENSION / Math.max(width, height),
            Math.sqrt(
              Math.min(env.MAX_IMAGE_PIXELS, 4000000) / (width * height),
            ),
          );
          const viewport = page.getViewport({ scale });
          if (
            !Number.isFinite(scale) ||
            scale <= 0 ||
            viewport.width < 1 ||
            viewport.height < 1
          )
            throw Error();
          canvas = createCanvas(
            Math.floor(viewport.width),
            Math.floor(viewport.height),
          );
          const render = page.render({
            canvasContext: canvas.getContext("2d"),
            viewport,
          });
          const cancel = () => render.cancel();
          signal.addEventListener("abort", cancel, { once: true });
          try {
            await render.promise;
          } finally {
            signal.removeEventListener("abort", cancel);
          }
        }
        if (number === 1)
          try {
            thumbnail = preview(canvas);
          } catch {
            processing.warnings.push("Preview unavailable.");
          }
        if (sparse) {
          processing.ocr = true;
          processing.ocrPages++;
          info.ocr = true;
          const result = await recognize(canvas, path + ".png", signal, info);
          if (result.length > value.length) {
            value = result;
            info.method = "ocr";
          }
          if (info.confidence < 60)
            info.warning = "Low OCR confidence. Check the original.";
        }
      } catch (err) {
        signal.throwIfAborted();
        if ([503, 504].includes(err.statusCode)) throw err;
        if (sparse) {
          failed = true;
          info.warning = "Could not read page image.";
        } else processing.warnings.push("Preview unavailable.");
      }
    }
    if (text.length + value.length > 3000000) {
      value = value.slice(0, Math.max(0, 3000000 - text.length));
      processing.truncated = true;
    }
    if (value && text) text += "\n";
    info.start = text.length;
    info.characters = value.length;
    text += value;
    info.status = value ? "read" : failed ? "failed" : "empty";
    if (value) processing.processedPages++;
    else if (failed) processing.failedPages++;
    else processing.emptyPages++;
    records.push(info);
    await progress({
      visited: number,
      processedPages: processing.processedPages,
      ocrPages: processing.ocrPages,
      failedPages: processing.failedPages,
    });
  };
  if (image) {
    const dims = getImageDimensions(path);
    if (
      !dims ||
      !dims.width ||
      !dims.height ||
      Math.max(dims.width, dims.height) > MAX_IMAGE_DIMENSION ||
      dims.width * dims.height > env.MAX_IMAGE_PIXELS
    )
      throw Object.assign(Error(), { statusCode: 400 });
    const img = await loadImage(path).catch(()=>{throw Object.assign(Error(),{statusCode:400})});
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, img.width, img.height);
    ctx.drawImage(img, 0, 0);
    await finish(canvas, "", 1, 1);
  } else await extractPDFText(path, {}, signal, finish);
  const p = processing;
  p.skippedPages = p.totalPages - records.length;
  p.truncated ||= p.skippedPages > 0;
  p.characters = text.length;
  p.coverage = Math.floor((100 * p.processedPages) / p.totalPages);
  if (p.ocr) p.warnings.push("OCR was used. Verify the source image.");
  if (records.some((r) => r.warning))
    p.warnings.push("Some page images were difficult to read.");
  if (p.truncated || p.coverage < 100)
    p.warnings.push("Some pages or text were unavailable.");
  p.state = !text
    ? p.failedPages
      ? "failed"
      : "empty"
    : p.truncated || p.coverage < 100
      ? "partial"
      : "complete";
  if (p.state === "failed")
    p.reason = "Extraction failed. Check the file and retry.";
  p.hasThumbnail = !!thumbnail;
  return { processing: p, pages: records, extractedText: text, thumbnail };
}
