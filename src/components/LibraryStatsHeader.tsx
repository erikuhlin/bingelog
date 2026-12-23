'use client';

import React from 'react';
import { BarChart3, Clock, CheckCircle2, Film, Star, Layers } from 'lucide-react';

interface LibraryStatsHeaderProps {
  totalTitles: number;
  completedTitles: number;
  moviesCount: number;
  showsCount: number;
  totalWatchedEpisodes: number;
  totalRuntimeMinutes: number;
  averageRating?: number | null;
  ratedCount?: number;
  customListsCount?: number;
}

export default function LibraryStatsHeader({
  totalTitles,
  completedTitles,
  moviesCount,
  showsCount,
  totalWatchedEpisodes,
  totalRuntimeMinutes,
  averageRating = null,
  ratedCount = 0,
  customListsCount = 0,
}: LibraryStatsHeaderProps) {
  const formatRuntime = (mins: number) => {
    if (!mins || mins <= 0) return '0 h';
    if (mins < 60) return `${mins} min`;
    const days = Math.floor(mins / (24 * 60));
    const hours = Math.floor((mins % (24 * 60)) / 60);

    if (days > 0) {
      return hours > 0 ? `${days} d ${hours} h` : `${days} d`;
    }
    const remMins = mins % 60;
    return remMins > 0 ? `${hours} h ${remMins} m` : `${hours} h`;
  };

  const timeString = formatRuntime(totalRuntimeMinutes);
  const hasRatings =
    averageRating !== null && averageRating !== undefined && ratedCount > 0;

  return (
    <section
      aria-label="Min statistik"
      className="pt-6 border-t border-[#2B3443]/70"
    >
      <div className="flex items-center gap-2 mb-3">
        <BarChart3 className="w-4 h-4 text-[#8D97A8]" />
        <h2 className="text-sm font-bold text-[#ECE9E3] tracking-tight">
          Min statistik
        </h2>
      </div>

      <div className="rounded-2xl bg-[#141922] border border-[#2B3443]/70 p-4 sm:p-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* KPI 1: Watch time */}
          <div className="bg-[#0F1218]/60 border border-[#2B3443]/40 rounded-xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8D97A8]">
              <Clock className="w-3.5 h-3.5 text-[#E9A23B] flex-shrink-0" />
              <span>Sedd tid</span>
            </div>
            <p className="text-lg sm:text-xl font-black text-[#ECE9E3] tabular-nums mt-1.5 leading-tight">
              {timeString}
            </p>
            <p className="text-[11px] text-[#8D97A8] mt-1">
              Filmer & avsnitt
            </p>
          </div>

          {/* KPI 2: Watched episodes */}
          <div className="bg-[#0F1218]/60 border border-[#2B3443]/40 rounded-xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8D97A8]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#6FA98A] flex-shrink-0" />
              <span>Sedda avsnitt</span>
            </div>
            <p className="text-lg sm:text-xl font-black text-[#ECE9E3] tabular-nums mt-1.5 leading-tight">
              {totalWatchedEpisodes.toLocaleString('sv-SE')}
            </p>
            <p className="text-[11px] text-[#8D97A8] mt-1">
              {showsCount} {showsCount === 1 ? 'serie' : 'serier'} i biblioteket
            </p>
          </div>

          {/* KPI 3: Completed titles */}
          <div className="bg-[#0F1218]/60 border border-[#2B3443]/40 rounded-xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8D97A8]">
              <Film className="w-3.5 h-3.5 text-[#E9A23B] flex-shrink-0" />
              <span>Avklarade</span>
            </div>
            <p className="text-lg sm:text-xl font-black text-[#ECE9E3] tabular-nums mt-1.5 leading-tight">
              {completedTitles}
              <span className="text-sm font-semibold text-[#8D97A8] ml-1">
                / {totalTitles}
              </span>
            </p>
            <p className="text-[11px] text-[#8D97A8] mt-1">
              {moviesCount} {moviesCount === 1 ? 'film' : 'filmer'} · {showsCount}{' '}
              {showsCount === 1 ? 'serie' : 'serier'}
            </p>
          </div>

          {/* KPI 4: Average rating or Custom lists */}
          {hasRatings ? (
            <div className="bg-[#0F1218]/60 border border-[#2B3443]/40 rounded-xl p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8D97A8]">
                <Star className="w-3.5 h-3.5 text-[#E9A23B] flex-shrink-0" />
                <span>Snittbetyg</span>
              </div>
              <p className="text-lg sm:text-xl font-black text-[#ECE9E3] tabular-nums mt-1.5 leading-tight">
                {averageRating.toFixed(1)}
                <span className="text-sm font-semibold text-[#8D97A8] ml-1">
                  / 10
                </span>
              </p>
              <p className="text-[11px] text-[#8D97A8] mt-1">
                {ratedCount} betygsatta
              </p>
            </div>
          ) : (
            <div className="bg-[#0F1218]/60 border border-[#2B3443]/40 rounded-xl p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8D97A8]">
                <Layers className="w-3.5 h-3.5 text-[#6FA98A] flex-shrink-0" />
                <span>Egna listor</span>
              </div>
              <p className="text-lg sm:text-xl font-black text-[#ECE9E3] tabular-nums mt-1.5 leading-tight">
                {customListsCount}
              </p>
              <p className="text-[11px] text-[#8D97A8] mt-1">
                Topplistor & samlingar
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
