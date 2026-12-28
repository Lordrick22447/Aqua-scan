import Link from "next/link";
import { CloudRain, FileText, MapPin, SquareDashedMousePointer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const steps = [
  { icon: MapPin, title: "Find your property", text: "Search for the address or pick it on a satellite map." },
  { icon: SquareDashedMousePointer, title: "Outline the roof", text: "Mark its corners. The area comes from their real coordinates." },
  { icon: CloudRain, title: "Check the rain and sun", text: "See ten years of historical rainfall and sunlight for that location." },
  { icon: FileText, title: "Get your estimate", text: "Harvestable water, a tank size, solar potential and a PDF report." },
];

export default function Home() {
  return (
    <div className="space-y-12 py-6">
      <section className="max-w-2xl space-y-5">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">How much rainwater could your roof collect?</h1>
        <p className="text-lg text-muted-foreground">
          AQUA-SCAN combines your roof&apos;s measured area with historical rainfall for your location. Designed first for
          homes in Kerala.
        </p>
        <Link href="/assessment/new" className={buttonVariants({ size: "lg", className: "h-11 px-5 text-base" })}>
          Start an assessment
        </Link>
      </section>
      <section aria-label="How it works">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title}>
              <Card className="h-full shadow-sm">
                <CardContent className="space-y-2">
                  <Icon className="size-6 text-primary" aria-hidden />
                  <h2 className="font-medium">{i + 1}. {title}</h2>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
