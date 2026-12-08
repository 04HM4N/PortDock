import { useState } from "react";
import type { Game } from "../lib/types";
import { hostLabel, hueFor, initials } from "../lib/utils";

type Props = {
  game: Game;
  favorite: boolean;
  onOpen: (game: Game) => void;
  onToggleFavorite: (id: string) => void;
};

export function GameCard({ game, favorite, onOpen, onToggleFavorite }: Props) {
  const [broken, setBroken] = useState(false);
  const hue = hueFor(game.id);
  const showArt = !!game.image && !broken;

  return (
    <div className="card">
      <button
        type="button"
        className="card__hit"
        onClick={() => onOpen(game)}
        aria-label={`${game.name} öffnen`}
      >
        <span
          className="card__art"
          style={
            showArt
              ? undefined
              : {
                  background: `radial-gradient(120% 100% at 18% 0%, hsl(${hue} 62% 26%) 0%, hsl(${
                    (hue + 48) % 360
                  } 40% 12%) 58%, #0b0d13 100%)`,
                }
          }
        >
          {showArt ? (
            <img
              src={game.image!}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setBroken(true)}
            />
          ) : (
            <span className="card__initials" aria-hidden="true">
              {initials(game.name)}
            </span>
          )}

          <span className={"badge " + (game.play ? "badge--play" : "badge--src")}>
            {game.play ? "▶ Spielbar" : "Quellcode"}
          </span>
          {game.isNew && <span className="badge badge--new">Neu</span>}
          {game.needsFiles && <span className="badge badge--files">Dateien nötig</span>}
        </span>

        <span className="card__body">
          <span className="card__name">{game.name}</span>
          <span className="card__meta">
            {game.play ? hostLabel(game.platform) : "Quellcode"}
            {game.porter ? ` · ${game.porter}` : ""}
          </span>
        </span>
      </button>

      <button
        type="button"
        className={"card__fav" + (favorite ? " is-on" : "")}
        onClick={() => onToggleFavorite(game.id)}
        aria-label={favorite ? `${game.name} aus Favoriten entfernen` : `${game.name} zu Favoriten`}
        aria-pressed={favorite}
      >
        {favorite ? "★" : "☆"}
      </button>
    </div>
  );
}
