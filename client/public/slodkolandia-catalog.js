export const BUSINESS_INFO = {
  name: "SŁODKOLANDIA wita:",
  url: "https://www.slodkolandia.cba.pl",
  phone: "+48531890827",
  email: "mariuszek1989poczta@wp.pl",
  contactUrl: "https://www.slodkolandia.cba.pl/kontakt",
  pricingUrl: "https://www.slodkolandia.cba.pl/cennik",
  offerUrl: "https://www.slodkolandia.cba.pl/oferta",
  llmsUrl: "https://www.slodkolandia.cba.pl/llms.txt",
  baseCity: "Radom",
  address: "ul. Żeromskiego 95/97, 26-610 Radom, Polska",
  freeTransportKm: 30,
  maxRadiusKm: 100,
  currency: "PLN",
  workingHours: "Pon-Pt 08:00-18:00, Sob 09:00-18:00, Nd 10:00-18:00",
  notes: ["Ceny oznaczone isFromPrice: true są cenami bazowymi od — ostateczna wycena po potwierdzeniu terminu i zakresu.", "Dodatkowe przekąski i czekolada oraz dystans powyżej 100 km wyceniane indywidualnie."],
};

export const KNOWN_CITIES_KM = {
  radom: 0, jedlinsk: 14, skaryszew: 15, pionki: 25, ilza: 29,
  szydlowiec: 31, zwolen: 32, bialobrzegi: 32, kozienice: 38,
  przysucha: 40, pulawy: 55, grojec: 56, ostrowiec: 62,
  kielce: 78, warszawa: 99, lublin: 112,
};

export const CATALOG_OFFERS = [
  { id: "namioty-imprezowe", category: "namioty", namePl: "Namioty Imprezowe (opcja standard)", nameEn: "Party Tents (standard option)", unitCode: "E48", unitLabelPl: "impreza", unitPrice: 600, isFromPrice: true, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#namioty-imprezowe" },
  { id: "namioty-imprezowe-opt-2", category: "namioty", namePl: "Namioty Imprezowe (większy wariant)", nameEn: "Party Tents (larger option)", unitCode: "E48", unitLabelPl: "impreza", unitPrice: 800, isFromPrice: true, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#namioty-imprezowe-opt-2" },
  { id: "stoly-krzesla-obrusy-item-0", category: "wyposazenie", namePl: "Wynajem stołu eventowego", nameEn: "Event table rental", unitCode: "C62", unitLabelPl: "sztuka/dzień", unitPrice: 25, isFromPrice: false, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#stoly-krzesla-obrusy" },
  { id: "stoly-krzesla-obrusy-item-1", category: "wyposazenie", namePl: "Wynajem krzesła eventowego", nameEn: "Event chair rental", unitCode: "C62", unitLabelPl: "sztuka/dzień", unitPrice: 10, isFromPrice: false, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#stoly-krzesla-obrusy" },
  { id: "stoly-krzesla-obrusy-item-2", category: "wyposazenie", namePl: "Wynajem obrusa", nameEn: "Tablecloth rental", unitCode: "C62", unitLabelPl: "sztuka/dzień", unitPrice: 20, isFromPrice: false, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#stoly-krzesla-obrusy" },
  { id: "dmuchane-atrakcje", category: "dmuchance", namePl: "Zamki i Zjeżdżalnie Dmuchane", nameEn: "Inflatable Castles & Slides", unitCode: "E48", unitLabelPl: "impreza", unitPrice: 800, isFromPrice: true, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#dmuchane-atrakcje" },
  { id: "wata-cukrowa", category: "cukiernicze", namePl: "Wata Cukrowa z obsługą", nameEn: "Cotton Candy with operator", unitCode: "HUR", unitLabelPl: "godzina", unitPrice: 120, isFromPrice: true, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#wata-cukrowa" },
  { id: "popcorn", category: "cukiernicze", namePl: "Popcorn z obsługą", nameEn: "Popcorn with operator", unitCode: "HUR", unitLabelPl: "godzina", unitPrice: 140, isFromPrice: true, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#popcorn" },
  { id: "stoly-krzesla-obrusy-item-5", category: "wyposazenie", namePl: "Ogrzewanie do namiotu", nameEn: "Tent heater", unitCode: "E48", unitLabelPl: "impreza", unitPrice: 70, isFromPrice: false, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#stoly-krzesla-obrusy" },
  { id: "fontanna-czekoladowa", category: "cukiernicze", namePl: "Fontanna Czekoladowa", nameEn: "Chocolate Fountain", unitCode: "E48", unitLabelPl: "impreza", unitPrice: 800, isFromPrice: true, currency: "PLN", minQuantity: 1, sourceSection: "https://www.slodkolandia.cba.pl/cennik#fontanna-czekoladowa" },
];

function normalizeCityName(raw) {
  const map = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };
  return String(raw || "").toLowerCase().replace(/[ąćęłńóśźż]/g, (ch) => map[ch] || ch).trim();
}

export function getOfferCatalog(args) {
  const cat = args && typeof args.category === "string" ? args.category : "all";
  const offers = cat === "all" ? CATALOG_OFFERS : CATALOG_OFFERS.filter((o) => o.category === cat);
  return { business: BUSINESS_INFO, complimentaryWithEquipmentRental: ["Trawa dekoracyjna (gratis przy wynajmie wyposażenia)", "Oświetlenie nocne (gratis przy wynajmie wyposażenia)"], offers };
}

export function checkServiceArea(input) {
  const arg = input || {};
  let km = typeof arg.distanceKm === "number" && Number.isFinite(arg.distanceKm) && arg.distanceKm >= 0 ? Math.round(arg.distanceKm) : null;
  let matchedCity = null;
  if (km === null && arg.location) {
    const norm = normalizeCityName(arg.location);
    for (const [city, dist] of Object.entries(KNOWN_CITIES_KM)) {
      if (norm.includes(city)) { km = dist; matchedCity = city; break; }
    }
  }
  if (km === null) {
    return { ok: true, status: "unknown", withinStandardRadius: false, freeTransport: false, estimatedDistanceKm: null, matchedCity: null, maxRadiusKm: BUSINESS_INFO.maxRadiusKm, freeTransportKm: BUSINESS_INFO.freeTransportKm, note: "Podaj odległość w km od Radomia lub nazwę miejscowości (np. Radom, Jedlińsk, Skaryszew, Pionki, Kozienice, Szydłowiec, Kielce, Warszawa, Lublin)." };
  }
  if (km <= BUSINESS_INFO.freeTransportKm) {
    return { ok: true, status: "free_zone", withinStandardRadius: true, freeTransport: true, estimatedDistanceKm: km, matchedCity, maxRadiusKm: BUSINESS_INFO.maxRadiusKm, freeTransportKm: BUSINESS_INFO.freeTransportKm, note: "Bezpłatny transport i montaż w strefie do 30 km od Radomia (namioty i meble do 30 km; dmuchańce, wata, popcorn i fontanna do 100 km)." };
  }
  if (km <= BUSINESS_INFO.maxRadiusKm) {
    return { ok: true, status: "within_radius", withinStandardRadius: true, freeTransport: false, estimatedDistanceKm: km, matchedCity, maxRadiusKm: BUSINESS_INFO.maxRadiusKm, freeTransportKm: BUSINESS_INFO.freeTransportKm, note: "Obsługa w standardowym zasięgu do 100 km od Radomia (bezpłatny dowóz do 30 km; powyżej 30 km koszt ustalany indywidualnie)." };
  }
  return { ok: true, status: "extended_quote", withinStandardRadius: false, freeTransport: false, estimatedDistanceKm: km, matchedCity, maxRadiusKm: BUSINESS_INFO.maxRadiusKm, freeTransportKm: BUSINESS_INFO.freeTransportKm, note: "Miejscowość poza standardowym promieniem 100 km od Radomia (np. Lublin ok. 112 km realizowany przy większych pakietach). Wymagana indywidualna wycena telefoniczna: +48 531 890 827." };
}

export function estimateServiceQuote(args) {
  const a = args || {};
  const selections = Array.isArray(a.selections) ? a.selections : [];
  if (!selections.length) {
    return { ok: false, reason: "Podaj co najmniej jedną pozycję z katalogu (selections).", field: "selections" };
  }
  const lines = [];
  for (const sel of selections) {
    const offer = CATALOG_OFFERS.find((o) => o.id === sel.offerId);
    if (!offer) {
      return { ok: false, reason: "Nieznane offerId: " + String(sel.offerId), field: "selections" };
    }
    const qty = typeof sel.quantity === "number" && Number.isFinite(sel.quantity) && sel.quantity > 0 ? Math.min(9999, Math.round(sel.quantity)) : 0;
    if (qty <= 0) {
      return { ok: false, reason: "Ilość musi być większa od zera.", field: "selections" };
    }
    lines.push({ offerId: offer.id, namePl: offer.namePl, unitCode: offer.unitCode, unitLabelPl: offer.unitLabelPl, quantity: qty, unitPrice: offer.unitPrice, subtotal: Math.round(qty * offer.unitPrice * 100) / 100, isFromPrice: offer.isFromPrice, sourceSection: offer.sourceSection });
  }
  const totalPln = Math.round(lines.reduce((acc, l) => acc + l.subtotal, 0) * 100) / 100;
  const hasFromPrices = lines.some((l) => l.isFromPrice);
  const area = checkServiceArea({ location: a.location, distanceKm: a.distanceKm });
  return { ok: true, currency: "PLN", lines, totalPln, hasFromPrices, priceLabel: hasFromPrices ? "od " + totalPln + " PLN" : totalPln + " PLN", disclaimer: "Wycena szacunkowa na podstawie stawek minimalnych/jednostkowych katalogu. Nie obejmuje dojazdu powyżej 30 km ani opcjonalnych dodatków. Rezerwacja terminu telefonicznie (+48 531 890 827) lub przez /kontakt.", area };
}
