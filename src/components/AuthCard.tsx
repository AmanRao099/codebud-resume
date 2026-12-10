import { Card, CardContent } from "@/components/ui/card";
import { HoneycombBand } from "@/components/HoneycombField";

/** The platform's auth layout: one card on the comb, brand on top. */
export function AuthCard({ title, subtitle, children, wide }: { title: string; subtitle: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="relative min-h-screen flex items-center justify-center px-4 py-12">
      <HoneycombBand top="0" height={520} />
      <Card className={`relative z-10 w-full ${wide ? "max-w-xl" : "max-w-md"} px-6 sm:px-8 py-10`}>
        <CardContent className="p-0">
          <a href="/" className="flex flex-col items-center mb-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/logo.png" alt="" className="w-9 h-9 object-contain mb-4" />
            <h1 className="text-heading-lg text-foreground">MYCODEBUD</h1>
            <p className="text-label mt-1.5">Resume Screening</p>
          </a>
          <h2 className="text-heading-md text-center">{title}</h2>
          <p className="text-body-sm text-muted-foreground text-center mt-1.5 mb-6">{subtitle}</p>
          {children}
        </CardContent>
      </Card>
    </main>
  );
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-body-sm font-medium text-foreground">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
