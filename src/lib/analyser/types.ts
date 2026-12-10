/*
 * Shapes the analyser produces. Shared by server routes and client pages, so
 * this file must stay free of Node-only imports.
 */

export type ResumeKind = "pdf" | "docx";

export interface EducationEntry {
  line: string;
  degree: string;
  score?: string;
  year?: string;
}

export interface ParsedResume {
  name: string | null;
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  github: string | null;
  skills: string[];
  education: EducationEntry[];
  sections_found: string[];
  experience_count: number;
  project_count: number;
  certification_count: number;
  summary: string | null;
  word_count: number;
  page_count: number | null;
  bullet_count: number;
  achievement_lines: number;
  action_verbs: string[];
  quantified_count: number;
  first_person_count: number;
  /** The AI shortlisting check. Absent on resumes analysed before it existed. */
  ai?: AiExperience;
}

export interface AiEvidence {
  /** The section the line sits in, or "unsectioned" for a resume without headings. */
  section: string;
  tier: "work" | "project" | "skills";
  line: string;
  terms: string[];
}

export interface AiExperience {
  level: "work" | "project" | "skills" | "none";
  /** AI work or AI projects: the shortlisting requirement holds. */
  meets: boolean;
  terms: string[];
  evidence: AiEvidence[];
}

export interface AtsComponent {
  key: string;
  label: string;
  score: number;
  max: number;
  tips: string[];
}

export interface AtsResult {
  score: number;
  grade: "Excellent" | "Good" | "Fair" | "Needs work";
  components: AtsComponent[];
  suggestions: string[];
}

export type CaptionTone = "good" | "warn" | "bad" | "info";

export type CaptionArea =
  | "readability"
  | "contact"
  | "sections"
  | "skills"
  | "education"
  | "impact"
  | "format"
  | "ai"
  | "integrity";

/**
 * One finding of the analyser, phrased for a person. The admin verifying a
 * resume marks each caption confirmed or incorrect, so every caption has a
 * stable key that survives a re-analysis of the same file.
 */
export interface Caption {
  key: string;
  area: CaptionArea;
  tone: CaptionTone;
  text: string;
  /** Integrity captions are for reviewers only, never shown to the student. */
  admin_only?: boolean;
}

export interface Analysis {
  kind: ResumeKind;
  text: string;
  parsed: ParsedResume;
  ats: AtsResult;
  captions: Caption[];
}

export const SECTION_LABELS: Record<string, string> = {
  summary: "Summary",
  education: "Education",
  experience: "Experience",
  projects: "Projects",
  skills: "Skills",
  certifications: "Certifications",
  achievements: "Achievements",
  activities: "Activities",
};
