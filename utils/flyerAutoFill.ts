import type { EventCategory, EventCountry, EventWhen } from '@/types/events';

export const AUTOFILL_ENDPOINT = 'https://www.dancehallevents.com/wp-json/dhe/v1/autofill';
const AUTOFILL_TIMEOUT_MS = 25000;

export interface ParsedFlyerFields {
  title: string;
  flyerHeadline: string;
  country: EventCountry;
  location: string;
  venueName: string;
  dateLabel: string;
  doorsTime: string;
  when: EventWhen;
  category: EventCategory;
  price: string;
  ticketDetails: string;
  sound: string;
  organizer: string;
  ageLimit: string;
  dressCode: string;
  description: string;
  source?: 'server' | 'local';
}

const VALID_COUNTRIES: ReadonlySet<EventCountry> = new Set(['US', 'JM', 'UK', 'CA']);
const VALID_WHEN: ReadonlySet<EventWhen> = new Set(['today', 'tomorrow', 'weekend']);
const VALID_CATEGORIES: ReadonlySet<EventCategory> = new Set([
  'Sound Clash',
  'Sound System Session',
  'Day Party',
  'Stage Show',
  'Street Dance',
]);

const MONTH_INDEX: Record<string, number> = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
};

function normalizeCountry(value: unknown, fallback: EventCountry, hintText = ''): EventCountry {
  const candidates = [typeof value === 'string' ? value : '', hintText].filter(Boolean);
  for (const candidate of candidates) {
    const upper = candidate.trim().toUpperCase();
    if (VALID_COUNTRIES.has(upper as EventCountry)) return upper as EventCountry;
    if (/(jamaica|kingston|montego bay|mobay|ocho rios|st\.?\s*(andrew|ann|james|catherine|elizabeth)|portmore|jmd)/i.test(candidate)) {
      return 'JM';
    }
    if (/(united kingdom|\buk\b|britain|england|london|brixton|birmingham|manchester|£|gbp)/i.test(candidate)) {
      return 'UK';
    }
    if (/(canada|toronto|brampton|ontario|montreal|calgary|vancouver|cad)/i.test(candidate)) {
      return 'CA';
    }
    if (/(united states|\busa\b|\bus\b|new york|brooklyn|queens|bronx|miami|florida|atlanta|boston|hartford)/i.test(candidate)) {
      return 'US';
    }
  }
  return fallback;
}

function parseCalendarDate(label: string, now: Date): Date | null {
  const isoMatch = label.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const slashMatch = label.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (slashMatch) {
    const month = Number(slashMatch[1]) - 1;
    const day = Number(slashMatch[2]);
    let year = slashMatch[3] ? Number(slashMatch[3]) : now.getFullYear();
    if (year < 100) year += 2000;
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      const d = new Date(year, month, day);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }

  const namedMatch = label.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i
  );
  if (namedMatch) {
    const month = MONTH_INDEX[namedMatch[1].toLowerCase()];
    const day = Number(namedMatch[2]);
    let year = namedMatch[3] ? Number(namedMatch[3]) : now.getFullYear();
    if (month !== undefined && day >= 1 && day <= 31) {
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const candidate = new Date(year, month, day);
      if (!namedMatch[3] && candidate.getTime() < startOfToday.getTime() - 45 * 86400000) {
        year += 1;
      }
      const d = new Date(year, month, day);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }

  return null;
}

export function inferWhenFromDateLabel(dateLabel: string, now = new Date()): EventWhen | null {
  const lower = dateLabel.trim().toLowerCase();
  if (!lower) return null;

  if (/\b(tonight|today)\b/.test(lower)) return 'today';
  if (/\btomorrow\b/.test(lower)) return 'tomorrow';

  const parsedDate = parseCalendarDate(dateLabel, now);
  if (parsedDate) {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfEvent = new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate());
    const diffDays = Math.round((startOfEvent.getTime() - startOfToday.getTime()) / 86400000);
    if (diffDays === 0) return 'today';
    if (diffDays === 1) return 'tomorrow';
    return 'weekend';
  }

  if (/\b(weekend|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/.test(lower)) {
    return 'weekend';
  }

  return null;
}

function normalizeWhen(value: unknown, dateLabel: string, fallback: EventWhen): EventWhen {
  if (typeof value === 'string' && value.trim().length > 0) {
    const lower = value.trim().toLowerCase();
    if (VALID_WHEN.has(lower as EventWhen)) return lower as EventWhen;
    if (/\b(tonight|today)\b/.test(lower)) return 'today';
    if (/\btomorrow\b/.test(lower)) return 'tomorrow';
    if (/\b(weekend|fri(?:day)?|sat(?:urday)?|sun(?:day)?|upcoming|later)\b/.test(lower)) {
      return 'weekend';
    }
  }

  const fromDateLabel = inferWhenFromDateLabel(dateLabel);
  if (fromDateLabel) return fromDateLabel;

  return fallback;
}

function normalizeCategory(value: unknown, fallback: EventCategory): EventCategory {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (VALID_CATEGORIES.has(trimmed as EventCategory)) return trimmed as EventCategory;
  const lower = trimmed.toLowerCase();
  if (/clash/.test(lower)) return 'Sound Clash';
  if (/(stage show|concert|festival|live)/.test(lower)) return 'Stage Show';
  if (/(day party|brunch|day fete|fete)/.test(lower)) return 'Day Party';
  if (/(street dance|block party)/.test(lower)) return 'Street Dance';
  if (/(sound system|session|juggling)/.test(lower)) return 'Sound System Session';
  return fallback;
}

function pickString(record: Record<string, unknown>, keys: string[], fallback: string): string {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (Array.isArray(val)) {
      const joined = val
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
        .join(', ');
      if (joined.length > 0) {
        return joined;
      }
    }
  }
  return fallback;
}

function extractTimeToken(text: string): string {
  const match = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\b/i);
  return match ? match[1].replace(/\s+/g, ' ').toUpperCase() : '';
}

function mergeDateLabelAndDoorsTime(dateLabel: string, doorsTime: string, when: EventWhen): string {
  const cleanedDate = dateLabel.trim();
  const cleanedDoors = doorsTime.trim();

  if (cleanedDate && cleanedDoors) {
    // Avoid duplicating time if dateLabel already includes an AM/PM time or the exact doorsTime
    if (extractTimeToken(cleanedDate) || cleanedDate.toLowerCase().includes(cleanedDoors.toLowerCase())) {
      return cleanedDate;
    }
    return `${cleanedDate} • ${cleanedDoors}`;
  }

  if (cleanedDate) return cleanedDate;

  const dayPrefix = when === 'today' ? 'Tonight' : when === 'tomorrow' ? 'Tomorrow' : 'This Weekend';
  return cleanedDoors ? `${dayPrefix} • ${cleanedDoors}` : `${dayPrefix} • 10:00 PM`;
}

function buildConciseSummary(
  title: string,
  venueName: string,
  location: string,
  sound: string,
  organizer: string,
  category: EventCategory
): string {
  const parts: string[] = [];
  parts.push(`${title} (${category}) at ${venueName} in ${location}.`);
  if (sound && sound !== 'Guest Selectors & Sound') {
    parts.push(`Music by ${sound}.`);
  }
  if (organizer && organizer !== 'Verified Promoter') {
    parts.push(`Presented by ${organizer}.`);
  }
  return parts.join(' ');
}

/**
 * Local offline parser that extracts structured Dancehall event fields
 * from raw flyer text or Instagram captions when the server is unreachable.
 */
export function parseFlyerCaptionLocal(rawText: string): ParsedFlyerFields {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // Country detection
  const country = normalizeCountry('', 'US', text);

  // When bucket detection
  const inferredWhen = inferWhenFromDateLabel(text);
  const when: EventWhen = inferredWhen ?? 'weekend';

  // Category detection
  let category: EventCategory = 'Sound System Session';
  if (/clash/.test(lower)) {
    category = 'Sound Clash';
  } else if (/(stage show|concert|fest|live band)/.test(lower)) {
    category = 'Stage Show';
  } else if (/(brunch|day party|day fete|fete)/.test(lower)) {
    category = 'Day Party';
  } else if (/street dance/.test(lower)) {
    category = 'Street Dance';
  }

  // Title extraction (first sentence / exclamation phrase)
  const firstSegment = text.split(/[!.\n]/)[0]?.trim() || 'Dancehall Linkup Session';
  const title = firstSegment
    .split(/\s+/)
    .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(' ')
    .slice(0, 56);

  const headlineWords = firstSegment.toUpperCase().replace(/[^A-Z0-9\s]/g, '').trim().split(/\s+/);
  const flyerHeadline = headlineWords.slice(0, 3).join(' ') || 'DANCEHALL NIGHT';

  // Location extraction
  const inMatch = text.match(/\bin\s+([A-Za-z0-9.,\s]+?)(?:\s+at\s+|\.|\n|$)/i);
  const defaultLocByCountry: Record<EventCountry, string> = {
    US: 'Brooklyn, New York',
    JM: 'Kingston, Jamaica',
    UK: 'London, United Kingdom',
    CA: 'Toronto, Canada',
  };
  const location = inMatch?.[1]?.trim() || defaultLocByCountry[country];

  // Venue extraction
  const venueMatch = text.match(/\bat\s+(?!\d)([A-Za-z0-9'&\s-]+?)(?:\.|\n|$)/i);
  const venueName = venueMatch?.[1]?.trim() || 'Main Sound Lawn';

  // Date & Time label extraction
  const doorsTime = extractTimeToken(text) || '10:00 PM';
  const dayLabel =
    when === 'today'
      ? 'Tonight'
      : when === 'tomorrow'
      ? 'Tomorrow'
      : /sunday/i.test(text)
      ? 'This Sunday'
      : 'This Saturday';
  const dateLabel = `${dayLabel} • ${doorsTime}`;

  // Price & ticket details extraction
  const priceMatch = text.match(/(?:[$£]\s?[\d,]+(?:\s*(?:USD|JMD|CAD|Door|Adv))?)/i);
  const price = priceMatch?.[0]?.trim() || (country === 'JM' ? '$2,500 JMD' : country === 'UK' ? '£20 Adv' : '$30 Adv');
  const ticketMatch = text.match(/(?:admission|entry|tickets?)\s*:?\s*([^.\n]{2,60})/i);
  const ticketDetails = ticketMatch?.[1]?.trim() || price;

  // Sound system extraction
  const soundMatch = text.match(/(?:music by|featuring|sound(?:s)?:)\s+([A-Za-z0-9&/,\s-]+?)(?:\.|\n|$)/i);
  const sound = soundMatch?.[1]?.trim() || 'Guest Selectors & Sound';

  // Organizer extraction
  const orgMatch = text.match(/(?:hosted by|presented by|organized by)\s+([A-Za-z0-9&'\s-]+?)(?:\.|\n|$)/i);
  const organizer = orgMatch?.[1]?.trim() || 'Verified Promoter';

  // Age limit extraction
  const ageMatch = text.match(/\b((?:18|19|21)\+(?:\s*(?:with\s+(?:valid\s+)?ID|to\s+enter))?|all\s+ages)\b/i);
  const ageLimit = ageMatch?.[1]?.trim() || '';

  // Dress code extraction
  const dressMatch = text.match(/(?:dress\s*(?:code|theme)|attire)\s*:?\s*([^.\n]{2,50})/i);
  const dressCode = dressMatch?.[1]?.trim() || '';

  // Keep description strictly as a concise event summary (never dump raw caption)
  const description = buildConciseSummary(title, venueName, location, sound, organizer, category);

  return {
    title,
    flyerHeadline,
    country,
    location,
    venueName,
    dateLabel,
    doorsTime,
    when,
    category,
    price,
    ticketDetails,
    sound,
    organizer,
    ageLimit,
    dressCode,
    description,
    source: 'local',
  };
}

function extractPayloadRecord(json: unknown): Record<string, unknown> | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const root = json as Record<string, unknown>;
  for (const wrapperKey of ['data', 'event', 'fields', 'result']) {
    const nested = root[wrapperKey];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      return nested as Record<string, unknown>;
    }
  }
  return root;
}

const SENSITIVE_HEADER_PATTERN = /(authorization|cookie|token|secret|key|nonce)/i;

function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const redacted: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    redacted[key] = SENSITIVE_HEADER_PATTERN.test(key) ? '[REDACTED]' : value;
  }
  return redacted;
}

function getUtf8ByteSize(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

/**
 * Extracts structured Dancehall event fields from a flyer caption.
 * Sends a POST request to DancehallEvents.com's server-side Gemini endpoint first,
 * and falls back gracefully to the local parser if offline or unavailable.
 */
export async function parseFlyerCaption(rawText: string): Promise<ParsedFlyerFields> {
  const localFallback = parseFlyerCaptionLocal(rawText);
  const text = rawText.trim();
  if (!text) return localFallback;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AUTOFILL_TIMEOUT_MS);

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  const requestBody = JSON.stringify({
    caption: text,
    text,
  });
  const payloadBytes = getUtf8ByteSize(requestBody);

  try {
    const response = await fetch(AUTOFILL_ENDPOINT, {
      method: 'POST',
      headers: requestHeaders,
      body: requestBody,
      signal: controller.signal,
    });

    if (!response.ok) {
      // TEMPORARY DIAGNOSTIC: log request/response details when a 502 occurs
      if (response.status === 502) {
        const responseBody = await response.text().catch(() => '');
        console.warn('[Autofill Diagnostic] HTTP 502', {
          url: AUTOFILL_ENDPOINT,
          responseUrl: response.url || AUTOFILL_ENDPOINT,
          headers: redactHeaders(requestHeaders),
          payloadBytes,
          status: response.status,
          statusText: response.statusText,
          responseBodyPreview: responseBody.slice(0, 500),
        });
      }
      return localFallback;
    }

    const json: unknown = await response.json();
    const record = extractPayloadRecord(json);
    if (!record) {
      return localFallback;
    }

    const hasRecognizedField = [
      'title',
      'event_title',
      'flyerHeadline',
      'flyer_headline',
      'location',
      'venueName',
      'venue_name',
      'venue',
      'dateLabel',
      'date_label',
      'doorsTime',
      'doors_time',
      'sound',
      'organizer',
      'price',
      'ticketDetails',
      'ageLimit',
      'dressCode',
      'description',
    ].some((k) => {
      const v = record[k];
      return (typeof v === 'string' && v.trim().length > 0) || (Array.isArray(v) && v.length > 0);
    });

    if (!hasRecognizedField) {
      return localFallback;
    }

    const title = pickString(record, ['title', 'event_title', 'name'], localFallback.title);
    const flyerHeadline = pickString(
      record,
      ['flyerHeadline', 'flyer_headline', 'headline'],
      localFallback.flyerHeadline
    ).toUpperCase();
    const location = pickString(record, ['location', 'city', 'region'], localFallback.location);
    const venueName = pickString(record, ['venueName', 'venue_name', 'venue'], localFallback.venueName);
    const country = normalizeCountry(
      record.country ?? record.country_code,
      localFallback.country,
      `${location} ${venueName}`
    );

    const rawDateLabel = pickString(record, ['dateLabel', 'date_label', 'date_time', 'date'], '');
    const doorsTime = pickString(
      record,
      ['doorsTime', 'doors_time', 'startTime', 'start_time', 'time'],
      extractTimeToken(rawDateLabel) || localFallback.doorsTime
    );
    const when = normalizeWhen(record.when ?? record.timing, rawDateLabel, localFallback.when);
    const dateLabel = mergeDateLabelAndDoorsTime(rawDateLabel || localFallback.dateLabel, doorsTime, when);

    const category = normalizeCategory(record.category ?? record.event_category, localFallback.category);
    const ticketDetails = pickString(
      record,
      ['ticketDetails', 'ticket_details', 'tickets'],
      localFallback.ticketDetails
    );
    const price = pickString(
      record,
      ['price', 'admission', 'ticket_price'],
      ticketDetails || localFallback.price
    );
    const sound = pickString(
      record,
      ['sound', 'sound_system', 'lineup', 'music_by', 'selectors'],
      localFallback.sound
    );
    const organizer = pickString(
      record,
      ['organizer', 'promoter', 'presented_by', 'hosted_by'],
      localFallback.organizer
    );
    const ageLimit = pickString(
      record,
      ['ageLimit', 'age_limit', 'age', 'ageRestriction', 'age_restriction'],
      localFallback.ageLimit
    );
    const dressCode = pickString(
      record,
      ['dressCode', 'dress_code', 'dressTheme', 'dress_theme', 'attire'],
      localFallback.dressCode
    );
    const description = pickString(
      record,
      ['description', 'summary'],
      buildConciseSummary(title, venueName, location, sound, organizer, category)
    );

    return {
      title,
      flyerHeadline,
      country,
      location,
      venueName,
      dateLabel,
      doorsTime,
      when,
      category,
      price,
      ticketDetails,
      sound,
      organizer,
      ageLimit,
      dressCode,
      description,
      source: 'server',
    };
  } catch {
    return localFallback;
  } finally {
    clearTimeout(timer);
  }
}
