export function contextWarning(upload, limit) {
  const warnings = [...(upload.processing?.warnings || [])];
  if (!upload.processing?.state)
    warnings.push("Extraction coverage is unknown.");
  if (upload.extractedText?.length > limit)
    warnings.push("Only the first " + limit + " characters were used.");
  return warnings.join(" ");
}
export function summaryResponse(upload) {
  const status = upload.summaryStatus || "unknown";
  const note =
    status === "partial"
      ? "Partial summary. Some content was omitted."
      : status === "unknown"
        ? "Full summary coverage could not be verified."
        : "";
  return {
    summary: upload.summary,
    summaryStatus: status,
    processing: upload.processing,
    warning: [
      note,
      contextWarning(
        upload,
        upload.summaryJob?.state === "ready" ? Infinity : 120000,
      ),
    ]
      .filter(Boolean)
      .join(" "),
  };
}
