/*
 * The whole pipeline for one upload: validate, read, parse, score, caption.
 * No Next.js imports: scripts/test-analyser.ts runs this directly.
 */

import { buildCaptions } from "./captions";
import { detectKind, extractText, MAX_FILE_BYTES, ResumeError } from "./extract";
import { EMAIL_RE, parse } from "./parse";
import { atsScore } from "./score";
import type { Analysis, ResumeKind } from "./types";

export { ResumeError, MAX_FILE_BYTES };

/** Read an already-validated file again, e.g. after the analyser improved. */
export async function analyseKnown(kind: ResumeKind, data: Uint8Array): Promise<Analysis> {
  const { text, pages, links } = await extractText(kind, data);
  const parsed = parse(text, pages);

  // Contact links hidden behind words ("LinkedIn", "GitHub", "Email me") are
  // only in the link annotations. Found that way, they count the same.
  for (const raw of links) {
    const url = raw.trim();
    if (!parsed.linkedin) {
      const m = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+/i.exec(url);
      if (m) parsed.linkedin = m[0];
    }
    if (!parsed.github) {
      const m = /(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i.exec(url);
      if (m) parsed.github = m[0];
    }
    if (!parsed.email && url.toLowerCase().startsWith("mailto:")) {
      const m = EMAIL_RE.exec(decodeURIComponent(url.slice(7)));
      if (m) parsed.email = m[0].replace(/ /g, "");
    }
  }

  const ats = atsScore(parsed, text.length);
  return { kind, text, parsed, ats, captions: buildCaptions(parsed, text.length) };
}

export async function analyse(filename: string, data: Uint8Array): Promise<Analysis> {
  if (!data.length) throw new ResumeError("The file is empty.");
  if (data.length > MAX_FILE_BYTES) throw new ResumeError("Resume files must be 4 MB or smaller.");
  const kind = detectKind(filename, data);
  return analyseKnown(kind, data);
}
