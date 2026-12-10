import type { Metadata } from "next";
import { Brand } from "@/components/Brand";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <Brand />
      <h1 className="text-heading-lg mt-10">Privacy</h1>
      <div className="mt-6 space-y-4 text-body text-muted-foreground">
        <p><span className="text-foreground">What we keep.</span> Your account details (name, email, phone, college, branch, graduation year), the resume files you upload (your latest three), the text read from them and the analysis.</p>
        <p><span className="text-foreground">Who sees it.</span> You, and reviewers on the MyCodeBud team who verify resumes. Files are only ever sent to a signed-in owner or reviewer, never by a public link.</p>
        <p><span className="text-foreground">What is never done.</span> Your resume is not sold, not shared with other companies, and not used to train AI models. The score never uses your college, marks, name, gender or age.</p>
        <p><span className="text-foreground">Deleting.</span> Delete any resume from your dashboard and the file and its analysis are removed. To remove your whole account, ask the MyCodeBud team.</p>
        <p><span className="text-foreground">Cost.</span> The platform is free. There is nothing to buy and no payment details are ever asked for.</p>
      </div>
    </main>
  );
}
