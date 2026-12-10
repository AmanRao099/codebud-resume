import type { AtsResult, Caption, ParsedResume, ResumeKind } from "@/lib/analyser/types";

export type Role = "student" | "admin";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** Admins only: may create and disable other admins. */
  is_owner?: boolean;
}

export type ReviewStatus = "pending" | "verified" | "needs_changes" | "rejected";

export const REVIEW_LABELS: Record<ReviewStatus, string> = {
  pending: "Pending review",
  verified: "Verified",
  needs_changes: "Needs changes",
  rejected: "Rejected",
};

export type CaptionCheck = "confirmed" | "incorrect";

export interface Review {
  status: ReviewStatus;
  remarks?: string;
  checks?: Record<string, CaptionCheck>;
  score_override?: number | null;
  reviewer_id?: string;
  reviewer_name?: string;
  reviewed_at?: string;
}

/** A resume as the API returns it. `text` only on the admin detail view. */
export interface ResumeView {
  id: string;
  user_id: string;
  filename: string;
  kind: ResumeKind;
  size: number;
  uploaded_at: string;
  is_current: boolean;
  parsed: ParsedResume;
  ats: AtsResult;
  captions: Caption[];
  review: Review;
  /** The score that counts: the reviewer's override if set, else the analyser's. */
  final_score: number;
  text?: string;
  analyser_version?: number;
}

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  college?: string;
  branch?: string;
  grad_year?: number;
  created_at: string;
  last_login_at?: string;
  disabled?: boolean;
}
