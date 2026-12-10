"use client";

import { useState } from "react";
import { Ban, KeyRound, RotateCcw, UserPlus } from "lucide-react";
import { Field } from "@/components/AuthCard";
import { Notice, PageHeading } from "@/components/PageHeading";
import { PasswordForm } from "@/components/PasswordForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, timeAgo, useApi } from "@/lib/client/api";

interface Admins {
  me: string;
  can_manage: boolean;
  rows: { id: string; name: string; email: string; is_owner: boolean; disabled: boolean; created_at: string; last_login_at: string | null }[];
}

export default function AdminSettings() {
  const { data, reload } = useApi<Admins>("/api/admin/admins");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: React.ReactNode } | null>(null);

  const showPassword = (who: string, password: string) =>
    setMsg({ tone: "success", text: <>Password for {who}: <code className="numeric text-foreground bg-carbon-input px-1.5 py-0.5 rounded-sm select-all">{password}</code> Share it privately; it is not shown again.</> });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy("add");
    setMsg(null);
    try {
      const res = await api<{ password: string }>("/api/admin/admins", { method: "POST", json: { name, email } });
      showPassword(email, res.password);
      setName("");
      setEmail("");
      await reload();
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function act(id: string, who: string, action: "disable" | "enable" | "reset_password") {
    if (action !== "enable" && !window.confirm(action === "disable" ? `Disable ${who}?` : `Reset ${who}'s password?`)) return;
    setBusy(id + action);
    setMsg(null);
    try {
      const res = await api<{ password?: string }>(`/api/admin/admins/${id}`, { method: "PATCH", json: { action } });
      if (res.password) showPassword(who, res.password);
      await reload();
    } catch (err) {
      setMsg({ tone: "error", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeading title="Settings" subtitle="Your password and the review team" />
      <div className="grid xl:grid-cols-2 gap-6 items-start">
        <section className="rounded-xl border bg-card shadow-elev-2 p-6">
          <h3 className="text-heading-sm mb-1">Reviewers</h3>
          <p className="text-body-sm text-muted-foreground mb-4">
            {data?.can_manage ? "Add the people who verify resumes. Each gets a one-time password to change after signing in." : "Only the owner account can add or remove reviewers."}
          </p>
          {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
          <ul className="divide-y divide-border border-y border-border">
            {(data?.rows || []).map((a) => (
              <li key={a.id} className={`flex items-center gap-3 py-3 ${a.disabled ? "opacity-60" : ""}`}>
                <span className="w-8 h-8 rounded-md bg-primary/15 text-primary flex items-center justify-center text-xs font-bold shrink-0">{a.name.charAt(0).toUpperCase()}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-medium truncate">
                    {a.name}
                    {a.is_owner && <span className="ml-2 text-[11px] text-primary">owner</span>}
                    {a.id === data?.me && <span className="ml-2 text-[11px] text-muted-foreground">you</span>}
                    {a.disabled && <span className="ml-2 text-[11px] text-signal-400">disabled</span>}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">{a.email} · last sign-in {timeAgo(a.last_login_at)}</p>
                </div>
                {data?.can_manage && !a.is_owner && a.id !== data.me && (
                  <div className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" title="Reset password" onClick={() => act(a.id, a.email, "reset_password")} loading={busy === a.id + "reset_password"}><KeyRound strokeWidth={1.5} /></Button>
                    {a.disabled ? (
                      <Button size="icon-sm" variant="ghost" title="Enable" onClick={() => act(a.id, a.email, "enable")} loading={busy === a.id + "enable"}><RotateCcw strokeWidth={1.5} /></Button>
                    ) : (
                      <Button size="icon-sm" variant="ghost" title="Disable" onClick={() => act(a.id, a.email, "disable")} loading={busy === a.id + "disable"}><Ban strokeWidth={1.5} /></Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {data?.can_manage && (
            <form onSubmit={add} className="mt-5 grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
              <Field label="Name" htmlFor="a-name"><Input id="a-name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Email" htmlFor="a-email"><Input id="a-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Button type="submit" loading={busy === "add"}><UserPlus strokeWidth={1.5} /> Add</Button>
            </form>
          )}
        </section>
        <section className="rounded-xl border bg-card shadow-elev-2 p-6">
          <h3 className="text-heading-sm mb-4">Your password</h3>
          <PasswordForm />
        </section>
      </div>
    </>
  );
}
