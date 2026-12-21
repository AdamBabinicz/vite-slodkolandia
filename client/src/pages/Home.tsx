import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Star,
  Calendar,
  Award,
  Shield,
  Clock,
  Heart,
} from "lucide-react";
import AttractionCard from "@/components/AttractionCard";
import CallToAction from "@/components/CallToAction";
import { attractions } from "@/data/attractions";
import { heroImages } from "@/data/stockPhotos";
import { useLanguage } from "@/hooks/useLanguage";
import { PAGE_KEYS, getInternalRoutePath } from "@/config/paths";

export default function Home() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [mountExtraSlides, setMountExtraSlides] = useState(false);
  const { t, language } = useLanguage();

  useEffect(() => {
    const prepTimer = setTimeout(() => setMountExtraSlides(true), 4200);
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroImages.length);
    }, 5000);

    return () => {
      clearTimeout(prepTimer);
      clearInterval(timer);
    };
  }, []);

  const featuredAttractions = attractions.slice(0, 6);

  const contactPathForLink = getInternalRoutePath(PAGE_KEYS.CONTACT, language);
  const offerPathForLink = getInternalRoutePath(PAGE_KEYS.OFFER, language);

  return (
    <>
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0">
          {heroImages.map((image, index) => {
            if (index > 0 && !mountExtraSlides) return null;
            return (
              <div
                key={index}
                className={`absolute inset-0 transition-opacity duration-1000 ${
                  index === currentSlide ? "opacity-100" : "opacity-0"
                }`}
              >
                <img
                  src={image}
                  alt={`Event setup ${index + 1}`}
                  width={900}
                  height={676}
                  className="w-full h-full object-cover"
                  loading={index === 0 ? "eager" : "lazy"}
                  decoding="async"
                  {...({ fetchpriority: index === 0 ? "high" : "auto" } as object)}
                />
                <div className="absolute inset-0 hero-gradient"></div>
              </div>
            );
          })}
        </div>

        <div className="relative z-10 text-center text-white px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
          <div>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-6 leading-tight">
              <span className="brand-title-home-main">
                {t("hero.title")?.split(" wita:")[0]}
              </span>
              {t("hero.title")?.includes(" wita:") && (
                <span className="brand-title-home-suffix"> wita:</span>
              )}
            </h1>
            <div className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-amber-300 mb-6">
              {t("hero.subtitle")}
            </div>

            <p className="text-xl sm:text-2xl mb-8 text-white/90 font-medium">
              {t("hero.description")}
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Link href={offerPathForLink}>
                <Button
                  size="lg"
                  className="bg-white text-sky-800 px-8 py-4 rounded-full text-lg font-semibold hover:bg-slate-100 transition-all transform hover:scale-105 shadow-lg"
                >
                  <Star className="h-5 w-5 mr-2" />
                  {t("hero.seeOffer")}
                </Button>
              </Link>
              <Link href={contactPathForLink}>
                <Button
                  variant="outline"
                  size="lg"
                  className="border-2 bg-sky-800 border-white text-white hover:bg-white hover:text-sky-800 dark:hover:bg-slate-100 dark:hover:text-sky-900 px-8 py-4 rounded-full text-lg font-semibold transition-all transform hover:scale-105"
                >
                  <Calendar className="h-5 w-5 mr-2" />
                  {t("hero.askDate")}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-slate-100 mb-4">
              {t("services.title")}
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto">
              {t("services.description")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredAttractions.map((attraction, index) => (
              <AttractionCard
                key={attraction.id}
                attraction={attraction}
                index={index}
              />
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-4 mt-12">
            <Link href={offerPathForLink}>
              <Button
                size="lg"
                className="btn-gradient text-white px-8 py-4 text-lg font-semibold hover:shadow-lg transition-all"
              >
                {t("services.seeAll")}
              </Button>
            </Link>
            <Link href={getInternalRoutePath(PAGE_KEYS.TENTS_LANDING, language)}>
              <Button
                size="lg"
                variant="outline"
                className="px-8 py-4 text-lg font-semibold border-sky-700 text-sky-800 hover:bg-sky-50 hover:text-sky-900 dark:border-emerald-400 dark:text-emerald-300 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-200"
              >
                {t("home.tentsCta")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-20 bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-slate-950 dark:to-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-slate-800 dark:text-slate-100 mb-4">
              {t("whyUs.title")}
            </h2>
            <p className="text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto">
              {t("whyUs.description")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                icon: <Award className="h-8 w-8 text-sky-600 dark:text-sky-400" />,
                titleKey: "whyUs.experience",
                descriptionKey: "whyUs.experienceDesc",
                color: "bg-sky-100 dark:bg-sky-950",
              },
              {
                icon: <Shield className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />,
                titleKey: "whyUs.safety",
                descriptionKey: "whyUs.safetyDesc",
                color: "bg-emerald-100 dark:bg-emerald-950",
              },
              {
                icon: <Clock className="h-8 w-8 text-amber-600 dark:text-amber-400" />,
                titleKey: "whyUs.punctuality",
                descriptionKey: "whyUs.punctualityDesc",
                color: "bg-amber-100 dark:bg-amber-950",
              },
              {
                icon: <Heart className="h-8 w-8 text-purple-600 dark:text-purple-400" />,
                titleKey: "whyUs.individual",
                descriptionKey: "whyUs.individualDesc",
                color: "bg-purple-100 dark:bg-purple-950",
              },
            ].map((feature, index) => (
              <div key={index} className="text-center">
                <div
                  className={`w-20 h-20 ${feature.color} rounded-full flex items-center justify-center mx-auto mb-6`}
                >
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-3">
                  {t(feature.titleKey)}
                </h3>
                <p className="text-slate-600 dark:text-slate-300">{t(feature.descriptionKey)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400 mb-2">
              {t("home.booking.eyebrow", { year: new Date().getFullYear() })}
            </p>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 mb-3">
              {t("home.booking.title")}
            </h2>
            <p className="text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
              {t("home.booking.subtitle")}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { step: "1", titleKey: "home.booking.step1Title", descKey: "home.booking.step1Desc" },
              { step: "2", titleKey: "home.booking.step2Title", descKey: "home.booking.step2Desc" },
              { step: "3", titleKey: "home.booking.step3Title", descKey: "home.booking.step3Desc" },
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-6"
              >
                <div className="w-10 h-10 rounded-full bg-sky-700 text-white font-bold flex items-center justify-center mb-4">
                  {s.step}
                </div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-2">
                  {t(s.titleKey)}
                </h3>
                <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
                  {t(s.descKey)}
                </p>
              </div>
            ))}
          </div>
          <div className="text-center mt-8">
            <Link href={getInternalRoutePath(PAGE_KEYS.CONFIGURATOR, language)}>
              <Button
                variant="outline"
                size="lg"
                className="font-semibold border-sky-700 text-sky-800 hover:bg-sky-50 hover:text-sky-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                {t("home.booking.cta")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 mb-3">
              {t("reviews.pageTitle")}
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
              {t("reviews.sourceGoogle")}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {["kromer", "nowywy", "holmes"].map((key) => (
              <figure
                key={key}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
              >
                <div>
                  <div
                    className="flex items-center gap-0.5 text-amber-500 mb-3"
                    role="img"
                    aria-label={t("home.reviews.ratingLabel")}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} aria-hidden="true" className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <blockquote className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed mb-4">
                    {t("home.reviews.quote", { text: t(`reviews.${key}.text`) })}
                  </blockquote>
                </div>
                <figcaption className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t(`reviews.${key}.author`)} • {t(`reviews.${key}.details`)}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="text-center mt-8">
            <Link href={getInternalRoutePath(PAGE_KEYS.REVIEWS, language)}>
              <Button
                variant="outline"
                size="lg"
                className="font-semibold border-sky-700 text-sky-800 hover:bg-sky-50 hover:text-sky-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                {t("home.reviews.cta")}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 text-center mb-10">
            {t("home.faq.title")}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((num) => (
              <div
                key={num}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-6"
              >
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-2">
                  {t(`home.faq.q${num}`)}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t(`home.faq.a${num}`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CallToAction />

      <section className="py-16 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { number: "500+", labelKey: "home.stats.eventsOrganized" },
              { number: "50+", labelKey: "home.stats.happyClientsMonthly" },
              { number: String(new Date().getFullYear() - 2014), labelKey: "home.stats.yearsExperience" },
              { number: "30 / 100 km", labelKey: "home.stats.serviceRadius" },
            ].map((stat, index) => (
              <div key={index} className="text-center">
                <div className="text-3xl md:text-4xl font-bold text-sky-700 dark:text-emerald-400 mb-2">
                  {stat.number}
                </div>
                <div className="text-slate-600 dark:text-slate-300 text-sm md:text-base">
                  {t(stat.labelKey)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
