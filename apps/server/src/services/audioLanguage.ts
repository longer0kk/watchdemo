export type AudioLanguage = 'uk' | 'en' | 'ru';

export const AUDIO_LANGUAGES: readonly AudioLanguage[] = ['uk', 'en', 'ru'] as const;

const UK_LANGUAGE_PATTERN = /(^|[^\p{L}\p{N}])(укр|ukr|ukrainian|украин\p{L}*|україн\p{L}*|ua)(?=$|[^\p{L}\p{N}])/iu;

const UK_STUDIO_PATTERN = /(^|[^\p{L}\p{N}])(uakino|dniprofilm|cikava\s+ideya|tsikava\s+ideya|цікава\s+ідея|цикава\s+идея|незупиняй\p{L}*|не\s+зупиняй\p{L}*|три\s+крапки|бабай|колоброд|postmodern|le\s+doyen|ledoyen|tak\s+treba|1\+1|ictv|stb|новий\s+канал|кіноуа|eneyida|tortuga|ashdi|озвучення|двоголосий|багатоголосий|професійний)(?=$|[^\p{L}\p{N}])/iu;

const EN_ORIGINAL_PATTERN = /(^|[^\p{L}\p{N}])(original|orig|english|eng|en|оригинал\p{L}*|оригінал\p{L}*|английск\p{L}*|англійськ\p{L}*|англ)(?=$|[^\p{L}\p{N}])/iu;

const SUBTITLE_PATTERN = /(^|[^\p{L}\p{N}])(субтитр\p{L}*|sub|subs)(?=$|[^\p{L}\p{N}])/iu;

const UK_SPECIFIC_CHARS_PATTERN = /[іїєґ]/i;

export function normalizeAudioLanguage(raw?: unknown): AudioLanguage | undefined {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === 'uk' || value === 'ua' || value === 'ukr') return 'uk';
  if (value === 'en' || value === 'eng') return 'en';
  if (value === 'ru' || value === 'rus') return 'ru';
  return undefined;
}

export function detectTranslationLanguage(name?: string): AudioLanguage {
  const text = String(name ?? '').trim();
  if (!text) return 'ru';

  // 1. Original / English audio with subtitles (e.g. "Оригинал + укр. субтитры") is English audio
  if (EN_ORIGINAL_PATTERN.test(text) && SUBTITLE_PATTERN.test(text)) {
    return 'en';
  }

  // 2. Explicit Ukrainian language tags and known Ukrainian dubbing studios
  if (UK_LANGUAGE_PATTERN.test(text) || UK_STUDIO_PATTERN.test(text)) {
    return 'uk';
  }

  // 3. English / Original audio
  if (EN_ORIGINAL_PATTERN.test(text)) {
    return 'en';
  }

  // 4. Ukrainian-specific Cyrillic letters (і, ї, є, ґ)
  if (UK_SPECIFIC_CHARS_PATTERN.test(text)) {
    return 'uk';
  }

  // 5. Default fallback
  return 'ru';
}

export function pickTranslationForLanguage<T extends { id: string; lang: AudioLanguage; isUhd?: boolean }>(
  translations: ReadonlyArray<T>,
  lang: AudioLanguage,
): T | undefined {
  const matching = translations.filter((t) => t.lang === lang);
  if (matching.length === 0) return undefined;
  return matching.find((t) => t.isUhd) ?? matching[0];
}

export function collectAvailableLanguages(
  translations: ReadonlyArray<{ lang: AudioLanguage }>,
): AudioLanguage[] {
  const present = new Set<AudioLanguage>();
  for (const t of translations) {
    present.add(t.lang);
  }
  return AUDIO_LANGUAGES.filter((lang) => present.has(lang));
}
