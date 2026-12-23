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

const DEFAULT_TIMEOUT_MS = 20000;
const PAGE_SIZE = 100;
const MAX_PAGES_PER_COLLECTION = 6;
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

interface WpAcfAddress {
  address?: string;
  name?: string;
  city?: string;
  state?: string;
  state_short?: string;
  country?: string;
  country_short?: string;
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

export interface RelationLookup {
  organizersById?: Map<number, Organizer>;
  venuesById?: Map<number, Venue>;
  soundsById?: Map<number, SoundSystem>;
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

function extractNumericId(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.trunc(value);
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const num = parseInt(value.trim(), 10);
    return num > 0 ? num : undefined;
  }
  if (Array.isArray(value) && value.length > 0) {
    return extractNumericId(value[0]);
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return extractNumericId(obj.ID ?? obj.id);
  }
  return undefined;
}

function extractNumericIdList(value: unknown): number[] {
  if (Array.isArray(value)) {
    const ids: number[] = [];
    for (const item of value) {
      const id = extractNumericId(item);
      if (id !== undefined) ids.push(id);
    }
    return Array.from(new Set(ids));
  }
  const single = extractNumericId(value);
  return single !== undefined ? [single] : [];
}

function extractObjectTitle(value: unknown): string {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const raw = obj.post_title ?? obj.title ?? obj.name;
    if (typeof raw === 'string' && raw.trim()) {
      return decodeHtmlEntities(raw.trim());
    }
  }
  if (Array.isArray(value) && value.length > 0) {
    return extractObjectTitle(value[0]);
  }
  return '';
}

function isTruthyAcfFlag(value: unknown): boolean {
  if (value === true || value === 1) return true;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    return lower === 'true' || lower === '1' || lower === 'yes';
  }
  return false;
}

function extractFeaturedImageUrl(post: WpPost): string | undefined {
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  if (!media) return undefined;
  const sizes = media.media_details?.sizes;
  return (
    media.source_url ||
    sizes?.large?.source_url ||
    sizes?.medium_large?.source_url ||
    sizes?.woocommerce_single?.source_url ||
    undefined
  );
}

function extractFeaturedThumbUrl(post: WpPost): string | undefined {
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  if (!media) return undefined;
  const sizes = media.media_details?.sizes;
  return (
    sizes?.medium?.source_url ||
    sizes?.medium_large?.source_url ||
    sizes?.woocommerce_thumbnail?.source_url ||
    sizes?.woocommerce_single?.source_url ||
    sizes?.large?.source_url ||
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
    /\b(jamaica|jm|kingston|montego bay|mobay|st\.?\s*andrew|saint\s*andrew|st\.?\s*james|saint\s*james|st\.?\s*ann|saint\s*ann|ocho rios|ochi|negril|mandeville|south manchester|manchester,?\s*jm|st\.?\s*elizabeth|saint\s*elizabeth|santa cruz|balaclava|portmore|spanish town|clarendon|may pen|st\.?\s*catherine|saint\s*catherine|st\.?\s*mary|st\.?\s*thomas|westmoreland|savanna-la-mar|hanover|trelawny|falmouth|portland|port antonio|half way tree|jmd)\b/i.test(
      lower
    )
  ) {
    return 'JM';
  }

  if (
    /\b(united kingdom|gb|uk|england|london|brixton|croydon|lewisham|birmingham|bristol|leeds|nottingham|wolverhampton|shoreditch|hackney|peckham|tottenham|luton|gbp)\b/i.test(
      lower
    ) ||
    lower.includes('£')
  ) {
    return 'UK';
  }

  if (
    /\b(canada|ca|toronto|brampton|mississauga|scarborough|ottawa|montreal|calgary|edmonton|vancouver|ontario|alberta|quebec|eglinton|cad)\b/i.test(
      lower
    )
  ) {
    return 'CA';
  }

  return 'US';
}

function mapCategory(terms: WpTerm[], title: string, text: string): EventCategory {
  const combined = `${terms.map((t) => `${t.name ?? ''} ${t.slug ?? ''}`).join(' ')} ${title} ${text}`.toLowerCase();

  if (/\b(sound\s*clash|dubplate\s*clash|45\s*shootout|soundclash|clash)\b/i.test(combined)) {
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

function formatTimeString(rawTime: string): string {
  const cleaned = cleanTba(rawTime);
  if (!cleaned || /^tba\b/i.test(cleaned)) return '';

  // Handle 24-hour HH:MM:SS or HH:MM from ACF (e.g. "22:00:00" -> "10:00 PM")
  const match24 = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match24) {
    const hours24 = parseInt(match24[1], 10);
    const mins = match24[2];
    if (hours24 >= 0 && hours24 <= 23) {
      const period = hours24 >= 12 ? 'PM' : 'AM';
      const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
      return `${hours12}:${mins} ${period}`;
    }
  }

  const first12 = cleaned.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
  if (first12) {
    return first12[1].replace(/^0/, '').toUpperCase();
  }
  return cleaned;
}

function parseAcfDate(rawDate: string): Date | null {
  const trimmed = rawDate.trim();
  // ACF Ymd format: "20270306"
  const ymd = trimmed.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (ymd) {
    const d = new Date(parseInt(ymd[1], 10), parseInt(ymd[2], 10) - 1, parseInt(ymd[3], 10));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseEventDateAndWhen(
  post: WpPost,
  plainText: string,
  timeField: string
): { dateLabel: string; when: EventWhen } {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const metaDate = getMetaString(post, ['event_date', '_event_start_date', 'event_start_date', 'start_date', 'date']);
  let eventDate: Date | null = null;
  let explicitDateText = '';

  if (metaDate) {
    const parsed = parseAcfDate(metaDate);
    if (parsed) {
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

  const shortTime = formatTimeString(timeField);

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

function extractPrice(post: WpPost, plainText: string, country: EventCountry): string {
  const fromMeta = getMetaString(post, ['door_price', '_event_ticket_price', 'ticket_price', 'admission', 'price']);
  if (fromMeta) {
    if (/^\d[\d,.]*$/.test(fromMeta)) {
      if (country === 'UK') return `£${fromMeta} Door`;
      if (country === 'JM') return `$${fromMeta} JMD`;
      if (country === 'CA') return `$${fromMeta} CAD`;
      return `$${fromMeta} Door`;
    }
    return fromMeta;
  }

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

function extractAcfLocation(acf: Record<string, unknown>): { location: string; venueHint: string; countryHint: string } {
  const addrObj =
    acf.venue_address && typeof acf.venue_address === 'object' && !Array.isArray(acf.venue_address)
      ? (acf.venue_address as WpAcfAddress)
      : null;

  const countryHint = [
    addrObj?.country_short,
    addrObj?.country,
    typeof acf.event_parish === 'string' && acf.event_parish ? 'Jamaica' : '',
    typeof acf.event_region_uk === 'string' && acf.event_region_uk ? 'United Kingdom' : '',
    typeof acf.event_province_ca === 'string' && acf.event_province_ca ? 'Canada' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const city =
    addrObj?.city ||
    (typeof acf.event_city === 'string' ? acf.event_city.trim() : '') ||
    (typeof acf.town__area === 'string' ? acf.town__area.trim() : '') ||
    (typeof acf.event_county === 'string' ? acf.event_county.trim() : '');

  const region =
    addrObj?.state ||
    (typeof acf.event_parish === 'string' ? acf.event_parish.trim() : '') ||
    (typeof acf.event_region_uk === 'string' ? acf.event_region_uk.trim() : '') ||
    (typeof acf.event_province_ca === 'string' ? acf.event_province_ca.trim() : '') ||
    (typeof acf.event_state === 'string' ? acf.event_state.trim() : '');

  const parts = Array.from(new Set([city, region].filter((p) => p && p.length > 0)));
  const location = parts.length > 0 ? parts.join(', ') : addrObj?.address?.trim() || '';
  const venueHint = addrObj?.name && addrObj.name !== city ? addrObj.name.trim() : '';

  return { location, venueHint, countryHint };
}

export function mapWpPostToEvent(
  post: WpPost,
  index: number,
  lookup: RelationLookup = {}
): DancehallEvent {
  const acf = getAcfRecord(post);
  const title = decodeHtmlEntities(post.title?.rendered ?? '').trim() || `Dancehall Event #${post.id}`;
  const plainText = stripHtml(post.content?.rendered ?? post.excerpt?.rendered ?? '');
  const terms = extractEmbeddedTerms(post);
  const locationTaxonomies = extractLocationTaxonomies(terms);
  const flyerImage = extractFeaturedImageUrl(post);
  const flyerThumb = extractFeaturedThumbUrl(post);

  // 1. Prioritize ACF relationships (assigned_organizer, event_venues, sound_system) BEFORE content scraping
  const organizerWpId = extractNumericId(acf.assigned_organizer);
  const resolvedOrganizerFromAcf =
    (organizerWpId !== undefined ? lookup.organizersById?.get(organizerWpId)?.name : undefined) ||
    extractObjectTitle(acf.assigned_organizer);

  const venueWpId = extractNumericId(acf.event_venues);
  const resolvedVenueFromAcf =
    (venueWpId !== undefined ? lookup.venuesById?.get(venueWpId) : undefined);

  const soundWpIds = extractNumericIdList(acf.sound_system);
  const resolvedSoundsFromAcf = soundWpIds
    .map((id) => lookup.soundsById?.get(id)?.name)
    .filter((name): name is string => Boolean(name));

  // 2. Location & Venue resolution (ACF venue + address first, then content fallback)
  const acfLoc = extractAcfLocation(acf);
  let venueName =
    resolvedVenueFromAcf?.name ||
    extractObjectTitle(acf.event_venues) ||
    getMetaString(post, ['_event_venue_name', 'venue_name', 'venue']) ||
    acfLoc.venueHint;
  let location =
    acfLoc.location ||
    getMetaString(post, ['_event_location', 'event_location', 'location']) ||
    (resolvedVenueFromAcf && resolvedVenueFromAcf.city !== 'Location TBA' ? resolvedVenueFromAcf.city : '');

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

  // 3. Organizer resolution (acf.assigned_organizer FIRST, then meta/content fallback)
  const organizerFromBullet = cleanTba(
    extractBulletField(plainText, /^presented\s*\/?\s*organized\s+by\s*:\s*(.+)$/i)
  );
  const organizerFromIntro = plainText.match(/^([^\n]{2,80}?)\s+presents\s+/i)?.[1]?.trim() ?? '';
  const organizer =
    resolvedOrganizerFromAcf ||
    getMetaString(post, ['_event_organizer_name', 'organizer']) ||
    organizerFromBullet ||
    cleanTba(organizerFromIntro) ||
    'DancehallEvents Promoter';

  // 4. Sound system resolution (acf.sound_system IDs FIRST, then meta/content fallback)
  const soundFromBullet = cleanTba(
    extractBulletField(plainText, /^music\s*(?:&|and)?\s*sounds?\s*(?:powered\s+by)?\s*:\s*(.+)$/i)
  );
  const soundFromIntro = plainText.match(/featuring\s+music\s+by\s+([^.\n]{2,90})/i)?.[1]?.trim() ?? '';
  const sound =
    (resolvedSoundsFromAcf.length > 0 ? resolvedSoundsFromAcf.join(', ') : '') ||
    getMetaString(post, ['music_by', 'selectors']) ||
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
    getMetaString(post, ['event_time', '_event_start_time', 'time']) ||
    extractBulletField(plainText, /^time\s*:\s*(.+)$/i);

  const { dateLabel, when } = parseEventDateAndWhen(post, plainText, timeField);
  const country = inferCountry(
    `${acfLoc.countryHint} ${locationTaxonomies.join(' ')} ${location} ${venueName} ${plainText}`
  );
  const category = mapCategory(terms, title, plainText);
  const price = extractPrice(post, plainText, country);
  const ticketUrl = getMetaString(post, ['ticket_url']) || undefined;
  const description = buildCleanDescription(plainText, title);

  // 5. Prioritize acf.featured_event strictly when present
  const hasExplicitFeaturedAcf = 'featured_event' in acf;
  const classList = post.class_list ?? [];
  const featured = hasExplicitFeaturedAcf
    ? isTruthyAcfFlag(acf.featured_event)
    : isTruthyAcfFlag(acf.featured) ||
      classList.some((c) => c.includes('featured') || c === 'sticky') ||
      (Boolean(flyerImage) && index < 6);

  return {
    id: `wp-evt-${post.id}`,
    wpId: post.id,
    title,
    flyerHeadline: buildFlyerHeadline(title),
    flyerImage,
    flyerThumb,
    country,
    location,
    locationTaxonomies: locationTaxonomies.length > 0 ? locationTaxonomies : undefined,
    venueName,
    venueId: venueWpId !== undefined ? `wp-ven-${venueWpId}` : undefined,
    venueWpId,
    dateLabel,
    when,
    category,
    price,
    ticketUrl,
    sound,
    soundWpIds: soundWpIds.length > 0 ? soundWpIds : undefined,
    organizer,
    organizerWpId,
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

function extractProfileLinks(post: WpPost): {
  website?: string;
  instagram?: string;
  facebook?: string;
  email?: string;
  phone?: string;
} {
  const website = getMetaString(post, ['website', 'website_url', 'official_website', 'site_url']) || undefined;
  const instagram = getMetaString(post, ['instagram', 'instagram_url', 'ig', 'instagram_handle']) || undefined;
  const facebook = getMetaString(post, ['facebook', 'facebook_url', 'fb']) || undefined;
  const email = getMetaString(post, ['email', 'contact_email', 'booking_email']) || undefined;
  const phone = getMetaString(post, ['phone', 'contact_phone', 'booking_phone', 'telephone']) || undefined;
  return { website, instagram, facebook, email, phone };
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
  const links = extractProfileLinks(post);

  return {
    id: `wp-snd-${post.id}`,
    wpId: post.id,
    name,
    origin,
    country,
    specialty,
    selectors,
    bio,
    fullBio: plainText || undefined,
    verified: hasRichBio || Boolean(post.featured_media),
    accentStyle: pickStyleClass(post.id),
    imageUrl: extractFeaturedImageUrl(post),
    url: post.link,
    ...links,
  };
}

export function mapWpPostToOrganizer(post: WpPost): Organizer | null {
  const name = decodeHtmlEntities(post.title?.rendered ?? '').trim();
  if (!name || PLACEHOLDER_TITLES.has(name.toLowerCase())) return null;

  const fullContent = stripHtml(post.content?.rendered || post.excerpt?.rendered || '');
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
  const links = extractProfileLinks(post);

  return {
    id: `wp-org-${post.id}`,
    wpId: post.id,
    name,
    region,
    country,
    focus,
    bio,
    fullBio: fullContent || plainText || undefined,
    verified: hasRichBio || Boolean(post.featured_media),
    imageUrl: extractFeaturedImageUrl(post),
    url: post.link,
    ...links,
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
  const links = extractProfileLinks(post);

  return {
    id: `wp-ven-${post.id}`,
    wpId: post.id,
    name,
    city,
    address,
    country,
    capacity,
    vibeTags: vibeTags.slice(0, 3),
    description,
    fullBio: plainText || undefined,
    imageUrl: extractFeaturedImageUrl(post),
    url: post.link,
    ...links,
  };
}

async function fetchWpPage(
  endpoint: string,
  baseQuery: string,
  page: number
): Promise<{ items: WpPost[]; totalPages: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const url = `${WP_API_BASE}/${endpoint}?${baseQuery}&per_page=${PAGE_SIZE}&page=${page}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`WordPress API ${endpoint} (page ${page}) failed with HTTP ${response.status}`);
    }

    const totalPagesHeader = response.headers.get('X-WP-TotalPages') ?? response.headers.get('x-wp-totalpages');
    const totalPages = Math.max(1, parseInt(totalPagesHeader ?? '1', 10) || 1);
    const data: unknown = await response.json();
    return {
      items: Array.isArray(data) ? (data as WpPost[]) : [],
      totalPages,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAllWpPages(endpoint: string, baseQuery: string): Promise<WpPost[]> {
  const first = await fetchWpPage(endpoint, baseQuery, 1);
  const cappedPages = Math.min(first.totalPages, MAX_PAGES_PER_COLLECTION);
  if (cappedPages <= 1) {
    return first.items;
  }

  const restPromises: Promise<{ items: WpPost[]; totalPages: number }>[] = [];
  for (let p = 2; p <= cappedPages; p++) {
    restPromises.push(fetchWpPage(endpoint, baseQuery, p));
  }

  const restResults = await Promise.allSettled(restPromises);
  const combined = [...first.items];
  for (const res of restResults) {
    if (res.status === 'fulfilled') {
      combined.push(...res.value.items);
    }
  }
  return combined;
}

export async function fetchWordPressEvents(lookup: RelationLookup = {}): Promise<DancehallEvent[]> {
  const posts = await fetchAllWpPages('event_listing', '_embed');
  return posts.map((post, idx) => mapWpPostToEvent(post, idx, lookup));
}

export async function fetchWordPressSoundSystems(): Promise<SoundSystem[]> {
  const posts = await fetchAllWpPages('sound_systems', '_embed');
  return posts.map(mapWpPostToSoundSystem).filter((item): item is SoundSystem => item !== null);
}

export async function fetchWordPressOrganizers(): Promise<Organizer[]> {
  const posts = await fetchAllWpPages('event_organizers', '_embed');
  return posts.map(mapWpPostToOrganizer).filter((item): item is Organizer => item !== null);
}

export async function fetchWordPressVenues(): Promise<Venue[]> {
  // Scope _embed to wp:featuredmedia on event_venues because its taxonomy shares the same
  // rest_base ("event_venues"), which otherwise causes WordPress to self-embed full venue posts.
  const posts = await fetchAllWpPages('event_venues', '_embed=wp:featuredmedia');
  return posts.map(mapWpPostToVenue).filter((item): item is Venue => item !== null);
}

export async function fetchWordPressCatalog(): Promise<WordPressCatalog> {
  // Fetch all 4 paginated collections concurrently, then resolve ACF relationship IDs
  // (assigned_organizer, event_venues, sound_system) onto events before falling back to content scraping.
  const [rawEventsRes, soundsRes, organizersRes, venuesRes] = await Promise.allSettled([
    fetchAllWpPages('event_listing', '_embed'),
    fetchWordPressSoundSystems(),
    fetchWordPressOrganizers(),
    fetchWordPressVenues(),
  ]);

  const allFailed =
    rawEventsRes.status === 'rejected' &&
    soundsRes.status === 'rejected' &&
    organizersRes.status === 'rejected' &&
    venuesRes.status === 'rejected';

  if (allFailed) {
    const reason =
      rawEventsRes.reason instanceof Error
        ? rawEventsRes.reason.message
        : 'Unable to reach DancehallEvents.com';
    throw new Error(reason);
  }

  const soundSystems = soundsRes.status === 'fulfilled' ? soundsRes.value : [];
  const organizers = organizersRes.status === 'fulfilled' ? organizersRes.value : [];
  const venues = venuesRes.status === 'fulfilled' ? venuesRes.value : [];

  const lookup: RelationLookup = {
    organizersById: new Map(
      organizers.filter((o) => o.wpId !== undefined).map((o) => [o.wpId!, o])
    ),
    venuesById: new Map(venues.filter((v) => v.wpId !== undefined).map((v) => [v.wpId!, v])),
    soundsById: new Map(
      soundSystems.filter((s) => s.wpId !== undefined).map((s) => [s.wpId!, s])
    ),
  };

  const events =
    rawEventsRes.status === 'fulfilled'
      ? rawEventsRes.value.map((post, idx) => mapWpPostToEvent(post, idx, lookup))
      : [];

  return {
    events,
    soundSystems,
    organizers,
    venues,
    syncedAt: new Date().toISOString(),
  };
}
