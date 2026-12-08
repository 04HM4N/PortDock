import { useEffect, useState } from "react";
import type { Game } from "../lib/types";
import { hostLabel } from "../lib/utils";

type Props = {
  game: Game;
  favorite: boolean;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
};

export function Player({ game, favorite, onClose, onToggleFavorite }: Props) {
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    setLoading(!!game.play);
    setShowHint(false);
    const timer = window.setTimeout(() => setShowHint(true), 7000);
    return () => window.clearTimeout(timer);
  }, [game.id, reloadKey, game.play]);

  useEffect(() => {
    document.body.classList.add("player-open");
    return () => document.body.classList.remove("player-open");
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="player" role="dialog" aria-modal="true" aria-label={game.name}>
      <header className="player__bar">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          <span aria-hidden="true">‹</span> Zurück
        </button>

        <div className="player__title">
          <strong>{game.name}</strong>
          <span>
            {game.play ? hostLabel(game.platform) : "Nur Quellcode"}
            {game.porter ? ` · Port von ${game.porter}` : ""}
          </span>
        </div>

        <div className="player__actions">
          <button
            type="button"
            className={"btn btn--icon" + (favorite ? " is-on" : "")}
            onClick={() => onToggleFavorite(game.id)}
            aria-pressed={favorite}
            aria-label="Favorit"
          >
            {favorite ? "★" : "☆"}
          </button>
          <button
            type="button"
            className="btn btn--icon"
            onClick={() => {
              setLoading(!!game.play);
              setShowHint(false);
              setReloadKey((k) => k + 1);
            }}
            aria-label="Neu laden"
          >
            ⟳
          </button>
          {game.play && (
            <a
              className="btn btn--primary"
              href={game.play}
              target="_blank"
              rel="noopener noreferrer"
            >
              Neuer Tab
            </a>
          )}
        </div>
      </header>

      <div className="player__stage">
        {game.play ? (
          <>
            <iframe
              key={reloadKey}
              src={game.play}
              title={game.name}
              onLoad={() => setLoading(false)}
              allow="fullscreen; autoplay; gamepad; gyroscope; accelerometer; clipboard-read; clipboard-write; xr-spatial-tracking"
              allowFullScreen
            />
            {loading && (
              <div className="player__loading">
                <div className="spinner" />
                <p>Lade Port …</p>
                <small>Der erste Start lädt das ganze Spiel herunter.</small>
              </div>
            )}
            {showHint && (
              <div className="player__hint">
                <span>Bleibt der Bildschirm schwarz?</span>
                <button
                  type="button"
                  className="btn btn--small"
                  onClick={() => window.open(game.play!, "_blank", "noopener")}
                >
                  In neuem Tab öffnen
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="player__empty">
            <div className="player__empty-art" aria-hidden="true">
              {"</>"}
            </div>
            <h2>Nur Quellcode, kein fertiger Build</h2>
            <p>
              Für <strong>{game.name}</strong> ist im Katalog kein direkt spielbarer Link
              eingetragen — nur das Repository des Ports. Dort steht in der Regel, wie du ihn
              selbst baust oder startest.
            </p>
            <div className="player__empty-actions">
              {game.source && (
                <a className="btn btn--primary" href={game.source} target="_blank" rel="noopener noreferrer">
                  Repository öffnen
                </a>
              )}
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Zurück zur Bibliothek
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
