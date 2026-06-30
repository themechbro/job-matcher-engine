const fs = require("fs");
const { PDFParse } = require("pdf-parse");

async function extractResumeText(pdfPath) {
  const buffer = fs.readFileSync(pdfPath);
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy(); // required in v2 — frees memory, leaks if skipped
  }
}

module.exports = { extractResumeText };
