# PortDeck

Web-Port-Bibliothek für iPad, iPhone und Desktop: über 1100 Web-Ports von Spielen an einem
Ort — suchen, filtern, favorisieren und direkt im Browser spielen. Auf dem Homescreen abgelegt
startet PortDeck im Vollbild und verhält sich wie eine installierte App.

Dieses Repository ist zum **Selbstbauen und Selbsthosten** gedacht: Es enthält den kompletten
Quellcode, die Katalog-Rohdaten und die Build-Skripte. Es ist **kein** Demo-Link und keine
fertige Instanz dabei — du baust die Dateien selbst und stellst sie auf deinem eigenen
Webspace bereit.

➡️ **Schritt für Schritt: [TUTORIAL.md](TUTORIAL.md)** — lokal starten, bauen, hosten,
installieren, Katalog aktualisieren, Fehlersuche.

## Was drin ist

Ein Katalog aus **1133 Einträgen** (Stand 07.12.2026): 661 direkt spielbar, 786 mit
Quellcode, 48 mit Vorschaubild.

- **Sofortsuche** über Titel, Porter und Host — Treffer werden nach Relevanz sortiert
- **Filter** als Chips: Alle · Spielbar · Mit Quellcode · Neu · wasm.rip · ★ Favoriten · Verlauf
- **A–Z-Leiste**, in der nur Buchstaben aktiv sind, zu denen es auch Treffer gibt
- **Sortierung**: Empfohlen · A → Z · Z → A · Neu zuerst
- **Vollbild-Player** mit eingebettetem Port, Neu laden, Favoriten-Stern und „Neuer Tab“
- **Favoriten & Verlauf** lokal im Browser (localStorage), überleben also einen Neustart
- **Endlos-Scrollen** in 60er-Seiten, damit auch 1133 Karten flüssig bleiben
- **Hash-Routing** (`#/play/<id>`) inklusive Zurück-Geste und Deep-Links
- **Tastatur**: `/` springt in das Suchfeld, `Esc` schließt den Player
- **PWA**: Manifest, PNG-Icons (auch maskable), Service Worker für die App-Hülle,
  Apple-Meta-Tags, `viewport-fit=cover`
- **iPad-first UI**: Safe-Area-Insets, 16-px-Eingabefelder gegen den iOS-Zoom,
  `overscroll-behavior`, dunkles Theme

Einträge ohne spielbaren Build bleiben im Katalog. Der Player zeigt dann „Nur Quellcode,
kein fertiger Build“ und verlinkt das Repository des Ports.

## Technik

| Teil | Wahl |
| --- | --- |
| Frontend | React 19 + TypeScript |
| Build | Vite 8 (`tsc --noEmit && vite build`) |
| Daten | statisches JSON, zur Build-Zeit eingebunden |
| Backend | keins — keine Datenbank, kein Login, keine Analytics |
| Hosting | jeder statische Webspace mit HTTPS |

Die App hostet keine Spiele. Sie sammelt Links auf Ports, die auf den Servern ihrer
jeweiligen Projekte laufen, und bettet sie in einem `iframe` ein.

## Schnellstart

Voraussetzung: Node.js 20 oder neuer.

```bash
npm install      # Abhängigkeiten (package-lock.json bleibt unverändert)
npm run dev      # Dev-Server auf http://localhost:3001
npm run build    # Typprüfung + Produktions-Build nach dist/
npm run preview  # gebautes dist/ lokal ansehen
```

Weitere Skripte:

```bash
npm run catalog  # Katalog aus data/ neu erzeugen -> src/data/catalog.json
npm run icons    # PWA-Icons neu zeichnen -> public/icons/
```

## Projektstruktur

```
├── data/
│   ├── source-catalog.md      # Katalog-README (Rohdaten, 1119 Tabellenzeilen)
│   └── source-wasmrip.json    # games.json der zweiten Quelle (Rohdaten)
├── deploy/
│   └── worker.js              # optionaler Static-Asset-Worker (siehe TUTORIAL.md)
├── public/
│   ├── icons/                 # 180/192/512/maskable PNG + SVG
│   ├── manifest.webmanifest
│   └── sw.js                  # Service Worker (App-Hülle offline)
├── scripts/
│   ├── build-catalog.mjs      # Parser: Rohdaten -> src/data/catalog.json
│   └── make-icons.mjs         # PNG-Icons ohne Bild-Abhängigkeiten
├── src/
│   ├── App.tsx                # Suche, Filter, Sortierung, Routing, Sheets
│   ├── components/
│   │   ├── GameCard.tsx       # Karte mit Cover/Farbkachel und Badges
│   │   └── Player.tsx         # Vollbild-Player mit Fallbacks
│   ├── data/catalog.json      # generiert — nicht von Hand bearbeiten
│   ├── lib/
│   │   ├── types.ts
│   │   └── utils.ts           # normalize, useLocal, hostLabel, hueFor
│   ├── main.tsx
│   └── styles.css
├── index.html
├── sites.json                 # optionales Deploy-Manifest (siehe TUTORIAL.md)
├── tsconfig.json
└── vite.config.ts
```

## Katalog

`src/data/catalog.json` wird aus zwei Rohdateien erzeugt:

1. `data/source-catalog.md` — die Katalog-Tabelle mit den Spalten Spiel, Play, Source
2. `data/source-wasmrip.json` — dieselbe Sammlung als JSON, inklusive Vorschaubildern und Porter

`npm run catalog` parst beide, führt sie über den Titel zusammen (Duplikate werden nicht
doppelt angelegt), vergibt gesluggte IDs und schreibt Statistik, Katalogstand und das
„Neu“-Flag. Ein Eintrag gilt als neu, wenn sein Titel im Abschnitt „Latest additions“ der
Rohdatei steht.

Zum Aktualisieren: neue Rohdateien nach `data/` legen, `npm run catalog`, `npm run build`.
Details im Tutorial.

## Grenzen

- **Fremde Server:** Manche Ports verbieten das Einbetten (`X-Frame-Options`, CSP). Der Player
  bietet dann „Neuer Tab“ und blendet nach 11 Sekunden einen Hinweis ein.
- **Tote Links:** Der Katalog ist eine Momentaufnahme. Ändert ein Projekt seine URL oder
  verschwindet ganz (das passiert), bleibt der Link im Katalog stehen, bis die Rohdaten
  aktualisiert werden.
- **Quellcode-Einträge:** Rund 470 Einträge haben keinen fertigen Build — dort führt der Weg
  über das Repository.
- **Spieldateien:** Einige Ports brauchen die Original-Spieldateien; die Karte ist dann mit
  „Dateien nötig“ markiert.

## Rechte an Inhalten

Der Anwendungscode in diesem Repository gehört dir, sobald du ihn kopierst — es liegt keine
Lizenzdatei bei, also gilt ohne eigene `LICENSE` das übliche Urheberrecht: nutzbar, aber ohne
automatische Weitergaberechte. Wenn du das Repo öffentlich teilst, lege eine Lizenz bei.

Titel, Vorschaubilder, Port-Namen und Spieldaten gehören den jeweiligen Projekten und
Portern. Die Katalogdaten stammen aus dem „Ultimate Catalog of Web Game Ports“ und von
wasm.rip; prüfe deren Bedingungen, bevor du PortDeck kommerziell einsetzt.

PortDeck speichert nichts auf einem Server: Favoriten und Verlauf liegen ausschließlich im
Browser des Geräts.
