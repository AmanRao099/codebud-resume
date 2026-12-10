"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Field } from "@/components/AuthCard";
import { HiveLoaderScreen } from "@/components/HiveLoader";
import { Notice, PageHeading } from "@/components/PageHeading";
import { PasswordForm } from "@/components/PasswordForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, useApi } from "@/lib/client/api";

interface Profile {
  name: string;
  email: string;
  phone: string;
  college: string;
  branch: string;
  grad_year: number | null;
}

export default function StudentSettings() {
  const { data, loading } = useApi<{ profile: Profile }>("/api/me");
  const [f, setF] = useState({ name: "", phone: "", college: "", branch: "", grad_year: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    const p = data?.profile;
    if (p) setF({ name: p.name, phone: p.phone, college: p.college, branch: p.branch, grad_year: p.grad_year ? String(p.grad_year) : "" });
  }, [data]);

  if (loading && !data) return <HiveLoaderScreen />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/me", { method: "PATCH", json: { ...f, grad_year: f.grad_year ? Number(f.grad_year) : null } });
      setMsg({ tone: "success", text: "Saved." });
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="px-4 lg:px-8 py-8 mx-auto max-w-3xl">
      <PageHeading title="Settings" subtitle="Your details, as reviewers see them." />
      <div className="space-y-6">
        <section className="rounded-xl border bg-card shadow-elev-2 p-6">
          <h3 className="text-heading-sm mb-4">Profile</h3>
          <form onSubmit={save} className="space-y-4">
            {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Full name" htmlFor="name"><Input id="name" required minLength={2} value={f.name} onChange={set("name")} /></Field>
              <Field label="Email" htmlFor="email" hint="Ask the MyCodeBud team to change your email."><Input id="email" value={data?.profile.email || ""} disabled /></Field>
              <Field label="Phone" htmlFor="phone"><Input id="phone" type="tel" value={f.phone} onChange={set("phone")} /></Field>
              <Field label="College" htmlFor="college"><Input id="college" value={f.college} onChange={set("college")} /></Field>
              <Field label="Branch / course" htmlFor="branch"><Input id="branch" value={f.branch} onChange={set("branch")} /></Field>
              <Field label="Graduation year" htmlFor="grad_year"><Input id="grad_year" type="number" min={2000} max={2100} value={f.grad_year} onChange={set("grad_year")} /></Field>
            </div>
            <Button type="submit" loading={busy}><Save strokeWidth={1.5} /> Save</Button>
          </form>
        </section>
        <section className="rounded-xl border bg-card shadow-elev-2 p-6">
          <h3 className="text-heading-sm mb-4">Password</h3>
          <PasswordForm />
        </section>
      </div>
    </main>
  );
}
