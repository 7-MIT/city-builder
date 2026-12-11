import en from './en.json';
import id from './id.json';

type Dict = Record<string, string>;
const dicts: Record<string, Dict> = { en, id };
let current = 'en';

export function setLang(lang: string): void {
  current = dicts[lang] ? lang : 'en';
  document.documentElement.lang = current;
}

export function detectLang(): string {
  const saved = localStorage.getItem('cb7.lang');
  if (saved && dicts[saved]) return saved;
  return navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en';
}

export function t(key: string, vars?: Record<string, string | number>): string {
  let s = dicts[current]?.[key] ?? dicts.en[key] ?? key;
  if (vars) for (const k in vars) s = s.replace(`{${k}}`, String(vars[k]));
  return s;
}
