'use client';

import React, { useMemo, useState } from 'react';
import { Sparkles, Check, EyeOff } from 'lucide-react';
import { MediaItem } from '@/lib/types';
import { useUserProviders } from '@/context/UserProvidersContext';
import { useWatchedMediaIds } from '@/lib/useWatchedMediaIds';
import { normalizeSwedishProviderId } from '@/lib/streamingServices';
import MediaCard from './MediaCard';

interface DetailRecommendationsSectionProps {
  items: MediaItem[];
  title: string;
}

export default function DetailRecommendationsSection({
  items,
  title,
}: DetailRecommendationsSectionProps) {
  const { activeProviderIds, isLoaded } = useUserProviders();
  const { watchedKeys, watchedCount } = useWatchedMediaIds();
  const [onlyMyServices, setOnlyMyServices] = useState(false);
  const [hideWatched, setHideWatched] = useState(false);

  const activeSet = useMemo(
    () => new Set(activeProviderIds.map((id) => normalizeSwedishProviderId(id))),
    [activeProviderIds]
  );

  const myServicesCount = useMemo(() => {
    if (activeSet.size === 0) return 0;
    return items.filter((item) =>
      (item.watch_providers || []).some((p) =>
        activeSet.has(normalizeSwedishProviderId(p.provider_id, p.provider_name))
      )
    ).length;
  }, [items, activeSet]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (onlyMyServices && activeSet.size > 0) {
        const matchesProvider = (item.watch_providers || []).some((p) =>
          activeSet.has(normalizeSwedishProviderId(p.provider_id, p.provider_name))
        );
        if (!matchesProvider) return false;
      }
      if (hideWatched && watchedKeys.has(`${item.media_type}-${item.id}`)) {
        return false;
      }
      return true;
    });
  }, [items, onlyMyServices, activeSet, hideWatched, watchedKeys]);

  if (!items || items.length === 0) return null;

  const hasProviderToggle = isLoaded && activeProviderIds.length > 0;
  const hasWatchedToggle = watchedCount > 0 || hideWatched;

  return (
    <section id="liknande" className="scroll-mt-20 space-y-4 pt-4 border-t border-[#2B3443]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#E9A23B]" />
          <h2 className="text-lg md:text-xl font-bold text-[#ECE9E3] tracking-tight">
            Liknande titlar du kanske gillar
          </h2>
          <span className="text-xs sm:text-sm font-semibold text-[#8D97A8]">
            ({filteredItems.length})
          </span>
        </div>

        {(hasProviderToggle || hasWatchedToggle) && (
          <div className="flex flex-wrap items-center gap-2">
            {hasProviderToggle && (
              <button
                type="button"
                onClick={() => setOnlyMyServices((prev) => !prev)}
                aria-pressed={onlyMyServices}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer active:scale-95 ${
                  onlyMyServices
                    ? 'bg-[#6FA98A] text-[#0F1218] border-[#6FA98A] font-bold shadow-sm shadow-[#6FA98A]/20'
                    : 'bg-[#6FA98A]/10 text-[#6FA98A] border-[#6FA98A]/35 hover:bg-[#6FA98A]/20'
                }`}
              >
                {onlyMyServices && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                <span>På mina tjänster ({myServicesCount})</span>
              </button>
            )}

            {hasWatchedToggle && (
              <button
                type="button"
                onClick={() => setHideWatched((prev) => !prev)}
                aria-pressed={hideWatched}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer active:scale-95 ${
                  hideWatched
                    ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] font-bold shadow-sm shadow-[#E9A23B]/20'
                    : 'bg-[#171C25] text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3] hover:border-[#E9A23B]/50'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Dölj sedda</span>
              </button>
            )}
          </div>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-[#171C25] border border-[#2B3443] rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm text-[#8D97A8]">
            Inga av de liknande titlarna för {title} matchar filtret just nu.
          </p>
          <button
            type="button"
            onClick={() => {
              setOnlyMyServices(false);
              setHideWatched(false);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2B3443]/60 hover:bg-[#2B3443] text-[#ECE9E3] text-xs font-semibold transition-colors cursor-pointer"
          >
            Visa alla liknande titlar
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 md:gap-6">
          {filteredItems.map((item) => (
            <MediaCard key={`rec-${item.media_type}-${item.id}`} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}
