# CityMETER Arts and Edutainment — working rules

Release 0.1.0 (2026-12-25), built at the owner’s request as one of the second round of new demos of the CityMETER demo family. Built from CityMETER · Tourist Destination 0.3.5 (`montri-th/touristdestination` @ `9c922c89e54681979b6de45f4b5d33152fb94df7`, the “places with a status” archetype) on citymeter-shell 0.7.7, following the family’s new-demo guide (STARTER 1.1.2). This file keeps the rules that bind this repository.

Release 0.1.2 (2026-12-25): twelve more listings pass the register’s count rule (88 → 100) after the register read the places’ own pages; every listing keeps the day it was last checked.

## Product

- One question (drafted for this release; to be confirmed by the owner): “ศิลปะและแหล่งเรียนรู้ที่แหล่งข้อมูลระบุอยู่ตรงไหน และรายการไหนผ่านกติกานับของทะเบียนแล้ว”.
- The unit is a **listing** (รายการ): one row of the research master, a source observation. Never call a listing open, verified, official or current, and never write that the country has a number of places.
- One register, read three ways (`?m=`): every listing (default), the listings that pass the register’s count rule (`listed`), the listings that wait for a check (`review`). The headline always gives both numbers: the listings of the register and how many pass the count rule.
- Every publishable listing is shown with its status and every recorded point is drawn, an unchecked one as “ตำแหน่งยังไม่ยืนยัน”: at the owner’s request (2026-12-24). Before that request the default view held only the listings that pass the count rule and only selected points were drawn; `point.raw.draw` in `scripts/dataset.json` still switches the unchecked positions off.
- The count rule is the research master’s own (its count view and its decisions). This repository reads the partition and never decides what counts.
- An area total adds a listing once: a possible duplicate, a part of another listing and a network’s entry — linked by id in the master — stay visible under the label “ไม่นับซ้ำในยอดพื้นที่” and out of every total, rank and map colour (`js/model.js#additiveRows`).
- Join by id only (row ids, venue ids, station ids, province codes). Never by a name, a distance or a near spelling; never remove a duplicate the master has not paired.
- Missing is never zero: a province or a district without a listing is “not covered yet” (hatch), and a listing without a point is in its province and in no district.
- Points: `own` (a reference point the register selected), `raw` (a directory’s position, not checked), `venue` (the reference point of the retail venue the listing stands in). None is an entrance. Building camera, building join and Street View only at `own`.
- Grounds (`data/grounds.json`, `js/grounds.js`): 122 listings carry the outline OpenStreetMap maps under their name (or another spelling of it), matched by name and position and read one by one: the one exception to “join by id only” and to the building camera at `own` only. An opened listing with an outline is its whole site: line, quiet ground in foundation tones, every drawn building whose interior point is inside, the camera on all of it. An outline never changes a count, a district, a status or a point (a pin outside it stays, and the panel says how far); its size is “ขนาดบริเวณตามแผนที่ OpenStreetMap”, never the area of a title deed; the file keeps its licence line, is read only when such a listing is opened, and no other OpenStreetMap data enters the repository.
- District membership is decided at build time from the point and the production outlines; the province is always the source’s (`DATA_METHOD.md` §3).

## Rights and publication hygiene

- Rows that carry material of the source with rights conditions (`scripts/dataset.json` `restricted`) are published in no form: not counted, not listed, not named, no link, no point. Only their number is published. Run `scripts/check-withheld.py` against the export before every release (`CITYMETER_ARTS_MASTER=<export.xlsx> npm test`).
- A listing carries minimal facts only: id, name as the source writes it, group and category, province, status and reasons, one https source link, its point and the kind of point. No telephone number, street address, e-mail address, personal name, operator, opening hours, description, picture, research note, institution profile or review text.
- No published text file carries a contact detail, in the text of a link either: a link whose own address holds a telephone number, an e-mail address, a LINE account page or a personal account handle is withheld, and the listing names the site with the reason (`siteOnly` in the data, `scripts/build-data.py#shown_link`).
- Never commit the research sheet or its export, a private document link or id, credentials, the full LDS library or the Location Intelligence profile. Never put prices, contracts, proposals or pipeline in this repository.
- Do not write the owner’s name or words: write “at the owner’s request” / “ตามที่เจ้าของขอ”. `tests/publication-hygiene.test.js` holds the list of words kept for internal work; keep that test.

## Design (LDS 0.9.7 and the family’s standing rules)

- LDS 0.9.7 `standalone-0.9.7-r1` (SHA-256 d3085cbc…96) governs style; the Location Intelligence profile is read and not applied to a measure (a count of listings is not a capacity). The full LDS library and the profile are never distributed here; `npm run check:lds -- --lds … --li …` binds the values.
- Colour scales always use the full 41 LDS samples; the same HEX on both themes; no opacity on a data colour; no star glyph; no decorative bracket or coloured left rail.
- “ตำแหน่งยังไม่ยืนยัน” is the open variant of the group’s own cue with the words. Status is words, never a colour of its own.
- No map label for an area at zero (at the owner’s request, 2026-12-25): a district or a province is labelled only with at least one listing under the filters in force, or when it is the selected area (`js/map-layers.js#labelledAreas`). Its hatch, the legend and the readings beside the map stay.
- Secondary items (credits, counters, badges, banners, floating buttons) never cover content.
- Bilingual TH/EN (`js/lang.js`, `js/lang-en.js`; names as the data gives them); run an English harvest (`window.__citymeterI18n.missing`) over every view before a release.
- One provenance line per panel view: dataset · source · date · boundary + “วิธีนับ”.

## Discovery and dataset group

- Every page carries `<meta name="robots" content="noindex, nofollow">`; no sitemap, no canonical to landometer.com (`tests/discovery-and-group.test.js`).
- The panel eyebrow `CITYMETER · LIVING` follows the dataset registry (`research.TH.arts_edutainment`, group Living). Change it only when the registry changes.
- The registry has no production dataset code for this dataset yet: links to production open the area without a dataset code (`js/breadcrumb.js`).

## Shared shell

- `js/shell/` and the files its manifest names as shared are citymeter-shell 0.7.7, the same bytes in every CityMETER demo. Never edit them in one repository (`tests/shell.test.js`, the same file everywhere).
- The area’s context over time (`js/trend-view.js`) reads CityMETER · Administrative Area’s population pack beside the page (`../administrativearea/data/trend/`): never production, never a copy here.

## Release

- A release bumps one cache tag `?v=YYYYMMDD-rN` on every entry in `index.html` and, through the import map, on every ES module, together with `package.json` version, `design-intent.json` and the handoff JSON `productVersion` (`tests/release.test.js`). A new module must be added to the import map.
- The date in a tag and in a document is read from the clock on the day of the release; the day the master was read is `meta.readOn`.
- Local renders are not proof of a live release: after publishing, run `npm run verify:live` and walk the live site (Thai and English, desktop and 393 px) before calling a release done.

## Waiting for the owner

- Confirm the product question above.
- Confirm that the 862 unchecked directory positions may stay on a public page: the master records their source as a research reference, not a publication licence (`DATA_METHOD.md` §8).
- Decide about the 1,595 withheld rows (`DATA_METHOD.md` §8).
- Since release 0.1.1 (citymeter-shell 0.7.8, 2026-12-25, at the owner's request) the dataset picker of every demo lists this one and the six others that joined with it — Land: Condominium, Shophouse for Rent, Shophouse for Sale; Location: Market and Food Court; Living: Arts and Edutainment, Park, Temple — and the shell carries `js/shell/venue-campus.js` (a mall's whole campus in 3D). A listing in a mall with a checked site shows every building of that site (`js/shell/venue-campus.js` `installSiteCampus`, `js/app.js` `campusPlaces`); without one the page shows the building the point stands in, as before.
- Since release 0.1.3 (citymeter-shell 0.8.0, 2026-12-25): `installPlaceBuildings` and `buildingWords` in `js/shell/venue-campus.js` (a pin and its 3D building), `js/shell/subareas.js` and `subareas.css` (province → district → subdistrict); this page does not use them yet.
- Since release 0.1.4 (citymeter-shell 0.8.1, 2026-12-25, at the owner's request) the dataset picker also lists Resident, in Living.
- Since release 0.1.5 (citymeter-shell 0.8.2, 2026-12-25, at the owner's request) the dataset picker also lists Road Accessibility, in Living.
- Since release 0.1.6 (citymeter-shell 0.9.0, 2026-12-25): the 3D scene has the look of its family (`js/look.js` → `js/shell/scene.js`): the opened place opaque and round-cornered among solid neighbours, a modelled height never above what a footprint of that size can have; the basemap's flat building footprints lie beneath the data colours, no longer above them; `js/shell/market.js` with `market.css` (reading the market) and `js/shell/freshness.js` (sources in their rounds) are in the shell, not used by this page yet.
- Since release 0.1.8 (citymeter-shell 0.10.0, 2026-12-25): Read an area by the people who come, not only by those who live there: visitors, rooms by price, the places around, and the hours of the week likely to be busy, with the opportunities, obstacles and risks; opening any of 122 listings of museums, galleries, zoos and gardens shows the whole site inside its OpenStreetMap outline, the buildings mapped in it and its size in rai and square metres; where the pin stands outside the outline, the page says how far; a flat first map uses the room beside the key, so the area is drawn larger; when a source is waiting for its next round the page says so under its sources, with the date its data reaches; when the main source of an answer is two rounds late, the page keeps the figures and stops giving the answer and the ranking.
- Since release 0.1.9 (2026-12-26): citymeter-shell 0.10.1: the dataset picker lists Non-bank, in Location. No data file changes.
- Since release 0.1.10 (2026-12-31): citymeter-shell 0.11.0. `js/find.js` is the register of names a reader may type; `js/shell/finder.js` lists them and opens what a name means, and it keeps the brand or the area that is on. While nothing is open a close view colours the building each point stands in (`lit-places.js`), and the grey buildings leave those out. An open place is tied to a building whether its position is confirmed or not (`tied`): an unconfirmed one no further than 25 m, and the panel still says that it is not confirmed. Short links, sharing, places kept in the reader's browser and the next step are the shell's (`links.js`, `share.js`, `keep.js`); the market section says its findings as cards and reads about how many people live round a point (`brief.js`, `residents.js`). A picture never waits for CityMETER's building tiles: `inTime` (`building-units.js`) gives what has come in 2.5 seconds, OpenStreetMap stands in for the rest, and the pass runs once more when they are there. No data file of this page changes.
- Since release 0.1.11 (2026-12-31): citymeter-shell 0.12.0. When the page is left, one line of numbers goes to the site itself (`js/shell/count.js`); `js/shell/tally.js` holds its whole vocabulary, and the site reads nothing outside it. Something new worth counting is a word in `ACTIONS` and a `tally()` where it happens: never a name, a text, an address or a code for a reader. Public files say in short what was asked for and never quote the owner (`tests/shell.test.js` looks).
- Since release 0.1.12 (2026-12-31): citymeter-shell 0.13.0. `js/shell/zones.js` says of a kind of place where it gathers, what stands round it more than round other businesses of its districts (`why`) and what customers told those who asked (`asked`); `js/shell/clusters.js` does the same for factories and new companies over subdistricts that touch. Both read the packs of CityMETER · Administrative Area and do nothing on a page that has neither. Say what stands there, never that it is the reason; a name that is not of the registry says it is a draft. Files that do not come are asked for once, and again only when another address opens.
- Since release 0.1.13 (2027-01-01): citymeter-shell 0.14.0. `js/shell/parts.js` reads a register that arrives in parts: the site sends the whole country once, with points to two decimals (about 1 km), and the exact point, the address and the sources of a place in parts by province; the repository keeps the whole file, and a page opened from it asks for nothing. This page reads its register so: code that needs an exact point, an address or a source waits for it (`waitFor`, `state.parts.need`), what keeps a point by itself is made again in `onParts`, and nothing counts, sorts or filters the country by a field that comes later. `js/shell/count.js` names the page of terms of use beside the line that says use is counted.
- Since release 0.1.7 (2026-12-25, at the owner's request) the page and the documents it opens have no link to GitHub: a source kept there is named in words, `safeURL` refuses its address, and `tests/no-github-link.test.js` keeps it so.
- Since release 0.1.2 (2026-12-25) a listing carries its own check day (`cols.checked` → `row.checkedOn`; the later of the master’s `checked_on` and `status_checked_on`). `provenance` shows the span of the rounds (`meta.checkedFrom` – `meta.checkedOn`) and, in a listing, its own day. The number that passes the count rule always comes from the master’s count view, never from the demo.
