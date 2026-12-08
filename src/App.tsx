import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import catalogData from "./data/catalog.json";
import type { Catalog, Game } from "./lib/types";
import { GameCard } from "./components/GameCard";
import { Player } from "./components/Player";
import { isIpad, isStandalone, normalize, useLocal } from "./lib/utils";

const catalog = catalogData as unknown as Catalog;
const GAMES = catalog.games;
const BY_ID = new Map(GAMES.map((game) => [game.id, game]));
const INDEX = new Map(
  GAMES.map((game) => [
    game.id,
    normalize(`${game.name} ${game.porter ?? ""} ${game.platform} ${game.origin}`),
  ]),
);
const PAGE = 60;
const LETTERS = "#ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

type FilterId = "all" | "playable" | "source" | "new" | "wasmrip" | "fav" | "recent";
type SortId = "rec" | "az" | "za" | "new";

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: "Alle" },
  { id: "playable", label: "Spielbar" },
  { id: "source", label: "Mit Quellcode" },
  { id: "new", label: "Neu" },
  { id: "wasmrip", label: "wasm.rip" },
  { id: "fav", label: "★ Favoriten" },
  { id: "recent", label: "Verlauf" },
];

const EMPTY: Record<string, { title: string; text: string }> = {
  search: {
    title: "Nichts gefunden",
    text: "Kein Port passt zu dieser Suche. Versuch es kürzer — z. B. „gta“ statt dem vollen Titel.",
  },
  fav: {
    title: "Noch keine Favoriten",
    text: "Tippe auf den Stern einer Karte, dann landet das Spiel hier — auch nach einem Neustart.",
  },
  recent: {
    title: "Noch nichts gespielt",
    text: "Sobald du einen Port startest, erscheint er hier für den schnellen Wiedereinstieg.",
  },
  letter: {
    title: "Kein Port unter diesem Buchstaben",
    text: "Wähle einen anderen Anfangsbuchstaben oder setze den Filter zurück.",
  },
  generic: {
    title: "Keine Treffer",
    text: "Für diese Kombination aus Filter und Suche gibt es keinen Eintrag.",
  },
};

function readHash(): string | null {
  const match = window.location.hash.match(/^#\/play\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function App() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");
  const [sort, setSort] = useState<SortId>("rec");
  const [letter, setLetter] = useState<string>("all");
  const [visible, setVisible] = useState(PAGE);
  const [showInfo, setShowInfo] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(() => readHash());
  const [favorites, setFavorites] = useLocal<string[]>("portdeck.favorites", []);
  const [recents, setRecents] = useLocal<string[]>("portdeck.recents", []);
  const [hintDismissed, setHintDismissed] = useLocal<boolean>("portdeck.hint", false);

  const searchRef = useRef<HTMLInputElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const activeGame = activeId ? BY_ID.get(activeId) ?? null : null;

  // ---------------------------------------------------------------- routing
  useEffect(() => {
    const sync = () => {
      setActiveId(readHash());
      if (window.location.hash === "#/favorites") setFilter("fav");
      if (window.location.hash === "#/browse") setFilter("all");
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  useEffect(() => {
    if (filter === "recent") setVisible(200);
  }, [filter]);

  const openGame = useCallback((game: Game) => {
    window.history.pushState({ play: game.id }, "", `#/play/${encodeURIComponent(game.id)}`);
    setActiveId(game.id);
  }, []);

  const closePlayer = useCallback(() => {
    if (window.history.state && (window.history.state as { play?: string }).play) {
      window.history.back();
    } else {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setActiveId(null);
    }
  }, []);

  // remember what was played (most recent first, capped)
  useEffect(() => {
    if (!activeId || !BY_ID.has(activeId)) return;
    setRecents((prev) => [activeId, ...prev.filter((id) => id !== activeId)].slice(0, 30));
  }, [activeId, setRecents]);

  useEffect(() => {
    document.title = activeGame ? `${activeGame.name} · PortDeck` : "PortDeck — Web Port Library";
  }, [activeGame]);

  const toggleFavorite = useCallback(
    (id: string) => {
      setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
    },
    [setFavorites],
  );

  // ---------------------------------------------------------------- filtering
  const stage1 = useMemo(() => {
    const tokens = normalize(query).split(" ").filter(Boolean);

    let base: Game[];
    switch (filter) {
      case "playable":
        base = GAMES.filter((game) => !!game.play);
        break;
      case "source":
        base = GAMES.filter((game) => !!game.source);
        break;
      case "new":
        base = GAMES.filter((game) => game.isNew);
        break;
      case "wasmrip":
        base = GAMES.filter(
          (game) => game.origin === "wasmrip" || (game.play ?? "").includes("wasm.rip"),
        );
        break;
      case "fav":
        base = favorites.map((id) => BY_ID.get(id)).filter((game): game is Game => !!game);
        break;
      case "recent":
        base = recents.map((id) => BY_ID.get(id)).filter((game): game is Game => !!game);
        break;
      default:
        base = GAMES;
    }

    const scored: { game: Game; score: number }[] = [];
    for (const game of base) {
      const haystack = INDEX.get(game.id) ?? "";
      let score = 0;
      let ok = true;
      for (const token of tokens) {
        const position = haystack.indexOf(token);
        if (position < 0) {
          ok = false;
          break;
        }
        score += position;
      }
      if (ok) scored.push({ game, score });
    }

    const byName = (a: { game: Game }, b: { game: Game }) =>
      a.game.name.localeCompare(b.game.name, "de", { sensitivity: "base" });

    if (sort === "az") scored.sort(byName);
    else if (sort === "za") scored.sort((a, b) => byName(b, a));
    else if (sort === "new")
      scored.sort(
        (a, b) => Number(!!b.game.isNew) - Number(!!a.game.isNew) || byName(a, b),
      );
    else if (tokens.length) scored.sort((a, b) => a.score - b.score || byName(a, b));

    return scored.map((entry) => entry.game);
  }, [query, filter, sort, favorites, recents]);

  const letterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const game of stage1) counts[game.letter] = (counts[game.letter] ?? 0) + 1;
    return counts;
  }, [stage1]);

  const results = useMemo(
    () => (letter === "all" ? stage1 : stage1.filter((game) => game.letter === letter)),
    [stage1, letter],
  );

  useEffect(() => {
    setVisible(PAGE);
  }, [query, filter, sort, letter]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible((current) => (current < results.length ? current + PAGE : current));
        }
      },
      { rootMargin: "900px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [results.length]);

  // "/" focuses the search field (nice with a Magic Keyboard on iPad)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if (event.key === "/" && !typing && !activeGame) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeGame]);

  const shown = results.slice(0, visible);
  const emptyKey = query.trim()
    ? "search"
    : letter !== "all"
      ? "letter"
      : filter === "fav" || filter === "recent"
        ? filter
        : "generic";
  const empty = EMPTY[emptyKey];

  const showInstallHint =
    !hintDismissed && !isStandalone() && (isIpad() || /iPhone|iPod/.test(navigator.userAgent));

  const resetFilters = () => {
    setQuery("");
    setFilter("all");
    setLetter("all");
    setSort("rec");
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <div className="brandRow">
            <div className="brand">
              <span className="brand__mark" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="brand__text">
                <strong>PortDeck</strong>
                <small>Web Port Library</small>
              </span>
            </div>
            <div className="brandRow__right">
              <span className="stat stat--live">{catalog.stats.playable} spielbar</span>
              <span className="stat stat--dim">{catalog.stats.total} Ports</span>
              <button
                type="button"
                className="btn btn--icon"
                onClick={() => setShowInfo(true)}
                aria-label="Über PortDeck und Quellen"
              >
                i
              </button>
            </div>
          </div>

          <label className="search">
            <span className="search__icon" aria-hidden="true">
              ⌕
            </span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Spiel suchen — GTA, Undertale, Doom, Portal …"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              aria-label="Spiele durchsuchen"
            />
            {query && (
              <button
                type="button"
                className="search__clear"
                onClick={() => {
                  setQuery("");
                  searchRef.current?.focus();
                }}
                aria-label="Suche löschen"
              >
                ✕
              </button>
            )}
          </label>

          <div className="chips" role="tablist" aria-label="Filter">
            {FILTERS.map((item) => {
              const count =
                item.id === "fav" ? favorites.length : item.id === "recent" ? recents.length : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  className={"chip" + (filter === item.id ? " is-on" : "")}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                  {count > 0 && item.id !== "all" ? <em>{count}</em> : null}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="main">
        <div className="toolbar">
          <div className="letters" role="group" aria-label="Anfangsbuchstabe">
            <button
              type="button"
              className={"letter letter--all" + (letter === "all" ? " is-on" : "")}
              onClick={() => setLetter("all")}
            >
              Alle
            </button>
            {LETTERS.map((entry) => (
              <button
                key={entry}
                type="button"
                className={"letter" + (letter === entry ? " is-on" : "")}
                onClick={() => setLetter(entry)}
                disabled={!letterCounts[entry]}
              >
                {entry}
              </button>
            ))}
          </div>

          <div className="toolbar__right">
            <span className="resultCount">
              {results.length.toLocaleString("de-DE")} {results.length === 1 ? "Port" : "Ports"}
            </span>
            <select
              className="select"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortId)}
              aria-label="Sortierung"
            >
              <option value="rec">Empfohlen</option>
              <option value="az">A → Z</option>
              <option value="za">Z → A</option>
              <option value="new">Neu zuerst</option>
            </select>
          </div>
        </div>

        {showInstallHint && (
          <div className="install">
            <div>
              <strong>Als App auf den Homescreen</strong>
              <p>
                In Safari auf <em>Teilen</em> tippen → <em>Zum Home-Bildschirm</em>. Danach startet
                PortDeck im Vollbild ohne Adressleiste — wie eine native App.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={() => setHintDismissed(true)}
            >
              Ok
            </button>
          </div>
        )}

        {shown.length === 0 ? (
          <div className="empty">
            <div className="empty__glyph" aria-hidden="true">
              ◍
            </div>
            <h2>{empty.title}</h2>
            <p>{empty.text}</p>
            <button type="button" className="btn btn--primary" onClick={resetFilters}>
              Filter zurücksetzen
            </button>
          </div>
        ) : (
          <>
            <div className="grid">
              {shown.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  favorite={favSet.has(game.id)}
                  onOpen={openGame}
                  onToggleFavorite={toggleFavorite}
                />
              ))}
            </div>
            <div ref={sentinelRef} className="sentinel" aria-hidden="true">
              {visible < results.length && <div className="spinner" />}
            </div>
          </>
        )}

        <footer className="footer">
          <p>
            <strong>{catalog.stats.total}</strong> Ports ·{" "}
            <strong>{catalog.stats.playable}</strong> direkt spielbar ·{" "}
            <strong>{catalog.stats.withSource}</strong> mit Quellcode
          </p>
          <p className="footer__dim">
            Katalog: Ultimate Catalog of Web Game Ports{catalog.updated ? ` (Stand ${catalog.updated})` : ""} +
            wasm.rip. Alle Ports laufen auf Servern ihrer jeweiligen Projekte — PortDeck sammelt nur
            die Links.
          </p>
          <p className="footer__links">
            <a href="https://wasm.rip" target="_blank" rel="noopener noreferrer">
              wasm.rip
            </a>
            <a
              href="https://github.com/Carter54git/Ultimate-Catalog-Of-Web-Game-Ports"
              target="_blank"
              rel="noopener noreferrer"
            >
              Ultimate Catalog
            </a>
            <button type="button" className="linkBtn" onClick={() => setShowInfo(true)}>
              Über PortDeck
            </button>
          </p>
        </footer>
      </main>

      {activeGame && (
        <Player
          game={activeGame}
          favorite={favSet.has(activeGame.id)}
          onClose={closePlayer}
          onToggleFavorite={toggleFavorite}
        />
      )}

      {showInfo && (
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Über PortDeck">
          <div className="sheet__panel">
            <header className="sheet__head">
              <h2>Über PortDeck</h2>
              <button
                type="button"
                className="btn btn--icon"
                onClick={() => setShowInfo(false)}
                aria-label="Schließen"
              >
                ✕
              </button>
            </header>
            <div className="sheet__body">
              <p>
                PortDeck bündelt Web-Ports von Spielen an einem Ort: WebAssembly, WebGL,
                Emscripten, Unity, Godot, Flash und reine JavaScript-Umsetzungen. Nichts wird hier
                gehostet — jeder Eintrag öffnet das Original-Projekt.
              </p>
              <dl className="stats">
                <div>
                  <dt>Ports gesamt</dt>
                  <dd>{catalog.stats.total}</dd>
                </div>
                <div>
                  <dt>Direkt spielbar</dt>
                  <dd>{catalog.stats.playable}</dd>
                </div>
                <div>
                  <dt>Mit Quellcode</dt>
                  <dd>{catalog.stats.withSource}</dd>
                </div>
                <div>
                  <dt>Neu im Katalog</dt>
                  <dd>{catalog.stats.fresh}</dd>
                </div>
              </dl>
              <h3>Auf dem iPad installieren</h3>
              <ol>
                <li>Safari öffnen und diese Seite aufrufen.</li>
                <li>
                  Auf <em>Teilen</em> tippen (Kasten mit Pfeil nach oben).
                </li>
                <li>
                  <em>Zum Home-Bildschirm</em> wählen, dann <em>Hinzufügen</em>.
                </li>
                <li>PortDeck startet danach im Vollbild — Favoriten bleiben gespeichert.</li>
              </ol>
              <h3>Wenn ein Port nicht startet</h3>
              <p>
                Manche Projekte verbieten das Einbetten in andere Seiten. Nutze dann oben rechts
                <strong> „Neuer Tab“</strong>. Andere Ports verlangen die Original-Spieldateien — die
                Karte zeigt dann <em>„Dateien nötig“</em>.
              </p>
              <h3>Quellen</h3>
              <ul>
                <li>
                  <a
                    href="https://github.com/Carter54git/Ultimate-Catalog-Of-Web-Game-Ports"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ultimate Catalog of Web Game Ports
                  </a>{" "}
                  — {catalog.updated ? `Stand ${catalog.updated}` : "laufend aktualisiert"}
                </li>
                <li>
                  <a href="https://wasm.rip" target="_blank" rel="noopener noreferrer">
                    wasm.rip
                  </a>{" "}
                  — Ports mit Vorschaubildern
                </li>
              </ul>
              <p className="sheet__dim">
                Katalog-Build: {catalog.generated}. Diese App speichert nur Favoriten und Verlauf
                lokal auf deinem Gerät.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
