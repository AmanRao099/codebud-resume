import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
      <p className="text-label">404</p>
      <h1 className="text-heading-lg mt-2">This page is not here</h1>
      <p className="text-body text-muted-foreground mt-2">The link may be old, or the resume may have been replaced.</p>
      <Link href="/" className="mt-6"><Button>Back to start</Button></Link>
    </main>
  );
}
