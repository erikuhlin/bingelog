'use client';

import React, { useMemo, useState } from 'react';
import { Play, Share2, Check, ListPlus, ListChecks } from 'lucide-react';
import { MediaType, Video } from '@/lib/types';
import { useCustomLists, getListsContainingMedia } from '@/lib/useCustomLists';
import StatusSelector from './StatusSelector';
import TrailerModal from './TrailerModal';
import AddToListModal from './AddToListModal';

interface MediaActionsBarProps {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseYear?: string;
  trailerVideo?: Video;
  className?: string;
}

export default function MediaActionsBar({
  tmdbId,
  mediaType,
  title,
  posterPath,
  backdropPath,
  releaseYear,
  trailerVideo,
  className = '',
}: MediaActionsBarProps) {
  const { lists } = useCustomLists();
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [listModalOpen, setListModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const matchingLists = useMemo(
    () => getListsContainingMedia(lists, tmdbId, mediaType),
    [lists, tmdbId, mediaType]
  );

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      if (navigator.share) {
        navigator.share({
          title: `${title} på Bingelog`,
          url: window.location.href,
        }).catch(() => {});
      } else {
        navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  return (
    <div className={`flex flex-wrap items-center gap-2.5 w-full ${className}`}>
      {/* Status Selector with Rating */}
      <div className="flex-1 min-w-[130px]">
        <StatusSelector
          tmdbId={tmdbId}
          mediaType={mediaType}
          title={title}
          posterPath={posterPath}
          backdropPath={backdropPath}
          showRating={true}
        />
      </div>

      {/* Add to Custom List Button */}
      <button
        type="button"
        onClick={() => setListModalOpen(true)}
        title={
          matchingLists.length > 0
            ? `I ${matchingLists.length} ${matchingLists.length === 1 ? 'lista' : 'listor'} – klicka för att hantera`
            : 'Lägg till i egen lista'
        }
        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border shadow-sm transition-all hover:scale-105 active:scale-95 cursor-pointer ${
          matchingLists.length > 0
            ? 'bg-[#E9A23B]/15 hover:bg-[#E9A23B]/25 text-[#E9A23B] border-[#E9A23B]/45'
            : 'bg-[#1E2531] hover:bg-[#2B3443] text-[#ECE9E3] border-[#2B3443]'
        }`}
      >
        {matchingLists.length > 0 ? (
          <ListChecks className="w-3.5 h-3.5" />
        ) : (
          <ListPlus className="w-3.5 h-3.5 text-[#E9A23B]" />
        )}
        <span>Lista</span>
        {matchingLists.length > 0 && (
          <span className="px-1.5 py-0.2 rounded-md bg-[#E9A23B] text-[#0F1218] text-[10px] font-black leading-tight">
            {matchingLists.length}
          </span>
        )}
      </button>

      {/* Trailer Button if available */}
      {trailerVideo && (
        <>
          <button
            type="button"
            onClick={() => setTrailerOpen(true)}
            className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#1E2531] hover:bg-[#2B3443] text-[#ECE9E3] text-xs font-semibold border border-[#2B3443] shadow-sm transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current text-[#E9A23B]" />
            <span>Trailer</span>
          </button>

          <TrailerModal
            video={trailerVideo}
            isOpen={trailerOpen}
            onClose={() => setTrailerOpen(false)}
          />
        </>
      )}

      {/* Share / Copy Link Button */}
      <button
        type="button"
        onClick={handleShare}
        title="Dela titel"
        className="p-2 rounded-xl bg-[#1E2531] hover:bg-[#2B3443] text-[#8D97A8] hover:text-[#ECE9E3] border border-[#2B3443] transition-colors cursor-pointer"
      >
        {copied ? <Check className="w-4 h-4 text-[#6FA98A]" /> : <Share2 className="w-4 h-4" />}
      </button>

      <AddToListModal
        isOpen={listModalOpen}
        onClose={() => setListModalOpen(false)}
        media={{
          tmdb_id: tmdbId,
          media_type: mediaType,
          title,
          poster_path: posterPath,
          backdrop_path: backdropPath,
          release_year: releaseYear || null,
        }}
      />
    </div>
  );
}
