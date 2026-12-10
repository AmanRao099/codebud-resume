import type { Metadata, Viewport } from "next";
import { fontVariables } from "@/fonts";
import { HoneycombField } from "@/components/HoneycombField";
import { LogoWatermark } from "@/components/LogoWatermark";
import "@/styles/index.css";

export const metadata: Metadata = {
  title: { default: "MYCODEBUD Resume — Free resume screening for students", template: "%s | MYCODEBUD Resume" },
  description:
    "Upload your resume and get an instant ATS score with the exact fixes to make, then a review by the MyCodeBud team. Free for every student.",
  authors: [{ name: "Shiktra Technologies LLP" }],
  openGraph: {
    title: "MYCODEBUD Resume — Free resume screening for students",
    description: "Instant ATS score, line-by-line fixes, and a human review. Free.",
    siteName: "MYCODEBUD",
    type: "website",
    locale: "en_IN",
  },
};

export const viewport: Viewport = { themeColor: "#0C0A08", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${fontVariables}`}>
      <body className="min-h-screen text-foreground font-sans selection:bg-primary selection:text-primary-foreground antialiased">
        <HoneycombField />
        <LogoWatermark />
        {children}
      </body>
    </html>
  );
}
