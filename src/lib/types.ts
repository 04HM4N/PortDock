export type Game = {
  id: string;
  name: string;
  play: string | null;
  source: string | null;
  image: string | null;
  porter: string | null;
  featured: boolean;
  needsFiles: boolean;
  letter: string;
  platform: string;
  origin: string;
  isNew?: boolean;
};

export type Catalog = {
  generated: string;
  updated: string | null;
  stats: {
    total: number;
    playable: number;
    withSource: number;
    images: number;
    fresh: number;
  };
  games: Game[];
};
