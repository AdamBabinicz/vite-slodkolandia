const PL_ORPHAN_RE = /(^|[\s(\["„])([aiouwzAIOUWZ]) +/g;
const PL_UNIT_RE = /(\d) +(km|PLN|z\u0142|m\u00B2?|cm|kg|h|min|os\.?|szt\.?)(?![a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ\d])/gi;

export function fixPolishOrphans(text: string): string {
  if (!text || text.includes("://") || text.includes("@")) return text;
  return text
    .replace(PL_ORPHAN_RE, "$1$2\u00A0")
    .replace(PL_ORPHAN_RE, "$1$2\u00A0")
    .replace(PL_UNIT_RE, "$1\u00A0$2");
}
