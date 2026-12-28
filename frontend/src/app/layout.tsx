import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { Droplets } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AQUA-SCAN | Rooftop rainwater and solar assessment",
  description: "Estimate how much rainwater your roof can collect and how much solar electricity it can make.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b bg-card">
          <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold whitespace-nowrap">
              <Droplets className="size-5 text-primary" aria-hidden /> AQUA-SCAN
            </Link>
            <div className="flex items-center sm:gap-2">
              {[["/rainwater", "Rainwater"], ["/solar", "Solar"], ["/assessments", "History"]].map(([href, label]) => (
                <Link key={href} href={href} className={buttonVariants({ variant: "ghost", size: "lg" })}>{label}</Link>
              ))}
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t bg-card">
          <p className="mx-auto max-w-6xl px-4 py-4 text-sm text-muted-foreground">
            Estimates only, not an engineering design. Weather data by{" "}
            <a className="underline" href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0).
          </p>
        </footer>
      </body>
    </html>
  );
}
