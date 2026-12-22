# UNDERGROUND ONE — Utility Excavation Coordination Platform

**One Road. One Excavation. Multiple Utilities.**

A spatial-temporal decision-support prototype for SIH 2026: detects when independent
Water/Electricity/Gas/Sewerage/Telecom excavation requests overlap in space and time on
the same road, scores the conflict, estimates cost/disruption savings from coordinating
the work, and drives a coordination workflow end to end — now **city-aware across 15
major cities of Rajasthan**.

> Prototype using representative infrastructure data. Not live government data.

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
npm install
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
2. Click **Road 42 (Ashoka Marg)** from the map or search bar → see 4 utilities underground + history.
3. Go to **Excavation Requests**, submit a new Water request on Road 42 (dates pre-filled to match
   the existing Electricity/Gas/Telecom projects) → click **Analyze Request**.
4. Review the **Conflict Score**, detected overlapping projects, and cost comparison
   (independent vs coordinated) → click **Create Coordination Plan**.
5. Land in **Conflict Center** → **Accept Coordination** (or try **Suggest New Date** to
   reschedule and watch the conflict re-score, or **Reject Recommendation** with a reason).
6. Open **What-If Simulator** on Road 42 to show the savings/disruption/excavations-avoided summary.
7. Switch the **city selector** to Jodhpur or Ajmer to show the whole platform — map, KPIs,
   roads, conflicts, history — reload with that city's own data.
8. Try **Emergency Mode** and the floating **Infrastructure Assistant** (bottom-right) for
   deterministic Q&A scoped to whichever city is currently selected (no API key required).

## Stack

React + TypeScript + Vite + Tailwind CSS v4 + React Leaflet (OpenStreetMap/CARTO tiles) +
Recharts + Lucide icons. All data is local/seeded — no backend or paid APIs required.

## Project structure

- `src/data/cities.ts` — Rajasthan city metadata (id, name, lat/lng, zoom)
- `src/data/citySeed.ts` — deterministic per-city data generator (hero scenarios + procedural base network), memoized per city
- `src/data/types.ts` — shared types; every entity carries a `cityId`
- `src/data/roads.ts` / `utilities.ts` / `projects.ts` / `history.ts` — thin city-scoped accessors over `citySeed.ts` (`getRoad(id)` auto-detects the owning city from the ID)
- `src/lib/engine.ts` — conflict detection, risk scoring, cost/disruption estimation (takes an explicit project list — no global singleton)
- `src/lib/assistant.ts` — deterministic local Q&A, scoped to the selected city
- `src/store/AppStore.tsx` — global state: selected city (persisted to `localStorage`), per-city projects/plans/notifications, conflict detection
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
