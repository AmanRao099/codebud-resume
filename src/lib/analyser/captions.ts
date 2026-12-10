/*
 * Analyser captions: every finding as one short sentence a reviewer can check
 * against the resume beside it and mark confirmed or incorrect.
 *
 * Keys are stable for a given finding (not for its wording), so a reviewer's
 * marks survive a re-analysis that rewords a caption.
 */

import { SECTION_LABELS, type Caption, type ParsedResume } from "./types";

const list = (items: string[], max = 8) =>
  items.length <= max ? items.join(", ") : `${items.slice(0, max).join(", ")} +${items.length - max} more`;

export function buildCaptions(parsed: ParsedResume, textChars: number): Caption[] {
  const out: Caption[] = [];
  const add = (c: Caption) => out.push(c);

  // Readability
  if (textChars >= 600) add({ key: "read", area: "readability", tone: "good", text: `Text layer is readable (${textChars.toLocaleString("en-IN")} characters extracted).` });
  else if (textChars >= 200) add({ key: "read", area: "readability", tone: "warn", text: `Only ${textChars} characters could be read. Parts may be images or text boxes.` });
  else add({ key: "read", area: "readability", tone: "bad", text: "Little or no readable text. Likely a scanned image or a photo saved as PDF." });

  // Contact
  add(parsed.name
    ? { key: "name", area: "contact", tone: "info", text: `Name read as "${parsed.name}".` }
    : { key: "name", area: "contact", tone: "warn", text: "No name found at the top of the resume." });
  add(parsed.email
    ? { key: "email", area: "contact", tone: "good", text: `Email found: ${parsed.email}` }
    : { key: "email", area: "contact", tone: "bad", text: "No email address found." });
  add(parsed.phone
    ? { key: "phone", area: "contact", tone: "good", text: `Phone found: ${parsed.phone}` }
    : { key: "phone", area: "contact", tone: "bad", text: "No phone number found." });
  add(parsed.linkedin
    ? { key: "linkedin", area: "contact", tone: "good", text: `LinkedIn: ${parsed.linkedin}` }
    : { key: "linkedin", area: "contact", tone: "warn", text: "No LinkedIn profile link." });
  add(parsed.github
    ? { key: "github", area: "contact", tone: "good", text: `GitHub: ${parsed.github}` }
    : { key: "github", area: "contact", tone: "warn", text: "No GitHub profile link." });

  // Sections
  const found = parsed.sections_found;
  if (found.length) {
    add({ key: "sections", area: "sections", tone: "info", text: `Sections found: ${found.map((k) => SECTION_LABELS[k] || k).join(", ")}.` });
  } else {
    add({ key: "sections", area: "sections", tone: "bad", text: "No standard section headings found (Education, Skills, Projects, Experience)." });
  }
  for (const key of ["education", "skills", "projects", "experience"]) {
    if (!found.includes(key)) {
      add({ key: `missing:${key}`, area: "sections", tone: key === "experience" ? "warn" : "bad", text: `No "${SECTION_LABELS[key]}" section.` });
    }
  }
  if (found.includes("experience")) {
    add({ key: "experience", area: "sections", tone: parsed.experience_count ? "good" : "warn", text: `${parsed.experience_count} experience entr${parsed.experience_count === 1 ? "y" : "ies"} detected.` });
  }
  if (found.includes("projects")) {
    add({ key: "projects", area: "sections", tone: parsed.project_count ? "good" : "warn", text: `${parsed.project_count} project${parsed.project_count === 1 ? "" : "s"} detected.` });
  }
  if (parsed.certification_count) {
    add({ key: "certs", area: "sections", tone: "info", text: `${parsed.certification_count} certification line${parsed.certification_count === 1 ? "" : "s"} listed.` });
  }

  // Education
  if (parsed.education.length) {
    parsed.education.slice(0, 4).forEach((e, i) => {
      const bits = [e.degree, e.score, e.year].filter(Boolean).join(" · ");
      add({ key: `edu:${i}`, area: "education", tone: "info", text: `Education: ${bits}` });
    });
  } else if (found.includes("education")) {
    add({ key: "edu:none", area: "education", tone: "warn", text: "Education section present but no degree could be read from it." });
  }

  // Skills
  const n = parsed.skills.length;
  add({
    key: "skills",
    area: "skills",
    tone: n >= 12 ? "good" : n >= 6 ? "info" : "warn",
    text: n ? `${n} technical skill${n === 1 ? "" : "s"} recognised: ${list(parsed.skills)}.` : "No recognised technical skills.",
  });

  // Impact
  const v = parsed.action_verbs.length;
  add({
    key: "verbs",
    area: "impact",
    tone: v >= 8 ? "good" : v >= 4 ? "info" : "warn",
    text: v ? `${v} action verb${v === 1 ? "" : "s"} used (${list(parsed.action_verbs, 6)}).` : "No bullets start with an action verb.",
  });
  const q = parsed.quantified_count;
  add({
    key: "quantified",
    area: "impact",
    tone: q >= 4 ? "good" : q >= 1 ? "info" : "warn",
    text: q ? `${q} line${q === 1 ? "" : "s"} with measurable results (numbers, %, users).` : "No quantified results.",
  });

  // AI experience (the shortlisting requirement). Reviewers only: it is a
  // shortlisting decision, not advice on the resume.
  if (parsed.ai) {
    const ai = parsed.ai;
    const where = (tier: string) => [...new Set(ai.evidence.filter((e) => e.tier === tier).map((e) => SECTION_LABELS[e.section] || "the resume"))].join(" and ");
    if (ai.level === "work") {
      add({ key: "ai", area: "ai", tone: "good", admin_only: true, text: `Meets the AI requirement: AI work found in ${where("work")} (${list(ai.terms, 5)}).` });
    } else if (ai.level === "project") {
      add({ key: "ai", area: "ai", tone: "good", admin_only: true, text: `Meets the AI requirement through projects: AI work found in ${where("project")} (${list(ai.terms, 5)}). No AI job or internship.` });
    } else if (ai.level === "skills") {
      add({ key: "ai", area: "ai", tone: "warn", admin_only: true, text: `AI only listed as a skill (${list(ai.terms, 5)}), with no AI project or experience shown. Does not meet the AI requirement.` });
    } else {
      add({ key: "ai", area: "ai", tone: "bad", admin_only: true, text: "No AI experience found. Does not meet the AI requirement." });
    }
    ai.evidence.filter((e) => e.tier !== "skills").slice(0, 3).forEach((e, i) => {
      add({ key: `ai:ev:${i}`, area: "ai", tone: "info", admin_only: true, text: `${SECTION_LABELS[e.section] || "Resume"}: "${e.line}"` });
    });
  }

  // Format
  const wc = parsed.word_count;
  add({
    key: "length",
    area: "format",
    tone: wc >= 300 && wc <= 900 ? "good" : wc < 180 || wc > 1300 ? "bad" : "warn",
    text: `${wc.toLocaleString("en-IN")} words${parsed.page_count ? ` on ${parsed.page_count} page${parsed.page_count === 1 ? "" : "s"}` : ""}.`,
  });
  if (parsed.page_count !== null && parsed.page_count > 2) {
    add({ key: "pages", area: "format", tone: "bad", text: `${parsed.page_count} pages: longer than the 1-2 pages recruiters expect.` });
  }
  const bullets = Math.max(parsed.bullet_count, parsed.achievement_lines);
  add({
    key: "bullets",
    area: "format",
    tone: bullets >= 5 ? "good" : "warn",
    text: bullets >= 5 ? `Uses bullet points (${bullets} achievement lines).` : "Few or no bullet points; content reads as paragraphs.",
  });
  if (parsed.first_person_count > 3) {
    add({ key: "first-person", area: "format", tone: "warn", text: `Written in first person (${parsed.first_person_count} uses of I / me / my).` });
  }

  return out;
}
