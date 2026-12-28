import Link from "next/link";
import { CloudRain, Sun } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const kinds = [
  {
    href: "/rainwater", icon: CloudRain, title: "Rainwater", action: "Start rainwater assessment",
    text: "How much rain your roof could collect, a tank size, potential savings and a PDF report.",
  },
  {
    href: "/solar", icon: Sun, title: "Solar", action: "Start solar assessment",
    text: "How much electricity your roof could make, a system size, savings, payback and a PDF report.",
  },
];

export default function Home() {
  return (
    <div className="space-y-10 py-6">
      <section className="max-w-2xl space-y-5">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">What could your roof do?</h1>
        <p className="text-lg text-muted-foreground">
          Outline your roof on a satellite map. AQUA-SCAN combines its measured area with ten years of weather data for
          your location. Designed first for homes in Kerala.
        </p>
      </section>
      <ul className="grid gap-4 sm:grid-cols-2">
        {kinds.map(({ href, icon: Icon, title, action, text }) => (
          <li key={href}>
            <Card className="h-full shadow-sm">
              <CardContent className="space-y-3">
                <Icon className="size-8 text-primary" aria-hidden />
                <h2 className="text-xl font-semibold">{title}</h2>
                <p className="text-muted-foreground">{text}</p>
                <Link href={href} className={buttonVariants({ size: "lg" })}>{action}</Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
