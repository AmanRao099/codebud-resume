/*
 * AI experience: the shortlisting requirement. Pure, like the parser.
 *
 * Not part of the 100-point ATS score (that is a general guide to resume
 * quality); this is a separate yes / no a reviewer confirms. Where a term
 * appears decides what it proves:
 *
 *   work      an AI term inside the Experience section (job, internship)
 *   project   an AI term in Projects, Achievements (hackathons) or Activities
 *   skills    AI named only in Skills or Certifications: listed, not shown
 *   none      no AI term anywhere it counts
 *
 * work and project meet the requirement. Summary and Education never count:
 * "passionate about AI" or a degree in AI & DS is not experience of it.
 */

import type { AiEvidence, AiExperience } from "./types";

/*
 * Display name -> spellings. Matched case-insensitively with the same
 * boundaries as skills, except CASED spellings, which only count written in
 * that exact case ("AI", "ML": "ai" and "ml" are parts of other words).
 */
const AI_TERMS: [string, string[]][] = [
  ["Artificial Intelligence", ["artificial intelligence", "a.i."]],
  ["AI", ["AI", "AI/ML", "AIML", "GenAI", "Gen AI", "AI-powered", "AI-based", "AI-driven"]],
  ["Machine Learning", ["machine learning", "ML", "ML model", "ML models", "MLOps"]],
  ["Deep Learning", ["deep learning", "neural network", "neural networks", "CNN", "RNN", "LSTM", "GAN", "GANs"]],
  ["NLP", ["nlp", "natural language processing", "sentiment analysis", "text classification", "named entity recognition", "speech recognition"]],
  ["Computer Vision", ["computer vision", "opencv", "image classification", "object detection", "yolo", "image segmentation", "face recognition", "facial recognition"]],
  ["LLMs", ["llm", "llms", "large language model", "large language models", "gpt", "chatgpt", "openai", "bert", "llama", "gemini api", "prompt engineering", "fine-tuned", "fine-tuning", "fine tuning", "finetuned", "finetuning"]],
  ["Generative AI", ["generative ai", "rag", "retrieval-augmented", "retrieval augmented", "langchain", "llamaindex", "hugging face", "huggingface", "vector database", "pinecone", "faiss", "chromadb", "ollama", "stable diffusion", "diffusion model", "diffusion models"]],
  ["ML frameworks", ["tensorflow", "pytorch", "keras", "scikit-learn", "sklearn", "xgboost", "lightgbm"]],
  ["ML methods", ["reinforcement learning", "random forest", "logistic regression", "linear regression", "decision tree", "svm", "k-means", "predictive model", "predictive modelling", "predictive modeling", "classification model", "regression model", "recommendation system", "recommender system", "chatbot", "data science"]],
];

const CASED = new Set(["AI", "AI/ML", "AIML", "GenAI", "Gen AI", "AI-powered", "AI-based", "AI-driven", "ML", "ML model", "ML models", "MLOps", "CNN", "RNN", "LSTM", "GAN", "GANs"]);

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

const PATTERNS = AI_TERMS.flatMap(([display, spellings]) =>
  spellings.map((sp) => ({
    display,
    pattern: new RegExp(`(?<![A-Za-z0-9+#])${escapeRe(sp)}(?![A-Za-z0-9+#])`, CASED.has(sp) ? "" : "i"),
  })),
);

/** The AI term groups a line mentions, in vocabulary order. */
export function aiTermsIn(line: string): string[] {
  const out: string[] = [];
  for (const { display, pattern } of PATTERNS) {
    if (!out.includes(display) && pattern.test(line)) out.push(display);
  }
  return out;
}

const TIER: Record<string, AiEvidence["tier"]> = {
  experience: "work",
  projects: "project",
  achievements: "project",
  activities: "project",
  skills: "skills",
  certifications: "skills",
};

const MAX_EVIDENCE = 8;

/**
 * `sections` is the parser's split of the resume by heading. A resume with no
 * headings at all is read whole, and can at most reach "skills": without a
 * heading nothing says whether a line is a job or a list.
 */
export function aiExperience(sections: Map<string, string[]>, allLines: string[]): AiExperience {
  const evidence: AiEvidence[] = [];
  const terms = new Set<string>();
  const sources: [string, string[]][] = sections.size
    ? [...sections].filter(([key]) => key in TIER)
    : [["unsectioned", allLines.map((l) => l.trim()).filter(Boolean)]];

  for (const [section, lines] of sources) {
    const tier = TIER[section] || "skills";
    for (const line of lines) {
      const found = aiTermsIn(line);
      if (!found.length) continue;
      found.forEach((t) => terms.add(t));
      evidence.push({ section, tier, line: line.slice(0, 200), terms: found });
    }
  }

  const has = (t: AiEvidence["tier"]) => evidence.some((e) => e.tier === t);
  const level: AiExperience["level"] = has("work") ? "work" : has("project") ? "project" : has("skills") ? "skills" : "none";
  const rank = { work: 0, project: 1, skills: 2 } as const;
  return {
    level,
    meets: level === "work" || level === "project",
    terms: [...terms],
    // The strongest proof first, so a reviewer reads what decides it.
    evidence: evidence.sort((a, b) => rank[a.tier] - rank[b.tier]).slice(0, MAX_EVIDENCE),
  };
}

export const AI_LEVEL_LABELS: Record<AiExperience["level"], string> = {
  work: "AI work experience",
  project: "AI projects",
  skills: "AI in skills only",
  none: "No AI found",
};
