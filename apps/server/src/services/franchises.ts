// Курируемые «вселенные» (франшизы) для блока «Хронология».
// У TMDB есть коллекции только для фильмов (belongs_to_collection), поэтому
// сериальные вселенные (Ходячие мертвецы, Во все тяжкие и т.п.) задаются здесь вручную.
// ID сверены с TMDB API. Чтобы добавить вселенную: найдите ID на themoviedb.org
// (виден в URL страницы тайтла) и допишите элемент в UNIVERSES.

export interface UniverseEntry {
  tmdbId: number;
  type: 'movie' | 'tv';
}

export interface UniverseDef {
  name: string;
  entries: UniverseEntry[];
}

export const UNIVERSES: UniverseDef[] = [
  {
    name: 'Вселенная Ходячих мертвецов',
    entries: [
      { tmdbId: 1402, type: 'tv' },    // Ходячие мертвецы (2010)
      { tmdbId: 62286, type: 'tv' },   // Бойтесь ходячих мертвецов (2015)
      { tmdbId: 94305, type: 'tv' },   // Ходячие мертвецы: Мир за пределами (2020)
      { tmdbId: 136248, type: 'tv' },  // Истории ходячих мертвецов (2022)
      { tmdbId: 194583, type: 'tv' },  // Ходячие мертвецы: Мертвый город (2023)
      { tmdbId: 211684, type: 'tv' },  // Ходячие мертвецы: Дэрил Диксон (2023)
      { tmdbId: 206586, type: 'tv' },  // Ходячие мертвецы: Выжившие (2024)
    ],
  },
  {
    name: 'Вселенная Во все тяжкие',
    entries: [
      { tmdbId: 1396, type: 'tv' },    // Во все тяжкие (2008)
      { tmdbId: 60059, type: 'tv' },   // Лучше звоните Солу (2015)
      { tmdbId: 559969, type: 'movie' }, // El Camino (2019)
    ],
  },
  {
    name: 'Вселенная Короля Талсы',
    entries: [
      { tmdbId: 153312, type: 'tv' },  // Король Талсы (2022)
      { tmdbId: 296244, type: 'tv' },  // Король Фриско / NOLA King (спин-офф)
    ],
  },
];

// Быстрый поиск вселенной по ID тайтла
const universeByTmdbId = new Map<number, UniverseDef>();
for (const universe of UNIVERSES) {
  for (const entry of universe.entries) {
    universeByTmdbId.set(entry.tmdbId, universe);
  }
}

export function findUniverseFor(tmdbId: number): UniverseDef | undefined {
  return tmdbId ? universeByTmdbId.get(tmdbId) : undefined;
}
