'use client';

import React, { useMemo } from 'react';
import { Layers } from 'lucide-react';
import { MediaCollection } from '@/lib/types';
import { useWatchedMediaIds } from '@/lib/useWatchedMediaIds';
import MediaCard from './MediaCard';

interface DetailCollectionSectionProps {
  collection: MediaCollection;
  currentMovieId: number;
}

export default function DetailCollectionSection({
  collection,
  currentMovieId,
}: DetailCollectionSectionProps) {
  const { watchedKeys } = useWatchedMediaIds();

  const watchedInCollection = useMemo(
    () => collection.parts.filter((part) => watchedKeys.has(`movie-${part.id}`)).length,
    [collection.parts, watchedKeys]
  );

  if (collection.parts.length < 2) return null;

  return (
    <section id="filmserie" className="scroll-mt-20 space-y-4 pt-4 border-t border-[#2B3443]">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Layers className="w-5 h-5 text-[#E9A23B]" />
          <h2 className="text-lg md:text-xl font-bold text-[#ECE9E3] tracking-tight">
            Ingår i {collection.name}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-[#1E2531] border border-[#2B3443] text-[11px] font-semibold text-[#8D97A8]">
            {collection.parts.length} filmer
          </span>
        </div>

        {watchedInCollection > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-[#6FA98A]/15 border border-[#6FA98A]/35 text-[11px] font-bold text-[#6FA98A]">
            {watchedInCollection}/{collection.parts.length} sedda
          </span>
        )}
      </div>

      {collection.overview && (
        <p className="text-xs sm:text-sm text-[#8D97A8] max-w-3xl leading-relaxed">
          {collection.overview}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 md:gap-6">
        {collection.parts.map((part, idx) => {
          const isCurrent = part.id === currentMovieId;
          const subtitle = isCurrent ? `Del ${idx + 1} · Visas nu` : `Del ${idx + 1}`;
          return (
            <div
              key={`collection-${part.id}`}
              className={
                isCurrent
                  ? 'rounded-2xl ring-2 ring-[#E9A23B] ring-offset-2 ring-offset-[#0F1218]'
                  : undefined
              }
            >
              <MediaCard item={part} subtitle={subtitle} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
