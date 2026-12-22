# UNDERGROUND ONE — Utility Excavation Coordination Platform

**One Road. One Excavation. Multiple Utilities.**

A spatial-temporal decision-support prototype for SIH 2026: detects when independent
Water/Electricity/Gas/Sewerage/Telecom excavation requests overlap in space and time on
the same road, scores the conflict, estimates cost/disruption savings from coordinating
the work, and drives a coordination workflow end to end — now **city-aware across 15
major cities of Rajasthan**.

> Demonstration prototype only. Its road inventory, project records, utility presence/depths, historical entries, risk scores and cost estimates are generated examples — not live government, municipal, GIS or survey data. Never use the generated utility values to authorize excavation.

## City selection

Use the **city selector** in the top-right of the header (search or scroll the list) to
switch between Jaipur, Jodhpur, Udaipur, Kota, Ajmer, Bikaner, Alwar, Bharatpur, Bhilwara,
Sikar, Sri Ganganagar, Pali, Tonk, Kishangarh, and Hanumangarh. Every page — dashboard,
map, requests, conflicts, projects, history, underground view, simulator, analytics,
emergency mode, search, and notifications — reloads with that city's own dataset. The
selection persists in `localStorage` across refreshes and page navigation, and always
starts on **Jaipur** by default (the strongest, most detailed demo city).

Each city has its own procedurally generated road/utility/project network plus a
hand-crafted "hero" conflict scenario:

- **Jaipur** — Road 42 (Water + Electricity + Gas + Telecom, 4-way conflict), Road 17
  (recently resurfaced + new request), Road 31 (high traffic, multiple utilities)
- **Jodhpur** — multi-utility corridor overlap on Umaid Bhawan Corridor
- **Udaipur** — high-impact lakefront excavation
- **Kota** — road resurfaced 18 days ago with a new excavation request already filed
- **Ajmer** — repeated excavation corridor (5 excavations in 20 months)
- **Bikaner** — new excavation proposed directly above 4 existing utility lines
- All other cities — seeded, still-interesting multi-department conflicts (not copy-pasted)

## Run locally

```bash
npm ci
npm run dev
```

Open the printed localhost URL (usually http://localhost:5173).

## Build for production

```bash
npm run build
npm run preview
```

## Suggested live demo flow (~4 min, on the default Jaipur city)

1. **Dashboard** — note critical conflicts / coordination opportunities / ₹ savings KPIs.
2. Use the search bar or the Infrastructure Map's demo road inventory to open **Road 42 (Ashoka Marg)** → inspect its generated utility inventory and excavation history. The road record is not pinned to an actual OSM road.
3. Go to **Excavation Requests**, submit a new Water request on Road 42 (the dates are dynamically pre-filled to overlap the demo Electricity/Gas/Telecom windows) → click **Analyze Request**.
4. Review the **Conflict Score**, detected overlapping projects, and cost comparison
   (independent vs coordinated) → click **Create Coordination Plan**.
5. Land in **Conflict Center** → **Accept Coordination** (or try **Suggest New Date** to
   reschedule and watch the conflict re-score, or **Reject Recommendation** with a reason).
6. Open **What-If Simulator** on Road 42 to show the savings/disruption/excavations-avoided summary.
7. Switch the **city selector** to Jodhpur or Ajmer to show the whole platform — map, KPIs,
   roads, conflicts, history — reload with that city's own data.
8. Try **Emergency Mode** and the floating **Infrastructure Assistant** (bottom-right) for
   deterministic Q&A scoped to whichever city is currently selected (no API key required).

## Data and map limitations

- The map uses live OpenStreetMap raster tiles for the street basemap and queries Overpass for named road geometries within an approximately 9 km × 9 km bounding box around the selected city centre. The fetched road lines are real OSM features and include a link to the corresponding OSM way. Pan/zoom uses the live map tiles; the Overpass vector overlay is limited to the queried city-centre area.
- Clicking **Choose route points** on the Infrastructure Map lets you select a start and destination; OSRM returns a road-following driving route, route distance and estimated duration. This is road routing, not underground utility tracing.
- The generated demo road names, paths, chainage offsets, traffic values and utility records remain separate from the OSM road network. They are not silently matched to real OSM roads or shown as geographic excavation/project overlays.
- OSM coverage varies by locality and is community-maintained. A mapped road line is not a survey-grade boundary or a guarantee that every local street is mapped. Keep the visible `© OpenStreetMap contributors` attribution. Standard OSM tile servers are best-effort and have usage requirements; do not bulk-download or prefetch tiles.
- Utility overlays and project markers appear only when a future integration supplies `surveyed` geometry. No real underground utility alignment or depth dataset is included.
- The underground cross-section is schematic. Emergency mode and the rule-based assistant are simulations; they do not contact departments, utilities or emergency services.
- Conflict groups require pairwise overlap in both project road-chainage intervals and date ranges. The bundled offsets, traffic values, utility conditions and project urgency are still generated examples; risk scores are heuristic outputs, not engineering assessments.
- Cost and disruption figures are model outputs based on illustrative constants and common-segment overlap; they are not contractor quotations or validated municipal rates.
- Excavation-request attachments are not uploaded or stored by this prototype.
- Browser persistence is per device/browser. A real municipal deployment needs authenticated APIs, a server database, audit logs, authorization and verified GIS workflows.
- A light/dark toggle is available in the top bar and remembers the selection in this browser.

## Live map services

- **OpenStreetMap tiles**: `https://tile.openstreetmap.org/{z}/{x}/{y}.png` provides the live rendered street basemap and visible attribution.
- **Overpass API**: fetches named OSM highway ways and their coordinates for the selected city-centre bounding box. Results are cached in the browser session to avoid unnecessary repeat queries. Default endpoint: `https://overpass.private.coffee/api/interpreter`. That provider describes its API as best-effort/as-is and says not to use it for critical infrastructure; keep this integration in demo/research use and use a separately operated, validated service for any operational deployment.
- **OSRM**: calculates driving routes using the public demo endpoint by default. The public OSRM demo is restricted to reasonable non-commercial use, no more than one request per second, and has no uptime/latency guarantee. Use a hosted or self-managed routing service for production.

Configure optional endpoints in `.env.local` (see `.env.example`): `VITE_OSM_TILE_URL`, `VITE_OVERPASS_URL`, and `VITE_OSRM_URL`.

React + TypeScript + Vite + Tailwind CSS v4 + React Leaflet + OpenStreetMap/Overpass/OSRM + Recharts + Lucide icons. Demo data is generated locally. OpenStreetMap tiles require internet access. User-created projects, plans, notifications and the theme preference persist in this browser's local storage only; this is not multi-user/server persistence.

## Project structure

- `src/data/cities.ts` — Rajasthan city metadata (id, name, lat/lng, zoom)
- `src/data/citySeed.ts` — deterministic per-city data generator (hero scenarios + procedural base network), memoized per city
- `src/data/types.ts` — shared types; every entity carries a `cityId`
- `src/data/roads.ts` / `utilities.ts` / `projects.ts` / `history.ts` — thin city-scoped accessors over `citySeed.ts` (`getRoad(id)` auto-detects the owning city from the ID)
- `src/lib/engine.ts` — pairwise segment-and-time conflict detection, risk scoring and illustrative cost/disruption estimation; groups require a common segment and common date window
- `src/lib/openStreetMap.ts` / `src/hooks/useOsmRoads.ts` — cached Overpass road geometry fetch for the selected city
- `src/lib/osrm.ts` — OSRM driving route requests and response validation
- `src/lib/storage.ts` — defensive browser-local persistence for project, plan, notification and theme state
- `src/lib/assistant.ts` — deterministic local Q&A, scoped to the selected city
- `src/store/AppStore.tsx` — global state: selected city, per-city projects/plans/notifications and light/dark theme (persisted to browser `localStorage`)
- `src/pages/` — one file per sidebar section, all city-aware
- `src/components/` — Sidebar, Topbar, CitySelector, InfraMap (recenters per city), shared UI primitives, Assistant panel

## Functional audit notes

Every button, filter, toggle, and form submission was traced to a real state change: map
layer toggles, road-detail actions, request analysis, conflict accept/reject/reschedule,
coordination plan creation, notification navigation, and search all mutate or read from
the live app state. The one previously non-functional control found in this pass —
**"Suggest New Date"** in the Conflict Center — now opens an inline date picker that
reschedules the underlying projects and re-runs the conflict engine live.

Jenkins CI/CD automatic trigger test.
Testing Jenkins automatic trigger
