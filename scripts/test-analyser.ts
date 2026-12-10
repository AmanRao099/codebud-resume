/*
 * Smoke test for the analyser: runs the real pipeline (pdf.js, zip reader,
 * parser, score, captions) over the fixtures and a .docx built here.
 *
 *   npm run test:analyser            checks, exits 1 on a failure
 *   npm run test:analyser -- file.pdf   prints the analysis of any file
 */

import { readFileSync } from "fs";
import path from "path";
import { strToU8, zipSync } from "fflate";
import { analyse, ResumeError } from "../src/lib/analyser";
import { aiExperience } from "../src/lib/analyser/ai";
import { parse } from "../src/lib/analyser/parse";

const dir = path.join(__dirname, "fixtures");
let failures = 0;
function check(label: string, cond: boolean, detail?: unknown) {
  console.log(`${cond ? "ok  " : "FAIL"} ${label}${!cond && detail !== undefined ? ` -> ${JSON.stringify(detail)}` : ""}`);
  if (!cond) failures++;
}

function makeDocx(paragraphs: string[]) {
  const body = paragraphs
    .map((p) => `<w:p><w:r><w:t xml:space="preserve">${p.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</w:t></w:r></w:p>`)
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
  const rels = `<?xml version="1.0"?><Relationships><Relationship Id="rId9" Type="hyperlink" Target="https://www.linkedin.com/in/ravi-k" TargetMode="External"/></Relationships>`;
  return zipSync({
    "[Content_Types].xml": strToU8("<Types/>"),
    "word/document.xml": strToU8(xml),
    "word/_rels/document.xml.rels": strToU8(rels),
  });
}

async function main() {
  const arg = process.argv[2];
  if (arg) {
    const data = new Uint8Array(readFileSync(arg));
    const a = await analyse(path.basename(arg), data);
    console.log(a.text.slice(0, 1500));
    console.log(JSON.stringify({ parsed: a.parsed, ats: a.ats, captions: a.captions }, null, 2));
    return;
  }

  const pdf = await analyse("sample.pdf", new Uint8Array(readFileSync(path.join(dir, "sample.pdf"))));
  check("pdf: kind", pdf.kind === "pdf");
  check("pdf: email", pdf.parsed.email === "priya.sharma@gmail.com", pdf.parsed.email);
  check("pdf: phone", !!pdf.parsed.phone && pdf.parsed.phone.replace(/\D/g, "").endsWith("9876543210"), pdf.parsed.phone);
  check("pdf: name", pdf.parsed.name === "Priya Sharma", pdf.parsed.name);
  check("pdf: linkedin", !!pdf.parsed.linkedin?.includes("linkedin.com/in/priya-sharma"), pdf.parsed.linkedin);
  check("pdf: github", !!pdf.parsed.github?.includes("github.com/priyas"), pdf.parsed.github);
  check("pdf: sections", ["summary", "education", "experience", "projects", "skills", "achievements"].every((s) => pdf.parsed.sections_found.includes(s)), pdf.parsed.sections_found);
  check("pdf: skills >= 15", pdf.parsed.skills.length >= 15, pdf.parsed.skills);
  check("pdf: skills include C and C++", pdf.parsed.skills.includes("C") && pdf.parsed.skills.includes("C++"), pdf.parsed.skills);
  check("pdf: education B.Tech 8.7/10", pdf.parsed.education.some((e) => /B\.?Tech/i.test(e.degree) && e.score === "8.7/10"), pdf.parsed.education);
  check("pdf: Class XII", pdf.parsed.education.some((e) => e.degree === "Class XII"), pdf.parsed.education);
  check("pdf: bullets", pdf.parsed.bullet_count >= 8, pdf.parsed.bullet_count);
  check("pdf: quantified", pdf.parsed.quantified_count >= 4, pdf.parsed.quantified_count);
  check("pdf: page count 1", pdf.parsed.page_count === 1, pdf.parsed.page_count);
  check("pdf: experience entries", pdf.parsed.experience_count >= 1, pdf.parsed.experience_count);
  check("pdf: project entries 2", pdf.parsed.project_count === 2, pdf.parsed.project_count);
  check("pdf: score in a sane band (55-95)", pdf.ats.score >= 55 && pdf.ats.score <= 95, pdf.ats);
  check("pdf: captions", pdf.captions.length >= 10 && pdf.captions.some((c) => c.key === "email" && c.tone === "good"));
  console.log(`     score ${pdf.ats.score} (${pdf.ats.grade}); ${pdf.ats.components.map((c) => `${c.key} ${c.score}/${c.max}`).join(", ")}`);

  const scan = await analyse("scan.pdf", new Uint8Array(readFileSync(path.join(dir, "sample-scanned.pdf"))));
  check("scanned: capped at 20", scan.ats.score <= 20, scan.ats.score);
  check("scanned: bad readability caption", scan.captions.some((c) => c.key === "read" && c.tone === "bad"));

  const docx = await analyse("ravi.docx", makeDocx([
    "Ravi Kumar", "ravi.k@outlook.com · 9123456780", "Skills", "Python, SQL, Power BI, Excel, Pandas",
    "Education", "MCA, XYZ University, 78%, 2024", "Projects", "- Analysed sales data for 20 stores & cut stock-outs by 15%",
  ]));
  check("docx: kind", docx.kind === "docx");
  check("docx: name", docx.parsed.name === "Ravi Kumar", docx.parsed.name);
  check("docx: linkedin from hyperlink", !!docx.parsed.linkedin?.includes("linkedin.com/in/ravi-k"), docx.parsed.linkedin);
  check("docx: skills", ["Python", "SQL", "Power BI", "Excel", "Pandas"].every((s) => docx.parsed.skills.includes(s)), docx.parsed.skills);
  check("docx: education MCA 78%", docx.parsed.education[0]?.score === "78%", docx.parsed.education);
  check("docx: page count unknown", docx.parsed.page_count === null);

  // AI experience: the shortlisting requirement.
  check("ai: pdf meets through projects (scikit-learn model)", pdf.parsed.ai?.level === "project" && pdf.parsed.ai.meets, pdf.parsed.ai);
  check("ai: pdf caption", pdf.captions.some((c) => c.key === "ai" && c.tone === "good"));
  check("ai: docx has none", docx.parsed.ai?.level === "none" && !docx.parsed.ai.meets, docx.parsed.ai);
  const aiOf = (lines: string[]) => parse(lines.join("\n")).ai!;
  const work = aiOf(["Asha Rao", "Experience", "ML Intern, Acme Labs  Jun 2024 - Aug 2024", "- Fine-tuned a BERT model for ticket routing", "Skills", "Python, PyTorch"]);
  check("ai: internship counts as work", work.level === "work" && work.meets && work.evidence[0].tier === "work", work);
  check("ai: cased ML and BERT found", work.terms.includes("Machine Learning") && work.terms.includes("LLMs"), work.terms);
  const skillsOnly = aiOf(["Asha Rao", "Skills", "Python, TensorFlow, Machine Learning", "Projects", "- Built a REST API for a library app"]);
  check("ai: skills only does not meet", skillsOnly.level === "skills" && !skillsOnly.meets, skillsOnly);
  const eduOnly = aiOf(["Asha Rao", "Summary", "Passionate about AI and ML.", "Education", "B.E. Artificial Intelligence and Data Science, 2025", "Projects", "- Built a payroll web app"]);
  check("ai: summary and degree do not count", eduOnly.level === "none", eduOnly);
  const falseFriends = aiOf(["Asha Rao", "Projects", "- Built an email client with a main inbox and a detailed html view", "- Managed a team of 5 with 200 ml of coffee"]);
  check("ai: no false hits on 'email', 'main', 'html', lowercase 'ml'", falseFriends.level === "none", falseFriends);
  const genai = aiOf(["Asha Rao", "Achievements", "- Won Smart India Hackathon with a RAG chatbot using LangChain"]);
  check("ai: hackathon win counts as project", genai.level === "project" && genai.terms.includes("Generative AI"), genai);
  const noHeadings = aiExperience(new Map(), ["Worked on deep learning at Acme"]);
  check("ai: no headings caps at skills", noHeadings.level === "skills" && !noHeadings.meets, noHeadings);

  for (const [label, name, data] of [
    ["refuses .exe", "x.exe", new Uint8Array([77, 90, 0, 0, 0])],
    ["refuses renamed file", "x.pdf", strToU8("PK\u0003\u0004 not a pdf")],
    ["refuses empty", "x.pdf", new Uint8Array()],
    ["refuses broken pdf", "x.pdf", strToU8("%PDF-1.4 garbage")],
  ] as const) {
    try {
      await analyse(name, data);
      check(label, false, "accepted");
    } catch (err) {
      check(label, err instanceof ResumeError, String(err));
    }
  }

  console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
  process.exit(failures ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
