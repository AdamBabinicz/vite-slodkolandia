import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
} from "react";
import { Language, PageKey, defaultLang as appDefaultLang, supportedLngs, findPageKeyByLocalizedPath } from "@/config/paths";

interface LanguageContextType {
  language: Language;
  setLanguage: (
    lang: Language,
    options?: { preventNavigation?: boolean }
  ) => void;
  t: (
    key: string,
    replacements?: Record<string, string | number | undefined | null>,
    fallback?: string
  ) => string;
  isLanguageInitialized: boolean;
}

const plTranslations: Record<string, string> = {
    "currencyUnit.pln": "zł",
    "common.close": "Zamknij",
    "nav.home": "Start",
    "nav.about": "O Nas",
    "nav.offer": "Oferta",
    "nav.photo": "Foto",
    "nav.pricing": "Cennik",
    "nav.contact": "Kontakt", "nav.configurator": "Konfigurator", "configurator.items.tent6x6": "Namiot imprezowy 6×6 m (do 30 osób)", "configurator.items.tent6x10": "Namiot imprezowy 6×10 m (do 60 osób)", "configurator.items.table": "Stół bankietowy (180×75 cm)", "configurator.items.chair": "Krzesło bankietowe", "configurator.items.tablecloth": "Biały obrus na stół", "configurator.items.heater": "Ogrzewanie do namiotu", "configurator.items.inflatable": "Zamek / zjeżdżalnia dmuchana", "configurator.items.cottonCandy": "Wata cukrowa (z obsługą / godz.)", "configurator.items.popcorn": "Popcorn (z obsługą / godz.)", "configurator.items.chocolateFountain": "Fontanna czekoladowa (ze stołem)",
    "nav.terms": "Regulamin",
    "nav.privacyPolicy": "Polityka Prywatności",
    "nav.allAttractions": "Wszystkie Atrakcje",
    "nav.tents": "Namioty Imprezowe",
    "nav.tablesChairs": "Stoły i Krzesła",
    "nav.inflatables": "Dmuchańce",
    "nav.popcorn": "Popcorn",
    "nav.cottonCandy": "Wata Cukrowa",
    "nav.chocolateFountain": "Fontanna Czekoladowa",
    "nav.allPhotos": "Wszystkie Zdjęcia",
    "nav.photoTents": "Namioty",
    "nav.photoTablesChairs": "Stoły i Krzesła",
    "nav.photoInflatables": "Dmuchańce",
    "nav.photoCottonCandy": "Wata Cukrowa",
    "nav.photoPopcorn": "Popcorn",
    "nav.photoFountains": "Fontanny Czekoladowe",
    "nav.review": "Dodaj opinię",
    "hero.title": "SŁODKOLANDIA wita:",
    "hero.subtitle": "Niezapomniane Atrakcje na Twoją Imprezę!",
    "hero.description":
      "Gwarantujemy świetną zabawę i profesjonalną obsługę na każdym evencie!",
    "hero.seeOffer": "Zobacz naszą ofertę",
    "hero.askDate": "Zapytaj o termin",
    "services.title": "Nasze Główne Atrakcje: Namioty, Stoły i Dmuchańce",
    "services.description":
      "Oferujemy kompleksowy wynajem sprzętu eventowego i atrakcji, które sprawią, że Twoja impreza będzie niezapomniana",
    "home.tentsCta": "Namioty imprezowe (do 30 km)",
    "attractionCard.fullPageLink": "Wynajem namiotów Radom — cennik →",
    "services.seeAll": "Zobacz wszystkie atrakcje",
    "category.namioty": "Namioty",
    "category.wyposazenie": "Wyposażenie",
    "category.dmuchance": "Dmuchańce",
    "category.cukiernicze": "Mniam mniam",
    "category.uslugi": "Usługi",
    "whyUs.title": "Dlaczego firma SŁODKOLANDIA wita:?",
    "whyUs.description":
      "Łączymy pasję do tworzenia niezapomnianych chwil z profesjonalnym podejściem do każdego eventu",
    "whyUs.experience": "Doświadczenie",
    "whyUs.experienceDesc":
      "Lata doświadczenia w organizacji eventów różnej skali",
    "whyUs.safety": "Bezpieczeństwo",
    "whyUs.safetyDesc":
      "Certyfikowany sprzęt i pełne ubezpieczenie każdej atrakcji",
    "whyUs.punctuality": "Punktualność",
    "whyUs.punctualityDesc":
      "Zawsze na czasie - dotrzymujemy terminów dostaw i montażu",
    "whyUs.individual": "Indywidualne Podejście",
    "whyUs.individualDesc":
      "Każdy event jest wyjątkowy - dostosowujemy się do Twoich potrzeb",
    "cta.mainTitle": "Zorganizujmy razem Twoją wymarzoną imprezę!",
    "cta.mainDescription":
      "Skontaktuj się z nami już dziś i sprawdź dostępność na Twój termin. Gwarantujemy profesjonalną obsługę i niezapomniane wrażenia!",
    "cta.contactForm": "Formularz kontaktowy",
    "cta.secondaryTitle": "Gotowy na niezapomnianą imprezę?",
    "cta.secondaryDescription":
      "Skontaktuj się z nami już dziś i zarezerwuj termin!",
    "cta.callNow": "Zadzwoń teraz",
    "cta.askForDate": "Zapytaj o termin",
    "home.stats.eventsOrganized": "Eventów zorganizowanych",
    "home.stats.happyClientsMonthly": "Zadowolonych Klientów miesięcznie",
    "home.stats.yearsExperience": "lat doświadczenia",
    "home.stats.serviceRadius": "namioty / atrakcje",
    "footer.companyName": "SŁODKOLANDIA wita:",
    "footer.companyDescription":
      "Profesjonalny wynajem atrakcji eventowych w Radomiu i okolicach. Tworzymy niezapomniane chwile dla Twoich Gości!",
    "footer.quickLinks": "Szybkie Linki",
    "footer.servicesTitle": "Nasze Usługi",
    "footer.serviceTents": "Namioty Imprezowe",
    "footer.serviceTables": "Stoły i Krzesła",
    "footer.serviceInflatables": "Dmuchańce",
    "footer.serviceCottonCandy": "Wata Cukrowa",
    "footer.servicePopcorn": "Maszyny do Popcornu",
    "footer.serviceFountains": "Fontanna Czekoladowa",
    "footer.serviceComprehensive": "Kompleksowa Obsługa",
    "footer.seeAlsoTitle": "Zobacz również",
    "footer.clientReviews": "Opinie Klientów",
    "footer.contactTitle": "Kontakt",
    "footer.address": "Radom i okolice",
    "footer.addressDetail": "(namioty do 30 km • atrakcje do 100 km)",
    "footer.copyright": "Radom, 2014 - {year} SŁODKOLANDIA wita:",
    "nav.tentsLanding": "Namioty Radom",
    "tentsLanding.badge": "Oferta główna • Do 30 km od Radomia",
    "tentsLanding.h1": "Wynajem namiotów imprezowych Radom",
    "tentsLanding.lead": "Kompleksowy wynajem białych namiotów 6×6 m (do 30 osób) i 6×10 m (do 60 osób), stołów cateringowych, krzeseł i obrusów. Trawa sztuczna, oświetlenie nocne oraz dowóz z montażem i demontażem do 30 km od Radomia gratis.",
    "tentsLanding.ctaConfig": "Zaplanuj w konfiguratorze 2D",
    "tentsLanding.ctaContact": "Sprawdź wolny termin",
    "tentsLanding.ctaCall": "Zadzwoń: 531 890 827",
    "tentsLanding.alt1": "Biały namiot imprezowy rozstawiony na ogrodzie w okolicach Radomia",
    "tentsLanding.alt2": "Wnętrze namiotu imprezowego ze stołami, krzesłami i białymi obrusami",
    "tentsLanding.alt3": "Oświetlony namiot bankietowy na przyjęcie rodzinne wieczorem",
    "tentsLanding.pricesTitle": "Cennik wynajmu namiotów i mebli",
    "tentsLanding.colItem": "Pozycja",
    "tentsLanding.colDetails": "Specyfikacja",
    "tentsLanding.colPrice": "Cena orientacyjna",
    "tentsLanding.r1Name": "Namiot imprezowy 6×6 m",
    "tentsLanding.r1Spec": "Do 30 osób • trawa sztuczna i oświetlenie gratis",
    "tentsLanding.r1Price": "od 600 PLN / impreza",
    "tentsLanding.r2Name": "Namiot imprezowy 6×10 m",
    "tentsLanding.r2Spec": "Do 60 osób • trawa sztuczna i oświetlenie gratis",
    "tentsLanding.r2Price": "od 800 PLN / impreza",
    "tentsLanding.r3Name": "Stół cateringowy 180×75 cm",
    "tentsLanding.r3Spec": "Składany, stabilny blat",
    "tentsLanding.r3Price": "25 PLN / szt.",
    "tentsLanding.r4Name": "Krzesło bankietowe",
    "tentsLanding.r4Spec": "Wygodne, czyste, gotowe do ustawienia",
    "tentsLanding.r4Price": "10 PLN / szt.",
    "tentsLanding.r5Name": "Biały obrus na stół",
    "tentsLanding.r5Spec": "Dopasowany do stołów 180×75 cm",
    "tentsLanding.r5Price": "20 PLN / szt.",
    "tentsLanding.r6Name": "Ogrzewanie do namiotu",
    "tentsLanding.r6Spec": "Urządzenie grzewcze na chłodniejsze dni i wieczory (razem z namiotem)",
    "tentsLanding.r6Price": "50 PLN / impreza",
    "tentsLanding.faqTitle": "Najczęstsze pytania o wynajem namiotów",
    "tentsLanding.q1": "Jaki namiot wybrać na 30 lub 60 gości?",
    "tentsLanding.a1": "Na komunię, chrzciny lub urodziny do 30 osób wystarczy namiot 6×6 m. Dla 31–60 gości polecamy większy wariant 6×10 m. Dokładny układ stołów sprawdzisz w naszym konfiguratorze 2D.",
    "tentsLanding.q2": "Jaki jest zasięg dostawy i koszt transportu?",
    "tentsLanding.a2": "Namioty, stoły, krzesła i obrusy dowozimy w promieniu do 30 km od Radomia (m.in. Jedlińsk, Skaryszew, Pionki, Iłża). Dowóz z montażem i demontażem do 30 km od Radomia jest bezpłatny.",
    "tentsLanding.q3": "Co dokładnie zawiera cena wynajmu namiotu?",
    "tentsLanding.a3": "W cenie zapewniamy montaż, demontaż, trawnik dekoracyjny (sztuczną trawę) oraz oświetlenie nocne — bez ukrytych dopłat.",
    "tentsLanding.q4": "Czy namiot sprawdzi się przy wietrze lub deszczu?",
    "tentsLanding.a4": "Tak — nasze konstrukcje są wodoodporne i kotwione do podłoża. W razie potrzeby pomagamy dobrać ustawienie do kształtu działki.",
    "footer.privacyPolicy": "Polityka Prywatności",
    "footer.terms": "Regulamin",
    "reviews.pageTitle": "Opinie Naszych Klientów",
    "reviews.pageSubtitle":
      "Jesteśmy dumni z zaufania, jakim darzą nas Klienci. Zobacz, co mówią o współpracy z nami.",
    "reviews.showMore": "Pokaż więcej opinii",
    "reviews.seeAllGoogle": "Zobacz wszystkie opinie w Google",
    "reviews.sourceGoogle": "Opinia z Google",
    "reviews.kromer.author": "Kasia Kromer",
    "reviews.kromer.details": "3 opinie",
    "reviews.kromer.text":
      "Serdecznie polecamy! Profesjonalne podejście do Klienta, wywiązanie się z umowy. Duży plus w cenie ubezpieczenie dziecka w razie wypadku. Polecam !",
    "reviews.domosfera.author": "DOMOSFERA P.W.",
    "reviews.domosfera.details": "7 opinii",
    "reviews.domosfera.text":
      "Z Całego Serca Polecam, obsługa na najwyższym Poziomie.",
    "reviews.nowywy.author": "Mateusz Nowywy",
    "reviews.nowywy.details": "5 opinii",
    "reviews.nowywy.text":
      "Polecam tę firmę innym ponieważ urządzenia takie jak dmuchańce pachną świeżością i są nowe. Obsługa jest bardzo miła i pomocna we wszystkim co wiąże się z zabawą i rozrywką dla dzieci. Nasze dzieci obecne na imprezie były bardzo zachwycone.",
    "reviews.holmes.author": "Mr. Holmes",
    "reviews.holmes.details": "Lokalny przewodnik",
    "reviews.holmes.text":
      "Firma Słodkolandia wita: traktuje swoje obowiązki wynikające z umowy bardzo rzetelnie.Jest elastyczna przy negocjacjach odnośnie ceny i oferuje bardzo dobrej jakości sprzęt.",
    "reviews.pawel.author": "Paweł -",
    "reviews.pawel.details": "7 opinii",
    "reviews.pawel.text":
      "Firma profesjonalna, duża fachowość, entuzjazm i zaangażowanie, przystępne ceny, zabawne dmuchańce. Polecam!",
    "reviews.zak.author": "Zosia Żak",
    "reviews.zak.details": "2 opinie",
    "reviews.zak.text": "Bardzo polecam tą firmę 10/10 🙂👍",
    "reviews.prondek.author": "jan prondek",
    "reviews.prondek.details": "13 opinii",
    "reviews.prondek.text":
      "byłem na imprezie organizowanej przez was i musze powiedzieć że było super, pozdrawiam",
    "reviews.chmielinski.author": "Adam Chmieliński",
    "reviews.chmielinski.details": "32 opinie",
    "reviews.chmielinski.text": "Polecam firmę :)",
    "reviews.viranos.author": "viranos s",
    "reviews.viranos.details": "3 opinie",
    "reviews.viranos.text": "Polecam!",
    "reviews.dawidt.author": "Dawid T",
    "reviews.dawidt.details": "Lokalny przewodnik",
    "reviews.dawidt.text": "Imprezy dla dzieci.",
    "reviews.nawara.author": "Martyna Nawara",
    "reviews.nawara.details": "brak danych",
    "reviews.nawara.text": "5/5",
    "reviews.nazwiskowski.author": "Imienin Nazwiskowski",
    "reviews.nazwiskowski.details": "Lokalny przewodnik",
    "reviews.nazwiskowski.text": "5/5",
    "attractionCard.details": "Szczegóły",
    "attractionCard.priceFrom": "od ",
    "pricing.perPeriod.dzień": "dzień",
    "pricing.perPeriod.impreza": "impreza",
    "pricing.perPeriod.event": "event",
    "pricing.perPeriod.sztuka/dzień": "sztuka/dzień",
    "pricing.perPeriod.od": "od",
    "pricing.perPeriod.gratis": "Gratis*",
    "pricing.perPeriod.hour": "godzina",
    "cookieConsent.message":
      "Ta strona używa plików cookies w celu zapewnienia najlepszej jakości usług. Kontynuując przeglądanie zgadzasz się na ich użycie.",
    "cookieConsent.accept": "Akceptuję",
    "cookieConsent.reject": "Odrzuć",
    "inquiryForm.title": "Formularz Zapytania",
    "inquiryForm.nameLabel": "Imię i nazwisko *",
    "inquiryForm.namePlaceholder": "Twoje imię i nazwisko",
    "inquiryForm.nameError": "Imię i nazwisko musi mieć co najmniej 2 znaki",
    "inquiryForm.emailLabel": "Email *",
    "inquiryForm.emailPlaceholder": "twoj@email.pl",
    "inquiryForm.emailError": "Nieprawidłowy adres email",
    "inquiryForm.phoneLabel": "Telefon",
    "inquiryForm.phonePlaceholder": "+48 123 456 789",
    "inquiryForm.eventDateLabel": "Data eventu",
    "inquiryForm.attractionsLabel": "Interesujące atrakcje",
    "inquiryForm.messageLabel": "Wiadomość *",
    "inquiryForm.messagePlaceholder":
      "Opisz swój event, liczbę Gości, dodatkowe wymagania...",
    "inquiryForm.messageError": "Wiadomość musi mieć co najmniej 10 znaków",
    "inquiryForm.submitButton": "Wyślij Zapytanie",
    "inquiryForm.submittingButton": "Wysyłanie...",
    "inquiryForm.successTitle": "Zapytanie wysłane!",
    "inquiryForm.successDescription":
      "Dziękujemy za kontakt. Odpowiemy w ciągu 24 godzin.",
    "inquiryForm.errorTitle": "Błąd wysyłania",
    "inquiryForm.errorDescription":
      "Przepraszamy, wystąpił problem. Spróbuj ponownie lub zadzwoń.",
    "inquiryForm.attractionOptionTents": "Namioty Imprezowe",
    "inquiryForm.attractionOptionTables": "Stoły",
    "inquiryForm.attractionOptionChairs": "Krzesła",
    "inquiryForm.attractionOptionLinens": "Obrusy",
    "inquiryForm.attractionOptionHeating": "Ogrzewanie namiotu",
    "inquiryForm.attractionOptionInflatables": "Dmuchane Atrakcje",
    "inquiryForm.attractionOptionCottonCandy": "Wata Cukrowa",
    "inquiryForm.attractionOptionPopcorn": "Maszyny do Popcornu",
    "inquiryForm.attractionOptionFountains": "Fontanna Czekoladowa",
    "inquiryForm.attractionOptionComprehensive": "Kompleksowa Obsługa",
    "pricingPage.heroTitle": "Cennik Naszych Usług",
    "pricingPage.heroDescription":
      "Przejrzyste stawki i indywidualne wyceny. Bezpłatny dowóz do 30 km od Radomia — namioty i meble do 30 km, a dmuchańce, watę, popcorn i fontannę do 100 km.",
    "pricingPage.badgeTransportFree15km": "🚚 Darmowy transport do 30 km",
    "pricingPage.badgeSetupIncluded": "🛠️ Montaż i demontaż w cenie",
    "pricingPage.badgeInsuranceOC": "🛡️ Ubezpieczenie OC",
    "pricingPage.packagesTitle": "Pakiety Promocyjne",
    "pricingPage.packagesDescription":
      "Oszczędź wynajmując pakiety atrakcji! Im więcej wynajmujesz, tym więcej oszczędzasz.",
    "pricingPage.popularPackage": "Najpopularniejszy",
    "pricingPage.packageNormally": "Normalnie",
    "pricingPage.packageSave": "Oszczędzasz {amount} zł",
    "pricingPage.packageIncludes": "W pakiecie:",
    "pricingPage.packageAsk": "Zapytaj o pakiet",
    "pricingPage.individualTitle": "Cennik Indywidualny",
    "pricingPage.individualDescription": "Ceny wynajmu pojedynczych atrakcji.",
    "pricingPage.categoryAll": "Wszystkie",
    "pricingPage.categoryGastro": "Słodkości i Wyposażenie",
    "pricingPage.itemizedPricingLabel": "Ceny jednostkowe",
    "pricingPage.additionalServicesTitle": "Usługi Dodatkowe",
    "pricingPage.discountsTitle": "Rabaty i Promocje",
    "pricingPage.discountPackages": "Pakiety Eventowe",
    "pricingPage.discountPackagesDesc":
      "Wynajmij 3 lub więcej atrakcji i otrzymaj 10% rabatu!",
    "pricingPage.discountLongTerm": "Długoterminowy Wynajem",
    "pricingPage.discountLongTermDesc":
      "Eventy powyżej 2 dni - specjalne ceny!",
    "pricingPage.discountLoyal": "Klienci Stali",
    "pricingPage.discountLoyalDesc":
      "Program lojalnościowy dla regularnych Klientów",
    "pricingPage.askForDiscount": "Zapytaj o Rabat",
    "pricingPage.importantInfoTitle": "Ważne Informacje",
    "pricingPage.rentalConditionsTitle": "📋 Warunki Wynajmu",
    "pricingPage.rentalCondition1": "• Rezerwacja wymaga wpłaty 200 zł zadatku",
    "pricingPage.rentalCondition2":
      "• Minimalna doba wynajmu - 1 dzień (24 godziny) dla namiotów, pozostałe atrakcje na czas trwania imprezy",
    "pricingPage.rentalCondition3":
      "• Możliwość anulowania do 7 dni przed eventem",
    "pricingPage.rentalCondition4": "• Ceny brutto",
    "pricingPage.rentalCondition5":
      "• Dla eventów w dni świąteczne - dopłata 20%",
    "pricingPage.transportSetupTitle": "🚚 Transport i Montaż",
    "pricingPage.transportSetup1": "• Bezpłatny dowóz do 30 km (namioty do 30 km, atrakcje do 100 km)",
    "pricingPage.transportSetup2":
      "• Montaż i demontaż w standardowych godzinach (8:00-18:00)",
    "pricingPage.transportSetup3":
      "• Czas montażu: 2-4 godziny w zależności od atrakcji",
    "pricingPage.transportSetup4":
      "• Wymagane jest zapewnienie dostępu do prądu 230V",
    "pricingPage.transportSetup5":
      "• Dla dmuchańców - płaska powierzchnia trawiasta",
    "pricingPage.packageChildName": "Pakiet Dziecięcy",
    "pricingPage.packageChildDesc": "Idealny na urodziny dziecka",
    "pricingPage.packageChildItem1": "Zamek dmuchany",
    "pricingPage.packageChildItem2": "Wata cukrowa",
    "pricingPage.packageChildItem3": "Popcorn",
    "pricingPage.packageFamilyName": "Pakiet Rodzinny",
    "pricingPage.packageFamilyDesc": "Dla większych rodzinnych spotkań",
    "pricingPage.packageFamilyItem1": "Namiot 6x12m",
    "pricingPage.packageFamilyItem2": "Dmuchana zjeżdżalnia",
    "pricingPage.packageFamilyItem3": "Wata cukrowa",
    "pricingPage.packageFamilyItem4": "Fontanna czekoladowa",
    "pricingPage.packageEventName": "Pakiet Eventowy",
    "pricingPage.packageEventDesc": "Kompleksowa obsługa większych eventów",
    "pricingPage.packageEventItem1": "Namiot 10x20m",
    "pricingPage.packageEventItem2": "2x Dmuchańce",
    "pricingPage.packageEventItem3": "Wata cukrowa",
    "pricingPage.packageEventItem4": "Popcorn",
    "pricingPage.packageEventItem5": "Fontanna czekoladowa",
    "pricingPage.packageEventItem6": "Obsługa",
    "pricingPage.additionalServiceSnacksInfo":
      "• Cena za przekąski 3,5 - 5 PLN/100 g na osobę (cena jest zależna od ilości Gości, rodzaju zamówionych owoców oraz pory roku)",
    "pricingPage.additionalServiceExtraChocolate":
      "• Dodatkowa czekolada 2,5 kg (150 zł)",
    "pricingPage.additionalServiceTablecloth": "• Obrus (50 zł)",
    "pricingPage.additionalServiceTransportInfo":
      "Dojazd na terenie miasta gratis, poza terenem miasta płatne w obie strony 1,5 zł/1 km",
    "pricingPage.unitPriceDefault": "zł",
    "galleryPage.seoTitle":
      "Galeria Zdjęć - Zobacz Nasze Atrakcje w Akcji | SŁODKOLANDIA wita:",
    "galleryPage.seoDescription":
      "Obejrzyj galerię zdjęć z naszych realizacji eventowych. Namioty imprezowe, dmuchańce, wata cukrowa, popcorn i fontanny czekoladowe w akcji.",
    "galleryPage.heroTitle": "Zobacz Nasze Atrakcje w Akcji!",
    "galleryPage.heroDescription":
      "Galeria zdjęć z naszych realizacji eventowych. Odkryj, jak wyglądają nasze atrakcje na prawdziwych imprezach i eventach w Radomiu i okolicach.",
    "galleryPage.badgeEventsDone": "Ponad 500 zrealizowanych eventów",
    "galleryPage.filterLabel": "Kategorie",
    "galleryPage.categoryAll": "Wszystkie",
    "galleryPage.categoryTents": "Namioty Imprezowe",
    "galleryPage.categoryTablesChairs": "Stoły i Krzesła",
    "galleryPage.categoryInflatables": "Dmuchane Atrakcje",
    "galleryPage.categoryCottonCandy": "Wata Cukrowa",
    "galleryPage.categoryPopcorn": "Popcorn",
    "galleryPage.categoryFountains": "Fontanny Czekoladowe",
    "galleryPage.categoryEventSetups": "Realizacje Eventów",
    "galleryPage.sectionTentsDesc":
      "Profesjonalne namioty w różnych konfiguracjach - od kameralnych przyjęć po duże eventy firmowe.",
    "galleryPage.sectionTablesChairsDescription":
      "Kompleksowe wyposażenie stołów, krzeseł, obrusów i więcej.",
    "galleryPage.sectionInflatablesDesc":
      "Bezpieczna zabawa dla dzieci - zjeżdżalnie, zamki dmuchane.",
    "galleryPage.sectionCottonCandyDesc":
      "Kolorowa wata cukrowa w różnych smakach - słodka atrakcja dla Gości w każdym wieku.",
    "galleryPage.sectionPopcornDesc":
      "Aromatyczny popcorn przygotowywany na żywo.",
    "galleryPage.sectionFountainsDesc":
      "Elegancka fontanna czekoladowa z dodatkami - wykwintna atrakcja dla smakoszy.",
    "galleryPage.sectionEventSetupsDesc":
      "Zobacz jak wyglądają nasze kompleksowe realizacje - od małych przyjęć po duże eventy.",
    "galleryPage.currentCategoryInfo": "{count} zdjęć w tej kategorii",
    "galleryPage.noPhotosInCategory": "Brak zdjęć w tej kategorii",
    "galleryPage.noPhotosInCategoryDescription":
      "Spróbuj wybrać inną kategorię lub sprawdź ponownie później.",
    "galleryPage.statsTitle": "Nasze doświadczenie w liczbach",
    "galleryPage.statEvents": "Zrealizowanych eventów",
    "galleryPage.statKids": "Zadowolonych dzieci",
    "galleryPage.statAttractions": "Rodzajów atrakcji",
    "galleryPage.statRadius": "Promień obsługi",
    "contactPage.heroTitle": "Skontaktuj się z Nami",
    "contactPage.heroDescription":
      "Zorganizujmy razem Twoją niezapomnianą imprezę! Skontaktuj się z nami już dziś i sprawdź dostępność na Twój termin.",
    "contactPage.badgeQuickResponse": "⚡ Szybka odpowiedź",
    "contactPage.badgeFreeConsultation": "💬 Darmowa konsultacja",
    "contactPage.badgeIndividualQuotes": "📋 Indywidualne wyceny",
    "contactPage.quickContactTitle": "Wybierz Najwygodniejszy Sposób Kontaktu",
    "contactPage.quickContactDescription":
      "Jesteśmy dostępni przez cały tydzień. Odpowiadamy szybko na wszystkie zapytania!",
    "contactPage.phoneTitle": "Telefon",
    "contactPage.phoneDescription": "Najszybszy kontakt",
    "contactPage.emailTitle": "Email",
    "contactPage.emailDescription": "Napisz do nas",
    "contactPage.whatsappTitle": "Messenger",
    "contactPage.whatsappDescription": "Szybka wiadomość",
    "contactPage.meetingTitle": "Spotkanie",
    "contactPage.meetingDescription": "Umów się na prezentację",
    "contactPage.meetingDetails": "Po wcześniejszym kontakcie",
    "contactPage.callToActionTitle": "Zadzwoń już teraz!",
    "contactPage.callToActionDescription":
      "Sprawdzimy dostępność terminu i przygotujemy indywidualną wycenę",
    "contactPage.workingHoursTitle": "Godziny Pracy",
    "contactPage.workingHoursNote":
      "Uwaga: W przypadku pilnych spraw jesteśmy dostępni również poza godzinami pracy.",
    "contactPage.workingHoursMonFri": "Poniedziałek - Piątek",
    "contactPage.workingHoursSat": "Sobota",
    "contactPage.workingHoursSun": "Niedziela",
    "contactPage.workingHoursHoliday": "Dni świąteczne",
    "contactPage.workingHoursMonFriTime": "8:00 - 18:00",
    "contactPage.workingHoursSatTime": "9:00 - 18:00",
    "contactPage.workingHoursSunTime": "10:00 - 18:00",
    "contactPage.workingHoursHolidayTime": "Na umowę",
    "contactPage.serviceAreaTitle": "Obszar Obsługi",
    "contactPage.serviceAreaNote":
      "Obsługujemy też inne miasta! Skontaktuj się z nami, aby uzgodnić warunki transportu.",
    "contactPage.serviceAreaMainCities":
      "Główne obszary działania (transport GRATIS):",
    "contactPage.serviceAreaRadom": "Radom",
    "contactPage.serviceAreaWarsaw": "Warszawa",
    "contactPage.serviceAreaLublin": "Lublin",
    "contactPage.serviceAreaFreeTransport100km": "Bezpłatny dowóz do 30 km (namioty do 30 km, dmuchańce i fontanna do 100 km)!",
    "contactPage.additionalInfoTitle": "Dodatkowe Informacje",
    "contactPage.infoViewingTitle": "Oględziny sprzętu",
    "contactPage.infoViewingDesc":
      "Możliwość obejrzenia atrakcji przed wynajmem",
    "contactPage.infoFreeQuoteTitle": "Darmowa wycena",
    "contactPage.infoFreeQuoteDesc":
      "Przygotujemy bezpłatną ofertę dostosowaną do Twoich potrzeb",
    "contactPage.infoConsultationsTitle": "Konsultacje",
    "contactPage.infoConsultationsDesc": "Pomożemy w planowaniu całego eventu",
    "contactPage.infoOnlineBookingTitle": "Rezerwacja online",
    "contactPage.infoOnlineBookingDesc":
      "Możliwość rezerwacji przez formularz lub telefon",
    "contactPage.faqTitle": "Najczęściej Zadawane Pytania",
    "contactPage.faqDescription":
      "Odpowiedzi na pytania, które najczęściej otrzymujemy od naszych Klientów",
    "contactPage.faq1Question": "Jak wcześnie należy dokonać rezerwacji?",
    "contactPage.faq1Answer":
      "Zalecamy rezerwację co najmniej 2 tygodnie przed planowanym eventem, szczególnie w sezonie letnim i okresie świątecznym.",
    "contactPage.faq2Question": "Czy ceny zawierają montaż i transport?",
    "contactPage.faq2Answer":
      "Montaż i demontaż są w cenie, a dowóz do 30 km od Radomia jest bezpłatny. Namioty, stoły i krzesła dostarczamy do 30 km, a dmuchańce, watę, popcorn i fontannę czekoladową do 100 km.",
    "contactPage.faq3Question": "Co jeśli pogoda będzie niesprzyjająca?",
    "contactPage.faq3Answer":
      "Nasze namioty są odporne na warunki atmosferyczne. Dmuchańce można używać przy lekkim deszczu, ale nie podczas burzy ze względów bezpieczeństwa.",
    "contactPage.faq4Question": "Czy atrakcje są ubezpieczone?",
    "contactPage.faq4Answer":
      "Tak, wszystkie nasze atrakcje posiadają pełne ubezpieczenie OC. Dodatkowo regularnie przeprowadzamy przeglądy techniczne sprzętu.",
    "contactPage.faq5Question": "Jak wygląda proces rezerwacji?",
    "contactPage.faq5Answer":
      "Po kontakcie przygotowujemy wycenę, następnie wymagamy wpłaty zadatku 200 zł. Resztę kwoty można uregulować przy odbiorze sprzętu.",
    "aboutUsPage.heroTitle": "O Naszej Firmie",
    "aboutUsPage.heroDescription":
      "Jesteśmy firmą z pasją do tworzenia niezapomnianych chwil. Specjalizujemy się w wynajmie atrakcji eventowych, które sprawiają, że każda impreza staje się wyjątkowa.",
    "aboutUsPage.badgeFounded": "Namioty do 30 km • atrakcje do 100 km",
    "aboutUsPage.storyTitle": "Nasza Historia",
    "aboutUsPage.storyPara1":
      "SŁODKOLANDIA wita: powstała z prostego przekonania, że każde wydarzenie zasługuje na to, aby być niezapomnianym. Rozpoczęliśmy działalność w 2014 roku z trzema dmuchańcami i wielką pasją do organizacji eventów.",
    "aboutUsPage.storyPara2":
      "Dziś jesteśmy rozpoznawalną marką w Radomiu i okolicach, oferującą kompleksowy wynajem atrakcji eventowych. Nasze doświadczenie obejmuje eventy dla firm, wesela, urodziny dzieci, festyny miejskie i wiele innych okazji.",
    "aboutUsPage.storyPara3":
      "To, co nas wyróżnia, to indywidualne podejście do każdego Klienta oraz nieustanna troska o bezpieczeństwo i jakość naszych usług.",
    "aboutUsPage.missionTitle": "🎯 Nasza Misja",
    "aboutUsPage.missionDescription":
      "Tworzymy niezapomniane momenty radości i zabawy, dostarczając najwyższej jakości atrakcje eventowe z pełną obsługą profesjonalną.",
    "aboutUsPage.visionTitle": "🔮 Nasza Wizja",
    "aboutUsPage.visionDescription":
      "Być pierwszym wyborem w regionie dla osób poszukujących profesjonalnych atrakcji eventowych i kompleksowej obsługi wydarzeń.",
    "aboutUsPage.valuesTitle": "Nasze Wartości",
    "aboutUsPage.valuesDescription":
      "Wartości, które wyznaczają nasz sposób działania i podejście do każdego Klienta",
    "aboutUsPage.valuePassionTitle": "Pasja",
    "aboutUsPage.valuePassionDesc":
      "Każdy event traktujemy jako wyjątkowe wydarzenie. Wkładamy serce w to, co robimy.",
    "aboutUsPage.valueSafetyTitle": "Bezpieczeństwo",
    "aboutUsPage.valueSafetyDesc":
      "Priorytetem jest bezpieczeństwo naszych Gości. Cały sprzęt jest certyfikowany i ubezpieczony.",
    "aboutUsPage.valueProfessionalismTitle": "Profesjonalizm",
    "aboutUsPage.valueProfessionalismDesc":
      "Punktualność, rzetelność i wysoka jakość usług to nasze znaki rozpoznawcze.",
    "aboutUsPage.valueQualityTitle": "Jakość",
    "aboutUsPage.valueQualityDesc":
      "Używamy tylko sprawdzonego sprzętu najwyższej jakości od renomowanych producentów.",
    "aboutUsPage.achievementsTitle": "Nasze Osiągnięcia",
    "aboutUsPage.achievementsDescription":
      "Liczby, które najlepiej opisują nasze doświadczenie i zaangażowanie",
    "aboutUsPage.achievementEvents": "Zrealizowanych eventów",
    "aboutUsPage.achievementExperience": "lat doświadczenia",
    "aboutUsPage.achievementAttractions": "rodzajów atrakcji",
    "aboutUsPage.achievementRadius": "promień obsługi",
    "aboutUsPage.achievementSatisfaction": "zadowolonych Klientów",
    "aboutUsPage.achievementAvailability": "dostępność telefoniczna",
    "aboutUsPage.teamTitle": "Nasz Zespół",
    "aboutUsPage.teamDescription":
      "Grupa pasjonatów, którzy dbają o to, aby każdy event był perfekcyjny",
    "aboutUsPage.teamOwnerName": "Właściciel firmy",
    "aboutUsPage.teamOwnerRole": "Założyciel i kierownik projektów",
    "aboutUsPage.teamOwnerDesc":
      "12 lat doświadczenia w branży eventowej. Pasjonat tworzenia niezapomnianych chwil.",
    "aboutUsPage.teamAssemblyName": "Zespół montażowy",
    "aboutUsPage.teamAssemblyRole": "Specjaliści od montażu",
    "aboutUsPage.teamAssemblyDesc":
      "Doświadczeni technicy zapewniający szybki i bezpieczny montaż wszystkich atrakcji.",
    "aboutUsPage.teamSupportName": "Obsługa Klienta",
    "aboutUsPage.teamSupportRole": "Konsultanci eventowi",
    "aboutUsPage.teamSupportDesc":
      "Pomożemy Ci w wyborze idealnych atrakcji i zaplanowaniu całego eventu.",
    "aboutUsPage.certsTitle": "Certyfikaty i Jakość",
    "aboutUsPage.certsDescription":
      "Bezpieczeństwo i jakość to podstawa naszej działalności. Wszystkie nasze atrakcje są regularnie kontrolowane i posiadają wymagane certyfikaty.",
    "aboutUsPage.certInsurance": "Ubezpieczenie OC",
    "aboutUsPage.certInsuranceDesc":
      "Pełne pokrycie odpowiedzialności cywilnej",
    "aboutUsPage.certEquipment": "Certyfikaty sprzętu",
    "aboutUsPage.certEquipmentDesc":
      "Wszystkie atrakcje posiadają wymagane certyfikaty",
    "aboutUsPage.certReviews": "Przeglądy techniczne",
    "aboutUsPage.certReviewsDesc": "Regularne kontrole bezpieczeństwa sprzętu",
    "aboutUsPage.certTraining": "Szkolenia zespołu",
    "aboutUsPage.certTrainingDesc":
      "Ciągłe podnoszenie kwalifikacji pracowników",
    "aboutUsPage.whyChooseUsTitle": "Dlaczego Klienci Nas Wybierają?",
    "aboutUsPage.whyChooseExperience": "Doświadczenie",
    "aboutUsPage.whyChooseExperienceDesc":
      "12 lat na rynku i setki udanych eventów",
    "aboutUsPage.whyChooseSafety": "Bezpieczeństwo",
    "aboutUsPage.whyChooseSafetyDesc":
      "Pełne ubezpieczenie i certyfikowany sprzęt",
    "aboutUsPage.whyChooseProfessionalism": "Profesjonalizm",
    "aboutUsPage.whyChooseProfessionalismDesc":
      "Punktualna dostawa i profesjonalna obsługa",
    "aboutUsPage.whyChooseIndividual": "Indywidualne podejście",
    "aboutUsPage.whyChooseIndividualDesc":
      "Każdy event traktujemy jako wyjątkowy",
    "offerPage.heroTitle": "Nasza Oferta Atrakcji Eventowych",
    "offerPage.heroDescription":
      "Odkryj pełną gamę profesjonalnych atrakcji i usług eventowych. Od namiotów imprezowych po kompleksową obsługę wydarzeń.",
    "offerPage.badgeLocation": "Namioty do 30 km • atrakcje do 100 km",
    "offerPage.filterLabel": "Kategorie:",
    "offerPage.allAttractionsCount": "Wszystkie atrakcje ({count})",
    "offerPage.categoryAttractionsCount": "{categoryName} ({count})",
    "offerPage.noAttractionsTitle": "Brak atrakcji w tej kategorii",
    "offerPage.noAttractionsDescription":
      "Wybierz inną kategorię lub skontaktuj się z nami w sprawie indywidualnych rozwiązań.",
    "offerPage.sectionTentsTitle": "🏕️ Namioty Imprezowe",
    "offerPage.sectionTentsDescription":
      "Profesjonalne namioty w różnych rozmiarach, idealne na wesela, urodziny i eventy firmowe. Oferujemy pełny serwis montażu i demontażu z możliwością dodania podłogi i oświetlenia.",
    "offerPage.sectionTablesChairsTitle": "🪑 Stoły, Krzesła i Obrusy",
    "offerPage.sectionTablesChairsDescription":
      "Kompleksowe wyposażenie stołów, krzeseł, obrusów, trawy i oświetlenia na Twoją imprezę.",
    "offerPage.sectionInflatablesTitle": "🏰 Dmuchane Atrakcje",
    "offerPage.sectionInflatablesDescription":
      "Bezpieczne i certyfikowane dmuchańce dla dzieci. Zjeżdżalnie, zamki z profesjonalną obsługą i ubezpieczeniem OC.",
    "offerPage.sectionEquipmentTitle": "🍭 Urządzenia gastronomiczne",
    "offerPage.sectionEquipmentDescription":
      "Maszyny do waty cukrowej, popcornu i elegancka fontanna czekoladowa. Wszystko z profesjonalną obsługą i świeżymi produktami.",
    "offerPage.servicesIncludeTitle": "Co zawierają nasze usługi?",
    "offerPage.serviceTransport": "Transport i montaż",
    "offerPage.serviceTransportDesc": "Pełny serwis dostawy i ustawienia",
    "offerPage.serviceProfessional": "Profesjonalna obsługa",
    "offerPage.serviceProfessionalDesc": "Doświadczony personel podczas eventu",
    "offerPage.serviceInsurance": "Ubezpieczenie OC",
    "offerPage.serviceInsuranceDesc": "Pełne pokrycie ubezpieczeniowe",
    "offerPage.serviceCertified": "Certyfikowany sprzęt",
    "offerPage.serviceCertifiedDesc": "Bezpieczne i sprawne urządzenia",
    "offerPage.serviceFlexible": "Elastyczne terminy",
    "offerPage.serviceFlexibleDesc": "Dostosowane do Twoich potrzeb",
    "offerPage.serviceConsultations": "Konsultacje",
    "offerPage.serviceConsultationsDesc": "Pomoc w planowaniu eventu",
    "offerPage.sectionDescriptionTitle": "Opis Atrakcji",
    "pricingPage.title": "Cennik",
    "modal.pricingIncludes":
      "Bezpłatny dowóz do 30 km od Radomia (namioty i meble do 30 km, dmuchańce i fontanna do 100 km).",
    "modal.featuresTitle": "Główne Cechy",
    "modal.pricingDetails": "Szczegóły Cennika",
    "modal.specificationsTitle": "Specyfikacja Techniczna",
    "modal.galleryTitle": "Galeria Atrakcji",
    "galleryPage.title": "Galeria",
    "modal.ctaTitle": "Zainteresowany/a?",
    "modal.ctaDescription":
      "Skontaktuj się z nami już dziś, aby sprawdzić dostępność i otrzymać indywidualną wycenę.",
    "contact.phoneValue": "+48531890827",
    "modal.freeWithTent":
      "* Przy wynajmie namiotu lub indywidualnej wycenie pakietu",
    "modal.pricingNote.fountain":
      "* Cena nie obejmuje dodatków. Klient może opcjonalnie samodzielnie je zakupić.",
    "seo.homeTitle": "Wynajem namiotów Radom, stoły | SŁODKOLANDIA wita:",
    "seo.homeDescription":
      "Wynajem namiotów imprezowych, stołów i krzeseł do 30 km od Radomia (trawa, oświetlenie gratis), dmuchańce, wata, popcorn, fontanna do 100 km. Zadzwoń!",
    "seo.offerTitle":
      "Oferta - Wynajem Atrakcji Eventowych | SŁODKOLANDIA wita:",
    "seo.offerDescription":
      "Odkryj pełną ofertę atrakcji eventowych: namioty imprezowe, stoły, krzesła, dmuchańce, wata cukrowa, popcorn, fontanny czekoladowe. Profesjonalny wynajem w Radomiu.",
    "seo.galleryTitle":
      "Galeria Zdjęć - Zobacz Nasze Atrakcje w Akcji | SŁODKOLANDIA wita:",
    "seo.galleryDescription":
      "Zobacz galerię zdjęć z naszych realizacji eventowych. Namioty imprezowe, stoły, krzesła, dmuchańce, wata cukrowa, popcorn i fontanny czekoladowe w akcji.",
    "seo.pricingTitle":
      "Cennik Wynajmu Atrakcji Eventowych | SŁODKOLANDIA wita: Radom",
    "seo.pricingDescription":
      "Sprawdź aktualne ceny wynajmu namiotów imprezowych, stołów, krzeseł, dmuchańców i sprzętu do produkcji waty cukrowej oraz popcornu. Pakiety promocyjne i indywidualne wyceny.",
    "seo.contactTitle":
      "Kontakt - Wynajem Atrakcji Eventowych Radom | SŁODKOLANDIA wita:",
    "seo.contactDescription":
      "Skontaktuj się z nami już dziś! Telefon: +48 531 890 827. Profesjonalny wynajem atrakcji eventowych w Radomiu i okolicach.",
    "seo.aboutUsTitle":
      "O Nas - SŁODKOLANDIA wita: | Profesjonalny Wynajem Atrakcji Eventowych Radom",
    "seo.aboutUsDescription":
      "Poznaj naszą historię, wartości i doświadczenie. SŁODKOLANDIA wita: to pasja do tworzenia niezapomnianych eventów w Radomiu i okolicach.",
    "seo.termsTitle": "Regulamin - SŁODKOLANDIA wita:",
    "seo.termsDescription":
      "Zapoznaj się z regulaminem świadczenia usług przez SŁODKOLANDIA wita:.",
    "seo.privacyPolicyTitle": "Polityka Prywatności - SŁODKOLANDIA wita:",
    "seo.privacyPolicyDescription":
      "Dowiedz się, jak SŁODKOLANDIA wita: chroni Twoje dane osobowe.",
    "termsPage.title": "Regulamin Świadczenia Usług",
    "termsPage.lastUpdated": "Ostatnia aktualizacja: 01 czerwca 2025",
    "termsPage.introduction.title": "1. Wstęp",
    "termsPage.introduction.content":
      "Niniejszy regulamin określa zasady świadczenia usług wynajmu atrakcji eventowych przez firmę SŁODKOLANDIA wita: z siedzibą w Radomiu, zwaną dalej Usługodawcą.",
    "termsPage.services.title": "2. Zakres Usług",
    "termsPage.services.content":
      "Usługodawca oferuje wynajem namiotów imprezowych, stołów, krzeseł, obrusów, zjeżdżalni i zamków dmuchanych, urządzeń do waty cukrowej i popcornu oraz fontanny czekoladowej.",
    "termsPage.booking.title": "3. Rezerwacje i Płatności",
    "termsPage.booking.content":
      "Rezerwacja terminu następuje po podpisaniu umowy oraz wpłacie zadatku w wysokości 200 zł. Pozostała kwota płatna jest zgodnie z ustaleniami w umowie.",
    "termsPage.cancellation.title": "4. Anulowanie Rezerwacji",
    "termsPage.cancellation.content":
      "Klient ma prawo do bezkosztowego anulowania rezerwacji na minimum 7 dni przed planowanym terminem eventu. W przypadku anulowania w terminie krótszym, zadatek nie podlega zwrotowi.",
    "termsPage.responsibilities.title": "5. Odpowiedzialność",
    "termsPage.responsibilities.client":
      "Klient zobowiązany jest do zapewnienia odpowiedniego miejsca do montażu atrakcji oraz dostępu do źródła prądu (230V), jeśli jest to wymagane. Klient odpowiada za szkody powstałe z jego winy.",
    "termsPage.responsibilities.provider":
      "Usługodawca zapewnia sprawny i bezpieczny sprzęt oraz jego montaż i demontaż. Usługodawca posiada ubezpieczenie OC.",
    "termsPage.finalProvisions.title": "6. Postanowienia Końcowe",
    "termsPage.finalProvisions.content":
      "W sprawach nieuregulowanych niniejszym regulaminem zastosowanie mają przepisy Kodeksu Cywilnego. Wszelkie spory będą rozstrzygane polubownie, a w przypadku braku porozumienia przez sąd właściwy dla siedziby Usługodawcy.",
    "privacyPolicyPage.title": "Polityka Prywatności",
    "privacyPolicyPage.lastUpdated": "Ostatnia aktualizacja: 01 czerwca 2025",
    "privacyPolicyPage.introduction.title": "1. Wprowadzenie",
    "privacyPolicyPage.introduction.content":
      "Niniejsza polityka prywatności opisuje, w jaki sposób SŁODKOLANDIA wita: (zwana dalej Administratorem) gromadzi, wykorzystuje i chroni dane osobowe Użytkowników.",
    "privacyPolicyPage.dataAdmin.title": "2. Administrator Danych",
    "privacyPolicyPage.dataAdmin.content":
      "Administratorem Twoich danych osobowych jest firma SŁODKOLANDIA wita: z siedzibą w Radomiu. Kontakt: mariuszek1989poczta@wp.pl, tel. +48 531 890 827.",
    "privacyPolicyPage.dataCollection.title": "3. Jakie dane zbieramy?",
    "privacyPolicyPage.dataCollection.content":
      "Zbieramy dane podane dobrowolnie podczas kontaktu (formularz, email, telefon), takie jak imię i nazwisko, adres email, numer telefonu, informacje dotyczące eventu.",
    "privacyPolicyPage.dataUsage.title": "4. W jakim celu wykorzystujemy dane?",
    "privacyPolicyPage.dataUsage.content":
      "Twoje dane wykorzystujemy w celu odpowiedzi na zapytania, przygotowania oferty, realizacji umowy wynajmu oraz w celach marketingowych (za Twoją zgodą).",
    "privacyPolicyPage.dataSharing.title": "5. Udostępnianie danych",
    "privacyPolicyPage.dataSharing.content":
      "Nie udostępniamy Twoich danych osobowych podmiotom trzecim bez Twojej wyraźnej zgody, chyba że wymagają tego przepisy prawa.",
    "privacyPolicyPage.cookies.title": "6. Pliki Cookies",
    "privacyPolicyPage.cookies.content":
      "Nasza strona internetowa może używać plików cookies w celu poprawy jakości świadczonych usług. Możesz zarządzać ustawieniami cookies w swojej przeglądarce.",
    "privacyPolicyPage.userRights.title": "7. Twoje prawa",
    "privacyPolicyPage.userRights.content":
      "Masz prawo dostępu do swoich danych, ich sprostowania, usunięcia lub ograniczenia przetwarzania, a także prawo do wniesienia sprzeciwu oraz przenoszenia danych.",
    "privacyPolicyPage.changes.title": "8. Zmiany w polityce prywatności",
    "privacyPolicyPage.changes.content":
      "Zastrzegamy sobie prawo do wprowadzania zmian w polityce prywatności. Aktualna wersja będzie zawsze dostępna na naszej stronie internetowej.",
    "attractionsData.namioty-imprezowe.name": "Namioty Imprezowe",
    "attractionsData.namioty-imprezowe.shortDescription":
      "Profesjonalne namioty imprezowe w różnych rozmiarach. Idealne na wesela, urodziny i eventy firmowe.",
    "attractionsData.namioty-imprezowe.description":
      "Profesjonalne namioty imprezowe w różnych rozmiarach, idealne na wesela, urodziny, eventy firmowe i inne okazje. Nasze namioty są wykonane z wysokiej jakości materiałów, odpornych na warunki atmosferyczne. Zapewniamy pełny serwis montażu i demontażu.",
    "attractionsData.namioty-imprezowe.materialValue":
      "PVC 650 g/m² - trwały, wodoodporny, ognioodporny, odporny na UV i rozdarcia",
    "attractionsData.namioty-imprezowe.option1.description": "Namiot 6x6m",
    "attractionsData.namioty-imprezowe.option1.capacity": "do 30 osób",
    "attractionsData.namioty-imprezowe.option2.description": "Namiot 6x10m",
    "attractionsData.namioty-imprezowe.option2.capacity": "do 60 osób",
    "specification.label.availableSizes": "Dostępne rozmiary",
    "attractionsData.namioty-imprezowe.availableSizesValue": "6x6m, 6x10m",
    "attractionsData.stoly-krzesla-obrusy.name": "Stoły, Krzesła i Obrusy",
    "attractionsData.stoly-krzesla-obrusy.shortDescription":
      "Kompleksowe wyposażenie stołów, krzeseł, obrusów, trawy i oświetlenia na Twoją imprezę.",
    "attractionsData.stoly-krzesla-obrusy.description":
      "Oferujemy wynajem solidnych stołów bankietowych, wygodnych krzeseł oraz eleganckich obrusów, idealnych do każdego rodzaju namiotu i okazji. Dodatkowo, zapewniamy dekoracyjną trawę oraz oświetlenie nocne, aby stworzyć niepowtarzalny klimat.",
    "attractionsData.dmuchane-atrakcje.name": "Dmuchane Atrakcje",
    "attractionsData.dmuchane-atrakcje.shortDescription":
      "Zjeżdżalnie, zamki dmuchane. Gwarantowana radość dla dzieci w każdym wieku!",
    "attractionsData.dmuchane-atrakcje.description":
      "Kolorowe zjeżdżalnie, zamki dmuchane dla dzieci. Nasze atrakcje są bezpieczne, regularnie serwisowane i posiadają wszystkie wymagane certyfikaty. Gwarantujemy radość i bezpieczną zabawę dla dzieci w każdym wieku.",
    "attractionsData.wata-cukrowa.name": "Wata Cukrowa",
    "attractionsData.wata-cukrowa.shortDescription":
      "Profesjonalne maszyny do waty cukrowej. Słodka atrakcja dla Gości!",
    "attractionsData.wata-cukrowa.description":
      "Profesjonalne maszyny do waty cukrowej z kolorowymi smakami i aromatami. Nasza wata cukrowa to nie tylko słodka przekąska, ale także atrakcja wizualna, która zachwyci Gości w każdym wieku. Oferujemy różne smaki i kolory.",
    "attractionsData.popcorn.name": "Popcorn",
    "attractionsData.popcorn.shortDescription":
      "Maszyny do popcornu. Świeży, aromatyczny popcorn na Twoim evencie.",
    "attractionsData.popcorn.description":
      "Maszyny do popcornu, które dodają wyjątkowego charakteru każdemu eventowi. Świeży, aromatyczny popcorn przygotowywany na żywo podczas imprezy. Dostępne różne smaki - słony, słodki, karmelowy.",
    "attractionsData.fontanna-czekoladowa.name": "Fontanna Czekoladowa",
    "attractionsData.fontanna-czekoladowa.shortDescription":
      "Elegancka fontanna czekoladowa. Wykwintna atrakcja dla smakoszy.",
    "attractionsData.fontanna-czekoladowa.description":
      "Elegancka fontanna czekoladowa z dodatkami. Wykwintna atrakcja dla prawdziwych smakoszy.",
    "attractionsData.kompleksowa-obsluga.name": "Kompleksowa Obsługa Eventów",
    "attractionsData.kompleksowa-obsluga.shortDescription":
      "Pełna organizacja eventów z naszym doświadczonym zespołem.",
    "attractionsData.kompleksowa-obsluga.description":
      "Pełna organizacja eventów z naszym doświadczonym zespołem. Od planowania po realizację.",
    "feature.variousSizes": "Różne rozmiary dostępne",
    "feature.weatherResistant": "Odporne na warunki atmosferyczne",
    "feature.professionalSetup": "Profesjonalny montaż i demontaż",
    "feature.optionalFloor": "Możliwość dodania podłogi",
    "feature.ledLighting": "Oświetlenie LED",
    "feature.weddingDecorations": "Dekoracje ślubne i eventowe",
    "feature.tablesFor6": "Stoły dla 6-8 osób",
    "feature.comfortableChairs": "Wygodne krzesła bankietowe",
    "feature.elegantTablecloths": "Eleganckie obrusy",
    "feature.decorativeGrass": "Sztuczna trawa dekoracyjna",
    "feature.nightLighting": "Oświetlenie nocne (girlandy świetlne)",
    "feature.variousConfigurations": "Możliwość różnych konfiguracji",
    "feature.certifiedSafe": "Certyfikowane i bezpieczne",
    "feature.variousThemes": "Różne motywy i rozmiary",
    "feature.eventSupport": "Obsługa podczas eventu",
    "feature.liabilityInsurance": "Ubezpieczenie OC",
    "feature.generatorIncluded": "Agregat prądotwórczy w zestawie",
    "feature.protectiveMats": "Maty ochronne",
    "feature.variousFlavorsColors": "Wata cukrowa w kolorze białym",
    "feature.professionalService": "Profesjonalna obsługa",
    "feature.hygienicPackaging": "Ekologiczne, jednorazowe patyczki drewniane",
    "feature.visualAttraction": "Atrakcja wizualna",
    "feature.fastProduction": "Szybka produkcja",
    "feature.ecoSugars": "Ekologiczne cukry",
    "feature.popcornMachines": "Maszyny do popcornu",
    "feature.freshPopcornLive": "Świeży popcorn na żywo",
    "feature.variousFlavors": "Różne smaki dostępne",
    "feature.attractivePackaging": "Atrakcyjne opakowania",
    "feature.hygieneQuality": "Higiena i jakość",
    "feature.variousChocolateTypes": "Różne rodzaje czekolady",
    "feature.freshFruitIncluded": "Świeże owoce w zestawie",
    "feature.elegantPresentation": "Elegancka prezentacja",
    "feature.hygieneSafety": "Higiena i bezpieczeństwo",
    "feature.toppings": "Dodatki do maczania",
    "feature.consultationPlanning": "Konsultacja i planowanie",
    "feature.spaceDesign": "Projekt aranżacji przestrzeni",
    "feature.deliveryCoordination": "Koordynacja dostaw",
    "feature.comprehensiveInsurance": "Ubezpieczenie kompleksowe",
    "specification.label.sizes": "Rozmiary",
    "specification.label.material": "Materiał",
    "specification.label.height": "Wysokość",
    "specification.label.assemblyTime": "Montaż",
    "specification.label.capacity": "Pojemność",
    "specification.label.tableRentalItem": "Wynajem stołu (180x75cm)",
    "specification.value.tableRentalDesc": "Solidny stół bankietowy.",
    "specification.value.tableRentalPrice": "od 25 zł/szt.",
    "specification.label.chairRentalItem": "Wynajem krzesła",
    "specification.value.chairRentalDesc": "Wygodne krzesło bankietowe.",
    "specification.value.chairRentalPrice": "od 10 zł/szt.",
    "specification.label.tableclothRentalItem": "Wynajem obrusa",
    "specification.value.tableclothRentalDesc": "Elegancki biały obrus.",
    "specification.value.tableclothRentalPrice": "od 20 zł/szt.",
    "specification.label.grassRentalItem": "Trawa dekoracyjna (rolka)",
    "specification.value.grassRentalDesc": "Dekoracyjna sztuczna trawa.",
    "specification.value.grassRentalFreeItem": "Gratis*",
    "specification.label.heatingRentalItem": "Ogrzewanie do namiotu",
    "specification.value.heatingRentalDesc": "Urządzenie grzewcze do namiotu na chłodniejsze dni i wieczory.",
    "specification.label.lightingRentalItem": "Oświetlenie nocne (girlandy)",
    "specification.value.lightingRentalDesc": "Girlandy świetlne.",
    "specification.value.lightingRentalFreeItem": "Gratis*",
    "specification.label.age": "Wiek dzieci",
    "specification.label.dimensions": "Wymiary",
    "specification.label.power": "Zasilanie",
    "specification.label.flavors": "Smaki",
    "specification.label.colors": "Kolory",
    "specification.label.efficiency": "Wydajność",
    "specification.label.operator": "Obsługa",
    "specification.label.machineType": "Typ maszyny",
    "specification.label.packaging": "Opakowania",
    "specification.label.chocolateTypes": "Rodzaje czekolady",
    "specification.label.fountainHeight": "Wysokość fontanny",
    "specification.label.chocolateCapacity": "Pojemność",
    "specification.label.toppings": "Dodatki",
    "specification.label.waiter": "Kelner",
    "specification.label.experience": "Doświadczenie",
    "specification.label.team": "Zespół",
    "specification.label.area": "Obszar",
    "specification.label.eventTypes": "Rodzaje eventów",
    "specification.label.realizationTime": "Czas realizacji",
    "specification.value.assemblyTime24": "2-4 godziny",
    "specification.value.capacity815children": "5 dzieci jednocześnie",
    "specification.value.flavorsCottonCandy":
      "Truskawka, wanilia, malina, jabłko",
    "specification.value.colorsCottonCandy":
      "Różowy, niebieski, żółty, zielony",
    "specification.value.efficiency100150Portions": "100-150 porcji/godzinę",
    "specification.value.operatorIncluded": "Obsługa operatora",
    "specification.value.flavorsPopcorn": "Słony, słodki, karmelowy, serowy",
    "specification.value.efficiency200Portions": "200 porcji/godzinę",
    "specification.value.machineTypePopcorn": "Do popcornu",
    "specification.value.packagingPaper": "Papierowe torby i pudełka",
    "specification.value.chocolateTypesFull": "Mleczna, gorzka, biała",
    "specification.value.fountainHeightCm": "60-80 cm",
    "specification.value.chocolateCapacityKg": "3-5 kg czekolady",
    "specification.value.toppingsFull": "Owoce, ciasteczka, marshmallows",
    "specification.value.waiterIncluded":
      "Profesjonalna obsługa fontanny czekoladowej",
    "specification.value.experienceYears": "Ponad 12 lat",
    "specification.value.teamProfessional": "Profesjonalni organizatorzy",
    "specification.value.areaKm": "Namioty do 30 km • atrakcje do 100 km",
    "specification.value.eventTypesFull": "Wesela, urodziny, eventy firmowe",
    "specification.value.realizationTimeHours": "2-8 godzin",
    "reviewModal.title": 'Dodaj opinię o "{companyName}"!',
    "reviewModal.description":
      "Zeskanuj kod QR, aby dodać opinię w Google Maps.",
    "reviewModal.qrAlt": "Kod QR - Dodaj opinię",
    "reviewModal.qrLabelLine1": "Kod QR - Dodaj opinię",
    "reviewModal.qrLabelLine2": "lub kliknij w link:",
    "reviewModal.googleButton": "Dodaj opinię w Google",
    "home.booking.eyebrow": "Sezon {year} • Rezerwacja",
    "home.faq.title": "Najczęstsze pytania przed rezerwacją",
    "home.faq.q1": "Jaki jest obszar działania i koszt dostawy sprzętu?",
    "home.faq.a1": "Namioty imprezowe, stoły, krzesła i obrusy dostarczamy bezpłatnie w promieniu do 30 km od Radomia. Dmuchańce, watę cukrową, popcorn i fontannę czekoladową obsługujemy do 100 km (dowóz do 30 km gratis, powyżej wycena indywidualna).",
    "home.faq.q2": "Co zawiera wynajem namiotu imprezowego 6×6 m oraz 6×10 m?",
    "home.faq.a2": "Namiot 6×6 m mieści do 30 osób, a 6×10 m do 60 osób. W cenie zapewniamy montaż, kotwienie, demontaż, trawę sztuczną oraz oświetlenie nocne — bez ukrytych dopłat na całą imprezę lub weekend.",
    "home.faq.q3": "Czy można wynająć same stoły, krzesła albo obrusy?",
    "home.faq.a3": "Tak, dostarczamy stoły cateringowe 180×75 cm i krzesła bankietowe w promieniu do 30 km od Radomia. Białe obrusy wynajmujemy wyłącznie w zestawie z namiotem lub stołami.",
    "home.faq.q4": "Gdzie można ustawić fontannę czekoladową oraz dmuchańce?",
    "home.faq.a4": "Zamki i zjeżdżalnie dmuchane rozstawiamy na równym terenie w plenerze, natomiast fontannę czekoladową podłączamy wyłącznie w pomieszczeniach pod dachem (sala, lokal, dom).",    "home.booking.title": "Jak zarezerwować namioty i atrakcje w 3 krokach",
    "home.booking.subtitle": "Prosty proces wynajmu w Radomiu — namioty i meble do 30 km (montaż i kotwienie w cenie, na cały dzień lub weekend), dmuchańce, wata, popcorn i fontanna do 100 km. Obrusy wynajmujemy w zestawie z namiotem lub stołami.",
    "home.booking.step1Title": "Wybierz sprzęt i sprawdź teren",
    "home.booking.step1Desc": "Dobierz namioty, stoły, dmuchańce lub strefę gastro i sprawdź rozstawienie 1:1 w konfiguratorze 2D.",
    "home.booking.step2Title": "Potwierdź termin i dojazd",
    "home.booking.step2Desc": "Wyślij zapytanie lub zadzwoń. Bezpłatny dowóz do 30 km (namioty do 30 km, dmuchańce i fontanna do 100 km).",
    "home.booking.step3Title": "Dostawa, montaż i odbiór",
    "home.booking.step3Desc": "Przywozimy, rozstawiamy i odbieramy czysty sprzęt po imprezie — z jasnymi warunkami umowy.",
    "home.booking.cta": "Otwórz konfigurator imprezy 2D",
    "home.reviews.quote": "„{text}”",
    "home.reviews.ratingLabel": "Ocena 5 na 5",
    "home.reviews.cta": "Zobacz wszystkie opinie klientów",
    "pricing.formatAmount": "{amount} {currency}",
    "notFound.title": "404 — Strona nie istnieje",
    "notFound.description": "Podany adres nie istnieje lub został przeniesiony.",
    "notFound.backHome": "Wróć na stronę główną",
    "pricing.formatFrom": "{prefix} {amount} {currency}",
    "meta.locale": "pl-PL",
    "floorPlan.tentInterior": "{tables} st. • {chairs} krz.",
    "floorPlan.blower": "DMUCHAWA",
    "floorPlan.overflowBanner": "Nadmiar poza namiotem: +{count} szt. stołów",
    "floorPlan.entrance": "WEJŚCIE",
    "floorPlan.power": "⚡ PRĄD",
    "floorPlan.legendTent": "Namiot",
    "floorPlan.legendFurniture": "Stoły i krzesła",
    "floorPlan.legendInflatable": "Dmuchaniec (+1 m strefy)",
    "floorPlan.legendFood": "Strefa gastro",
    "floorPlan.legendOverflow": "Nadmiar",
    "floorPlan.engineRules": "Układ",
    "floorPlan.pngTitle": "SŁODKOLANDIA wita: — Plan sytuacyjny imprezy 2D",
    "floorPlan.pngRefPhoto": "Zdjęcie orientacyjne terenu",
    "floorPlan.pngEstimateTitle": "Sprzęt i wycena",
    "configurator.unit.hur": "godz.",
    "configurator.unit.c62": "szt.",
    "configurator.unit.e48": "imp.",
    "configurator.priceFromPrefix": "od ",
    "configurator.errors.notImage": "Wybierz plik graficzny (JPG, PNG, WebP, AVIF).",
    "configurator.errors.tooNarrow": "Zdjęcie ma za małą szerokość ({width} px). Wymagane minimum to {minWidth} px.",
    "configurator.errors.notHorizontal": "Zdjęcie musi być poziome / panoramiczne (proporcja szer./wys. ≥ {minRatio}). Twoje ma {ratio}.",
    "configurator.errors.readFailed": "Nie udało się odczytać pliku graficznego.",
    "configurator.validation.itemLargerThanTerrain": "Wybrany sprzęt jest większy od podanego terenu: {name} ({itemW}×{itemD} m) nie zmieści się na działce {tw}×{td} m. Powiększ wymiary terenu lub zmień wybór sprzętu.",
    "configurator.validation.areaExceeded": "Wybrany sprzęt ({used} m²) przekracza powierzchnię działki ({area} m²). Powiększ wymiary terenu lub zmniejsz liczbę atrakcji.",
    "configurator.draft.title": "Podsumowanie z konfiguratora eventowego:",
    "configurator.draft.addonGrass": "Trawa dekoracyjna (gratis)",
    "configurator.draft.addonLighting": "Oświetlenie nocne (gratis)",
    "configurator.draft.addonsLabel": "Gratisy",
    "configurator.draft.terrainLabel": "Wymiary terenu",
    "configurator.draft.locationLabel": "Miejscowość",
    "configurator.draft.notesLabel": "Uwagi z planu",
    "configurator.draft.totalLabel": "Szacunkowa wycena",
    "configurator.warning.terrainTooSmall": "Wybrany sprzęt przekracza deklarowaną powierzchnię terenu — rozważ większy teren lub mniejszą liczbę atrakcji.",
    "configurator.warning.tablesExceedTent": "Wybrane namioty mieszczą wygodnie do {detail} stołów.",
    "configurator.warning.chairsExceedTent": "Wybrane namioty mieszczą wygodnie do {detail} krzeseł.",
    "configurator.warning.tablesWithoutTent": "Wybrałeś stoły bez namiotu — zaplanuj je na otwartej przestrzeni.",
    "configurator.warning.indoorWithOutdoor": "Fontanna czekoladowa (ze stołem w zestawie) może stać wyłącznie w pomieszczeniu pod dachem (np. salon, sala) — nie w namiocie ani na zewnątrz, dlatego nie została umieszczona na podglądzie plenerowym.",
    "configurator.warning.overflowItems": "Część elementów została zbliżona, aby zmieściła się w szerokości kadru.",
    "configurator.step3.title": "Plan sytuacyjny imprezy 2D (skala 1:1)",
    "configurator.step3.rulesBadge": "Reguły",
    "configurator.step3.rulesLimitBadge": "Reguły (>16 el.)",
    "configurator.step3.tightFit": "Ciasno: {pct}%",
    "configurator.step3.layoutScore": "Jakość układu: {pct}%",
    "configurator.step3.dragHint": "Przeciągnij dowolny element po siatce 1×1 m, aby dopasować układ.",
    "configurator.step3.labels": "Etykiety",
    "configurator.step3.rotateTitleEnabled": "Obróć zaznaczony obiekt o 90°",
    "configurator.step3.rotateTitleDisabled": "Kliknij prostokątny obiekt (np. namiot 6×10 m, dmuchaniec, stół), aby go obrócić",
    "configurator.step3.rotate90": "Obróć 90°",
    "configurator.step3.autoArrange": "Ułóż ponownie",
    "configurator.step3.downloadPng": "Pobierz PNG",
    "configurator.step3.styleLabel": "Styl:",
    "configurator.step3.styleFamily": "Rodzinny",
    "configurator.step3.styleCompact": "Kompaktowy",
    "configurator.step3.styleThroughput": "Przepustowy",
    "configurator.step3.entranceLabel": "Wejście:",
    "configurator.step3.powerLabel": "Prąd:",
    "configurator.step3.sideBottom": "Dół",
    "configurator.step3.sideTop": "Góra",
    "configurator.step3.sideLeft": "Lewo",
    "configurator.step3.sideRight": "Prawo",
    "configurator.step3.canvasAria": "Interaktywny panoramiczny podgląd rozstawienia sprzętu",
    "configurator.step3.terrainArea": "Powierzchnia terenu:",
    "configurator.step3.usedArea": "Zajęte (z buforem bezpieczeństwa):",
    "configurator.step3.refPhotoAlt": "Zdjęcie orientacyjne terenu",
    "configurator.step3.refPhotoTitle": "Zdjęcie orientacyjne dla właściciela",
    "configurator.step3.refPhotoDesc": "Dołącza się automatycznie w pliku po kliknięciu Pobierz PNG — możesz wysłać plan i zdjęcie jednym plikiem.",
    "configurator.step3.summaryTitle": "Wycenione zamówienie",
    "configurator.step3.colItem": "Pozycja",
    "configurator.step3.colQty": "Ilość",
    "configurator.step3.colUnitPrice": "Cena jedn.",
    "configurator.step3.colSubtotal": "Razem",
    "configurator.step3.estimateDisclaimer": "Kwota szacunkowa wg stawek katalogu (bezpłatny dowóz do 30 km od Radomia). Przycisk otwiera formularz /kontakt z gotową listą — aby wysłać obraz planu, pobierz PNG i dołącz go w mailu lub na Messengerze.",
    "configurator.step3.editTerrain": "Zmień zdjęcie / wymiary",
    "configurator.step3.toInquiry": "Przejdź do zapytania o termin",
    "configurator.header.badge": "Konfigurator Eventowy",
    "configurator.header.title": "Zaplanuj Imprezę na Swoim Terenie",
    "configurator.header.subtitle": "Wybierz sprzęt, podaj wymiary terenu (zdjęcie orientacyjne — opcjonalne) i odbierz plan sytuacyjny 2D w skali 1:1 oraz gotową wycenę.",
    "configurator.steps.ariaLabel": "Kroki konfiguratora",
    "configurator.steps.s1": "1. Sprzęt",
    "configurator.steps.s2": "2. Teren i wymiary",
    "configurator.steps.s3": "3. Wynik i wycena",
    "configurator.step1.indoorOnly": "Tylko wnętrze",
    "configurator.step1.tableIncluded": "Stół w zestawie",
    "configurator.step1.removeAria": "Odejmij",
    "configurator.step1.qtyAria": "Ilość",
    "configurator.step1.addAria": "Dodaj",
    "configurator.step1.summaryTitle": "Podsumowanie wyboru",
    "configurator.step1.emptySummary": "Wybierz co najmniej jedną pozycję, aby przejść dalej.",
    "configurator.step1.freeWithTent": "Gratis do namiotu",
    "configurator.step1.addonGrass": "Trawa dekoracyjna (0 PLN)",
    "configurator.step1.addonLighting": "Oświetlenie nocne / girlandy (0 PLN)",
    "configurator.step1.cityLabel": "Miejscowość (opcjonalnie)",
    "configurator.step1.cityPlaceholder": "np. Radom, Pionki, Kozienice",
    "configurator.step1.cityFreeZone": "Bezpłatny dowóz (strefa do 30 km od Radomia).",
    "configurator.step1.cityWithinRadius": "Standardowy zasięg do 100 km (ok. {km} km).",
    "configurator.step1.cityOutsideRadius": "Poza promieniem 100 km (ok. {km} km) — wycena indywidualna.",
    "configurator.step1.cityUnknown": "Koszt dojazdu potwierdzimy indywidualnie.",
    "configurator.step1.estimatedTotal": "Razem szacunkowo",
    "configurator.step1.next": "Dalej: Zdjęcie terenu",
    "configurator.step2.title": "Podaj wymiary terenu (zdjęcie orientacyjne — opcjonalne)",
    "configurator.step2.previewAlt": "Podgląd wgranego terenu",
    "configurator.step2.replacePhoto": "Zmień zdjęcie",
    "configurator.step2.dropHint": "Przeciągnij poziome / panoramiczne zdjęcie terenu, wybierz plik albo wklej przez Ctrl+V",
    "configurator.step2.dropHintIndoor": "Przeciągnij poziome zdjęcie salonu, pokoju lub sali (z miejscem na stół) albo wklej Ctrl+V",
    "configurator.step2.photoRules": "Wymagane: układ poziomy (proporcja ≥ {minRatio}), min. {minWidth} px szerokości. Zdjęcie zostaje wyłącznie w Twojej przeglądarce.",
    "configurator.step2.choosePhoto": "Wybierz zdjęcie",
    "configurator.step2.sceneLoading": "AI analizuje zdjęcie lokalnie w przeglądarce...",
    "configurator.step2.sceneWarnOutdoorFountain": "AI rozpoznało plener ({pct}%). Fontanna czekoladowa przeznaczona jest wyłącznie do wnętrz.",
    "configurator.step2.sceneWarnIndoorLarge": "AI rozpoznało wnętrze ({pct}%). Sprawdź wysokość sufitu i miejsce wjazdu dla namiotu / dmuchańca.",
    "configurator.step2.sceneOutdoor": "AI rozpoznało: Plener ({pct}%).",
    "configurator.step2.sceneIndoor": "AI rozpoznało: Wnętrze ({pct}%).",
    "configurator.step2.sceneUncertain": "AI: typ otoczenia niepewny / mieszany (możesz kontynuować).",
    "configurator.step2.widthLabel": "Dostępna szerokość terenu [m] *",
    "configurator.step2.depthLabel": "Dostępna głębokość terenu [m] *",
    "configurator.step2.invalidDims": "Podaj poprawne wymiary terenu ({min}–{max} m).",
    "configurator.step2.back": "Wróć",
    "configurator.step2.generate": "Generuj wizualizację i wycenę",
};

export interface PendingLangScroll {
  y: number;
  pageKey: PageKey | null;
  ts: number;
}

let pendingLangScroll: PendingLangScroll | null = null;

export function getPendingLangScroll(): PendingLangScroll | null {
  if (pendingLangScroll && Date.now() - pendingLangScroll.ts > 1000) {
    pendingLangScroll = null;
  }
  return pendingLangScroll;
}

export function clearPendingLangScroll(): void {
  pendingLangScroll = null;
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

const LANGUAGE_LOADERS: Partial<
  Record<Language, () => Promise<Record<string, string>>>
> = {
  en: () => import("./translationsEn").then((m) => m.enTranslations),
};

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== "undefined") {
      const firstSegment = window.location.pathname
        .split("/")
        .filter(Boolean)[0] as Language | undefined;
      if (firstSegment && supportedLngs.includes(firstSegment)) {
        return firstSegment;
      }
    }
    return appDefaultLang;
  });
  const [dicts, setDicts] = useState<
    Partial<Record<Language, Record<string, string>>>
  >({ [appDefaultLang]: plTranslations });
  const [isLanguageInitialized, setIsLanguageInitialized] = useState<boolean>(
    () => language === appDefaultLang || !LANGUAGE_LOADERS[language]
  );

  useEffect(() => {
    const loader = LANGUAGE_LOADERS[language];
    if (!loader || dicts[language]) {
      if (!isLanguageInitialized) setIsLanguageInitialized(true);
      return;
    }
    let active = true;
    loader()
      .then((loadedDict) => {
        if (!active) return;
        setDicts((prev) => ({ ...prev, [language]: loadedDict }));
        setIsLanguageInitialized(true);
      })
      .catch(() => {
        if (active) setIsLanguageInitialized(true);
      });
    return () => {
      active = false;
    };
  }, [language, dicts, isLanguageInitialized]);

  const setLanguage = (
    newLang: Language,
    options?: { preventNavigation?: boolean }
  ) => {
    if (
      typeof window !== "undefined" &&
      newLang !== language &&
      !options?.preventNavigation
    ) {
      const { pageKey } = findPageKeyByLocalizedPath(window.location.pathname);
      pendingLangScroll = { y: window.scrollY, pageKey, ts: Date.now() };
    }
    setLanguageState(newLang);
  };

  const t = (
    key: string,
    replacements?: Record<string, string | number | undefined | null>,
    fallback?: string
  ): string => {
    const activeDict = dicts[language] ?? plTranslations;
    let translation = activeDict[key] ?? plTranslations[key];
    if (translation === undefined) {
      if (fallback !== undefined) {
        translation = fallback;
      } else if (replacements?.defaultValue) {
        translation = String(replacements.defaultValue);
      } else {
        translation = key;
      }
    }
    if (replacements && typeof translation === "string") {
      Object.keys(replacements).forEach((placeholder) => {
        if (placeholder === "defaultValue") return;
        const regex = new RegExp(`{${placeholder}}`, "g");
        const replacementValue = replacements[placeholder];
        if (replacementValue !== undefined && replacementValue !== null) {
          translation = (translation as string).replace(
            regex,
            String(replacementValue)
          );
        }
      });
    }
    const result = translation || key;
    return language === "pl" && !key.startsWith("meta.") && !key.startsWith("seo.") && !key.startsWith("configurator.unit.")
      ? fixPolishOrphans(result)
      : result;
  };

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, t, isLanguageInitialized }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

const PL_ORPHAN_RE = /(^|[\s(\["„])([aiouwzAIOUWZ]) +/g;
const PL_UNIT_RE = /(\d) +(km|PLN|z\u0142|m\u00B2?|cm|kg|h|min|os\.?|szt\.?)(?![a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ\d])/gi;
function fixPolishOrphans(text: string): string {
  if (!text || text.includes("://") || text.includes("@")) return text;
  return text
    .replace(PL_ORPHAN_RE, "$1$2\u00A0")
    .replace(PL_ORPHAN_RE, "$1$2\u00A0")
    .replace(PL_UNIT_RE, "$1\u00A0$2");
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
