# Repair Ledger

A local-first renovation planner for room-by-room work. Track tasks, store measurements and photos, and distinguish purchases from what is already on hand.

## Run

Serve this directory over HTTP (no build step or dependencies):

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. The optional **Load sample project** button under Export & Restore illustrates the workflow; new installations are empty.

## Use

- Add a task and assign it to a room. To enforce order, choose a prerequisite; to enforce a measurement, give it a name and a unit. Record the value in **Edit task** before marking the task done.
- Keep a purchase list by room and mark goods as **To buy**, **Ordered**, or **On hand**.
- Attach JPEG, PNG, GIF or WebP reference photos (up to 2 MB per photo, 20 photos maximum, with a combined project limit).
- Download a JSON backup (including photos) and restore it from another browser or device. Export the purchasing list as CSV for spreadsheets.

## Where the data lives

Repair Ledger stores one project in browser IndexedDB, scoped to the website and browser profile. It does not transmit project data or use accounts, analytics or a remote database. Clearing site data, private browsing and browser eviction can remove the project; download regular backups. A restore replaces the current project after confirmation. The app does not cache itself for offline reloads; use a local server for offline hosting.

## Test

```sh
node --test model.test.cjs
```

Licensed under MIT.
