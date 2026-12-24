import { PAGE_KEYS, type Language, type PageKey } from "./paths";

export const SLODKOLANDIA_BASE_URL = "https://www.slodkolandia.cba.pl";

export interface PageSEOMetaValues {
  title: string;
  description: string;
  ogImage?: string;
}

export const pageSpecificSEOMeta: Record<
  PageKey,
  Partial<Record<Language, PageSEOMetaValues>>
> = {
  [PAGE_KEYS.HOME]: {
    pl: {
      title: "Wynajem namiotów Radom, stoły | SŁODKOLANDIA wita:",
      description:
        "Wynajem namiotów imprezowych, stołów i krzeseł do 30 km od Radomia (trawa, oświetlenie gratis), dmuchańce, wata, popcorn, fontanna do 100 km. Zadzwoń!",
      ogImage: "/img/n/32.jpg",
    },
    en: {
      title: "Tents, Tables, Chairs, Inflatables, Events: Radom, Warsaw",
      description:
        "Party tent rental, slides, bouncy castles. Cotton candy, popcorn, chocolate fountain services. Radom and surroundings.",
      ogImage: "/img/f/4.avif",
    },
  },
  [PAGE_KEYS.OFFER]: {
    pl: {
      title: "Oferta Atrakcji Imprezowych - SŁODKOLANDIA wita: | Radom",
      description:
        "Poznaj naszą ofertę wynajmu namiotów, dmuchańców, urządzeń gastronomicznych i więcej. Idealne na każdą imprezę w Radomiu.",
      ogImage: "/img/n/32.avif",
    },
    en: {
      title: "Event Attractions Offer - SŁODKOLANDIA wita: | Radom",
      description:
        "Discover our offer of tents, inflatables, catering equipment, and more. Perfect for any event in Radom.",
      ogImage: "/img/n/31.avif",
    },
  },
  [PAGE_KEYS.TENTS_LANDING]: {
    pl: {
      title: "Namioty imprezowe Radom 30 km | SŁODKOLANDIA wita:",
      description: "Wynajem namiotów imprezowych 6×6 i 6×10 m, stołów, krzeseł i obrusów. Trawa, oświetlenie i dowóz do 30 km od Radomia gratis. Ogrzewanie 70 zł. Zadzwoń",
      ogImage: "/img/n/32.jpg",
    },
    en: {
      title: "Party Tent Rental Radom 30 km | SŁODKOLANDIA wita:",
      description: "Party tent rental (6×6 m & 6×10 m), tables, chairs, tablecloths & optional heater (PLN 70). Artificial turf, lighting & 30 km delivery from Radom free.",
      ogImage: "/img/n/32.jpg",
    },
  },
  [PAGE_KEYS.CONFIGURATOR]: {
    pl: {
      title: "Konfigurator Eventowy - SŁODKOLANDIA wita:",
      description: "Wybierz sprzęt, dodaj poziome zdjęcie terenu z wymiarami w metrach i odbierz wycenę oraz podgląd panoramiczny imprezy.",
      ogImage: "/img/n/32.jpg",
    },
    en: {
      title: "Event Configurator - SŁODKOLANDIA wita:",
      description: "Select equipment, upload a horizontal photo of your terrain with dimensions in meters, and get an instant quote and panoramic preview.",
      ogImage: "/img/n/32.jpg",
    },
  },
  [PAGE_KEYS.REVIEWS]: {
    pl: {
      title: "Opinie Klientów - SŁODKOLANDIA wita:",
      description:
        "Przeczytaj, co nasi Klienci mówią o naszych usługach. Profesjonalny wynajem atrakcji na eventy.",
      ogImage: "/img/n/26.jpg",
    },
    en: {
      title: "Client Reviews - SŁODKOLANDIA wita:",
      description:
        "Read what our clients say about our services. Professional event attraction rental.",
      ogImage: "/img/f/6.jpg",
    },
  },
  [PAGE_KEYS.GALLERY]: {
    pl: {
      title: "Galeria Zdjęć - SŁODKOLANDIA wita: Atrakcje | Radom",
      description:
        "Zobacz zdjęcia z naszych realizacji i eventów. Namioty, dmuchańce, wata cukrowa i uśmiechy dzieci w Radomiu.",
      ogImage: "/img/d/27.avif",
    },
    en: {
      title: "Photo Gallery - SŁODKOLANDIA wita: Attractions | Radom",
      description:
        "See photos from our events. Tents, inflatables, cotton candy, and happy children in Radom.",
      ogImage: "/img/d/26.avif",
    },
  },
  [PAGE_KEYS.CONTACT]: {
    pl: {
      title: "Kontakt - SŁODKOLANDIA wita: | Wynajem Atrakcji Radom",
      description:
        "Skontaktuj się z nami, aby wynająć atrakcje na Twoją imprezę. Szybka wycena i profesjonalna obsługa w Radomiu.",
      ogImage: "/img/d/22.avif",
    },
    en: {
      title: "Contact - SŁODKOLANDIA wita: | Attraction Rental Radom",
      description:
        "Contact us to rent attractions for your event. Quick quote and professional service in Radom.",
      ogImage: "/img/d/18.avif",
    },
  },
  [PAGE_KEYS.PRICING]: {
    pl: {
      title: "Cennik Usług - SŁODKOLANDIA wita: Atrakcje Imprezowe | Radom",
      description:
        "Sprawdź nasz cennik wynajmu namiotów, dmuchańców i innych atrakcji. Konkurencyjne ceny w Radomiu.",
      ogImage: "/img/d/23.avif",
    },
    en: {
      title: "Service Pricing - SŁODKOLANDIA wita: Event Attractions | Radom",
      description:
        "Check our price list for renting tents, inflatables, and other attractions. Competitive prices in Radom.",
      ogImage: "/img/d/28.avif",
    },
  },
  [PAGE_KEYS.ABOUT]: {
    pl: {
      title: "O Nas - SŁODKOLANDIA wita: | Pasja do Eventów w Radomiu",
      description:
        "Dowiedz się więcej o firmie SŁODKOLANDIA wita:, naszej misji i doświadczeniu w organizacji niezapomnianych imprez w Radomiu oraz innych miejscowościach.",
      ogImage: "/img/d/30.avif",
    },
    en: {
      title: "About Us - SŁODKOLANDIA wita: | Passion for Events in Radom",
      description:
        "Learn more about SŁODKOLANDIA wita:, our mission, and our experience in organizing unforgettable events in Radom and other locations.",
      ogImage: "/img/d/5.avif",
    },
  },
  [PAGE_KEYS.TERMS]: {
    pl: {
      title: "Regulamin Świadczenia Usług - SŁODKOLANDIA wita:",
      description:
        "Zapoznaj się z regulaminem świadczenia usług przez firmę SŁODKOLANDIA wita:.",
      ogImage: "/img/s/3.avif",
    },
    en: {
      title: "Terms of Service - SŁODKOLANDIA wita:",
      description:
        "Please read the terms of service provided by SLODKOLANDIA wita:.",
      ogImage: "/img/s/18.avif",
    },
  },
  [PAGE_KEYS.PRIVACY_POLICY]: {
    pl: {
      title: "Polityka Prywatności - SŁODKOLANDIA wita:",
      description:
        "Informacje na temat przetwarzania danych osobowych przez firmę SŁODKOLANDIA wita:.",
      ogImage: "/img/s/19.avif",
    },
    en: {
      title: "Privacy Policy - SŁODKOLANDIA wita:",
      description:
        "Information on the processing of personal data by SLODKOLANDIA wita:.",
      ogImage: "/img/p/1.avif",
    },
  },
  [PAGE_KEYS.NOT_FOUND]: {
    pl: {
      title: "Strona Nie Znaleziona (404) - SŁODKOLANDIA wita:",
      description: "Przepraszamy, strona której szukasz nie istnieje.",
      ogImage: "/img/p/4.avif",
    },
    en: {
      title: "Page Not Found (404) - SŁODKOLANDIA wita:",
      description: "Sorry, the page you are looking for does not exist.",
      ogImage: "/img/p/2.avif",
    },
  },
  [PAGE_KEYS.OFFER_TENTS]: {},
  [PAGE_KEYS.OFFER_TABLES_CHAIRS_LINENS]: {},
  [PAGE_KEYS.OFFER_INFLATABLES]: {},
  [PAGE_KEYS.OFFER_POPCORN]: {},
  [PAGE_KEYS.OFFER_COTTON_CANDY]: {},
  [PAGE_KEYS.OFFER_CHOCOLATE_FOUNTAIN]: {},
  [PAGE_KEYS.GALLERY_PHOTO_TENTS]: {},
  [PAGE_KEYS.GALLERY_PHOTO_TABLES_CHAIRS_LINENS]: {},
  [PAGE_KEYS.GALLERY_PHOTO_INFLATABLES]: {},
  [PAGE_KEYS.GALLERY_PHOTO_COTTON_CANDY]: {},
  [PAGE_KEYS.GALLERY_PHOTO_POPCORN]: {},
  [PAGE_KEYS.GALLERY_PHOTO_FOUNTAINS]: {},
};
