"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { AuthCard, Field } from "@/components/AuthCard";
import { Notice } from "@/components/PageHeading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/client/api";

const YEAR = new Date().getFullYear();

export default function SignupPage() {
  const [f, setF] = useState({ name: "", email: "", password: "", phone: "", college: "", branch: "", grad_year: "" });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/signup", {
        method: "POST",
        json: { ...f, grad_year: f.grad_year ? Number(f.grad_year) : undefined, consent },
      });
      window.location.href = "/dashboard";
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <AuthCard wide title="Create your free account" subtitle="Takes a minute. No card, no plan, nothing to pay.">
      <form onSubmit={submit} className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Full name" htmlFor="name">
            <Input id="name" autoComplete="name" required minLength={2} maxLength={80} value={f.name} onChange={set("name")} />
          </Field>
          <Field label="Phone (optional)" htmlFor="phone">
            <Input id="phone" type="tel" autoComplete="tel" maxLength={20} value={f.phone} onChange={set("phone")} />
          </Field>
        </div>
        <Field label="Email" htmlFor="email" hint="Use the email on your resume, so the reviewer can match them.">
          <Input id="email" type="email" autoComplete="email" required value={f.email} onChange={set("email")} />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <Input id="password" type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={set("password")} />
        </Field>
        <Field label="College" htmlFor="college">
          <Input id="college" required minLength={2} maxLength={120} value={f.college} onChange={set("college")} />
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Branch / course (optional)" htmlFor="branch">
            <Input id="branch" maxLength={80} placeholder="e.g. B.E. CSE" value={f.branch} onChange={set("branch")} />
          </Field>
          <Field label="Graduation year (optional)" htmlFor="grad_year">
            <Input id="grad_year" type="number" min={2000} max={YEAR + 8} placeholder={String(YEAR + 1)} value={f.grad_year} onChange={set("grad_year")} />
          </Field>
        </div>
        <label className="flex items-start gap-2.5 text-body-sm text-muted-foreground font-normal cursor-pointer">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required className="mt-1 size-4 accent-[var(--brass-500)]" />
          <span>
            I agree that my resume is stored and read by the MyCodeBud review team to verify it. It is not shared with anyone else, and I can delete it at any time. <Link href="/privacy" className="text-primary hover:underline underline-offset-4">Privacy</Link>
          </span>
        </label>
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!consent}>
          <UserPlus strokeWidth={1.75} /> Create account
        </Button>
      </form>
      <p className="text-body-sm text-muted-foreground text-center mt-6">
        Already have an account? <Link href="/login" className="text-primary hover:underline underline-offset-4">Sign in</Link>
      </p>
    </AuthCard>
  );
}
