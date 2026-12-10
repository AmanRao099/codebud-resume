/*
 * ATS score, 0-100, with the tips that would raise each part. Pure.
 *
 * Port of ats_score() in MyCodeBud's resume_parser.py; keep the two in step.
 *
 *   Readable by ATS     10   is there real, extractable text at all
 *   Contact details     15   email, phone, a LinkedIn or GitHub link
 *   Standard sections   25   education, skills, projects, experience, summary
 *   Technical skills    15   how many recognisable technical skills it names
 *   Impact              20   action verbs and quantified results
 *   Length & format     15   length, page count, bullets, no first person
 *
 * NOT scored: college, CGPA, name, gender, age. Ranking on institution or
 * grade entrenches exactly the disadvantage a free screening tool is for.
 */

import type { AtsComponent, AtsResult, ParsedResume } from "./types";

function component(key: string, label: string, earned: number, max: number, tips: string[]): AtsComponent {
  return { key, label, score: Math.round(Math.min(earned, max)), max, tips };
}

export function gradeFor(score: number): AtsResult["grade"] {
  return score >= 85 ? "Excellent" : score >= 70 ? "Good" : score >= 50 ? "Fair" : "Needs work";
}

export function atsScore(parsed: ParsedResume, textChars: number): AtsResult {
  const components: AtsComponent[] = [];

  // Readability: a resume with no text layer is invisible to every ATS.
  {
    const tips: string[] = [];
    let pts: number;
    if (textChars >= 600) pts = 10;
    else if (textChars >= 200) {
      pts = 5;
      tips.push("Very little text could be read. Avoid putting content in images, text boxes or headers.");
    } else {
      pts = 0;
      tips.push("No readable text found — this looks like a scanned image. Export the resume from a word processor as a text PDF.");
    }
    components.push(component("parseability", "Readable by ATS", pts, 10, tips));
  }

  {
    const tips: string[] = [];
    let pts = 0;
    if (parsed.email) pts += 5;
    else tips.push("Add a professional email address at the top.");
    if (parsed.phone) pts += 5;
    else tips.push("Add a phone number recruiters can call.");
    if (parsed.linkedin || parsed.github) pts += 5;
    else tips.push("Link your LinkedIn and GitHub profiles — recruiters for tech roles check both.");
    components.push(component("contact", "Contact details", pts, 15, tips));
  }

  {
    const found = new Set(parsed.sections_found);
    const tips: string[] = [];
    let pts = 0;
    const core: [string, number, string][] = [
      ["education", 6, 'Add an "Education" section with your degree, college and graduation year.'],
      ["skills", 6, 'Add a "Skills" section listing languages, frameworks and tools by name.'],
      ["projects", 5, 'Add a "Projects" section — for students it is the strongest evidence of ability.'],
    ];
    for (const [key, weight, tip] of core) {
      if (found.has(key)) pts += weight;
      else tips.push(tip);
    }
    if (found.has("experience")) pts += 5;
    else if (found.has("projects")) {
      // Freshers often have no experience yet; strong projects partly stand in.
      pts += 2;
      tips.push('Add internships, freelance or open-source work under an "Experience" heading if you have any.');
    } else tips.push('Add an "Experience" section for internships or work.');
    if (found.has("summary")) pts += 3;
    else tips.push("Open with a 2-3 line summary of who you are and the role you want.");
    if (!found.size) {
      tips.unshift('No standard section headings were found. Use plain headings like "Education", "Skills", "Projects" and "Experience" so an ATS can find each part.');
    }
    components.push(component("sections", "Standard sections", pts, 25, tips));
  }

  {
    const n = parsed.skills.length;
    const tips: string[] = [];
    if (n < 6) tips.push("Name more of the specific technologies you have used — ATS searches match exact skill names.");
    else if (n < 12) tips.push("List the tools and libraries from your projects in the Skills section too.");
    components.push(component("skills", "Technical skills", Math.min(15, n * 1.25), 15, tips));
  }

  {
    const tips: string[] = [];
    const nVerbs = parsed.action_verbs.length;
    const verbPts = Math.min(10, nVerbs * 1.25);
    if (nVerbs < 8) tips.push('Start bullets with strong action verbs — "Built", "Reduced", "Led", "Deployed".');
    const nQuant = parsed.quantified_count;
    const quantPts = Math.min(10, nQuant * 2.5);
    if (nQuant < 4) tips.push("Quantify results: users served, % faster, accuracy, team size, rank in a hackathon.");
    components.push(component("impact", "Impact & achievements", verbPts + quantPts, 20, tips));
  }

  {
    const tips: string[] = [];
    let pts = 0;
    const wc = parsed.word_count;
    if (wc >= 300 && wc <= 900) pts += 7;
    else if ((wc >= 180 && wc < 300) || (wc > 900 && wc <= 1300)) {
      pts += 4;
      tips.push(wc < 300 ? "Too short — add detail to projects and experience." : "Trim to the most relevant content; one page is ideal for students.");
    } else {
      pts += 1;
      tips.push(wc < 180 ? "Too short — a resume needs enough text to describe your work." : "Far too long. Keep it to one or two pages.");
    }
    const pages = parsed.page_count;
    if (pages === null || pages <= 2) pts += 3;
    else tips.push(`${pages} pages is too long. Keep it to one page, two at most.`);
    if (parsed.bullet_count >= 5 || parsed.achievement_lines >= 5) pts += 3;
    else tips.push("Use bullet points for experience and projects — they parse more reliably than paragraphs.");
    if (parsed.first_person_count <= 3) pts += 2;
    else tips.push('Drop "I" and "my" — write "Built a REST API", not "I built a REST API".');
    components.push(component("format", "Length & format", pts, 15, tips));
  }

  let total = components.reduce((s, c) => s + c.score, 0);
  // Everything after readability was measured on next to no text.
  if (textChars < 200) total = Math.min(total, 20);

  // The most valuable fixes first: the components furthest from full.
  const ranked = [...components].sort((a, b) => (a.score - a.max) - (b.score - b.max));
  const suggestions = ranked.flatMap((c) => c.tips).slice(0, 6);

  return { score: total, grade: gradeFor(total), components, suggestions };
}
