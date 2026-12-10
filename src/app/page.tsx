import Link from "next/link";
import { ArrowRight, FileCheck2, ScanSearch, ShieldCheck, Upload, UserCheck } from "lucide-react";
import { Brand } from "@/components/Brand";
import { HoneycombBand } from "@/components/HoneycombField";
import { ScoreRing } from "@/components/ScoreRing";
import { ScoreBreakdown } from "@/components/ScoreBreakdown";
import { Button } from "@/components/ui/button";
import { currentUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const SAMPLE = [
  { key: "parseability", label: "Readable by ATS", score: 10, max: 10, tips: [] },
  { key: "contact", label: "Contact details", score: 15, max: 15, tips: [] },
  { key: "sections", label: "Standard sections", score: 22, max: 25, tips: [] },
  { key: "skills", label: "Technical skills", score: 14, max: 15, tips: [] },
  { key: "impact", label: "Impact & achievements", score: 11, max: 20, tips: [] },
  { key: "format", label: "Length & format", score: 12, max: 15, tips: [] },
];

const CHECKS = [
  { title: "Readable by ATS", body: "Is there real text a hiring system can read, or is it a scanned picture?" },
  { title: "Contact details", body: "Email, phone, LinkedIn and GitHub, where a recruiter looks for them." },
  { title: "Standard sections", body: "Education, Skills, Projects and Experience under headings an ATS finds." },
  { title: "Technical skills", body: "Over 120 languages, frameworks and tools recognised by name." },
  { title: "Impact", body: "Bullets that open with action verbs and show numbers, not duties." },
  { title: "Length & format", body: "One to two pages, bullet points, no first person." },
];

export default async function Landing() {
  let home: string | null = null;
  try {
    const me = await currentUser();
    home = me ? (me.role === "admin" ? "/admin" : "/dashboard") : null;
  } catch {
    home = null; // database unreachable: still show the page
  }

  return (
    <div className="relative min-h-screen">
      <header className="sticky top-0 z-30 h-16 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="mx-auto max-w-6xl h-full flex items-center justify-between px-4 lg:px-8">
          <Brand />
          <nav className="flex items-center gap-2">
            {home ? (
              <Link href={home}><Button size="sm">Open dashboard</Button></Link>
            ) : (
              <>
                <Link href="/login"><Button size="sm" variant="ghost">Sign in</Button></Link>
                <Link href="/signup"><Button size="sm">Get started free</Button></Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <section className="relative">
          <HoneycombBand top="0" height={560} />
          <div className="relative z-10 mx-auto max-w-6xl px-4 lg:px-8 pt-16 pb-20 lg:pt-24 grid lg:grid-cols-[1.15fr_1fr] gap-12 items-center">
            <div>
              <p className="text-label text-primary">Free for every student</p>
              <h1 className="text-display-lg lg:text-display-xl mt-4 measure-heading">
                Get your resume past the <span className="text-primary">ATS</span>.
              </h1>
              <p className="text-body-lg text-muted-foreground mt-5 measure-body">
                Upload your resume and see in seconds how a hiring system reads it: a score out of 100, every gap it found,
                and the exact fix for each. Then a reviewer from the MyCodeBud team checks it by hand.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={home || "/signup"}>
                  <Button size="lg" className="group">
                    {home ? "Go to my dashboard" : "Check my resume"}
                    <ArrowRight className="transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                  </Button>
                </Link>
                {!home && (
                  <Link href="/login"><Button size="lg" variant="outline">I have an account</Button></Link>
                )}
              </div>
              <p className="text-body-sm text-muted-foreground mt-5">PDF or Word (.docx), up to 4 MB. No card, no plan, no trial.</p>
            </div>

            <div className="rounded-2xl border bg-card shadow-elev-3 p-6">
              <div className="flex items-center gap-5">
                <ScoreRing score={84} label="Good" size={120} />
                <div className="min-w-0">
                  <p className="text-label">Sample report</p>
                  <p className="text-heading-md mt-1">Priya_Sharma.pdf</p>
                  <p className="text-body-sm text-muted-foreground mt-1">18 skills recognised · 1 page · 2 projects</p>
                </div>
              </div>
              <div className="mt-6"><ScoreBreakdown components={SAMPLE} /></div>
              <div className="mt-5 rounded-md border border-ember-500/30 bg-ember-500/5 px-3 py-2.5 text-body-sm">
                <span className="text-ember-500 font-medium">Top fix: </span>
                Quantify results: users served, % faster, accuracy, team size, rank in a hackathon.
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 lg:px-8 py-16 border-t border-border">
          <p className="text-label">How it works</p>
          <div className="mt-6 grid md:grid-cols-3 gap-4">
            {[
              { Icon: Upload, title: "Upload", body: "Drop in your PDF or .docx. It is stored privately: only you and the review team can open it." },
              { Icon: ScanSearch, title: "Instant analysis", body: "The analyser reads it like an ATS: contact, sections, skills, impact and format, scored out of 100." },
              { Icon: UserCheck, title: "Human review", body: "A reviewer checks every finding against your resume and marks it Verified, or tells you what to change." },
            ].map(({ Icon, title, body }, i) => (
              <div key={title} className="rounded-xl border bg-card p-6 shadow-elev-1 hover:border-carbon-border-hi">
                <div className="flex items-center gap-3">
                  <span className="size-9 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <Icon size={18} strokeWidth={1.5} />
                  </span>
                  <span className="numeric text-xs text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="text-heading-md mt-4">{title}</h3>
                <p className="text-body-sm text-muted-foreground mt-2">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 lg:px-8 py-16 border-t border-border">
          <div className="grid lg:grid-cols-[1fr_2fr] gap-10">
            <div>
              <p className="text-label">What is checked</p>
              <h2 className="text-heading-lg mt-3">Six things every ATS looks for</h2>
              <p className="text-body text-muted-foreground mt-3">
                College, CGPA, name and age are never scored. The score measures what you can fix.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {CHECKS.map((c) => (
                <div key={c.title} className="flex gap-3 rounded-lg border bg-card/60 p-4">
                  <FileCheck2 size={18} strokeWidth={1.5} className="text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="text-heading-sm !text-[15px]">{c.title}</p>
                    <p className="text-body-sm text-muted-foreground mt-1">{c.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 lg:px-8 pb-20">
          <div className="rounded-2xl border border-primary/20 bg-card shadow-glow-brass px-6 py-10 lg:px-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <ShieldCheck size={28} strokeWidth={1.5} className="text-primary shrink-0" />
              <div>
                <h2 className="text-heading-lg">Free. Completely.</h2>
                <p className="text-body text-muted-foreground mt-2 measure-body">
                  No premium tier, no paywalled tips, no card. Your resume is never sold or shared outside the review team, and you can delete it at any time.
                </p>
              </div>
            </div>
            <Link href={home || "/signup"}><Button size="lg">{home ? "Open dashboard" : "Create free account"}</Button></Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>A MYCODEBUD platform · Shiktra Technologies LLP</span>
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
        </div>
      </footer>
    </div>
  );
}
