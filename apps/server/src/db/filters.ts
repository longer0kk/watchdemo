// Единый источник правил фильтрации «мусорного» контента.
// Используется в db/index.ts (очистка кэша и filterCached) и services/tmdb.ts (валидатор).

// Жанры, которые не показываем в каталоге: ТВ-шумы и мыльные оперы
export const JUNK_GENRES: ReadonlySet<string> = new Set([
  'ток-шоу', 'реалити-шоу', 'новости', 'мыльная опера',
  'talk', 'reality', 'news', 'soap',
]);

// Нелокализованные тайтлы: иероглифы, кана, хангыль, деванагари, арабица, тайский
export const DISALLOWED_FOREIGN_SCRIPTS: RegExp =
  /[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af\u0900-\u097f\u0600-\u06ff\u0e00-\u0e7f]/;
