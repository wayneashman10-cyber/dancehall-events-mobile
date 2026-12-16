import { EventCategory, EventCountry, EventWhen } from '@/types/events';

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
}

/**
 * Local Gemini AI Auto-Fill demo parser that extracts structured Dancehall event fields
 * from raw flyer text or Instagram captions.
 */
export function parseFlyerCaption(rawText: string): ParsedFlyerFields {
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
  };
}
