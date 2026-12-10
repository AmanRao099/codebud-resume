"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LogIn } from "lucide-react";
import { AuthCard, Field } from "@/components/AuthCard";
import { Notice } from "@/components/PageHeading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/client/api";
import type { SessionUser } from "@/lib/shared/types";

/** Only same-site paths: `next` must never send someone to another origin. */
function safeNext(raw: string | null, role: string) {
  const fallback = role === "admin" ? "/admin" : "/dashboard";
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (role === "admin" && !raw.startsWith("/admin")) return fallback;
  if (role === "student" && !raw.startsWith("/dashboard")) return fallback;
  return raw;
}

export function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { user } = await api<{ user: SessionUser }>("/api/auth/login", { method: "POST", json: { email, password } });
      window.location.href = safeNext(params.get("next"), user.role);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to see your resume score and review.">
      <form onSubmit={submit} className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          <LogIn strokeWidth={1.75} /> Sign in
        </Button>
      </form>
      <p className="text-body-sm text-muted-foreground text-center mt-6">
        New here? <Link href="/signup" className="text-primary hover:underline underline-offset-4">Create a free account</Link>
      </p>
      <p className="text-xs text-muted-foreground text-center mt-3">
        Forgot your password? Ask your placement coordinator or the MyCodeBud team to reset it.
      </p>
    </AuthCard>
  );
}
