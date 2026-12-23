# APP_FEATURES_LOCK.md — Feature & Layout Guardrail

> **MANDATORY RULE BEFORE EVERY COMMIT OR `eas update`**
> 1. Run `git diff` and check every changed file against this `APP_FEATURES_LOCK.md` before committing or publishing an OTA update (`eas update`) or native build (`eas build`).
> 2. Confirm **zero** items in **MUST KEEP** were dropped, hidden, or broken, and **zero** items in **DO NOT INCLUDE** were reintroduced.
> 3. **Strict additive-only rule:** Any new feature (such as the User Dashboard) must only **add** new screens, routes, or additive buttons—never delete, simplify, or regress any locked feature below unless the user explicitly instructs you to remove an item (and if removed intentionally, move it into **DO NOT INCLUDE** in the same commit).

---

## MUST KEEP (Never Remove or Break)

### Navigation & Layout Chrome
- **Top header (`components/BrandHeader.tsx` — never remove or alter without explicit approval):** Must remain visible and mounted across screens with the `DancehallEvents.com` brand title row, Sign In / Register (or tappable signed-in user pill opening `/dashboard` + Sign Out), and `+ Promote` submission/promotion button.
- **Bottom navigation bar (strictly 4 single-line tabs):** Must remain visible and mounted across tabs in exact order: `Events`, `Organizers`, `Venues`, `Sound Systems` (all single-line `numberOfLines={1}` labels), with `Promote` hidden via `href: null` in `app/(tabs)/_layout.tsx` (kept routable for `+ Promote` header button and deep links), using `useSafeAreaInsets().bottom` for dynamic height and `paddingBottom` so Android edge-to-edge system navigation bars (3-button or gesture) and iOS home indicators never cover it.
- **Safe back-button fallbacks:** Keep `router.canGoBack()` safe fallback navigation (`router.canGoBack() ? router.back() : router.replace(...)`) across Event Detail (`app/event/[id].tsx`), Entity Profiles (`components/EntityProfileView.tsx`), Login modal (`app/login.tsx`), and User Dashboard (`app/dashboard.tsx`).

### Authentication, Password Recovery & User Dashboard
- **Standard WordPress login:** `POST https://dancehallevents.com/wp-json/dhe/v1/auth/login`, routing successful `signIn` / `register` in `app/login.tsx` to `router.replace('/dashboard')`.
- **Registration flow:** Keep user registration intact and reachable from the auth UI.
- **Forgot Password? link:** Visible below the password input / Sign In button, calling `POST https://dancehallevents.com/wp-json/dhe/v1/auth/forgot-password` with `{ login }` (pre-filled from the login input if present), showing clear email confirmation on success, and providing a browser fallback link to `https://dancehallevents.com/wp-login.php?action=lostpassword` if the route is unreachable.
- **WordPress Application Password fallback:** Keep Application Password authentication fallback intact.
- **Embedded User Dashboard (`app/dashboard.tsx`):** Keep `react-native-webview` dashboard screen mounted at `/dashboard` (registered in `app/_layout.tsx` and reachable after login or by tapping the signed-in user pill in `BrandHeader.tsx`) with `javaScriptEnabled`, `domStorageEnabled`, `sharedCookiesEnabled`, `thirdPartyCookiesEnabled`, loading overlay, offline/retry state, WebView back/reload controls, safe Back to App button, and auto-SSO via `/wp-json/dhe/v1/auth/web-ticket` falling back cleanly to `https://dancehallevents.com/user-dashboard/`.

### Live WordPress Sync & Offline Cache
- **Full paginated WordPress REST sync:** Fetch live `event_listing`, `event_organizers`, `event_venues`, and `sound_systems` from `https://www.dancehallevents.com/wp-json/wp/v2/` (using `?_embed` for featured flyer images and taxonomies; scoping `event_venues` to `?_embed=wp:featuredmedia` to avoid recursive taxonomy self-embedding) with AsyncStorage offline caching (`@dancehallevents:wp_cache_v3`) and local bookmarks (`savedIds`).
- **Pull-to-refresh:** Keep `RefreshControl` wired to live refresh across `app/(tabs)/index.tsx`, `app/(tabs)/organizers.tsx`, `app/(tabs)/sounds.tsx`, and `app/(tabs)/venues.tsx`.
- **Organizer matching priority:** Always prioritize `acf.assigned_organizer` (`organizerWpId`, e.g., Flex Nation Entertainment `#10509`) before falling back to content/HTML scraping.

### Discovery & Event Detail Modules
- **Featured Events carousel (`components/FeaturedCarousel.tsx`, `acf.featured_event`):** Keep the horizontal Featured Events spotlight carousel powered by `acf.featured_event` mounted on `app/(tabs)/index.tsx` (memoized with `nestedScrollEnabled={true}` and `onMomentumScrollEnd` dot updates).
- **Single-column virtualized `FlatList` EventCard feed (`app/(tabs)/index.tsx`):** Keep the main events list strictly 1 flyer card per row (`EventCard`, `React.memo`), rendered inside a virtualized `FlatList` (`initialNumToRender={6}`, `maxToRenderPerBatch={6}`, `windowSize={5}`, `removeClippedSubviews` on Android) with in-card search/filter controls, Browse by Location pills, favorites/save heart toggles (`savedSet`), and lightweight `flyerThumb` thumbnails (`medium` / `medium_large`) for list/carousel cards while keeping full-res `flyerImage` for Event Detail.
- **Event Detail cross-linking (`app/event/[id].tsx`):** Keep full-resolution `flyerImage`, **Related Featured Events** and **More Events from This Organizer** carousels, clickable Sound System & Organizer cards linking directly to `/sound/[id]` and `/organizer/[id]`, and `router.canGoBack()` safe back-button fallbacks.
- **Clickable Organizer, Venue & Sound System profiles:** Keep every card on `app/(tabs)/organizers.tsx`, `app/(tabs)/venues.tsx`, and `app/(tabs)/sounds.tsx` tappable (`Pressable` with pressed feedback and `stopPropagation()` on nested actions), opening `app/organizer/[id].tsx`, `app/venue/[id].tsx`, and `app/sound/[id].tsx` (via `components/EntityProfileView.tsx`) with bio/details, image/logo, location, links/contact, and clickable associated upcoming events.
- **Flyer image rendering:** Render real uploaded/WordPress `flyerImage`/`flyerThumb` when available (in `EventCard`, `FeaturedCarousel`, `app/event/[id].tsx`, and `PromoteScreen` live preview), falling back cleanly to `FLYER_GRADIENTS` if absent or if image loading fails.

### Promote Form & AI Auto-Fill
- **Gallery flyer upload:** Keep `expo-image-picker` gallery flyer selection (`assets/icon` / photo library permission in `app.json`) on `app/(tabs)/promote.tsx`.
- **Server-side Gemini Auto-Fill with offline fallback:** `utils/flyerAutoFill.ts` posts to `/wp-json/dhe/v1/autofill` and falls back to local parsing when offline, mapping every field (`title`, `flyerHeadline`, `country`, `location`, `venueName`, `dateLabel`, `doorsTime`, `when`, `category`, `price`, `ticketDetails`, `sound`, `organizer`, `ageLimit`, `dressCode`, concise `description`) into its dedicated form input—never dumping structured fields into `description`.

### Branding & App Icons
- **Custom Dancehall Events logo & icons (strictly MUST KEEP — never revert to Expo defaults):**
  - `assets/images/dancehall-logo-master.png` — permanent 1024×1024 transparent master copy of the official Dancehall Events red calendar + megaphone logo.
  - `assets/images/icon.png` — 1024×1024 solid `#FFFFFF` background, optically centered logo.
  - `assets/images/android-icon-foreground.png` — 1024×1024 transparent background, optically centered and padded inside Android's 66% circular adaptive-icon safe zone so nothing clips.
  - `assets/images/splash-icon.png` — 1024×1024 centered logo for the splash screen.
  - `assets/images/favicon.png` — 64×64 web favicon matching the official logo.
- **`app.json` icon, version & OTA config:** Keep `expo.version: "1.0.4"`, `expo.runtimeVersion: { "policy": "appVersion" }`, `expo.icon: "./assets/images/icon.png"`, `expo.android.adaptiveIcon.foregroundImage: "./assets/images/android-icon-foreground.png"`, `expo.android.adaptiveIcon.backgroundColor: "#FFFFFF"`, `expo.web.favicon: "./assets/images/favicon.png"`, `expo-splash-screen` image `"./assets/images/splash-icon.png"`, `expo.android.package: "com.dancehallevents.app"`, `expo-updates`, `react-native-webview`, and `eas.json` `preview` channel.

---

## DO NOT INCLUDE (Removed / Deprecated)

- **Promote tab in bottom navigation bar:** Keep `promote` hidden (`href: null`) from the bottom bar; keep `+ Promote` in the top header next to Login/Register instead.
- **Default Expo placeholder icons:** Never overwrite or revert `assets/images/icon.png`, `assets/images/android-icon-foreground.png`, `assets/images/splash-icon.png`, `assets/images/favicon.png`, or `assets/images/dancehall-logo-master.png` back to Expo default/template placeholder graphics.
- **Double-row / 2-flyers-per-row grid layout:** Do **not** render two event flyers side-by-side in one row; keep the events feed single-column (1 flyer per row).
- **Outside-the-card "All Events" / horizontal quick filter chip bar on Events (`app/(tabs)/index.tsx`):** Do **not** re-add the `QUICK_CHIPS` horizontal pill bar (`All Upcoming`, `Tonight`, `Tomorrow`, `This Weekend`, `Sound Clashes`, `Stage Shows`, `Saved`) below `searchCard`. Keep Country, Location, and When filters strictly inside the top search card only.
- **Firebase / Firestore:** Do **not** add Firebase Auth or Firestore; WordPress REST API + AsyncStorage is the backend and offline cache layer.
- **Legacy Expo template adaptive icon overrides:** Do **not** re-add `android.adaptiveIcon.backgroundImage`, `android.adaptiveIcon.monochromeImage`, or `#dc2626` `backgroundColor` in `app.json` (these override the clean `#FFFFFF` background on Android/Samsung).
- **Fixed hardcoded Android tab bar height without safe-area insets:** Do **not** revert `app/(tabs)/_layout.tsx` to a fixed `height: 64` without adding `useSafeAreaInsets().bottom`.
- **Hardcoded secrets or tokens in tracked files:** Never commit `EXPO_TOKEN`, Gemini/OpenAI API keys, or `.env` into git (keep `.env` in `.gitignore`).
