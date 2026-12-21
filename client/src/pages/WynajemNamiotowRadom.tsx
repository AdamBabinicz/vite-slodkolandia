import { Helmet } from "react-helmet-async";
import { Link } from "wouter";
import { Phone, CalendarCheck, LayoutGrid, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/hooks/useLanguage";
import { PAGE_KEYS, getInternalRoutePath } from "@/config/paths";

export default function WynajemNamiotowRadom() {
  const { language, t } = useLanguage();

  const rows = [
    { name: "tentsLanding.r1Name", spec: "tentsLanding.r1Spec", price: "tentsLanding.r1Price" },
    { name: "tentsLanding.r2Name", spec: "tentsLanding.r2Spec", price: "tentsLanding.r2Price" },
    { name: "tentsLanding.r3Name", spec: "tentsLanding.r3Spec", price: "tentsLanding.r3Price" },
    { name: "tentsLanding.r4Name", spec: "tentsLanding.r4Spec", price: "tentsLanding.r4Price" },
    { name: "tentsLanding.r5Name", spec: "tentsLanding.r5Spec", price: "tentsLanding.r5Price" },
    { name: "tentsLanding.r6Name", spec: "tentsLanding.r6Spec", price: "tentsLanding.r6Price" },
  ];

  const faqs = [
    { q: "tentsLanding.q1", a: "tentsLanding.a1" },
    { q: "tentsLanding.q2", a: "tentsLanding.a2" },
    { q: "tentsLanding.q3", a: "tentsLanding.a3" },
    { q: "tentsLanding.q4", a: "tentsLanding.a4" },
  ];

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: t(f.q),
      acceptedAnswer: { "@type": "Answer", text: t(f.a) },
    })),
  };

  return (
    <section className="pt-24 pb-12 md:pt-28 md:pb-16 px-4 bg-gradient-to-b from-sky-50/70 to-white dark:from-slate-950 dark:to-slate-900">
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>

      <div className="max-w-5xl mx-auto space-y-12">
        <div className="text-center space-y-5">
          <Badge className="max-w-full whitespace-normal text-center bg-sky-100 text-sky-900 dark:bg-emerald-900/60 dark:text-emerald-200 px-3 py-1 text-xs font-semibold">
            {t("tentsLanding.badge")}
          </Badge>
          <h1 className="text-3xl md:text-5xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("tentsLanding.h1")}
          </h1>
          <p className="max-w-3xl mx-auto text-base md:text-lg text-slate-700 dark:text-slate-300 leading-relaxed">
            {t("tentsLanding.lead")}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button asChild size="lg" className="btn-gradient text-white font-semibold">
              <Link href={getInternalRoutePath(PAGE_KEYS.CONFIGURATOR, language)}>
                <LayoutGrid className="h-4 w-4 mr-2" aria-hidden="true" />
                {t("tentsLanding.ctaConfig")}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={getInternalRoutePath(PAGE_KEYS.CONTACT, language)}>
                <CalendarCheck className="h-4 w-4 mr-2" aria-hidden="true" />
                {t("tentsLanding.ctaContact")}
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <a href="tel:+48531890827">
                <Phone className="h-4 w-4 mr-2" aria-hidden="true" />
                {t("tentsLanding.ctaCall")}
              </a>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { src: "/img/n/1.avif", alt: "tentsLanding.alt1" },
            { src: "/img/n/2.avif", alt: "tentsLanding.alt2" },
            { src: "/img/n/32.avif", alt: "tentsLanding.alt3" },
          ].map((img, index) => (
            <div key={img.src} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
              <img
                src={img.src}
                alt={t(img.alt)}
                width={600}
                height={450}
                loading={index === 0 ? "eager" : "lazy"}
                decoding={index === 0 ? "sync" : "async"}
                {...({ fetchpriority: index === 0 ? "high" : "auto" } as object)}
                className="w-full aspect-[4/3] object-cover"
              />
            </div>
          ))}
        </div>

        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {t("tentsLanding.pricesTitle")}
            </h2>
            <div className="w-full">
              <table className="block md:table w-full text-sm text-left">
                <thead className="hidden md:table-header-group">
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                    <th className="py-2 pr-4">{t("tentsLanding.colItem")}</th>
                    <th className="py-2 pr-4">{t("tentsLanding.colDetails")}</th>
                    <th className="py-2 text-right">{t("tentsLanding.colPrice")}</th>
                  </tr>
                </thead>
                <tbody className="block md:table-row-group">
                  {rows.map((r) => (
                    <tr
                      key={r.name}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3 md:table-row border-b border-slate-100 dark:border-slate-800 last:border-b-0 text-slate-800 dark:text-slate-200"
                    >
                      <td className="font-semibold md:table-cell md:py-3 md:pr-4">{t(r.name)}</td>
                      <td className="order-3 w-full text-xs text-slate-600 dark:text-slate-300 md:order-none md:w-auto md:text-sm md:table-cell md:py-3 md:pr-4">
                        {t(r.spec)}
                      </td>
                      <td className="order-2 font-bold text-sky-800 dark:text-emerald-400 whitespace-nowrap tabular-nums md:order-none md:table-cell md:py-3 md:text-right">
                        {t(r.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white text-center">
            {t("tentsLanding.faqTitle")}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqs.map((f) => (
              <Card key={f.q} className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
                <CardContent className="p-5 space-y-2">
                  <h3 className="font-semibold text-slate-900 dark:text-white flex items-start gap-2">
                    <CheckCircle2 className="h-5 w-5 text-sky-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{t(f.q)}</span>
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-7">
                    {t(f.a)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}