import { attractions } from "./attractions";

export type UnitCode = "E48" | "HUR" | "C62" | "MTK";

export interface CatalogOffer {
  id: string;
  attractionId: string;
  titleKey: string;
  unitCode: UnitCode;
  periodKey: string;
  unitPrice: number;
  isFromPrice: boolean;
  currency: "PLN";
  minQuantity: number;
  sourceSection: string;
}

export const BUSINESS_INFO = {
  name: "SŁODKOLANDIA wita:",
  url: "https://www.slodkolandia.cba.pl",
  phone: "+48531890827",
  email: "mariuszek1989poczta@wp.pl",
  baseCity: "Radom",
  freeTransportKm: 30,
  maxRadiusKm: 100,
  currency: "PLN" as const,
};

export const KNOWN_CITIES_KM: Record<string, number> = {
  radom: 0,
  jedlinsk: 14,
  skaryszew: 15,
  pionki: 25,
  ilza: 29,
  szydlowiec: 31,
  zwolen: 32,
  bialobrzegi: 32,
  kozienice: 38,
  przysucha: 40,
  pulawy: 55,
  grojec: 56,
  ostrowiec: 62,
  kielce: 78,
  warszawa: 99,
  lublin: 112,
};

function normalizeCityName(raw: string): string {
  const map: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };
  return raw.toLowerCase().replace(/[ąćęłńóśźż]/g, (ch) => map[ch] || ch).trim();
}

function resolvePeriodMeta(period?: string): { unitCode: UnitCode; periodKey: string } {
  const p = (period || "").toLowerCase();
  if (p === "hour" || p.includes("godz")) return { unitCode: "HUR", periodKey: "pricing.perPeriod.hour" };
  if (p.includes("sztuka")) return { unitCode: "C62", periodKey: "pricing.perPeriod.itemDay" };
  return { unitCode: "E48", periodKey: "pricing.perPeriod.impreza" };
}

export const CATALOG_OFFERS: CatalogOffer[] = (() => {
  const list: CatalogOffer[] = [];
  for (const attr of attractions) {
    if (attr.pricingDisplayMode === "itemList") {
      attr.specifications.forEach((spec, idx) => {
        if (typeof spec.price === "number" && spec.price > 0) {
          const meta = resolvePeriodMeta(spec.period);
          list.push({
            id: attr.id + "-item-" + idx,
            attractionId: attr.id,
            titleKey: spec.labelKey,
            unitCode: meta.unitCode,
            periodKey: meta.periodKey,
            unitPrice: spec.price,
            isFromPrice: false,
            currency: "PLN",
            minQuantity: 1,
            sourceSection: "attractions.ts#" + attr.id,
          });
        }
      });
    } else {
      attr.pricingOptions.forEach((opt, idx) => {
        const meta = resolvePeriodMeta(opt.period);
        list.push({
          id: idx === 0 ? attr.id : attr.id + "-opt-" + (idx + 1),
          attractionId: attr.id,
          titleKey: idx === 0 ? "attractionsData." + attr.id + ".name" : (opt.descriptionKey || "attractionsData." + attr.id + ".name"),
          unitCode: meta.unitCode,
          periodKey: meta.periodKey,
          unitPrice: opt.base,
          isFromPrice: true,
          currency: "PLN",
          minQuantity: 1,
          sourceSection: "attractions.ts#" + attr.id,
        });
      });
    }
  }
  return list;
})();

export interface AreaCheckResult {
  status: "free_zone" | "within_radius" | "extended_quote" | "unknown";
  withinStandardRadius: boolean;
  freeTransport: boolean;
  estimatedDistanceKm: number | null;
  matchedCity: string | null;
  maxRadiusKm: number;
  messageKey: string;
}

export function checkServiceArea(input: { location?: string; distanceKm?: number }): AreaCheckResult {
  let km: number | null = typeof input.distanceKm === "number" && Number.isFinite(input.distanceKm) && input.distanceKm >= 0 ? Math.round(input.distanceKm) : null;
  let matchedCity: string | null = null;
  if (km === null && input.location) {
    const norm = normalizeCityName(input.location);
    for (const [city, dist] of Object.entries(KNOWN_CITIES_KM)) {
      if (norm.includes(city)) { km = dist; matchedCity = city; break; }
    }
  }
  if (km === null) {
    return { status: "unknown", withinStandardRadius: false, freeTransport: false, estimatedDistanceKm: null, matchedCity: null, maxRadiusKm: BUSINESS_INFO.maxRadiusKm, messageKey: "agentic.area.unknown" };
  }
  if (km <= BUSINESS_INFO.freeTransportKm) {
    return { status: "free_zone", withinStandardRadius: true, freeTransport: true, estimatedDistanceKm: km, matchedCity, maxRadiusKm: BUSINESS_INFO.maxRadiusKm, messageKey: "agentic.area.freeZone" };
  }
  if (km <= BUSINESS_INFO.maxRadiusKm) {
    return { status: "within_radius", withinStandardRadius: true, freeTransport: false, estimatedDistanceKm: km, matchedCity, maxRadiusKm: BUSINESS_INFO.maxRadiusKm, messageKey: "agentic.area.withinRadius" };
  }
  return { status: "extended_quote", withinStandardRadius: false, freeTransport: false, estimatedDistanceKm: km, matchedCity, maxRadiusKm: BUSINESS_INFO.maxRadiusKm, messageKey: "agentic.area.beyondRadius" };
}

export interface QuoteSelection { offerId: string; quantity: number; }

export interface QuoteLineResult {
  offerId: string;
  titleKey: string;
  unitCode: UnitCode;
  periodKey: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  isFromPrice: boolean;
  sourceSection: string;
}

export interface QuoteEstimateResult {
  currency: "PLN";
  lines: QuoteLineResult[];
  totalPln: number;
  hasFromPrices: boolean;
  area: AreaCheckResult;
}

export function estimateServiceQuote(selections: QuoteSelection[], areaInput: { location?: string; distanceKm?: number } = {}): QuoteEstimateResult {
  const lines: QuoteLineResult[] = [];
  for (const sel of selections) {
    const offer = CATALOG_OFFERS.find((o) => o.id === sel.offerId);
    const qty = typeof sel.quantity === "number" && Number.isFinite(sel.quantity) && sel.quantity > 0 ? Math.min(9999, Math.round(sel.quantity)) : 0;
    if (!offer || qty <= 0) continue;
    lines.push({
      offerId: offer.id,
      titleKey: offer.titleKey,
      unitCode: offer.unitCode,
      periodKey: offer.periodKey,
      quantity: qty,
      unitPrice: offer.unitPrice,
      subtotal: Math.round(qty * offer.unitPrice * 100) / 100,
      isFromPrice: offer.isFromPrice,
      sourceSection: offer.sourceSection,
    });
  }
  const totalPln = Math.round(lines.reduce((acc, l) => acc + l.subtotal, 0) * 100) / 100;
  return {
    currency: "PLN",
    lines,
    totalPln,
    hasFromPrices: lines.some((l) => l.isFromPrice),
    area: checkServiceArea(areaInput),
  };
}
