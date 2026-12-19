export const buildTextPdf = (pagesText) => {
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
