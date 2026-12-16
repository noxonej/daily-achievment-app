/**
 * Translations for the languages beyond English and Lithuanian (2026-12-16).
 *
 * Squzo's text is written as English + Lithuanian pairs: L('Save', 'Išsaugoti'). Every other
 * language is a dictionary keyed by the English text (src/i18n/<code>.json), loaded only when that
 * language is picked, so the app doesn't download eight languages nobody reads.
 *
 * Dictionary values can hold:
 * - {0}, {1}: values filled in by Lf() (template text with numbers or names in it).
 * - {0|форма|формы|форм}: a word that changes with the number {0}. Two forms = one|other,
 *   three = one|few|many (Russian, Ukrainian, Polish), picked with Intl.PluralRules.
 * - {n} and {форма|формы|форм} in challenge pool texts (questGen.tx), same rule with the quest's number.
 *
 * The English source list is made by scripts/i18n-extract.cjs; src/i18n/dict.test.ts checks every language has every text.
 */
export type Dict = Record<string, string>;

let active = '';
let dict: Dict = {};
const loaded = new Map<string, Dict>();
const rules = new Map<string, Intl.PluralRules>();

/** JSON files of every language, each its own small download. */
const files = import.meta.glob<Dict>('../i18n/*.json', { import: 'default' });
const fileOf = (code: string) => `../i18n/${code}.json`;

/** Languages that have a dictionary file (besides English and Lithuanian, which are in the code). */
export const DICT_LANGS = Object.keys(files)
  .map((p) => p.replace(/^.*\/(\w+)\.json$/, '$1'))
  .filter((c) => c !== 'source');

export const hasDict = (code: string) => DICT_LANGS.includes(code);
export const isDictLoaded = (code: string) => loaded.has(code);

/** Downloads a language's dictionary (once). Resolves when it's ready to use. */
export async function loadDict(code: string): Promise<Dict | undefined> {
  if (loaded.has(code)) return loaded.get(code);
  const load = files[fileOf(code)];
  if (!load) return undefined;
  const d = await load();
  loaded.set(code, d);
  if (code === active) dict = d;
  return d;
}

/** Makes `code` the language tr() reads (called by setLocale). */
export function selectDict(code: string) {
  active = code;
  dict = loaded.get(code) ?? {};
}

/** A loaded dictionary (undefined until it's downloaded). */
export const dictOf = (code: string): Dict | undefined => loaded.get(code);

/** The language code a text should be generated in: 'lt', a dictionary language, or 'en'. */
export function textLang(lang: string | undefined): string {
  const base = (lang ?? '').toLowerCase().split('-')[0];
  return base === 'lt' || hasDict(base) ? base : 'en';
}

/** Test helper: put a dictionary in place without a download. */
export function setDictForTests(code: string, d: Dict) {
  loaded.set(code, d);
  if (code === active) dict = d;
}

/** True when the app shows a dictionary language (not English or Lithuanian). */
export const dictActive = (): boolean => active !== '' && active !== 'en' && active !== 'lt' && hasDict(active);

/** The text in the app's language, or the English text when there's no translation for it. */
export function tr(en: string): string {
  return dict[en] ?? en;
}

/** tr(), but undefined when this text has no translation (lets callers fall back on their own). */
export const trMaybe = (en: string): string | undefined => dict[en];

function rule(n: number, lang = active): Intl.LDMLPluralRule {
  let r = rules.get(lang);
  if (!r) {
    try {
      r = new Intl.PluralRules(lang);
    } catch {
      r = new Intl.PluralRules('en');
    }
    rules.set(lang, r);
  }
  return r.select(n);
}

/** Picks one of `forms` for n: 2 forms = one|other, 3 forms = one|few|many (other = few). */
export function pickForm(forms: string[], n: number, lang = active): string {
  const k = rule(n, lang);
  if (forms.length >= 3) return (k === 'one' ? forms[0] : k === 'many' ? forms[2] : forms[1]) ?? forms[0];
  return (k === 'one' ? forms[0] : forms[1]) ?? forms[0];
}

/**
 * A value put into a sentence: translated when it's built-in text (a stat, a quest title). Text
 * lowercased for the middle of an English sentence ("You like fantasy") is found by its capitalised
 * form; German keeps the capital (nouns), other languages get it lowercased again.
 */
function trValue(v: string): string {
  const hit = dict[v];
  if (hit !== undefined) return hit;
  const cap = v.charAt(0).toUpperCase() + v.slice(1);
  const capHit = cap !== v ? dict[cap] : undefined;
  if (capHit === undefined) return v;
  return active === 'de' ? capHit : capHit.charAt(0).toLowerCase() + capHit.slice(1);
}

/** Fills {0} values and {0|a|b|c} plural slots in a translated text. */
export function fill(text: string, args: readonly unknown[]): string {
  return text.replace(/\{(\d+)((?:\|[^{}|]*)*)\}/g, (_, i: string, forms: string) => {
    const v = args[Number(i)];
    if (forms) {
      const n = typeof v === 'number' ? v : Number(v);
      return pickForm(forms.slice(1).split('|'), Number.isFinite(n) ? n : 0);
    }
    return typeof v === 'string' ? trValue(v) : String(v ?? '');
  });
}
