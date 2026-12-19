import { Link } from "wouter";
import { AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";

export default function NotFound() {
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <section className="min-h-[60vh] w-full flex items-center justify-center px-4 py-16">
      <Card className="w-full max-w-md shadow-md">
        <CardContent className="pt-6 text-center space-y-4">
          <div className="flex flex-col items-center gap-3">
            <AlertCircle className="h-10 w-10 text-red-500" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {isEn ? "404 — Page Not Found" : "404 — Strona nie istnieje"}
            </h1>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isEn
              ? "The address you entered does not exist or has been moved."
              : "Podany adres nie istnieje lub został przeniesiony."}
          </p>

          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-md bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors"
            >
              {isEn ? "Back to Home" : "Wróć na stronę główną"}
            </Link>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
