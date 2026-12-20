import { getOfferCatalog, estimateServiceQuote, checkServiceArea, CATALOG_OFFERS } from "../slodkolandia-catalog.js";

export function registerActions(actions) {
  const ids = CATALOG_OFFERS.map((o) => o.id);
  const callers = ["*"];
  actions.register({
    name: "get_offer_catalog",
    description: "Read the verified Słodkolandia catalog (tents, tables/chairs/linens, inflatables, cotton candy, popcorn, chocolate fountain, comprehensive service), PLN prices, units, free 30 km zone, 100 km standard radius and contact channels.",
    effect: "read",
    availability: "bridge",
    callerOrigins: callers,
    inputSchema: { type: "object", additionalProperties: false, properties: { category: { type: "string", enum: ["all", "namioty", "wyposazenie", "dmuchance", "cukiernicze", "uslugi"] } } },
    execute: getOfferCatalog,
  });
  actions.register({
    name: "estimate_service_quote",
    description: "Calculate a deterministic PLN quote from verified offerId selections and quantities/hours, plus optional location or distanceKm check. Never invent prices.",
    effect: "read",
    availability: "bridge",
    callerOrigins: callers,
    inputSchema: { type: "object", additionalProperties: false, required: ["selections"], properties: { selections: { type: "array", minItems: 1, maxItems: 15, items: { type: "object", additionalProperties: false, required: ["offerId", "quantity"], properties: { offerId: { type: "string", enum: ids }, quantity: { type: "integer", minimum: 1, maximum: 200 } } } }, location: { type: "string", maxLength: 120 }, distanceKm: { type: "number", minimum: 0, maximum: 1000 } } },
    execute: estimateServiceQuote,
  });
  actions.register({
    name: "check_service_area",
    description: "Check deterministically whether a town/city or distanceKm from Radom qualifies for free transport (<=30 km), standard radius (<=100 km) or extended quote.",
    effect: "read",
    availability: "bridge",
    callerOrigins: callers,
    inputSchema: { type: "object", additionalProperties: false, properties: { location: { type: "string", maxLength: 120 }, distanceKm: { type: "number", minimum: 0, maximum: 1000 } } },
    execute: checkServiceArea,
  });
}
