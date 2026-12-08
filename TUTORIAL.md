# Tutorial: PortDeck selbst bauen und hosten

Diese Anleitung führt von null bis zur installierten App auf dem iPad. Es werden keine
externen Dienste benötigt außer einem Platz für statische Dateien.

- [0. Was du brauchst](#0-was-du-brauchst)
- [1. Projekt holen](#1-projekt-holen)
- [2. Lokal starten](#2-lokal-starten)
- [3. Bauen](#3-bauen)
- [4. Hosten](#4-hosten)
- [5. Auf dem Homescreen installieren](#5-auf-dem-homescreen-installieren)
- [6. Katalog aktualisieren](#6-katalog-aktualisieren)
- [7. Icons neu erzeugen](#7-icons-neu-erzeugen)
- [8. Anpassen](#8-anpassen)
- [9. Fehlersuche](#9-fehlersuche)

## 0. Was du brauchst

- **Node.js 20 oder neuer** (`node -v` prüfen). Empfohlen: die aktuelle LTS-Version.
- Einen Rechner zum Bauen (Windows, macOS oder Linux).
- Für das Hosting: einen **HTTPS-fähigen** Platz für statische Dateien. Ohne HTTPS installiert
  iOS die App nicht als PWA und der Service Worker startet nicht.
- Optional: ein GitHub-Konto, wenn du über GitHub Pages hosten willst.

## 1. Projekt holen

```bash
git clone <DEIN-REPO> portdeck
cd portdeck
```

Ohne Git: das Repository als ZIP herunterladen und entpacken, dann in den Ordner wechseln.

`node_modules/` und `dist/` sind nicht im Repository — beide entstehen bei den nächsten
Schritten.

## 2. Lokal starten

```bash
npm install
npm run dev
```

Der Dev-Server läuft auf **http://localhost:3001** (Port ist in `vite.config.ts` fest
eingestellt, `strictPort`). Diese Adresse im Browser öffnen.

Hinweise:

- Der Service Worker ist im Dev-Modus absichtlich **aus** (er würde Hot Reload stören).
- Ist Port 3001 belegt, ändere `server.port` in `vite.config.ts` oder starte mit
  `npm run dev -- --port 3002`. Mit `strictPort` bricht der Start sonst bewusst ab, statt
  still auf einen anderen Port auszuweichen.

## 3. Bauen

```bash
npm run build
```

Das Skript macht zwei Dinge: `tsc --noEmit` (Typprüfung, kein Output) und `vite build`.
Ergebnis liegt in **`dist/`**:

```
dist/
├── index.html
├── assets/index-<hash>.js      # die App inkl. Katalog
├── assets/index-<hash>.css
├── icons/icon-180.png  icon-192.png  icon-512.png  icon-maskable-512.png  icon.svg
├── manifest.webmanifest
└── sw.js
```

Zum Ansehen vor dem Hochladen:

```bash
npm run preview
```

Wichtig: `dist/` ist genau der Ordner, der auf den Server kommt — nichts anderes.

## 4. Hosten

PortDeck ist eine reine Single-Page-App mit **Hash-Routing** (`#/play/undertale`). Deshalb
braucht der Server **keine** Rewrite-Regeln: alles nach dem `#` bleibt im Browser.

### 4.1 Variante A: Domain-Wurzel (am einfachsten)

Bei Netlify, Vercel, Cloudflare Pages oder einem eigenen Server mit eigener (Sub-)Domain
liegt die App unter `/`. Einstellungen für die genannten Anbieter:

| Einstellung | Wert |
| --- | --- |
| Build command | `npm run build` |
| Output / Publish directory | `dist` |
| Node-Version | 20 oder neuer |
| Environment | keine nötig |

Alternativ ohne Git-Anbindung: `dist/` per Drag-and-drop bzw. FTP/SFTP hochladen. Hochgeladen
wird der **Inhalt** von `dist/`, nicht der Ordner selbst.

### 4.2 Variante B: Unterordner / GitHub Pages

Wird die App nicht unter `/`, sondern unter `/portdeck/` ausgeliefert, muss der Basispfad beim
Bauen gesetzt werden:

```bash
BASE_PATH=/portdeck/ npm run build     # macOS / Linux
```

```powershell
$env:BASE_PATH="/portdeck/"; npm run build   # Windows PowerShell
```

`BASE_PATH` muss mit `/` beginnen und enden. Der Wert landet in `vite.config.ts` (`base`) und
damit in allen Asset-Pfaden; Manifest und Service Worker ermitteln ihren Pfad selbst.

Ablauf für **GitHub Pages**:

```bash
# 1. Bauen (Repo-Name als Unterordner)
BASE_PATH=/portdeck/ npm run build

# 2. dist/ auf den gh-pages-Branch bringen
cd dist
git init
git checkout -b gh-pages
git add -A
git commit -m "deploy"
git push -f <DEIN-REPO> gh-pages
```

Danach im Repository unter **Settings → Pages** als Quelle den Branch `gh-pages` und den
Ordner `/ (root)` wählen. Nach ein bis zwei Minuten ist die Seite erreichbar.

Wenn du stattdessen eine eigene Domain oder ein User-Repo (`<name>.github.io`) nutzt, liegt
die App wieder unter `/` — dann ohne `BASE_PATH` bauen.

### 4.3 Variante C: Eigener Webserver

**nginx** — `dist/` nach `/var/www/portdeck` kopieren:

```nginx
server {
    listen 443 ssl;
    server_name portdeck.example.com;

    root /var/www/portdeck;
    index index.html;

    # Gehashte Assets dürfen lange gecacht werden, HTML nie.
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    location = /index.html {
        add_header Cache-Control "no-cache";
    }

    location = /sw.js {
        add_header Cache-Control "no-cache";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

**Caddy** (holt das TLS-Zertifikat automatisch):

```
portdeck.example.com {
    root * /var/www/portdeck
    try_files {path} /index.html
    file_server
}
```

Wichtig bei eigenem Server: `.webmanifest` muss als `application/manifest+json` ausgeliefert
werden (nginx macht das über `mime.types` automatisch) und `sw.js` als JavaScript.

### 4.4 Variante D: Cloudflare Workers (optional)

Im Repo liegen `sites.json` und `deploy/worker.js`. Der Worker liefert die Dateien aus `dist/`
aus und fällt bei unbekannten Pfaden auf `index.html` zurück — praktisch, wenn du die App
später um echte Routen ohne `#` erweitern willst. Nötig ist das für den Betrieb nicht.

## 5. Auf dem Homescreen installieren

Voraussetzung: die Seite läuft über **HTTPS**.

**iPad / iPhone (Safari):**

1. Seite öffnen.
2. Teilen-Symbol antippen (Kasten mit Pfeil nach oben).
3. **Zum Home-Bildschirm** wählen.
4. **Hinzufügen**.

Danach startet PortDeck aus dem Icon im Vollbild, ohne Adressleiste, mit eigenem Icon und
Namen — wie eine native App. Favoriten und Verlauf bleiben gespeichert, weil sie im
 localStorage des Geräts liegen.

**Android (Chrome):** Menü → *App installieren* bzw. *Zum Startbildschirm hinzufügen*.

**Desktop (Chrome/Edge):** Installationssymbol rechts in der Adressleiste.

Ein Hinweisbanner für die Installation zeigt die App auf iOS-Geräten automatisch, solange sie
nicht installiert ist.

## 6. Katalog aktualisieren

Der Katalog ist eine Momentaufnahme in `data/`:

| Datei | Inhalt |
| --- | --- |
| `data/source-catalog.md` | Markdown-Tabelle mit `\| Game \| Play \| Source \|` |
| `data/source-wasmrip.json` | JSON-Liste mit `name`, `gameUrl`, `imageUrl`, `porter`, `featured` |

Neue Fassungen der Rohdaten einfach über die alten Dateien kopieren und dann:

```bash
npm run catalog   # parst beide Quellen -> src/data/catalog.json
npm run build
```

Das Skript gibt am Ende eine Zeile wie `catalog: 1119 table rows -> 1133 games (661 playable,
786 with source, 48 with art)` aus. Prüfe die Zahlen — bricht der Parser, weil sich das
Tabellenformat geändert hat, sind sie deutlich zu klein. Dann `scripts/build-catalog.mjs`
anpassen (die Tabellenzeilen werden auf nicht-escapte `|` gesplittet, Links als
`[Text](URL)` gelesen).

Was der Parser zusätzlich erkennt:

- **`isNew`** — Titel im Abschnitt `## Latest additions` der Markdown-Datei
- **`needsFiles`** — Hinweise wie „requires game files“ in der Zeile
- **`updated`** — das Datum aus dem Badge `updated-YYYY--MM--DD`
- **Duplikate** — gleicher Titel in beiden Quellen wird zu einem Eintrag zusammengeführt;
  die JSON-Fassung liefert dabei Bild und Porter nach

Einträge, die du gar nicht willst, entfernst du in den Rohdaten — nicht in
`src/data/catalog.json`, die Datei wird bei jedem Lauf überschrieben.

## 7. Icons neu erzeugen

```bash
npm run icons
```

`scripts/make-icons.mjs` zeichnet die Icons selbst (Kartenstapel mit Play-Chip) und schreibt
`public/icons/icon-180.png`, `icon-192.png`, `icon-512.png` und `icon-maskable-512.png`. Der
PNG-Encoder ist selbst geschrieben (zlib + CRC32), es gibt also keine Bild-Abhängigkeit.
Farben und Form stehen oben in der Datei.

Eigenes Icon? Ersetze die PNGs in `public/icons/` durch deine eigenen (180, 192, 512,
maskable 512 px) und passe die `icons`-Liste in `public/manifest.webmanifest` an, falls die
Dateinamen abweichen. Ein maskables Icon braucht Rand: Motiv nur in den inneren ~80 %.

## 8. Anpassen

| Was | Wo |
| --- | --- |
| App-Name, Titel, Beschreibung | `index.html` (`<title>`, `apple-mobile-web-app-title`), `public/manifest.webmanifest` |
| Farben, Abstände, Layout | `src/styles.css` (CSS-Variablen oben) |
| Theme-Farbe der Statusleiste | `index.html` und `public/manifest.webmanifest` (`theme_color`) |
| Startseite in der App | `src/App.tsx` (Filter, Sortierung, Seitengröße `PAGE`) |
| Badges und Karten | `src/components/GameCard.tsx` |
| Player-Verhalten | `src/components/Player.tsx` (Timeout für den Hinweis, `allow`-Attribute) |
| Service-Worker-Version | `public/sw.js` (`VERSION` erhöhen, damit alte Caches verfallen) |

Nach Änderungen an `public/sw.js` oder am Manifest: `npm run build` und neu deployen. Auf dem
iPad die App einmal komplett schließen und neu öffnen, damit der neue Service Worker greift.

## 9. Fehlersuche

**`npm run dev` bricht ab: Port 3001 belegt.**
Anderen Port setzen (`npm run dev -- --port 3002`) oder `server.port` in `vite.config.ts`
ändern.

**Nach dem Deployment: weißer Bildschirm, Konsole meldet 404 auf `/assets/...`.**
Die App liegt in einem Unterordner, wurde aber ohne `BASE_PATH` gebaut. Mit
`BASE_PATH=/unterordner/ npm run build` neu bauen und erneut hochladen.

**Spiel bleibt im Player schwarz.**
Der Port verbietet das Einbetten (`X-Frame-Options`/CSP) oder lädt sehr lange. „Neuer Tab“
öffnen — dort läuft er in der Regel. Nach 11 Sekunden blendet der Player das Ladeoverlay aus,
damit es nie ein funktionierendes Spiel verdeckt.

**„Nur Quellcode, kein fertiger Build“.**
Für den Eintrag ist im Katalog kein Play-Link hinterlegt. Der Button führt zum Repository.

**Karte zeigt „Dateien nötig“.**
Der Port braucht die Original-Spieldateien; das lässt sich nicht umgehen.

**Alte Version nach dem Deploy sichtbar.**
Der Service Worker liefert die App-Hülle aus dem Cache. `VERSION` in `public/sw.js` erhöhen,
neu bauen, deployen; auf dem Gerät die App schließen und neu starten.

**Installation auf dem iPad fehlt / kein eigenes Icon.**
Es muss HTTPS sein, und die Seite muss in **Safari** geöffnet werden — Chrome auf iOS bietet
„Zum Home-Bildschirm“ nur eingeschränkt an.

**Viele Einträge führen ins Leere.**
Der Katalog ist ein Snapshot; Projekte verschwinden. Rohdaten aktualisieren (Abschnitt 6)
oder die betroffenen Zeilen in `data/source-catalog.md` entfernen.
