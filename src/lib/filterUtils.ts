export interface DecadeOption {
  value: string;
  label: string;
  shortLabel: string;
  from: number;
  to: number;
}

export const DECADE_OPTIONS: DecadeOption[] = [
  { value: '2020s', label: '2020-talet (2020–2026)', shortLabel: '2020-talet', from: 2020, to: 2029 },
  { value: '2010s', label: '2010-talet (2010–2019)', shortLabel: '2010-talet', from: 2010, to: 2019 },
  { value: '2000s', label: '2000-talet (2000–2009)', shortLabel: '2000-talet', from: 2000, to: 2009 },
  { value: '1990s', label: '90-talet (1990–1999)', shortLabel: '90-talet', from: 1990, to: 1999 },
  { value: '1980s', label: '80-talet (1980–1989)', shortLabel: '80-talet', from: 1980, to: 1989 },
  { value: '1970s', label: '70-talet (1970–1979)', shortLabel: '70-talet', from: 1970, to: 1979 },
  { value: 'pre1970', label: 'Före 1970', shortLabel: 'Före 1970', from: 1900, to: 1969 },
];

export const EXACT_YEAR_OPTIONS: string[] = Array.from(
  { length: 2026 - 1970 + 1 },
  (_, index) => String(2026 - index)
);

export interface LanguageOption {
  value: string;
  label: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { value: '', label: 'Alla språk' },
  { value: 'sv', label: '🇸🇪 Svenska' },
  { value: 'en', label: '🇬🇧 Engelska' },
  { value: 'no', label: '🇳🇴 Norska' },
  { value: 'da', label: '🇩🇰 Danska' },
  { value: 'fi', label: '🇫🇮 Finska' },
  { value: 'fr', label: '🇫🇷 Franska' },
  { value: 'de', label: '🇩🇪 Tyska' },
  { value: 'es', label: '🇪🇸 Spanska' },
  { value: 'it', label: '🇮🇹 Italienska' },
  { value: 'ja', label: '🇯🇵 Japanska' },
  { value: 'ko', label: '🇰🇷 Koreanska' },
  { value: 'zh', label: '🇨🇳 Kinesiska' },
  { value: 'hi', label: '🇮🇳 Hindi' },
];

export interface ParsedYearFilter {
  exactYear?: number;
  yearFrom?: number;
  yearTo?: number;
  label: string;
}

export function parseYearFilter(raw: string | number | null | undefined): ParsedYearFilter | null {
  if (raw === null || raw === undefined) return null;
  const value = String(raw).trim();
  if (!value) return null;

  const decade = DECADE_OPTIONS.find((d) => d.value === value);
  if (decade) {
    return {
      yearFrom: decade.from,
      yearTo: decade.to,
      label: decade.shortLabel,
    };
  }

  if (/^\d{4}$/.test(value)) {
    const yearNum = parseInt(value, 10);
    return {
      exactYear: yearNum,
      label: value,
    };
  }

  const rangeMatch = /^(\d{4})-(\d{4})$/.exec(value);
  if (rangeMatch) {
    const start = parseInt(rangeMatch[1], 10);
    const end = parseInt(rangeMatch[2], 10);
    const yearFrom = Math.min(start, end);
    const yearTo = Math.max(start, end);
    return {
      yearFrom,
      yearTo,
      label: `${yearFrom}–${yearTo}`,
    };
  }

  return null;
}

export function matchesYearFilter(
  dateStr: string | null | undefined,
  rawFilter: string | number | null | undefined
): boolean {
  const parsed = parseYearFilter(rawFilter);
  if (!parsed) return true;
  if (!dateStr || dateStr.length < 4) return false;

  const itemYear = parseInt(dateStr.slice(0, 4), 10);
  if (Number.isNaN(itemYear)) return false;

  if (parsed.exactYear !== undefined) {
    return itemYear === parsed.exactYear;
  }
  if (parsed.yearFrom !== undefined && itemYear < parsed.yearFrom) {
    return false;
  }
  if (parsed.yearTo !== undefined && itemYear > parsed.yearTo) {
    return false;
  }
  return true;
}

export function getYearFilterLabel(raw: string | number | null | undefined): string | null {
  return parseYearFilter(raw)?.label ?? null;
}

export function getLanguageFilterLabel(lang: string | null | undefined): string | null {
  if (!lang) return null;
  const found = LANGUAGE_OPTIONS.find((option) => option.value === lang);
  return found ? found.label : lang.toUpperCase();
}
