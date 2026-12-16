import type { EventCategory, EventCountry, EventWhen } from '@/types/events';

export const AUTOFILL_ENDPOINT = 'https://www.dancehallevents.com/wp-json/dhe/v1/autofill';
const AUTOFILL_TIMEOUT_MS = 12000;

export interface ParsedFlyerFields {
  title: string;
  flyerHeadline: string;
  country: EventCountry;
  location: string;
  venueName: string;
  dateLabel: string;
  when: EventWhen;
  category: EventCategory;
  price: string;
  sound: string;
  organizer: string;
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

function normalizeCountry(value: unknown, fallback: EventCountry): EventCountry {
  if (typeof value !== 'string') return fallback;
  const upper = value.trim().toUpperCase();
  if (VALID_COUNTRIES.has(upper as EventCountry)) return upper as EventCountry;
  if (/jamaica/i.test(value)) return 'JM';
  if (/united kingdom|britain|england|london/i.test(value)) return 'UK';
  if (/canada|toronto/i.test(value)) return 'CA';
  if (/united states|usa/i.test(value)) return 'US';
  return fallback;
}

function normalizeWhen(value: unknown, fallback: EventWhen): EventWhen {
  if (typeof value !== 'string') return fallback;
  const lower = value.trim().toLowerCase();
  if (VALID_WHEN.has(lower as EventWhen)) return lower as EventWhen;
  if (/tonight|today/.test(lower)) return 'today';
  if (/tomorrow/.test(lower)) return 'tomorrow';
  if (/weekend|saturday|sunday|friday/.test(lower)) return 'weekend';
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
  }
  return fallback;
}

/**
 * Local offline parser that extracts structured Dancehall event fields
 * from raw flyer text or Instagram captions when the server is unreachable.
 */
export function parseFlyerCaptionLocal(rawText: string): ParsedFlyerFields {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // Country detection
  let country: EventCountry = 'US';
  if (/(jamaica|kingston|montego bay|ocho rios|st\.?\s*(andrew|ann|james|catherine)|portmore|jmd)/.test(lower)) {
    country = 'JM';
  } else if (/(london|uk|united kingdom|brixton|birmingham|manchester|£)/.test(lower)) {
    country = 'UK';
  } else if (/(toronto|canada|ontario|montreal|cad)/.test(lower)) {
    country = 'CA';
  }

  // When bucket detection
  let when: EventWhen = 'weekend';
  if (/(tonight|today)/.test(lower)) {
    when = 'today';
  } else if (/tomorrow/.test(lower)) {
    when = 'tomorrow';
  }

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
  const timeMatch = text.match(/(\d{1,2}(?::\d{2})?\s*(?:AM|PM))/i);
  const dayLabel =
    when === 'today'
      ? 'Tonight'
      : when === 'tomorrow'
      ? 'Tomorrow'
      : /sunday/i.test(text)
      ? 'This Sunday'
      : 'This Saturday';
  const dateLabel = `${dayLabel} • ${timeMatch ? timeMatch[1].toUpperCase() : '10:00 PM'}`;

  // Price extraction
  const priceMatch = text.match(/(?:[$£]\s?[\d,]+(?:\s*(?:USD|JMD|CAD|Door|Adv))?)/i);
  const price = priceMatch?.[0]?.trim() || (country === 'JM' ? '$2,500 JMD' : country === 'UK' ? '£20 Adv' : '$30 Adv');

  // Sound system extraction
  const soundMatch = text.match(/(?:music by|featuring|sound(?:s)?:)\s+([A-Za-z0-9&/,\s-]+?)(?:\.|\n|$)/i);
  const sound = soundMatch?.[1]?.trim() || 'Guest Selectors & Sound';

  // Organizer extraction
  const orgMatch = text.match(/(?:hosted by|presented by|organized by|by)\s+([A-Za-z0-9&'\s-]+?)(?:\.|\n|$)/i);
  const organizer = orgMatch?.[1]?.trim() || 'Verified Promoter';

  return {
    title,
    flyerHeadline,
    country,
    location,
    venueName,
    dateLabel,
    when,
    category,
    price,
    sound,
    organizer,
    description: text,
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

  try {
    const response = await fetch(AUTOFILL_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        caption: text,
        text,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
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
      'sound',
      'organizer',
      'price',
    ].some((k) => typeof record[k] === 'string' && (record[k] as string).trim().length > 0);

    if (!hasRecognizedField) {
      return localFallback;
    }

    const title = pickString(record, ['title', 'event_title', 'name'], localFallback.title);
    const flyerHeadline = pickString(
      record,
      ['flyerHeadline', 'flyer_headline', 'headline'],
      localFallback.flyerHeadline
    ).toUpperCase();

    return {
      title,
      flyerHeadline,
      country: normalizeCountry(record.country ?? record.country_code, localFallback.country),
      location: pickString(record, ['location', 'city', 'region'], localFallback.location),
      venueName: pickString(record, ['venueName', 'venue_name', 'venue'], localFallback.venueName),
      dateLabel: pickString(record, ['dateLabel', 'date_label', 'date_time', 'date'], localFallback.dateLabel),
      when: normalizeWhen(record.when ?? record.timing, localFallback.when),
      category: normalizeCategory(record.category ?? record.event_category, localFallback.category),
      price: pickString(record, ['price', 'admission', 'ticket_price'], localFallback.price),
      sound: pickString(record, ['sound', 'sound_system', 'music_by', 'selectors'], localFallback.sound),
      organizer: pickString(record, ['organizer', 'promoter', 'presented_by'], localFallback.organizer),
      description: pickString(record, ['description', 'summary'], localFallback.description),
      source: 'server',
    };
  } catch {
    return localFallback;
  } finally {
    clearTimeout(timer);
  }
}
