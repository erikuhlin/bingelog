'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Film, Tv, RotateCcw, User, Search, X, Loader2, Check } from 'lucide-react';
import { MOCK_GENRES } from '@/lib/mock-data';
import { MediaType, PersonSearchResult } from '@/lib/types';
import { searchPersonsLive, getImageUrl, SWEDISH_STREAMING_PROVIDERS } from '@/lib/tmdb';
import { useUserProviders } from '@/context/UserProvidersContext';
import { DECADE_OPTIONS, EXACT_YEAR_OPTIONS, LANGUAGE_OPTIONS } from '@/lib/filterUtils';

const MAX_GENRES = 3;

const DEPARTMENT_LABELS: Record<string, string> = {
  Acting: 'Skådespelare',
  Directing: 'Regi',
  Writing: 'Manus',
};

interface AdvancedFilterBarProps {
  mediaType: 'all' | MediaType;
  onMediaTypeChange: (type: 'all' | MediaType) => void;
  genreIds: number[];
  onGenresChange: (ids: number[]) => void;
  minRating: number | null;
  onMinRatingChange: (rating: number | null) => void;
  year: string | null;
  onYearChange: (year: string | null) => void;
  originalLanguage: string | null;
  onOriginalLanguageChange: (lang: string | null) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  onReset: () => void;
  activeFilterCount: number;
  selectedPersons?: PersonSearchResult[];
  onPersonsChange?: (persons: PersonSearchResult[]) => void;
  providerIds?: number[];
  onProviderChange?: (ids: number[]) => void;
  hideMediaType?: boolean;
  embedded?: boolean;
}

export default function AdvancedFilterBar({
  mediaType,
  onMediaTypeChange,
  genreIds,
  onGenresChange,
  minRating,
  onMinRatingChange,
  year,
  onYearChange,
  originalLanguage,
  onOriginalLanguageChange,
  sortBy,
  onSortChange,
  onReset,
  activeFilterCount,
  selectedPersons = [],
  onPersonsChange,
  providerIds = [],
  onProviderChange,
  hideMediaType = false,
  embedded = false,
}: AdvancedFilterBarProps) {
  const { activeProviderIds, isLoaded: providersLoaded } = useUserProviders();
  const activeProviderSet = new Set(activeProviderIds);
  const isMyServicesSelected =
    providersLoaded &&
    activeProviderIds.length > 0 &&
    providerIds.length === activeProviderSet.size &&
    providerIds.every((id) => activeProviderSet.has(id));

  const [personQuery, setPersonQuery] = useState('');
  const [personResults, setPersonResults] = useState<PersonSearchResult[]>([]);
  const [isSearchingPerson, setIsSearchingPerson] = useState(false);
  const [isPersonDropdownOpen, setIsPersonDropdownOpen] = useState(false);
  const personDropdownRef = useRef<HTMLDivElement>(null);

  // Debounced person search
  useEffect(() => {
    const trimmed = personQuery.trim();
    if (!trimmed) {
      setPersonResults([]);
      setIsSearchingPerson(false);
      return;
    }

    setIsSearchingPerson(true);
    const timer = setTimeout(async () => {
      try {
        const actors = await searchPersonsLive(trimmed, 8);
        setPersonResults(actors);
        setIsPersonDropdownOpen(true);
      } catch (err) {
        console.error('Failed to search persons:', err);
      } finally {
        setIsSearchingPerson(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [personQuery]);

  // Click outside listener for person dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (personDropdownRef.current && !personDropdownRef.current.contains(e.target as Node)) {
        setIsPersonDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAddPerson = (actor: PersonSearchResult) => {
    if (!onPersonsChange) return;
    if (!selectedPersons.some((p) => p.id === actor.id)) {
      onPersonsChange([...selectedPersons, actor]);
    }
    setPersonQuery('');
    setPersonResults([]);
    setIsPersonDropdownOpen(false);
  };

  const handleRemovePerson = (actorId: number) => {
    if (!onPersonsChange) return;
    onPersonsChange(selectedPersons.filter((p) => p.id !== actorId));
  };

  return (
    <div
      className={
        embedded
          ? 'pt-3.5 flex flex-col gap-3.5'
          : 'p-4 sm:p-5 rounded-2xl bg-[#171C25] border border-[#2B3443] flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150 shadow-xl'
      }
    >
      {/* 1. Medverkande / Skådespelare Typeahead Section (if onPersonsChange is provided) */}
      {onPersonsChange && (
        <div className="pb-3 border-b border-[#2B3443]/60">
          <label className="block text-[11px] font-semibold text-[#8D97A8] mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#E9A23B]" />
              <span>Medverkande / Skådespelare</span>
            </span>
            {selectedPersons.length > 0 && (
              <span className="text-[10px] text-[#E9A23B] font-bold">
                {selectedPersons.length} {selectedPersons.length === 1 ? 'vald' : 'valda'}
              </span>
            )}
          </label>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Selected Person Chips */}
            {selectedPersons.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedPersons.map((person) => (
                  <span
                    key={person.id}
                    className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-xl bg-[#E9A23B]/15 border border-[#E9A23B]/40 text-xs font-semibold text-[#ECE9E3] shadow-sm animate-in fade-in duration-150"
                  >
                    <span className="w-5 h-5 rounded-full overflow-hidden bg-[#0F1218] border border-[#E9A23B]/40 flex-shrink-0 flex items-center justify-center">
                      {person.profile_path ? (
                        <img
                          src={getImageUrl(person.profile_path, 'w300')}
                          alt={person.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-3 h-3 text-[#8D97A8]" />
                      )}
                    </span>
                    <span>{person.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePerson(person.id)}
                      className="text-[#9EA8B6] hover:text-[#ECE9E3] p-0.5 rounded-md hover:bg-[#E9A23B]/20 transition-colors cursor-pointer"
                      title={`Ta bort ${person.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Typeahead Search Input */}
            <div ref={personDropdownRef} className="relative flex-1 min-w-[200px]">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#8D97A8] absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={personQuery}
                  onChange={(e) => setPersonQuery(e.target.value)}
                  onFocus={() => personResults.length > 0 && setIsPersonDropdownOpen(true)}
                  placeholder={
                    selectedPersons.length > 0
                      ? 'Lägg till fler skådespelare...'
                      : 'Sök skådespelare (t.ex. Pedro Pascal)...'
                  }
                  style={{ fontSize: '16px' }}
                  className="w-full bg-[#0F1218] border border-[#2B3443] focus:border-[#E9A23B] rounded-xl pl-9 pr-8 py-2 text-xs text-[#ECE9E3] placeholder-[#8D97A8] focus:outline-none transition-colors"
                />
                {isSearchingPerson ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#E9A23B] animate-spin absolute right-3 pointer-events-none" />
                ) : personQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPersonQuery('');
                      setPersonResults([]);
                    }}
                    className="absolute right-2.5 text-[#8D97A8] hover:text-[#ECE9E3] p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>

              {/* Live Dropdown Results */}
              {isPersonDropdownOpen && personResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1.5 bg-[#171C25] border border-[#2B3443] rounded-2xl shadow-2xl overflow-hidden z-50 divide-y divide-[#2B3443]/60 max-h-60 overflow-y-auto">
                  {personResults.map((actor) => {
                    const isAlreadySelected = selectedPersons.some((p) => p.id === actor.id);
                    const knownFor = (actor.known_for || [])
                      .map((k) => k.title || k.name)
                      .filter(Boolean)
                      .slice(0, 2)
                      .join(', ');

                    return (
                      <button
                        key={actor.id}
                        type="button"
                        disabled={isAlreadySelected}
                        onClick={() => handleAddPerson(actor)}
                        className={`w-full p-2.5 flex items-center gap-2.5 transition-colors text-left cursor-pointer ${
                          isAlreadySelected
                            ? 'opacity-40 cursor-not-allowed bg-[#0F1218]/40'
                            : 'hover:bg-[#1E2531]'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-[#0F1218] border border-[#2B3443] flex-shrink-0 flex items-center justify-center">
                          {actor.profile_path ? (
                            <img
                              src={getImageUrl(actor.profile_path, 'w300')}
                              alt={actor.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-4 h-4 text-[#8D97A8]" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-xs font-bold text-[#ECE9E3] truncate">{actor.name}</p>
                            {actor.known_for_department &&
                              DEPARTMENT_LABELS[actor.known_for_department] && (
                                <span className="text-[10px] font-medium text-[#8D97A8] flex-shrink-0">
                                  · {DEPARTMENT_LABELS[actor.known_for_department]}
                                </span>
                              )}
                          </div>
                          {knownFor && (
                            <p className="text-[10px] text-[#8D97A8] truncate mt-0.5">
                              Känd för: {knownFor}
                            </p>
                          )}
                        </div>
                        {isAlreadySelected ? (
                          <span className="text-[10px] text-[#8D97A8] font-medium">Vald</span>
                        ) : (
                          <span className="text-xs text-[#E9A23B] font-bold">+ Välj</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Grid of standard filters: Format, År / Decennium, Originalspråk, Lägsta betyg */}
      <div
        className={
          hideMediaType
            ? 'grid grid-cols-1 sm:grid-cols-3 gap-3'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
        }
      >
        {/* Format */}
        {!hideMediaType && (
          <div>
            <label className="block text-[11px] font-semibold text-[#8D97A8] mb-1.5">
              Format
            </label>
            <div className="flex bg-[#0F1218] p-1 rounded-xl border border-[#2B3443]">
              <button
                type="button"
                onClick={() => onMediaTypeChange('all')}
                className={`flex-1 py-1.5 text-xs rounded-lg transition-colors cursor-pointer ${
                  mediaType === 'all'
                    ? 'bg-[#E9A23B] text-[#0F1218] font-bold shadow-sm'
                    : 'text-[#8D97A8] hover:text-[#ECE9E3] font-medium'
                }`}
              >
                Alla
              </button>
              <button
                type="button"
                onClick={() => onMediaTypeChange('movie')}
                className={`flex-1 py-1.5 text-xs rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  mediaType === 'movie'
                    ? 'bg-[#E9A23B] text-[#0F1218] font-bold shadow-sm'
                    : 'text-[#8D97A8] hover:text-[#ECE9E3] font-medium'
                }`}
              >
                <Film className={`w-3 h-3 ${mediaType === 'movie' ? 'text-[#0F1218]' : 'text-[#E9A23B]'}`} />
                <span>Film</span>
              </button>
              <button
                type="button"
                onClick={() => onMediaTypeChange('tv')}
                className={`flex-1 py-1.5 text-xs rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  mediaType === 'tv'
                    ? 'bg-[#E9A23B] text-[#0F1218] font-bold shadow-sm'
                    : 'text-[#8D97A8] hover:text-[#ECE9E3] font-medium'
                }`}
              >
                <Tv className={`w-3 h-3 ${mediaType === 'tv' ? 'text-[#0F1218]' : 'text-[#6FA98A]'}`} />
                <span>Serie</span>
              </button>
            </div>
          </div>
        )}

        {/* År / Decennium */}
        <div>
          <label className="block text-[11px] font-semibold text-[#8D97A8] mb-1.5">
            År / Decennium
          </label>
          <select
            value={year || ''}
            onChange={(e) => onYearChange(e.target.value || null)}
            className="w-full bg-[#0F1218] border border-[#2B3443] rounded-xl px-3 py-2 text-xs text-[#ECE9E3] focus:outline-none focus:border-[#E9A23B] cursor-pointer"
          >
            <option value="">Alla år</option>
            <optgroup label="Decennium">
              {DECADE_OPTIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Enskilt år">
              {EXACT_YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        {/* Originalspråk */}
        <div>
          <label className="block text-[11px] font-semibold text-[#8D97A8] mb-1.5">
            Originalspråk
          </label>
          <select
            value={originalLanguage || ''}
            onChange={(e) => onOriginalLanguageChange(e.target.value || null)}
            className="w-full bg-[#0F1218] border border-[#2B3443] rounded-xl px-3 py-2 text-xs text-[#ECE9E3] focus:outline-none focus:border-[#E9A23B] cursor-pointer"
          >
            {LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.value || 'all'} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        {/* Lägsta betyg */}
        <div>
          <label className="block text-[11px] font-semibold text-[#8D97A8] mb-1.5">
            Lägsta betyg
          </label>
          <div className="flex bg-[#0F1218] p-1 rounded-xl border border-[#2B3443]">
            {[
              { label: 'Alla', val: null },
              { label: '★ 6+', val: 6 },
              { label: '★ 7+', val: 7 },
              { label: '★ 8+', val: 8 },
            ].map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => onMinRatingChange(r.val)}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  minRating === r.val ? 'bg-[#E9A23B] text-[#0F1218] font-bold' : 'text-[#8D97A8] hover:text-[#ECE9E3]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Genrer (multi-select pills, max 3) */}
        <div className="col-span-full pt-3 border-t border-[#2B3443]/60">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <label className="text-[11px] font-semibold text-[#8D97A8]">Genrer</label>
              {genreIds.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E9A23B]/15 text-[#E9A23B] border border-[#E9A23B]/30 whitespace-nowrap">
                  {genreIds.length}/{MAX_GENRES} valda
                  {genreIds.length >= 2 && ' · Matchar alla'}
                </span>
              )}
            </div>
            {genreIds.length > 0 && (
              <button
                type="button"
                onClick={() => onGenresChange([])}
                className="px-2 py-0.5 rounded-full text-[11px] font-semibold text-[#8D97A8] hover:text-[#ECE9E3] bg-[#0F1218] hover:bg-[#1E2531] border border-[#2B3443] transition-colors cursor-pointer"
              >
                Rensa
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {MOCK_GENRES.filter(
              (g) => (g.id !== 10765 && g.id !== 10759) || genreIds.includes(g.id)
            ).map((g) => {
              const isSelected = genreIds.includes(g.id);
              const isDisabled = !isSelected && genreIds.length >= MAX_GENRES;
              return (
                <button
                  key={g.id}
                  type="button"
                  disabled={isDisabled}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (isSelected) {
                      onGenresChange(genreIds.filter((id) => id !== g.id));
                    } else if (genreIds.length < MAX_GENRES) {
                      onGenresChange([...genreIds, g.id]);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all ${
                    isSelected
                      ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] font-bold shadow-sm cursor-pointer'
                      : isDisabled
                      ? 'bg-[#0F1218] text-[#8D97A8] border-[#2B3443] opacity-45 cursor-not-allowed'
                      : 'bg-[#0F1218] text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3] hover:border-[#8D97A8] cursor-pointer'
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Streamingtjänster (om callback är tillhandahållen) */}
        {onProviderChange && (
          <div className="col-span-full pt-3 border-t border-[#2B3443]/60">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="text-[11px] font-semibold text-[#8D97A8]">
                Streamingtjänster i Sverige
              </label>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {providersLoaded && activeProviderIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onProviderChange(isMyServicesSelected ? [] : activeProviderIds)
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer active:scale-95 ${
                      isMyServicesSelected
                        ? 'bg-[#6FA98A] text-[#0F1218] border-[#6FA98A] shadow-sm shadow-[#6FA98A]/20'
                        : 'bg-[#6FA98A]/10 text-[#6FA98A] border-[#6FA98A]/35 hover:bg-[#6FA98A]/20'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    <span>Mina tjänster ({activeProviderIds.length})</span>
                  </button>
                )}
                {providerIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onProviderChange([])}
                    className="px-2 py-1 rounded-full text-[11px] font-semibold text-[#8D97A8] hover:text-[#ECE9E3] bg-[#0F1218] hover:bg-[#1E2531] border border-[#2B3443] transition-colors cursor-pointer"
                  >
                    Alla
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SWEDISH_STREAMING_PROVIDERS.map((p) => {
                const isSelected = providerIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        onProviderChange(providerIds.filter((id) => id !== p.id));
                      } else {
                        onProviderChange([...providerIds, p.id]);
                      }
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] font-bold shadow-sm'
                        : 'bg-[#0F1218] text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3] hover:border-[#8D97A8]'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded overflow-hidden flex-shrink-0">
                      <img src={getImageUrl(p.logo_path, 'w300')} alt={p.name} className="w-full h-full object-cover" />
                    </span>
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. Sortering & Återställ row */}
      <div className="pt-2 border-t border-[#2B3443]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#8D97A8]">Sortera efter:</span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Mest populära', value: 'popularity.desc' },
              { label: 'Högst betyg', value: 'vote_average.desc' },
              { label: 'Nyast utgivning', value: 'primary_release_date.desc' },
              { label: 'Klassiker / Äldst', value: 'primary_release_date.asc' },
            ].map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => onSortChange(s.value)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  sortBy === s.value
                    ? 'bg-[#E9A23B]/15 text-[#E9A23B] border border-[#E9A23B]/40'
                    : 'bg-[#0F1218] text-[#8D97A8] hover:text-[#ECE9E3] border border-[#2B3443]/70'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs text-[#8D97A8] hover:text-[#E9A23B] transition-colors cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{embedded ? 'Rensa fler filter' : 'Återställ alla filter'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
