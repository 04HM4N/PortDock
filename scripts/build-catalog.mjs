// Builds src/data/catalog.json from the two upstream sources:
//   data/source-catalog.md   -- README of Carter54git/Ultimate-Catalog-Of-Web-Game-Ports
//   data/source-wasmrip.json -- https://wasm.rip/games.json
// Re-run with: node scripts/build-catalog.mjs

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const catPath = resolve(root, "data/source-catalog.md");
const wasmPath = resolve(root, "data/source-wasmrip.json");
const outPath = resolve(root, "src/data/catalog.json");

if (!existsSync(catPath) || !existsSync(wasmPath)) {
  console.error("Missing source data in ./data");
  process.exit(1);
}

const md = readFileSync(catPath, "utf8").replace(/\r\n/g, "\n");
const wasm = JSON.parse(readFileSync(wasmPath, "utf8"));

// "Latest additions" section -> isNew flag; badge date -> updated
const latestSection = md.match(/## Latest additions\n([\s\S]*?)\n## /);
const freshNames = new Set(
  [...(latestSection?.[1] ?? "").matchAll(/^-\s+\*\*(.+?)\*\*/gm)].map((m) =>
    m[1].replace(/\s*\(.*$/, "").trim().toLowerCase(),
  ),
);
const updatedMatch = md.match(/updated-(\d{4})--(\d{2})--(\d{2})/);
const updated = updatedMatch ? `${updatedMatch[1]}-${updatedMatch[2]}-${updatedMatch[3]}` : null;
console.log(`latest additions: ${freshNames.size}, catalog updated: ${updated}`);

/** Split a markdown table row on unescaped pipes. */
function cells(line) {
  const out = [];
  let cur = "";
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\\" && line[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (ch === "|") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.slice(1, -1).map((c) => c.trim());
}

/** First markdown link inside a cell -> { url, label }. */
function link(cell) {
  if (!cell) return null;
  const m = cell.match(/\[([^\]]*)\]\(([^)\s]+)\)/);
  if (!m) return null;
  return { label: m[1].replace(/[▶📦]\s*/g, "").trim(), url: m[2] };
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const slugBase = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "game";

/** @type {Map<string, any>} */
const games = new Map();
const seenSlug = new Map();

function addGame(g) {
  let slug = slugBase(g.name);
  const n = (seenSlug.get(slug) ?? 0) + 1;
  seenSlug.set(slug, n);
  if (n > 1) slug = `${slug}-${n}`;
  const entry = {
    id: slug,
    name: g.name,
    play: g.play || null,
    source: g.source || null,
    image: g.image || null,
    porter: g.porter || null,
    featured: !!g.featured,
    needsFiles: !!g.needsFiles,
    letter: /^[a-z]/i.test(g.name) ? g.name[0].toUpperCase() : "#",
    platform: g.play ? hostOf(g.play) : g.source ? hostOf(g.source) : "",
    origin: g.origin || "catalog",
  };
  games.set(slug, entry);
  return entry;
}

// ---------------------------------------------------------------- catalog md
let currentLetter = "#";
let rows = 0;
for (const rawLine of md.split("\n")) {
  const line = rawLine.trim();

  const heading = line.match(/^##\s+(.+?)\s*(?:<sub>.*<\/sub>)?\s*$/);
  if (heading) {
    const h = heading[1].trim();
    if (/^[#A-Za-z]$/.test(h)) currentLetter = h.toUpperCase();
    continue;
  }

  if (!line.startsWith("|")) continue;
  if (/^\|[\s:|-]+\|$/.test(line)) continue; // separator row
  const c = cells(line);
  if (c.length < 2) continue;
  if (/^game$/i.test(c[0])) continue; // header row

  let name = c[0].replace(/^⭐\s*/, "").trim();
  if (!name) continue;

  const play = link(c[1]);
  const source = link(c[2] ?? "");
  if (!play && !source) continue;

  // "Grand Theft Auto III (wasm.rip)" -> tidy display name keeps the variant,
  // but we drop a trailing "(wasm.rip)" style host tag used for disambiguation.
  let display = name.replace(/\s*\((?:wasm\.rip|wasmarcade(?:\.app|\.com)|gn-math[^)]*|rgc\.zone)\)\s*$/i, "").trim();
  if (!display) display = name;

  // Rows sometimes carry a free-text note after the source link.
  const noteText = c.slice(3).join(" ").toLowerCase() + " " + name.toLowerCase();
  const needsFiles = /requires (?:the )?(?:gog )?game files|requires original game|needs your own game files/.test(noteText);

  const g = addGame({
    name: display,
    play: play?.url,
    source: source?.url,
    needsFiles,
    origin: "catalog",
  });
  // keep the catalog's own letter section for sorting stability
  g.letter = currentLetter === "#" ? "#" : g.letter;
  rows++;
}

// ---------------------------------------------------------------- wasm.rip
const wasmOrigin = "https://wasm.rip/";
for (const w of wasm) {
  const play = /^https?:\/\//.test(w.gameUrl) ? w.gameUrl : wasmOrigin + w.gameUrl.replace(/^\/+/, "");
  const image = w.imageUrl ? (/^https?:\/\//.test(w.imageUrl) ? w.imageUrl : wasmOrigin + w.imageUrl.replace(/^\/+/, "")) : null;
  const porter = w.porter && !/click for more info/i.test(w.porter) ? w.porter : null;

  // Merge into an existing catalog entry with the same title, else add new.
  const key = slugBase(w.name);
  let target = [...games.values()].find(
    (g) => g.name.toLowerCase() === w.name.toLowerCase() && !g.image,
  );
  if (target) {
    target.play = play;
    target.image = image;
    target.porter = porter || target.porter;
    target.featured = !!w.featured;
    target.origin = "wasmrip";
    target.platform = hostOf(play);
  } else {
    target = addGame({
      name: w.name,
      play,
      image,
      porter,
      featured: w.featured,
      origin: "wasmrip",
    });
  }
  void key;
}

// Titles in "Latest additions" sometimes carry a note in brackets while the table
// row carries a variant tag — compare both the full and the bracketed-off title.
const baseName = (s) => s.replace(/\s*\(.*$/, "").trim().toLowerCase();
for (const g of games.values()) {
  const full = g.name.toLowerCase();
  g.isNew = freshNames.has(full) || freshNames.has(baseName(g.name));
}

const list = [...games.values()].sort((a, b) => {
  const fa = a.featured ? 0 : 1;
  const fb = b.featured ? 0 : 1;
  if (fa !== fb) return fa - fb;
  return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
});

const playable = list.filter((g) => g.play).length;
const withSource = list.filter((g) => g.source).length;
const images = list.filter((g) => g.image).length;

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(
  outPath,
  JSON.stringify(
    {
      generated: new Date().toISOString().slice(0, 10),
      updated,
      stats: { total: list.length, playable, withSource, images, fresh: list.filter((g) => g.isNew).length },
      games: list,
    },
    null,
    0,
  ) + "\n",
);

console.log(
  `catalog: ${rows} table rows -> ${list.length} games (${playable} playable, ${withSource} with source, ${images} with art)`,
);
