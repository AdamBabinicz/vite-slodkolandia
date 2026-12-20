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
                  width={1280}
                  height={960}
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

          <div className="text-center mt-12">
            <Link href={offerPathForLink}>
              <Button
                size="lg"
                className="btn-gradient text-white px-8 py-4 text-lg font-semibold hover:shadow-lg transition-all"
              >
                {t("services.seeAll")}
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

      <CallToAction />

      <section className="py-16 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { number: "500+", labelKey: "home.stats.eventsOrganized" },
              { number: "50+", labelKey: "home.stats.happyClientsMonthly" },
              { number: String(new Date().getFullYear() - 2014), labelKey: "home.stats.yearsExperience" },
              { number: "100 km", labelKey: "home.stats.serviceRadius" },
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
