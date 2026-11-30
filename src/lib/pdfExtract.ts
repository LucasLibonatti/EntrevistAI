/**
 * Extração local de currículo (.pdf, .txt, .md) no navegador.
 * Minimização LGPD: o arquivo PDF bruto nunca sai do dispositivo do usuário.
 */

const MAX_RESUME_PDF_BYTES = 10 * 1024 * 1024;
const MAX_RESUME_PDF_PAGES = 15;
const MAX_RESUME_CHARS = 30_000;

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjs, worker]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

function stripControlChars(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code === 0) continue;
    out += raw[i];
  }
  return out;
}

function cleanExtractedText(raw: string): string {
  return stripControlChars(raw)
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    .replace(/([A-Za-zÀ-ÿ])-\s*\n\s*([a-zà-ÿ])/g, '$1$2')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_RESUME_CHARS);
}

export async function extractResumeFile(file: File): Promise<{ text: string; pages?: number }> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    if (file.size > MAX_RESUME_PDF_BYTES) {
      throw new Error('O PDF excede o limite de 10 MB.');
    }
    const [pdfjs, buffer] = await Promise.all([loadPdfjs(), file.arrayBuffer()]);
    const doc = await pdfjs.getDocument({ data: buffer }).promise;
    if (doc.numPages > MAX_RESUME_PDF_PAGES) {
      throw new Error(`O PDF tem ${doc.numPages} páginas (limite para currículos: ${MAX_RESUME_PDF_PAGES}).`);
    }

    const pagesText: string[] = [];
    for (let p = 1; p <= doc.numPages; p += 1) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const line = content.items
        .map((item) => ('str' in item ? String((item as { str: string }).str) : ''))
        .join(' ');
      pagesText.push(line);
      page.cleanup();
    }

    const text = cleanExtractedText(pagesText.join('\n\n'));
    if (text.length < 20) {
      throw new Error('Não foi possível extrair texto deste PDF (pode ser imagem escaneada).');
    }
    return { text, pages: doc.numPages };
  }

  const text = cleanExtractedText(await file.text());
  if (!text) {
    throw new Error('O arquivo selecionado está vazio.');
  }
  return { text };
}
