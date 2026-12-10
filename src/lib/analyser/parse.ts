/*
 * Resume text -> structured reading. Pure: no I/O, no Node APIs.
 *
 * A port of MyCodeBud's codebud-auth/server/resume_parser.py (parse half),
 * rule for rule, so a resume scores the same on both platforms. When a rule
 * changes there, change it here too.
 *
 * Every field is best-effort. Nothing here decides anything on its own: the
 * score is a guide for the student, and the admin verifies each finding.
 */

import { aiExperience } from "./ai";
import type { EducationEntry, ParsedResume } from "./types";

// ─── Patterns ─────────────────────────────────────────────────────────────────

// The optional spaces around '@' are PDF kerning: some exporters emit
// "name @gmail.com". They are stripped from the match.
export const EMAIL_RE = /[A-Za-z0-9._%+-]+ ?@ ?[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
// Indian mobiles (+91 98765 43210, 098765-43210) and generic international
// numbers. Requires 10-13 digits once separators are removed, checked below.
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{2,5}/g;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?/i;
const GITHUB_RE = /(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+\/?/i;

/*
 * Canonical section -> headings that mean it. Matched against a whole line,
 * case-insensitively, after trimming punctuation, so "Work Experience:" and
 * "PROFESSIONAL EXPERIENCE" both land on experience.
 */
export const SECTION_HEADINGS: Record<string, string[]> = {
  summary: ["summary", "profile", "professional summary", "career objective", "objective",
    "about me", "career summary", "profile summary"],
  education: ["education", "academic details", "academics", "educational qualification",
    "educational qualifications", "academic background", "qualifications", "education details"],
  experience: ["experience", "work experience", "professional experience", "internship",
    "internships", "employment", "employment history", "work history",
    "internship experience", "relevant experience"],
  projects: ["projects", "project", "academic projects", "personal projects", "key projects",
    "technical projects", "project work", "major projects"],
  skills: ["skills", "technical skills", "key skills", "core competencies", "technologies",
    "skill set", "skillset", "tech stack", "technical proficiency", "tools and technologies",
    "tools & technologies", "competencies"],
  certifications: ["certifications", "certification", "certificates", "courses",
    "licenses & certifications", "licenses and certifications", "training"],
  achievements: ["achievements", "awards", "honors", "honours", "accomplishments",
    "awards & achievements", "awards and achievements", "hackathons"],
  activities: ["extracurricular activities", "extra-curricular activities", "activities",
    "leadership", "positions of responsibility", "volunteering", "volunteer experience"],
};
const SECTION_ORDER = Object.keys(SECTION_HEADINGS);
const HEADING_LOOKUP = new Map<string, string>();
for (const [key, heads] of Object.entries(SECTION_HEADINGS)) for (const h of heads) HEADING_LOOKUP.set(h, key);

/*
 * Display name -> spellings found in resumes. The display name is what the UI
 * shows.
 */
const SKILL_VOCAB: [string, string[]][] = [
  ["Python", ["python"]], ["Java", ["java"]], ["C", ["c"]], ["C++", ["c++", "cpp"]],
  ["C#", ["c#", "csharp"]], ["JavaScript", ["javascript", "js", "es6"]],
  ["TypeScript", ["typescript"]], ["Go", ["golang"]], ["Rust", ["rust"]], ["Kotlin", ["kotlin"]],
  ["Swift", ["swift"]], ["PHP", ["php"]], ["Ruby", ["ruby"]], ["R", ["r programming"]],
  ["Scala", ["scala"]], ["Dart", ["dart"]], ["SQL", ["sql"]], ["Bash", ["bash", "shell scripting"]],
  ["HTML", ["html", "html5"]], ["CSS", ["css", "css3"]], ["Tailwind CSS", ["tailwind", "tailwindcss"]],
  ["Bootstrap", ["bootstrap"]], ["Sass", ["sass", "scss"]],
  ["React", ["react", "reactjs", "react.js"]], ["Next.js", ["next.js", "nextjs"]],
  ["Angular", ["angular", "angularjs"]], ["Vue.js", ["vue", "vue.js", "vuejs"]],
  ["Redux", ["redux"]], ["Node.js", ["node.js", "nodejs", "node"]], ["Express", ["express", "express.js", "expressjs"]],
  ["Django", ["django"]], ["Flask", ["flask"]], ["FastAPI", ["fastapi"]], ["Spring Boot", ["spring boot", "springboot"]],
  ["Spring", ["spring"]], ["Hibernate", ["hibernate"]], [".NET", [".net", "dotnet", "asp.net"]],
  ["Laravel", ["laravel"]], ["Ruby on Rails", ["rails", "ruby on rails"]],
  ["React Native", ["react native"]], ["Flutter", ["flutter"]], ["Android", ["android"]], ["iOS", ["ios"]],
  ["MongoDB", ["mongodb", "mongo"]], ["MySQL", ["mysql"]], ["PostgreSQL", ["postgresql", "postgres"]],
  ["SQLite", ["sqlite"]], ["Redis", ["redis"]], ["Firebase", ["firebase"]], ["Oracle", ["oracle"]],
  ["Cassandra", ["cassandra"]], ["Elasticsearch", ["elasticsearch"]], ["DynamoDB", ["dynamodb"]],
  ["AWS", ["aws", "amazon web services"]], ["Azure", ["azure"]], ["GCP", ["gcp", "google cloud"]],
  ["Docker", ["docker"]], ["Kubernetes", ["kubernetes", "k8s"]], ["Terraform", ["terraform"]],
  ["Jenkins", ["jenkins"]], ["CI/CD", ["ci/cd", "cicd"]], ["GitHub Actions", ["github actions"]],
  ["Linux", ["linux", "unix"]], ["Nginx", ["nginx"]], ["Git", ["git"]], ["GitHub", ["github"]],
  ["REST API", ["rest", "rest api", "restful", "rest apis", "restful apis"]], ["GraphQL", ["graphql"]],
  ["Microservices", ["microservices", "microservice"]], ["WebSockets", ["websocket", "websockets", "socket.io"]],
  ["Kafka", ["kafka"]], ["RabbitMQ", ["rabbitmq"]],
  ["Machine Learning", ["machine learning"]], ["Deep Learning", ["deep learning"]],
  ["NLP", ["nlp", "natural language processing"]], ["Computer Vision", ["computer vision", "opencv"]],
  ["TensorFlow", ["tensorflow"]], ["PyTorch", ["pytorch"]], ["Keras", ["keras"]],
  ["scikit-learn", ["scikit-learn", "sklearn"]], ["Pandas", ["pandas"]], ["NumPy", ["numpy"]],
  ["Matplotlib", ["matplotlib"]], ["LLMs", ["llm", "llms", "large language models"]],
  ["LangChain", ["langchain"]], ["Generative AI", ["generative ai", "genai"]],
  ["Data Analysis", ["data analysis", "data analytics"]], ["Power BI", ["power bi", "powerbi"]],
  ["Tableau", ["tableau"]], ["Excel", ["excel"]], ["Spark", ["spark", "pyspark"]], ["Hadoop", ["hadoop"]],
  ["Data Structures", ["data structures", "dsa"]], ["Algorithms", ["algorithms"]],
  ["OOP", ["oop", "oops", "object oriented programming", "object-oriented programming"]],
  ["DBMS", ["dbms"]], ["Operating Systems", ["operating systems"]], ["Computer Networks", ["computer networks", "networking"]],
  ["System Design", ["system design"]], ["Figma", ["figma"]], ["UI/UX", ["ui/ux", "ux design", "ui design"]],
  ["Selenium", ["selenium"]], ["Jest", ["jest"]], ["JUnit", ["junit"]], ["Postman", ["postman"]],
  ["Agile", ["agile", "scrum"]], ["Jira", ["jira"]], ["Blockchain", ["blockchain"]], ["Solidity", ["solidity"]],
  ["Cybersecurity", ["cybersecurity", "cyber security"]], ["Arduino", ["arduino"]], ["IoT", ["iot", "internet of things"]],
  ["MATLAB", ["matlab"]], ["Unity", ["unity"]],
];

/*
 * Spellings whose bare form is also an ordinary English word. In the skills
 * section they plainly mean the technology; elsewhere they count only when
 * written with the capitalisation of the technology's name — "built in React"
 * yes, "react to feedback" no. STRICT spellings are too common even
 * capitalised ("Go" opens sentences) and count only inside the skills section.
 */
const AMBIGUOUS = new Set(["swift", "rust", "dart", "spring", "express", "node", "unity", "oracle",
  "excel", "agile", "spark", "ruby", "react", "rails", "networking", "angular", "flask", "jest"]);
const STRICT = new Set(["c", "r", "go", "rest"]);

const ACTION_VERBS = new Set([
  "achieved", "analysed", "analyzed", "architected", "automated", "boosted", "built", "collaborated",
  "configured", "contributed", "coordinated", "created", "cut", "debugged", "decreased", "delivered",
  "deployed", "designed", "developed", "drove", "enhanced", "engineered", "established", "executed",
  "facilitated", "founded", "generated", "grew", "headed", "identified", "implemented", "improved",
  "increased", "initiated", "integrated", "introduced", "launched", "led", "maintained", "managed",
  "mentored", "migrated", "modernized", "monitored", "optimised", "optimized", "organized", "orchestrated",
  "owned", "pioneered", "planned", "presented", "programmed", "published", "redesigned", "reduced",
  "refactored", "researched", "resolved", "revamped", "saved", "scaled", "secured", "shipped",
  "simplified", "solved", "spearheaded", "streamlined", "strengthened", "supervised", "tested",
  "trained", "transformed", "upgraded", "won", "wrote",
]);

const DEGREE_RE = new RegExp(
  String.raw`\b(B\.?\s?Tech|B\.?\s?E\b|B\.?\s?Sc|B\.?\s?C\.?\s?A|M\.?\s?Tech|M\.?\s?C\.?\s?A|M\.?\s?Sc|M\.?\s?E\b|` +
  String.raw`MBA|BBA|B\.?\s?Com|Ph\.?\s?D|Diploma|Bachelor(?:'s)?(?: of [A-Za-z ]+)?|Master(?:'s)?(?: of [A-Za-z ]+)?|` +
  String.raw`Class (?:XII|X|12|10)\b|(?:10|12)th|HSC|SSC|CBSE|ICSE|PUC)`,
  "i",
);
const CGPA_RE = /(?:CGPA|GPA|SGPA|CPI)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)\s*(?:\/\s*(10|4)(?:\.0+)?)?/i;
const PERCENT_RE = /(\d{2}(?:\.\d{1,2})?)\s*%/;
const YEAR_RE_G = /\b(19[89]\d|20[0-4]\d)\b/g;
const YEAR_FULL = /^(19[89]\d|20[0-4]\d)$/;
const MONTH = String.raw`(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*)?`;
const DATE_RANGE_SRC =
  MONTH + String.raw`(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:` + MONTH + String.raw`(?:19|20)\d{2}|present|current|now|ongoing)`;
const DATE_RANGE_RE = new RegExp(DATE_RANGE_SRC, "i");
const DATE_RANGE_FULL = new RegExp(`^(?:${DATE_RANGE_SRC})$`, "i");
// Bullet glyphs, including the private-use and Symbol-font code points that
// LaTeX and Word bullets often come out as when a PDF is read back.
export const BULLET_RE = /^\s*(?:[•●▪■◦‣\-*–>»✓✔·○➢➤►❖★-]|\d{1,2}[.)])\s*/;
const NUMBER_RE = /(\d+(?:\.\d+)?\s*(?:%|x\b|\+|k\b|K\b|ms\b|lakh|crore|users|students|requests))|(?<![\w.])\d{2,}(?![\w.])/;
const FIRST_PERSON_RE = /\b(I|me|my|myself)\b/g;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

/** \b does not work around '+', '#' or '.', so the boundaries are spelled out. */
export function skillPattern(spelling: string, flags = "i") {
  return new RegExp(`(?<![A-Za-z0-9+#])${escapeRe(spelling)}(?![A-Za-z0-9+#])`, flags);
}

function cleanHeading(line: string) {
  return line.toLowerCase().replace(/[^a-z&/ -]/g, "").replace(/^[ \-:&/]+|[ \-:&/]+$/g, "");
}

/**
 * The canonical section a line opens, or null. A heading is short and is ONLY
 * the heading word(s); "Skills: Python, Java" is a skills line with content,
 * handled by splitting on the colon.
 */
export function headingOf(line: string): { key: string; rest: string } | null {
  const stripped = line.trim();
  if (!stripped || stripped.length > 45) return null;
  const idx = stripped.indexOf(":");
  const head = idx >= 0 ? stripped.slice(0, idx) : stripped;
  const key = HEADING_LOOKUP.get(cleanHeading(head));
  if (!key) return null;
  return { key, rest: idx >= 0 ? stripped.slice(idx + 1).trim() : "" };
}

function splitSections(lines: string[]): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  let current: string | null = null;
  for (const line of lines) {
    const h = headingOf(line);
    if (h) {
      current = h.key;
      if (!sections.has(h.key)) sections.set(h.key, []);
      if (h.rest) sections.get(h.key)!.push(h.rest);
      continue;
    }
    if (current && line.trim()) sections.get(current)!.push(line.trim());
  }
  return sections;
}

function findPhone(text: string): string | null {
  PHONE_RE.lastIndex = 0;
  for (const m of text.matchAll(PHONE_RE)) {
    const raw = m[0].trim();
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 13 && !YEAR_FULL.test(raw)) {
      // Date ranges like "2021 - 2025" are digit runs too.
      if (/^(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}$/.test(raw)) continue;
      return raw;
    }
  }
  return null;
}

const isUpper = (w: string) => w === w.toUpperCase() && w !== w.toLowerCase();
const capitalize = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

function guessName(lines: string[], email: string | null): string | null {
  for (const line of lines.slice(0, 6)) {
    const candidate = line.trim();
    if (!candidate || candidate.includes("@") || /\d/.test(candidate)) continue;
    if (headingOf(candidate)) continue;
    const words = candidate.split(/\s+/);
    if (words.length > 1 && words.length <= 5 && words.every((w) => /^[A-Za-z.'-]+$/.test(w))) {
      return words.map((w) => (isUpper(w) ? capitalize(w) : w)).join(" ");
    }
  }
  if (email) {
    const parts = email.split("@")[0].split(/[._\d-]+/).filter(Boolean);
    if (parts.length) return parts.slice(0, 3).map(capitalize).join(" ");
  }
  return null;
}

const SKILL_PATTERNS = SKILL_VOCAB.flatMap(([display, spellings]) =>
  spellings.map((sp) => ({ display, spelling: sp, pattern: skillPattern(sp) })),
);
const CASED = new Map(SKILL_VOCAB.map(([display]) => [display, skillPattern(display, "")]));

/** Recognised skills, in vocabulary order, as display names. */
export function findSkills(fullText: string, skillsText: string): string[] {
  const found: string[] = [];
  for (const { display, spelling, pattern } of SKILL_PATTERNS) {
    if (found.includes(display)) continue;
    if (spelling === "c") {
      // A bare "C" only counts when it stands alone as a list item —
      // "C, C++, Java" — never the initial in "C. V. Raman".
      if (/(?:^|[,:|/•]\s*)C(?:\s*[,|/•]|\s*$)/m.test(skillsText)) found.push(display);
      continue;
    }
    let hit: boolean;
    if (STRICT.has(spelling)) {
      hit = !!skillsText && pattern.test(skillsText);
    } else if (AMBIGUOUS.has(spelling)) {
      hit = (!!skillsText && pattern.test(skillsText)) || CASED.get(display)!.test(fullText);
    } else {
      hit = pattern.test(fullText);
    }
    if (hit) found.push(display);
  }
  // "Spring Boot" contains "Spring"; listing both double-counts one skill.
  if (found.includes("Spring Boot") && found.includes("Spring")) found.splice(found.indexOf("Spring"), 1);
  return found;
}

/**
 * Rough count of distinct entries (jobs, projects) in a section: a new entry
 * is a non-bullet line that carries a date range or follows a bullet run.
 */
function entries(sectionLines: string[]): number {
  let count = 0;
  let previousBullet = true;
  for (const line of sectionLines) {
    const isBullet = isBulletLine(line);
    if (!isBullet && (DATE_RANGE_RE.test(line) || previousBullet)) count += 1;
    previousBullet = isBullet;
  }
  return count;
}

function education(sectionLines: string[]): EducationEntry[] {
  const out: EducationEntry[] = [];
  for (const line of sectionLines) {
    const degree = DEGREE_RE.exec(line);
    if (!degree) continue;
    const entry: EducationEntry = { line: line.slice(0, 160), degree: degree[0].trim() };
    const cgpa = CGPA_RE.exec(line);
    if (cgpa) {
      entry.score = cgpa[1] + (cgpa[2] ? `/${cgpa[2]}` : "");
    } else {
      const pct = PERCENT_RE.exec(line);
      if (pct) entry.score = `${pct[1]}%`;
    }
    const years = [...line.matchAll(YEAR_RE_G)].map((m) => m[1]);
    if (years.length) entry.year = years[years.length - 1];
    out.push(entry);
    if (out.length >= 6) break;
  }
  return out;
}

/** A line that opens with a bullet glyph (not a hyphenated word). */
function isBulletLine(line: string) {
  const m = BULLET_RE.exec(line);
  if (!m) return false;
  // "-" and "*" need a following space to be a bullet; the glyphs do not.
  const glyph = line.trim().charAt(0);
  if ((glyph === "-" || glyph === "*" || glyph === ">" || /\d/.test(glyph)) && !/^\s*(?:[-*>]|\d{1,2}[.)])\s+/.test(line)) return false;
  return line.trim().length > 1;
}

function stripBullet(line: string) {
  return isBulletLine(line) ? line.replace(BULLET_RE, "") : line;
}

// ─── Parse ────────────────────────────────────────────────────────────────────

export function parse(text: string, pageCount: number | null = null): ParsedResume {
  const lines = text.split("\n");
  const nonblank = lines.map((l) => l.trim()).filter(Boolean);
  const sections = splitSections(lines);

  const emailMatch = EMAIL_RE.exec(text);
  const email = emailMatch ? emailMatch[0].replace(/ /g, "") : null;
  const linkedin = LINKEDIN_RE.exec(text);
  const github = GITHUB_RE.exec(text);

  const skillsText = (sections.get("skills") || []).join("\n");
  const skills = findSkills(text, skillsText);

  const bulletLines = nonblank.filter(isBulletLine);
  // Lines that read like achievements: bullets, plus the body of the
  // experience and project sections when the student wrote prose instead.
  const bodyLines = new Set(bulletLines);
  for (const key of ["experience", "projects", "achievements"]) {
    for (const l of sections.get(key) || []) bodyLines.add(l);
  }

  const verbsUsed = new Set<string>();
  let verbLed = 0;
  let quantified = 0;
  for (const line of bodyLines) {
    const body = stripBullet(line);
    const firstWords = (body.toLowerCase().match(/[a-z]+/g) || []).slice(0, 3);
    for (const word of firstWords) {
      if (ACTION_VERBS.has(word)) {
        verbsUsed.add(word);
        verbLed += 1;
        break;
      }
    }
    if (NUMBER_RE.test(body) && !DATE_RANGE_FULL.test(line.trim())) quantified += 1;
  }

  const words = text.match(/[A-Za-z][A-Za-z+#.'-]*/g) || [];

  return {
    name: guessName(nonblank, email),
    email,
    phone: findPhone(text),
    linkedin: linkedin ? linkedin[0].replace(/\/$/, "") : null,
    github: github ? github[0].replace(/\/$/, "") : null,
    skills,
    education: education(sections.get("education") || []),
    sections_found: SECTION_ORDER.filter((k) => sections.has(k)),
    experience_count: entries(sections.get("experience") || []),
    project_count: entries(sections.get("projects") || []),
    certification_count: (sections.get("certifications") || []).length,
    summary: (sections.get("summary") || []).join(" ").slice(0, 600) || null,
    word_count: words.length,
    page_count: pageCount,
    bullet_count: bulletLines.length,
    // LaTeX and most design tools draw bullets as shapes, so a PDF often
    // yields no bullet glyph at all. Short lines led by an action verb are
    // what those bullets were, and count as the same structure.
    achievement_lines: verbLed,
    action_verbs: [...verbsUsed].sort(),
    quantified_count: quantified,
    first_person_count: (text.match(FIRST_PERSON_RE) || []).length,
    ai: aiExperience(sections, lines),
  };
}
