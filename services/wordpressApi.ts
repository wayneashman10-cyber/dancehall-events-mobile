import type {
  DancehallEvent,
  EventCategory,
  EventCountry,
  EventWhen,
  FlyerStyle,
  Organizer,
  SoundSystem,
  Venue,
} from '@/types/events';

export const WP_API_BASE = 'https://www.dancehallevents.com/wp-json/wp/v2';

const DEFAULT_TIMEOUT_MS = 15000;
const FLYER_STYLES: FlyerStyle[] = ['default', 'alt-2', 'alt-3', 'alt-4'];

const PLACEHOLDER_TITLES = new Set([
  'tba',
  'tbd',
  'venue to be announced',
  'to be announced',
  'unknown',
]);

interface WpRenderedField {
  rendered?: string;
}

interface WpMediaSize {
  source_url?: string;
  width?: number;
  height?: number;
}

interface WpFeaturedMedia {
  id?: number;
  source_url?: string;
  alt_text?: string;
  media_details?: {
    sizes?: Record<string, WpMediaSize>;
  };
}

interface WpTerm {
  id?: number;
  name?: string;
  slug?: string;
  taxonomy?: string;
}

interface WpEmbedded {
  'wp:featuredmedia'?: WpFeaturedMedia[];
  'wp:term'?: WpTerm[][];
}

interface WpPost {
  id: number;
  date?: string;
  slug?: string;
  link?: string;
  title?: WpRenderedField;
  content?: WpRenderedField;
  excerpt?: WpRenderedField;
  featured_media?: number;
  class_list?: string[];
  acf?: Record<string, unknown> | unknown[];
  meta?: Record<string, unknown>;
  _embedded?: WpEmbedded;
}

export interface WordPressCatalog {
  events: DancehallEvent[];
  soundSystems: SoundSystem[];
  organizers: Organizer[];
  venues: Venue[];
  syncedAt: string;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bull: '•',
};

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? match);
}

export function stripHtml(html: string): string {
  if (!html) return '';
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  return decodeHtmlEntities(withBreaks)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function getAcfRecord(post: WpPost): Record<string, unknown> {
  if (post.acf && !Array.isArray(post.acf) && typeof post.acf === 'object') {
    return post.acf;
  }
  return {};
}

function getMetaString(post: WpPost, keys: string[]): string {
  const acf = getAcfRecord(post);
  const meta = post.meta ?? {};
  for (const key of keys) {
    const val = acf[key] ?? meta[key];
    if (typeof val === 'string' && val.trim()) {
      return decodeHtmlEntities(val.trim());
    }
  }
  return '';
}

function extractFeaturedImageUrl(post: WpPost): string | undefined {
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  if (!media) return undefined;
  const sizes = media.media_details?.sizes;
  return (
    sizes?.medium_large?.source_url ||
    sizes?.large?.source_url ||
    sizes?.woocommerce_single?.source_url ||
    media.source_url ||
    undefined
  );
}

function extractEmbeddedTerms(post: WpPost): WpTerm[] {
  const groups = post._embedded?.['wp:term'];
  if (!Array.isArray(groups)) return [];
  const terms: WpTerm[] = [];
  for (const group of groups) {
    if (!Array.isArray(group)) continue;
    for (const term of group) {
      if (term && typeof term.name === 'string' && term.name.trim()) {
        terms.push({
          ...term,
          name: decodeHtmlEntities(term.name.trim()),
        });
      }
    }
  }
  return terms;
}

function extractLocationTaxonomies(terms: WpTerm[]): string[] {
  const locationTerms = terms.filter((t) => {
    const tax = (t.taxonomy ?? '').toLowerCase();
    return (
      tax.includes('location') ||
      tax.includes('country') ||
      tax.includes('city') ||
      tax.includes('state') ||
      tax.includes('parish') ||
      tax.includes('county') ||
      tax.includes('region') ||
      tax.includes('area')
    );
  });
  return Array.from(new Set(locationTerms.map((t) => t.name!).filter(Boolean)));
}

function pickStyleClass(id: number): FlyerStyle {
  return FLYER_STYLES[Math.abs(id) % FLYER_STYLES.length] ?? 'default';
}

function buildFlyerHeadline(title: string): string {
  const cleaned = title.replace(/\s+/g, ' ').trim().toUpperCase();
  if (cleaned.length <= 28) return cleaned;
  const clipped = cleaned.slice(0, 28);
  const lastSpace = clipped.lastIndexOf(' ');
  return (lastSpace > 12 ? clipped.slice(0, lastSpace) : clipped).trim();
}

export function inferCountry(text: string): EventCountry {
  const lower = text.toLowerCase();

  if (
    /\b(jamaica|kingston|montego bay|mobay|st\.?\s*andrew|saint\s*andrew|st\.?\s*james|saint\s*james|st\.?\s*ann|saint\s*ann|ocho rios|ochi|negril|mandeville|south manchester|manchester,?\s*jm|st\.?\s*elizabeth|saint\s*elizabeth|santa cruz|balaclava|portmore|spanish town|clarendon|may pen|st\.?\s*catherine|saint\s*catherine|st\.?\s*mary|st\.?\s*thomas|westmoreland|savanna-la-mar|hanover|trelawny|falmouth|portland|port antonio|half way tree|jmd)\b/i.test(
      lower
    )
  ) {
    return 'JM';
  }

  if (
    /\b(united kingdom|uk|england|london|brixton|croydon|lewisham|birmingham|bristol|leeds|nottingham|wolverhampton|shoreditch|hackney|peckham|tottenham|luton|gbp)\b/i.test(
      lower
    ) ||
    lower.includes('£')
  ) {
    return 'UK';
  }

  if (
    /\b(canada|toronto|brampton|mississauga|scarborough|ottawa|montreal|calgary|edmonton|vancouver|ontario|alberta|quebec|eglinton|cad)\b/i.test(
      lower
    )
  ) {
    return 'CA';
  }

  return 'US';
}

function mapCategory(terms: WpTerm[], title: string, text: string): EventCategory {
  const combined = `${terms.map((t) => `${t.name ?? ''} ${t.slug ?? ''}`).join(' ')} ${title} ${text}`.toLowerCase();

  if (/\b(sound\s*clash|dubplate\s*clash|45\s*shootout|clash)\b/i.test(combined)) {
    return 'Sound Clash';
  }
  if (/\b(stage\s*show|live\s*performance|concert|festival|showcase)\b/i.test(combined)) {
    return 'Stage Show';
  }
  if (/\b(day\s*party|brunch|day\s*fete|pool\s*party|boat\s*party|bbq|cookout)\b/i.test(combined)) {
    return 'Day Party';
  }
  if (/\b(street\s*dance|block\s*party|fish\s*fry|drinkout|drink\s*up)\b/i.test(combined)) {
    return 'Street Dance';
  }
  return 'Sound System Session';
}

function extractBulletField(text: string, labelPattern: RegExp): string {
  const lines = text.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.replace(/^[-–—•*]\s*/, '').trim();
    const match = line.match(labelPattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return '';
}

function cleanTba(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || /^(tba|tbd|n\/a|none|unknown|venue to be announced)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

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

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseEventDateAndWhen(
  post: WpPost,
  plainText: string,
  timeField: string
): { dateLabel: string; when: EventWhen } {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const metaDate = getMetaString(post, ['_event_start_date', 'event_start_date', 'start_date', 'date']);
  let eventDate: Date | null = null;
  let explicitDateText = '';

  if (metaDate) {
    const parsed = new Date(metaDate);
    if (!Number.isNaN(parsed.getTime())) {
      eventDate = parsed;
      explicitDateText = `${SHORT_MONTHS[parsed.getMonth()]} ${parsed.getDate()}`;
    }
  }

  if (!eventDate) {
    const dateMatch = plainText.match(
      /\bon\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?/i
    );
    if (dateMatch) {
      const month = MONTH_INDEX[dateMatch[1].toLowerCase()];
      const day = parseInt(dateMatch[2], 10);
      let year = dateMatch[3] ? parseInt(dateMatch[3], 10) : now.getFullYear();
      if (month !== undefined && Number.isFinite(day)) {
        const candidate = new Date(year, month, day);
        if (!dateMatch[3] && candidate.getTime() < startOfToday.getTime() - 45 * 86400000) {
          year += 1;
        }
        eventDate = new Date(year, month, day);
        explicitDateText = `${SHORT_MONTHS[month]} ${day}`;
      }
    }
  }

  // Normalize time string (e.g. "09:00 PM Until 04:00 AM" -> "9:00 PM")
  let shortTime = '';
  const cleanedTime = cleanTba(timeField);
  if (cleanedTime && !/^tba\b/i.test(cleanedTime)) {
    const firstTime = cleanedTime.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
    shortTime = firstTime ? firstTime[1].replace(/^0/, '') : cleanedTime;
  }

  if (eventDate) {
    const startOfEvent = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate());
    const diffDays = Math.round((startOfEvent.getTime() - startOfToday.getTime()) / 86400000);

    if (diffDays === 0) {
      return {
        dateLabel: shortTime ? `Tonight • ${shortTime}` : 'Tonight',
        when: 'today',
      };
    }
    if (diffDays === 1) {
      return {
        dateLabel: shortTime ? `Tomorrow • ${shortTime}` : 'Tomorrow',
        when: 'tomorrow',
      };
    }
    return {
      dateLabel: shortTime ? `${explicitDateText} • ${shortTime}` : explicitDateText,
      when: 'weekend',
    };
  }

  // Fallback when no explicit calendar date is present in content/meta
  const lower = plainText.toLowerCase();
  if (/\b(tonight|today)\b/.test(lower)) {
    return { dateLabel: shortTime ? `Tonight • ${shortTime}` : 'Tonight', when: 'today' };
  }
  if (/\btomorrow\b/.test(lower)) {
    return { dateLabel: shortTime ? `Tomorrow • ${shortTime}` : 'Tomorrow', when: 'tomorrow' };
  }

  if (post.date) {
    const pubDate = new Date(post.date);
    if (!Number.isNaN(pubDate.getTime())) {
      const labelDate = `${SHORT_MONTHS[pubDate.getMonth()]} ${pubDate.getDate()}`;
      return {
        dateLabel: shortTime ? `${labelDate} • ${shortTime}` : `Upcoming • ${labelDate}`,
        when: 'weekend',
      };
    }
  }

  return {
    dateLabel: shortTime ? `Upcoming • ${shortTime}` : 'Upcoming • TBA',
    when: 'weekend',
  };
}

function extractPrice(post: WpPost, plainText: string): string {
  const fromMeta = getMetaString(post, ['_event_ticket_price', 'ticket_price', 'admission', 'price']);
  if (fromMeta) return fromMeta;

  const bulletPrice = cleanTba(
    extractBulletField(plainText, /^(?:admission|price|tickets?|entry)\s*:\s*(.+)$/i)
  );
  if (bulletPrice) return bulletPrice;

  const currencyMatch = plainText.match(
    /(?:[$£]\s?\d[\d,]*(?:\s*(?:USD|JMD|CAD|GBP|Door|Adv|Presale|Early Bird))?|\bfree\s+(?:entry|admission|before\s+\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)\b)/i
  );
  if (currencyMatch) {
    return currencyMatch[0].trim();
  }
  return 'See Flyer';
}

function buildCleanDescription(plainText: string, title: string): string {
  const paragraphs = plainText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^[-–—•*]\s*(?:Time|Presented|Hosted|Music|Dress)\b/i.test(line));
  const joined = paragraphs.join(' ').replace(/\s+/g, ' ').trim();
  return joined || `${title} — live dancehall event listing from DancehallEvents.com.`;
}

export function mapWpPostToEvent(post: WpPost, index: number): DancehallEvent {
  const title = decodeHtmlEntities(post.title?.rendered ?? '').trim() || `Dancehall Event #${post.id}`;
  const plainText = stripHtml(post.content?.rendered ?? post.excerpt?.rendered ?? '');
  const terms = extractEmbeddedTerms(post);
  const locationTaxonomies = extractLocationTaxonomies(terms);
  const flyerImage = extractFeaturedImageUrl(post);

  // Extract venue & location from "Venue in City hosts this session..." or "Venue hosts this session..."
  let venueName = getMetaString(post, ['_event_venue_name', 'venue_name', 'venue']);
  let location = getMetaString(post, ['_event_location', 'event_location', 'location']);

  if (!venueName || !location) {
    const hostsInMatch = plainText.match(
      /(?:^|\n)([^\n.]{2,90}?)\s+in\s+([^\n.]{2,70}?)\s+hosts\s+this\s+/i
    );
    if (hostsInMatch) {
      if (!venueName) venueName = cleanTba(hostsInMatch[1]);
      if (!location) location = cleanTba(hostsInMatch[2]);
    } else {
      const hostsMatch = plainText.match(/(?:^|\n)([^\n.]{2,90}?)\s+hosts\s+this\s+/i);
      if (hostsMatch && !venueName) {
        venueName = cleanTba(hostsMatch[1]);
      }
    }
  }

  if (!location && locationTaxonomies.length > 0) {
    location = locationTaxonomies.join(', ');
  }
  if (!location && venueName) {
    location = venueName;
  }
  if (!location) {
    location = 'Location TBA';
  }
  if (!venueName) {
    venueName = location !== 'Location TBA' ? location : 'Venue TBA';
  }

  const organizerFromBullet = cleanTba(
    extractBulletField(plainText, /^presented\s*\/?\s*organized\s+by\s*:\s*(.+)$/i)
  );
  const organizerFromIntro = plainText.match(/^([^\n]{2,80}?)\s+presents\s+/i)?.[1]?.trim() ?? '';
  const organizer =
    getMetaString(post, ['_event_organizer_name', 'organizer']) ||
    organizerFromBullet ||
    cleanTba(organizerFromIntro) ||
    'DancehallEvents Promoter';

  const soundFromBullet = cleanTba(
    extractBulletField(plainText, /^music\s*(?:&|and)?\s*sounds?\s*(?:powered\s+by)?\s*:\s*(.+)$/i)
  );
  const soundFromIntro = plainText.match(/featuring\s+music\s+by\s+([^.\n]{2,90})/i)?.[1]?.trim() ?? '';
  const sound =
    getMetaString(post, ['sound_system', 'music_by', 'selectors']) ||
    soundFromBullet ||
    cleanTba(soundFromIntro) ||
    'Guest Selectors & DJs';

  const dressCode =
    getMetaString(post, ['dress_code', 'dress_theme']) ||
    cleanTba(extractBulletField(plainText, /^dress\s*(?:theme|code)(?:\s*\/\s*style)?\s*:\s*(.+)$/i)) ||
    undefined;

  const ageLimit =
    getMetaString(post, ['age_limit', 'age']) ||
    plainText.match(/\b(18\+|19\+|21\+)\b/)?.[1] ||
    undefined;

  const timeField =
    getMetaString(post, ['_event_start_time', 'event_time', 'time']) ||
    extractBulletField(plainText, /^time\s*:\s*(.+)$/i);

  const { dateLabel, when } = parseEventDateAndWhen(post, plainText, timeField);
  const country = inferCountry(`${locationTaxonomies.join(' ')} ${location} ${venueName} ${plainText}`);
  const category = mapCategory(terms, title, plainText);
  const price = extractPrice(post, plainText);
  const description = buildCleanDescription(plainText, title);

  const classList = post.class_list ?? [];
  const explicitlyFeatured =
    classList.some((c) => c.includes('featured') || c === 'sticky') ||
    getAcfRecord(post).featured === true;
  const featured = explicitlyFeatured || (Boolean(flyerImage) && index < 6);

  return {
    id: `wp-evt-${post.id}`,
    title,
    flyerHeadline: buildFlyerHeadline(title),
    flyerImage,
    country,
    location,
    locationTaxonomies: locationTaxonomies.length > 0 ? locationTaxonomies : undefined,
    venueName,
    dateLabel,
    when,
    category,
    price,
    sound,
    organizer,
    description,
    featured,
    styleClass: pickStyleClass(post.id),
    ageLimit,
    dressCode,
    url: post.link,
    publishedAt: post.date,
  };
}

function extractLocationFromProfileIntro(text: string, rolePattern: RegExp): string {
  const match = text.match(rolePattern);
  if (match && match[1]) {
    const candidate = match[1].trim().replace(/,\s*$/, '');
    if (candidate.length >= 2 && candidate.length <= 60 && !/^dancehall$/i.test(candidate)) {
      return candidate;
    }
  }
  return '';
}

function truncateText(text: string, maxLen = 240): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const lastPeriod = sliced.lastIndexOf('.');
  if (lastPeriod > maxLen * 0.55) {
    return sliced.slice(0, lastPeriod + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 0 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function mapWpPostToSoundSystem(post: WpPost): SoundSystem | null {
  const name = decodeHtmlEntities(post.title?.rendered ?? '').trim();
  if (!name || PLACEHOLDER_TITLES.has(name.toLowerCase())) return null;

  const plainText = stripHtml(post.content?.rendered ?? post.excerpt?.rendered ?? '');
  const terms = extractEmbeddedTerms(post);
  const locationTaxonomies = extractLocationTaxonomies(terms);

  const introOrigin = extractLocationFromProfileIntro(
    plainText,
    /\bis\s+an?\s+([^.\n]{2,60}?)\s+dancehall\s+sound\s+system/i
  );
  const origin =
    getMetaString(post, ['origin', 'location', 'city']) ||
    introOrigin ||
    locationTaxonomies.join(', ') ||
    'International Diaspora';

  const country = inferCountry(`${origin} ${locationTaxonomies.join(' ')} ${plainText}`);

  const selectorsMatch =
    plainText.match(/fronted\s+by\s+(?:selectors?\s+(?:including|like|such\s+as)\s+)?([^,.\n—–]{2,60})/i)?.[1] ||
    plainText.match(/selectors?\s*(?:include|:)\s*([^.\n—–]{2,60})/i)?.[1];
  const selectors =
    getMetaString(post, ['selectors', 'djs']) ||
    (selectorsMatch ? selectorsMatch.trim() : 'Resident Selectors & Crew');

  let specialty = getMetaString(post, ['specialty', 'genre']);
  if (!specialty) {
    const lower = plainText.toLowerCase();
    if (lower.includes('clash') || lower.includes('dubplate')) {
      specialty = 'Sound Clash & Dubplate Specials';
    } else if (lower.includes('juggling') || lower.includes('session')) {
      specialty = 'Dancehall & Reggae Juggling Sessions';
    } else {
      specialty = 'Dancehall & Caribbean Sound System';
    }
  }

  const hasRichBio = plainText.length > 0 && !/check back soon for updated profile details/i.test(plainText);
  const bio = truncateText(
    plainText || `${name} is a featured dancehall sound system on DancehallEvents.com.`
  );

  return {
    id: `wp-snd-${post.id}`,
    name,
    origin,
    country,
    specialty,
    selectors,
    bio,
    verified: hasRichBio || Boolean(post.featured_media),
    accentStyle: pickStyleClass(post.id),
    imageUrl: extractFeaturedImageUrl(post),
    url: post.link,
  };
}

export function mapWpPostToOrganizer(post: WpPost): Organizer | null {
  const name = decodeHtmlEntities(post.title?.rendered ?? '').trim();
  if (!name || PLACEHOLDER_TITLES.has(name.toLowerCase())) return null;

  const plainText = stripHtml(post.excerpt?.rendered || post.content?.rendered || '');
  const terms = extractEmbeddedTerms(post);
  const locationTaxonomies = extractLocationTaxonomies(terms);

  const introRegion = extractLocationFromProfileIntro(
    plainText,
    /\bis\s+an?\s+([^.\n]{2,60}?)\s+dancehall\s+organizer/i
  );
  const region =
    getMetaString(post, ['region', 'location', 'city']) ||
    introRegion ||
    locationTaxonomies.join(', ') ||
    'International Diaspora';

  const country = inferCountry(`${region} ${locationTaxonomies.join(' ')} ${plainText}`);

  let focus = getMetaString(post, ['focus', 'specialty']);
  if (!focus) {
    const lower = plainText.toLowerCase();
    if (lower.includes('clash')) {
      focus = 'Sound Clashes & Heavyweight Dances';
    } else if (lower.includes('stage show') || lower.includes('concert') || lower.includes('festival')) {
      focus = 'Stage Shows & Live Concerts';
    } else if (lower.includes('brunch') || lower.includes('day party') || lower.includes('fete')) {
      focus = 'Day Parties & Caribbean Fetes';
    } else {
      focus = 'Dancehall Events & Nightlife Promotions';
    }
  }

  const hasRichBio = plainText.length > 0 && !/check back soon for updated profile details/i.test(plainText);
  const bio = truncateText(
    plainText || `${name} is a dancehall organizer and promoter featured on DancehallEvents.com.`
  );

  return {
    id: `wp-org-${post.id}`,
    name,
    region,
    country,
    focus,
    bio,
    verified: hasRichBio || Boolean(post.featured_media),
    imageUrl: extractFeaturedImageUrl(post),
    url: post.link,
  };
}

export function mapWpPostToVenue(post: WpPost): Venue | null {
  const name = decodeHtmlEntities(post.title?.rendered ?? '').trim();
  if (!name || PLACEHOLDER_TITLES.has(name.toLowerCase())) return null;

  const plainText = stripHtml(post.content?.rendered || post.excerpt?.rendered || '');
  const terms = extractEmbeddedTerms(post);
  const locationTaxonomies = extractLocationTaxonomies(terms);

  const introCity = extractLocationFromProfileIntro(
    plainText,
    /\bis\s+an?\s+([^.\n]{2,60}?)\s+dancehall\s+venue/i
  );
  const locatedAtMatch = plainText.match(/\blocated\s+(?:at|on)\s+([^.\n]{4,110})/i)?.[1]?.trim();

  const city =
    getMetaString(post, ['city', 'location']) ||
    introCity ||
    locationTaxonomies.join(', ') ||
    'Location TBA';

  const address =
    getMetaString(post, ['address', 'street_address']) ||
    locatedAtMatch ||
    city;

  const country = inferCountry(`${address} ${city} ${locationTaxonomies.join(' ')} ${plainText}`);

  const capMatch = plainText.match(/\b(\d{1,2},?\d{3}\+?|\d{3}\+?)\s*(?:capacity|cap|guests|people)\b/i);
  const capacity =
    getMetaString(post, ['capacity']) ||
    (capMatch ? `${capMatch[1]} cap` : 'Event Venue');

  const lower = plainText.toLowerCase();
  const vibeTags: string[] = [];
  if (/\blounge\b/.test(lower)) vibeTags.push('Nightlife Lounge');
  if (/\b(?:outdoor|lawn|open-air|patio|courtyard)\b/.test(lower)) vibeTags.push('Open-Air');
  if (/\b(?:indoor|hall|arena|club)\b/.test(lower)) vibeTags.push('Indoor Venue');
  if (/\b(?:dining|grill|jerk|kitchen|seafood|cuisine|restaurant)\b/.test(lower)) {
    vibeTags.push('Caribbean Kitchen');
  }
  if (/\b(?:bar|drinks?|cocktail|rum)\b/.test(lower)) vibeTags.push('Full Bar');
  if (/\b(?:clash|sound\s+system)\b/.test(lower)) vibeTags.push('Sound System Ready');
  if (vibeTags.length === 0) {
    vibeTags.push('Dancehall Venue', country === 'JM' ? 'Yard Vibes' : 'Diaspora Spot');
  }

  const description = truncateText(
    plainText || `${name} is a dancehall event venue listed on DancehallEvents.com.`
  );

  return {
    id: `wp-ven-${post.id}`,
    name,
    city,
    address,
    country,
    capacity,
    vibeTags: vibeTags.slice(0, 3),
    description,
    imageUrl: extractFeaturedImageUrl(post),
    url: post.link,
  };
}

async function fetchWpCollection(endpoint: string, query: string): Promise<WpPost[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const url = `${WP_API_BASE}/${endpoint}?${query}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`WordPress API ${endpoint} failed with HTTP ${response.status}`);
    }

    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as WpPost[]) : [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWordPressEvents(perPage = 50): Promise<DancehallEvent[]> {
  const posts = await fetchWpCollection('event_listing', `_embed&per_page=${perPage}`);
  return posts.map((post, idx) => mapWpPostToEvent(post, idx));
}

export async function fetchWordPressSoundSystems(perPage = 50): Promise<SoundSystem[]> {
  const posts = await fetchWpCollection('sound_systems', `_embed&per_page=${perPage}`);
  return posts.map(mapWpPostToSoundSystem).filter((item): item is SoundSystem => item !== null);
}

export async function fetchWordPressOrganizers(perPage = 50): Promise<Organizer[]> {
  const posts = await fetchWpCollection('event_organizers', `_embed&per_page=${perPage}`);
  return posts.map(mapWpPostToOrganizer).filter((item): item is Organizer => item !== null);
}

export async function fetchWordPressVenues(perPage = 50): Promise<Venue[]> {
  // Scope _embed to wp:featuredmedia on event_venues because its taxonomy shares the same
  // rest_base ("event_venues"), which otherwise causes WordPress to self-embed full venue posts.
  const posts = await fetchWpCollection('event_venues', `_embed=wp:featuredmedia&per_page=${perPage}`);
  return posts.map(mapWpPostToVenue).filter((item): item is Venue => item !== null);
}

export async function fetchWordPressCatalog(): Promise<WordPressCatalog> {
  const [eventsRes, soundsRes, organizersRes, venuesRes] = await Promise.allSettled([
    fetchWordPressEvents(),
    fetchWordPressSoundSystems(),
    fetchWordPressOrganizers(),
    fetchWordPressVenues(),
  ]);

  const allFailed =
    eventsRes.status === 'rejected' &&
    soundsRes.status === 'rejected' &&
    organizersRes.status === 'rejected' &&
    venuesRes.status === 'rejected';

  if (allFailed) {
    const reason = eventsRes.reason instanceof Error ? eventsRes.reason.message : 'Unable to reach DancehallEvents.com';
    throw new Error(reason);
  }

  return {
    events: eventsRes.status === 'fulfilled' ? eventsRes.value : [],
    soundSystems: soundsRes.status === 'fulfilled' ? soundsRes.value : [],
    organizers: organizersRes.status === 'fulfilled' ? organizersRes.value : [],
    venues: venuesRes.status === 'fulfilled' ? venuesRes.value : [],
    syncedAt: new Date().toISOString(),
  };
}
