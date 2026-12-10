/*
 * Upload bytes -> text. Server side only (pdf.js via unpdf, zip via fflate),
 * but no Next.js imports, so scripts can run it under tsx.
 *
 * Both readers are bounded: a hostile file can make us read at most
 * MAX_PDF_PAGES pages or MAX_DOCX_XML_BYTES of XML, whatever it claims.
 */

import { unzipSync, strFromU8 } from "fflate";
import type { ResumeKind } from "./types";

// Vercel refuses request bodies over 4.5 MB, so the cap sits under that.
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_PDF_PAGES = 8;
const MAX_DOCX_XML_BYTES = 8 * 1024 * 1024;
export const MAX_TEXT_CHARS = 60_000;

export class ResumeError extends Error {}

/**
 * 'pdf' or 'docx', decided by the BYTES and cross-checked against the name.
 * The extension alone is chosen by the uploader; the magic number is what the
 * file is. Both must agree, so nothing else is ever stored as a "resume" and
 * later served to a reviewer.
 */
export function detectKind(filename: string, data: Uint8Array): ResumeKind {
  const ext = filename.includes(".") ? filename.split(".").pop()!.toLowerCase() : "";
  if (ext !== "pdf" && ext !== "docx") throw new ResumeError("Upload your resume as a PDF or a Word (.docx) file.");
  const head = String.fromCharCode(...data.subarray(0, 5));
  if (ext === "pdf" && head === "%PDF-") return "pdf";
  if (ext === "docx" && data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04) return "docx";
  throw new ResumeError("That file is not a real PDF or .docx. Re-save it and try again.");
}

interface TextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL?: boolean;
}

/**
 * Rebuild lines from pdf.js text items. Items carry their position, not
 * spacing, so a word gap and a line break are both inferred from geometry:
 * a drop in y starts a new line, a horizontal gap wider than a fraction of
 * the font size is a space.
 */
function pageText(items: TextItem[]): string {
  let out = "";
  let lastY: number | null = null;
  let lastEnd: number | null = null;
  let lastH = 10;
  for (const it of items) {
    if (typeof it.str !== "string") continue;
    const x = it.transform[4];
    const y = it.transform[5];
    const h = Math.abs(it.height || it.transform[3] || lastH) || lastH;
    if (lastY !== null && Math.abs(y - lastY) > Math.max(h, lastH) * 0.5) {
      if (!out.endsWith("\n")) out += "\n";
      lastEnd = null;
    } else if (lastEnd !== null && it.str && !/^\s/.test(it.str) && !/\s$/.test(out) && x - lastEnd > h * 0.15) {
      out += " ";
    }
    out += it.str;
    if (it.hasEOL) {
      out += "\n";
      lastEnd = null;
    } else {
      lastEnd = x + (it.width || 0);
    }
    if (it.str.trim()) {
      lastY = y;
      lastH = h;
    }
  }
  return out;
}

async function pdfText(data: Uint8Array): Promise<{ text: string; pages: number; links: string[] }> {
  const { getDocumentProxy, extractLinks } = await import("unpdf");
  let doc;
  try {
    // A copy: pdf.js may transfer (detach) the buffer it is given.
    doc = await getDocumentProxy(new Uint8Array(data), { password: "", isEvalSupported: false, stopAtErrors: false } as never);
  } catch (err) {
    const name = (err as { name?: string })?.name || "";
    if (name === "PasswordException") throw new ResumeError("That PDF is password-protected. Upload an unlocked copy.");
    throw new ResumeError("That PDF could not be read. Export it again from your editor and re-upload.");
  }
  try {
    const pages = doc.numPages;
    const chunks: string[] = [];
    for (let i = 1; i <= Math.min(pages, MAX_PDF_PAGES); i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      chunks.push(pageText(content.items as TextItem[]));
    }
    // Hyperlinks: "LinkedIn" in a resume is often just a word linked to the
    // profile, so the URL is only in the link annotation, never in the text.
    let links: string[] = [];
    try {
      // One array per page.
      links = (await extractLinks(doc)).links.flat().filter((l): l is string => typeof l === "string").slice(0, 50);
    } catch {
      links = [];
    }
    return { text: chunks.join("\n"), pages, links };
  } finally {
    // Frees pdf.js's per-document caches; which method exists varies by build.
    const d = doc as unknown as { destroy?: () => Promise<void>; cleanup?: () => Promise<void> };
    await Promise.resolve(d.destroy ? d.destroy() : d.cleanup?.()).catch(() => undefined);
  }
}

function docxText(data: Uint8Array): { text: string; pages: null; links: string[] } {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(data, {
      // Only the two parts we read, and only if their declared size is sane:
      // the zip-bomb guard. fflate checks the real size against this too.
      filter: (f) =>
        (f.name === "word/document.xml" || f.name === "word/_rels/document.xml.rels") && f.originalSize <= MAX_DOCX_XML_BYTES,
    });
  } catch {
    throw new ResumeError("That .docx is damaged. Re-save it from Word and try again.");
  }
  const docXml = files["word/document.xml"];
  if (!docXml) throw new ResumeError("That .docx has no document body (or it is too large). Re-save it from Word and try again.");
  if (docXml.length > MAX_DOCX_XML_BYTES) throw new ResumeError("That .docx is too large to be a resume.");
  let xml = strFromU8(docXml);
  xml = xml
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:(?:br|cr)\b[^>]*\/>/g, "\n")
    .replace(/<w:tab\b[^>]*\/>/g, "\t")
    .replace(/<[^>]+>/g, "");
  const text = decodeEntities(xml);
  const rels = files["word/_rels/document.xml.rels"];
  const links = rels
    ? [...strFromU8(rels).matchAll(/Target="(https?:[^"]+|mailto:[^"]+)"[^>]*TargetMode="External"/g)].map((m) => decodeEntities(m[1])).slice(0, 50)
    : [];
  // Word has no page count until it is laid out; null means "unknown".
  return { text, pages: null, links };
}

function decodeEntities(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function safeChar(code: number) {
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

/** Text, page count (null if unknown) and hyperlink targets of a validated upload. */
export async function extractText(kind: ResumeKind, data: Uint8Array): Promise<{ text: string; pages: number | null; links: string[] }> {
  const raw = kind === "pdf" ? await pdfText(data) : docxText(data);
  let text = raw.text.replace(/\r/g, "\n").replace(/\u0000/g, "");
  // Collapse runs of spaces (justified text) so line-based heading detection
  // sees "EDUCATION", not a spaced-out column.
  text = text.replace(/[ \t ]+/g, " ").replace(/\n\s*\n+/g, "\n\n");
  return { text: text.trim().slice(0, MAX_TEXT_CHARS), pages: raw.pages, links: raw.links };
}
