export type CountryCode = 'ALL' | 'US' | 'JM' | 'UK' | 'CA';
export type EventCountry = Exclude<CountryCode, 'ALL'>;

export type WhenFilter = 'ALL' | 'today' | 'tomorrow' | 'weekend';
export type EventWhen = Exclude<WhenFilter, 'ALL'>;

export type EventCategory =
  | 'Sound Clash'
  | 'Sound System Session'
  | 'Day Party'
  | 'Stage Show'
  | 'Street Dance';

export type FlyerStyle = 'default' | 'alt-2' | 'alt-3' | 'alt-4';

export interface DancehallEvent {
  id: string;
  wpId?: number;
  title: string;
  flyerHeadline: string;
  flyerImage?: string;
  flyerThumb?: string;
  country: EventCountry;
  location: string;
  locationTaxonomies?: string[];
  venueName: string;
  venueId?: string;
  venueWpId?: number;
  dateLabel: string;
  when: EventWhen;
  category: EventCategory;
  price: string;
  ticketUrl?: string;
  sound: string;
  soundWpIds?: number[];
  organizer: string;
  organizerWpId?: number;
  description: string;
  featured: boolean;
  styleClass: FlyerStyle;
  ageLimit?: string;
  dressCode?: string;
  url?: string;
  publishedAt?: string;
}

export interface SoundSystem {
  id: string;
  wpId?: number;
  name: string;
  origin: string;
  country: EventCountry;
  specialty: string;
  selectors: string;
  bio: string;
  fullBio?: string;
  verified: boolean;
  accentStyle: FlyerStyle;
  imageUrl?: string;
  url?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  email?: string;
  phone?: string;
}

export interface Organizer {
  id: string;
  wpId?: number;
  name: string;
  region: string;
  country: EventCountry;
  focus: string;
  bio: string;
  fullBio?: string;
  verified: boolean;
  imageUrl?: string;
  url?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  email?: string;
  phone?: string;
}

export interface Venue {
  id: string;
  wpId?: number;
  name: string;
  city: string;
  address: string;
  country: EventCountry;
  capacity: string;
  vibeTags: string[];
  description: string;
  fullBio?: string;
  imageUrl?: string;
  url?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  email?: string;
  phone?: string;
}

export interface PromoterPlan {
  id: string;
  name: string;
  badge?: string;
  price: number;
  popular?: boolean;
  features: string[];
  ctaLabel: string;
}
