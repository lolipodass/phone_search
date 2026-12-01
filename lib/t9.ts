import enWords from './dictionaries/words-en.json';
import ruWords from './dictionaries/words-ru.json';

export type Lang = 'en' | 'ru';

/** Standard phone keypad letter groups. Russian groups follow the ranges given by the user. */
export const KEY_LETTERS: Record<Lang, Record<string, string>> = {
  en: {
    '2': 'abc',
    '3': 'def',
    '4': 'ghi',
    '5': 'jkl',
    '6': 'mno',
    '7': 'pqrs',
    '8': 'tuv',
    '9': 'wxyz',
  },
  ru: {
    '2': 'абвг',
    '3': 'деёжз',
    '4': 'ийкл',
    '5': 'мноп',
    '6': 'рсту',
    '7': 'фхцч',
    '8': 'шщъы',
    '9': 'ьэюя',
  },
};

const WORDS: Record<Lang, readonly string[]> = {
  en: enWords,
  ru: ruWords,
};

const digitByLetter: Record<Lang, Map<string, string>> = {
  en: new Map(),
  ru: new Map(),
};

for (const lang of ['en', 'ru'] as Lang[]) {
  for (const digit of Object.keys(KEY_LETTERS[lang])) {
    for (const letter of KEY_LETTERS[lang][digit]) {
      digitByLetter[lang].set(letter.toLowerCase(), digit);
    }
  }
}

/** Convert a word to its keypad digit pattern, ignoring non-letters. */
export function patternOf(word: string, lang: Lang): string {
  const map = digitByLetter[lang];
  let result = '';
  for (const letter of word.toLowerCase()) {
    const digit = map.get(letter);
    if (digit) result += digit;
  }
  return result;
}

const indexes: Record<Lang, Map<string, string[]>> = {
  en: new Map(),
  ru: new Map(),
};

for (const lang of ['en', 'ru'] as Lang[]) {
  for (const word of WORDS[lang]) {
    const pattern = patternOf(word, lang);
    if (!pattern) continue;
    const bucket = indexes[lang].get(pattern);
    if (bucket) bucket.push(word);
    else indexes[lang].set(pattern, [word]);
  }
}

/** Frequency-ordered suggestions for a digit sequence, with a prefix fallback. */
export function getCandidates(digits: string, lang: Lang, limit = 5): string[] {
  if (!digits) return [];
  const index = indexes[lang];
  const exact = index.get(digits);
  if (exact?.length) return exact.slice(0, limit);

  const prefix: string[] = [];
  for (const [pattern, words] of index) {
    if (!pattern.startsWith(digits)) continue;
    for (const word of words) {
      prefix.push(word);
      if (prefix.length >= limit) return prefix;
    }
  }
  return prefix;
}

export function otherLang(lang: Lang): Lang {
  return lang === 'en' ? 'ru' : 'en';
}
