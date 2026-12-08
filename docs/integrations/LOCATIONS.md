# Locations: maps, positions, zones and road times — plan

**Status:** decisions taken 2026-12-04, all as recommended (below). Stage A built 2026-12-04 (no migration): the trip route map on the trip page and the client's page. It shows on the live site once `NEXT_PUBLIC_MAP_TILE_URL` is set: both MapTiler's and Stadia's free plans exclude commercial use, so this needs a paid plan (about $20–30 a month), which the owner signs up for. Stage B part 1 built 2026-12-04 (migration 495): hotels, ship docks and train stations get a position (search through OpenStreetMap, a pasted map link or coordinates, a click on the map, or the CSV's Latitude/Longitude columns); the properties list shows which are missing. Stage B part 2 built 2026-12-04 (migration 496): the shared list of sites (`map_sites`), matched to each company's entrance fees by name and city (146 distinct sites). Rates → Attractions has a Map column, a "Not on map" filter and the pin box; Autoura's super admin has *Sites on the map*. A company may place a site no one has placed or move its own pin; only Autoura moves someone else's. Map tiles live 2026-12-04 (Stadia Maps Starter, domain `*.getautoura.net`). Stage C built 2026-12-04 (no migration): in the hotel rate form, under Area, Autoura suggests the zone the nearest zoned hotels in the same city share (3 nearest within 15 km, closer counts more), names the hotels it used and their distance, and "Use" fills the field. Nothing is saved until the person saves. When a hotel already has an area and nearby hotels disagree, it says so. Straight-line distance can't see the Nile, so a West Bank hotel can sit nearer an East Bank one; that's why it names its hotels and never decides alone. Stage D built 2026-12-04 (migration 497): road distance and driving time for all 946 pairs of the 44 cities in `egypt-city-coordinates.ts`, calculated once on a local OSRM from OpenStreetMap's Egypt extract of 2026-12-03 (main roads only; © OpenStreetMap contributors, ODbL) and kept in `lib/constants/egypt-road-times.ts`; rebuild with `scripts/build-road-times.mjs`. Stadia's routing was not used: its terms forbid server-side caching of results. Times are free-flow, so each company keeps its own figures in Settings → Road times (`road_times`), which win. The day-trip check now reads road distance (one pair changed: Beni Suef–Fayoum). Drive times built 2026-12-04 (no migration; `lib/maps/day-drives.ts`): each day's time on the road (a move from last night's bed to tonight's, through the day's city; a day trip out and back; a departure day to the airport), never on a flight, train, sleeper or cruise day, nor on a day with a flight or train line. The day editor shows "3h25 by road" on each day and puts drives over 5 hours under *Check before sending*; the Pricing Grid, where the AI generator's trips land, shows the same chip and warning. The client's share page and the trip PDF say "About 3h30 by road from Luxor" (or "each way" on a day trip), rounded to the quarter-hour, never from a rough estimate, and on a move over 5 hours only when the day is marked by road. Each company's own road times apply everywhere. Corrected 2026-12-08 (no migration): how the party travels is read in one place (`lib/maps/travel.ts`: flight and train lines, the day's type, its night, its title) by the nights, the drive times and the map. A night with no hotel or ship picked follows the day's ticket, the cruise day, then distance (`lib/itineraries/overnight-city.ts`: over 4 hours each way is not a day trip; a next day that carries on from the new place is a move); the Quote Builder and its save share it. The trip map draws road, flight, train and Nile cruise differently, says "Transport not set" for a long move with no ticket, shows each place once, and pins hotels and sites from the rates the lines were priced from (`lib/maps/trip-pins.ts`). The customer's quote/trip page (`/q`) has the map too, with sites but not hotels, which that page does not name.

## Where we are (checked on the live database, 2026-12-04)

| What | Position stored? | Used for |
|---|---|---|
| Cities | Yes: a fixed list of ~46 Egyptian cities in code (`lib/constants/egypt-city-coordinates.ts`) and 44 of 52 cities in the destination catalogue (`destination_cities.lat/lng`) | Day-trip check (straight line > 40 km, `lib/pricing/day-trip.ts`) and grouping entrance lines in documents. The catalogue's positions are read but not used. |
| Hotels (57 across 5 companies, `supplier_properties` + `accommodation_rates`) | No. A name, a city and, for 16, a **zone** (e.g. Luxor West Bank) | Zones price transfers (migrations 469–472). Zones are labels: nothing knows where a zone is. |
| Sites (632 distinct names in `entrance_fees`) | No | — |
| Restaurants (63 in `meal_rates`) | No | — |
| Guide/driver taps (`trip_events.lat/lng`) | Yes, one GPS point per tap, if the phone allows | "Open in Google Maps" link on the trip timeline and the client's page. 0 taps so far. |
| Trip map (`components/ItineraryMap.tsx`, Leaflet) | Uses the city list | Built, but **no page shows it**. |

There is no address lookup, no road distance or time, and no map anywhere on screen. `GOOGLE_MAPS_API_KEY` exists only for Google reviews on published websites, and it isn't set on Railway.

## One thing that shapes every choice: whose positions are they?

Google's terms limit what we may do with positions that come from Google's lookups. Broadly, they must be shown on a Google map, and they can be kept only for a short time; a Place ID is the thing that can be kept. The exact terms get checked before building. Positions that a person sets by dropping a pin, or that come from OpenStreetMap (with credit), are ours to keep and to show on any map.

So the recommendation throughout is: **people place things on a map, a search helps them find the spot, and we keep the point they confirmed.**

## Stages

### A. Show the trip on a map (small; no new data)
- The trip page and the client's shared trip page get a map of the route: one stop per overnight city, a line between them, and the cruise leg drawn as a cruise.
- It uses the destination catalogue's positions first, then the fixed list. A city with no position is listed under the map as "not on the map yet".
- Taps from guides and drivers appear as pins on the trip page map.
- Needs a map tile service (decision 1).

### B. Place hotels and sites on the map
- `supplier_properties` (hotels, camps, cruise docks) gets `lat`, `lng`, and `position_source` (`pin` | `search` | `import`).
- Sites get positions too (decision 2 says where they live).
- In the hotel form and the site list, there's a small map: search a name, check the pin, drag it if needed, Save. There's also a "missing position" filter, so a company can work through its list.
- A CSV round-trip carries the columns, per the CSV doctrine.
- The trip map from A then shows the actual hotel each night and the day's sites, not just the city.

### C. Suggest a hotel's zone from where it is
- When a hotel has a position and no zone, Autoura suggests one. A person confirms it, because a zone sets a price and is never changed silently.
- How it picks the zone is decision 3.

### D. Road times between cities
- A per-company table of city pairs: road km and usual driving time (e.g. Luxor–Aswan, Cairo–Bahariya).
- It's filled once from a routing service and is always editable by the operator, whose number wins.
- Used for:
  - a warning when a day's driving is long, in the day editor and the AI generator;
  - the day-trip check (road distance instead of the 40 km straight line);
  - a short line on documents, e.g. "about 3h30 by road".

### E. Later, not in this plan
- A live Ops map of today's taps.
- Maps on published agency websites.
- Distances inside a city, e.g. hotel to airport.

## Decisions for you

1. **Map tiles (the map pictures).** OpenStreetMap's own servers don't allow production use by a commercial app.
   - Options:
     - **(a)** a tile service with a free allowance and OpenStreetMap data (e.g. MapTiler, Stadia, Carto), with a small cost if we grow past it;
     - **(b)** Google map tiles (100,000 free tile requests a month; Google's own terms apply);
     - **(c)** our own tile server (more work to run).
   - *Recommended:* **(a)**. It keeps positions free of Google's terms, and Leaflet already uses it.
2. **Where site positions live.**
   - **(a)** One shared list Autoura keeps, like the destination catalogue. Karnak is in the same place for everyone, and companies can suggest fixes.
   - **(b)** Each company places its own sites.
   - *Recommended:* **(a)** for sites and **(b)** for hotels. A position isn't priced from, so the white-label rule isn't broken. Hotels stay per company because names and properties differ.
3. **How a zone is suggested.**
   - **(a)** From the nearest hotels that already have a zone. No drawing, and it gets better as more hotels are placed.
   - **(b)** Each zone gets an outline drawn on the map once. This is exact, but someone has to draw 63 zones.
   - *Recommended:* **(a)** now, with **(b)** later only if suggestions go wrong.
4. **The search that helps place a pin.**
   - **(a)** OpenStreetMap search through a service whose terms allow keeping the result;
   - **(b)** Google Places search. It's best for hotel names, but under Google's terms we may keep only Google's Place ID, so the confirmed pin has to be a person's own;
   - **(c)** no search, pin only.
   - *Recommended:* **(a)**, with a **paste a Google Maps link** box as a fallback. I'll check the terms of the chosen service before building.
5. **Road times.**
   - **(a)** Fill the table from a routing service once, then the operator edits;
   - **(b)** the operator types them all.
   - *Recommended:* **(a)**. The number of city pairs is small (a few hundred calls at most), so it fits any free allowance.
6. **Order.** *Recommended:* **A → B → C → D**, each its own PR, with live writes and migrations on your OK as before. A is about a day. B and C together are a few days, plus the time to place hotels and sites. D is a day or two.
