/**
 * Parses the text of MoRTH's "Details of National Highways" schedule.
 * The publication gives NH number, route words, state, and length.
 * It does not name the maintaining agency.
 */

export type ParsedStretch = {
  serial: string;
  scheduleNo: string;
  nhNumber: string;
  oldNhNumber: string | null;
  description: string;
  stateUt: string;
  lengthKm: number;
};

const STATE_NAMES = [
  'Andaman and Nicobar Islands',
  'Andaman & Nicobar Islands',
  'A & N Islands',
  'Dadra and Nagar Haveli',
  'Dadra & Nagar Haveli',
  'Daman and Diu',
  'Daman & Diu',
  'Jammu and Kashmir',
  'Jammu & Kashmir',
  'Himachal Pradesh',
  'Arunachal Pradesh',
  'Madhya Pradesh',
  'Andhra Pradesh',
  'Uttar Pradesh',
  'Tamil Nadu',
  'West Bengal',
  'Uttarakhand',
  'Chhattisgarh',
  'Chandigarh',
  'Puducherry',
  'Pondicherry',
  'Maharashtra',
  'Karnataka',
  'Telangana',
  'Rajasthan',
  'Jharkhand',
  'Meghalaya',
  'Nagaland',
  'Manipur',
  'Mizoram',
  'Tripura',
  'Sikkim',
  'Haryana',
  'Gujarat',
  'Kerala',
  'Punjab',
  'Odisha',
  'Orissa',
  'Bihar',
  'Assam',
  'NCT of Delhi',
  'Delhi',
  'Goa',
  'Ladakh',
].sort((a, b) => b.length - a.length);

const STATE_PATTERN = STATE_NAMES.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const STATE_KM = new RegExp(`(${STATE_PATTERN})\\s+(\\d+\\.\\d{2})`, 'g');
const RECORD_START = /(?:^|\n)(\d+)\s+(\d+[A-Z]*)\s+(\d+[A-Z]*)\s+(?:N\.S\.\s+)?/g;

const DROP_LINE = [
  /^Government of India$/i,
  /^Ministry of Road Transport/i,
  /^Transport Bhawan/i,
  /^_{5,}$/,
  /^Page \d+ of \d+$/i,
  /^E:\\/i,
  /^The List of National Highways/i,
  /^Sl\.?$/i,
  /^No\.?$/i,
  /^Sl\. No\. in$/i,
  /^Schedule$/i,
  /^to the NH$/i,
  /^Act,1956$/i,
  /^New$/i,
  /^NH No\.?$/i,
  /^Description of National Highways/i,
  /^Old$/i,
  /^State$/i,
  /^through$/i,
  /^which$/i,
  /^passing$/i,
  /^Length$/i,
  /^in State$/i,
  /^\/UT$/i,
  /^\(km\)$/i,
  /^\(\d\)(?:\s+\(\d\))+$/,
];

export function parseHighwaySchedule(raw: string): ParsedStretch[] {
  const cleaned = raw
    .replace(/\u0000/g, '')
    .split(/\r?\n/)
    .filter((line) => !DROP_LINE.some((rule) => rule.test(line.trim())))
    .join('\n');
  const normalized = normalizeExpresswayHeaders(cleaned);

  const starts = [...normalized.matchAll(RECORD_START)];
  const stretches: ParsedStretch[] = [];
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i];
    const headerEnd = (start.index ?? 0) + start[0].length;
    const next = starts[i + 1]?.index ?? normalized.length;
    const body = normalized.slice(headerEnd, next);
    if (!/^the (highway|expressway)/i.test(body.trim())) continue;
    const expressway = body.trim().match(/^the expressway NE-(\d+)/i);
    const nhNumber = expressway ? `NE-${expressway[1]}` : start[3];
    stretches.push(...stretchesFromRecord(start[1], start[2], nhNumber, body));
  }
  return stretches;
}

/** The 2019 PDF breaks NE-1 and NE-2 across lines that the column regex cannot see. */
function normalizeExpresswayHeaders(text: string): string {
  return text.replace(
    /(^|\n)(\d+)\s*(?:\n\s*)?[^\n]*\(Old\)[^\n]*\n(?:[^\n]+\n){0,3}?NE-(\d+)\s+/g,
    (_, lead, serial, number) => `${lead}${serial} 46 ${number} The expressway NE-${number} `,
  );
}

function stretchesFromRecord(serial: string, scheduleNo: string, nhNumber: string, body: string): ParsedStretch[] {
  const collapsed = body.replace(/\s+/g, ' ').trim();
  const matches = [...collapsed.matchAll(STATE_KM)];
  if (!matches.length) return [];

  let cluster = matches.length - 1;
  for (let i = matches.length - 1; i > 0; i--) {
    const previous = matches[i - 1];
    const previousEnd = (previous.index ?? 0) + previous[0].length;
    const gap = collapsed.slice(previousEnd, matches[i].index);
    if (gap.trim() !== '') break;
    cluster = i - 1;
  }

  const preamble = collapsed.slice(0, matches[cluster].index).trim();
  const period = preamble.lastIndexOf('.');
  let description = preamble;
  let oldNhNumber: string | null = null;
  if (period > 40) {
    const tail = preamble.slice(period + 1).trim();
    if (tail && /^[0-9A-Z][0-9A-Z,&\s./-]{0,80}$/i.test(tail) && !/highway/i.test(tail)) {
      description = preamble.slice(0, period + 1).trim();
      oldNhNumber = tail.replace(/\s+/g, ' ');
    }
  }

  return matches.slice(cluster).map((match) => ({
    serial,
    scheduleNo,
    nhNumber,
    oldNhNumber,
    description,
    stateUt: match[1],
    lengthKm: Number(match[2]),
  }));
}

export function normalizeNhQuery(value: string): string {
  return value.trim().toUpperCase().replace(/^NH[-\s]*/, '').replace(/\s+/g, '');
}
