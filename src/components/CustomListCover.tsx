'use client';

import React from 'react';
import { Trophy, Layers } from 'lucide-react';
import { CustomList } from '@/lib/types';
import { getBackdropUrl, getImageUrl } from '@/lib/tmdb';

interface RankBadgeProps {
  rank: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export function RankBadge({ rank, size = 'md', className = '' }: RankBadgeProps) {
  const sizeClasses: Record<NonNullable<RankBadgeProps['size']>, string> = {
    xs: 'min-w-[18px] h-[18px] px-1 text-[9px] rounded-md',
    sm: 'min-w-[22px] h-[22px] px-1.5 text-[10px] rounded-md',
    md: 'min-w-[28px] h-[28px] px-1.5 text-xs rounded-lg',
    lg: 'min-w-[36px] h-[36px] px-2 text-sm rounded-xl',
  };

  let toneClasses =
    'bg-[#1E2531] text-[#ECE9E3] border border-[#2B3443] shadow-sm';
  if (rank === 1) {
    toneClasses =
      'bg-gradient-to-br from-[#F7D16B] via-[#E9A23B] to-[#B5721E] text-[#0F1218] border border-[#FBE399]/70 shadow-md shadow-[#E9A23B]/25';
  } else if (rank === 2) {
    toneClasses =
      'bg-gradient-to-br from-[#F1F5F9] via-[#CBD5E1] to-[#94A3B8] text-[#0F1218] border border-white/60 shadow-md shadow-black/30';
  } else if (rank === 3) {
    toneClasses =
      'bg-gradient-to-br from-[#E2A878] via-[#C67F45] to-[#8C5327] text-[#0F1218] border border-[#F0C8A3]/60 shadow-md shadow-black/30';
  }

  return (
    <span
      className={`inline-flex items-center justify-center font-black tracking-tight tabular-nums leading-none flex-shrink-0 ${sizeClasses[size]} ${toneClasses} ${className}`}
      aria-label={`Plats ${rank}`}
    >
      #{rank}
    </span>
  );
}

interface CustomListCoverProps {
  list: CustomList;
  variant?: 'card' | 'mini';
  className?: string;
}

export default function CustomListCover({
  list,
  variant = 'card',
  className = '',
}: CustomListCoverProps) {
  const topItems = list.items.slice(0, 3);

  if (variant === 'mini') {
    if (topItems.length === 0) {
      return (
        <div
          className={`w-14 h-11 rounded-xl bg-gradient-to-br from-[#1E2531] to-[#0F1218] border border-[#2B3443] flex items-center justify-center flex-shrink-0 ${className}`}
        >
          {list.is_ranked ? (
            <Trophy className="w-4 h-4 text-[#E9A23B]/80" />
          ) : (
            <Layers className="w-4 h-4 text-[#6FA98A]/80" />
          )}
        </div>
      );
    }

    return (
      <div
        className={`relative w-14 h-11 rounded-xl overflow-hidden bg-[#0F1218] border border-[#2B3443] flex items-center justify-center flex-shrink-0 ${className}`}
      >
        <div className="flex items-center justify-center -space-x-2.5 w-full h-full px-1">
          {topItems.map((item, idx) => (
            <div
              key={`${item.media_type}-${item.tmdb_id}`}
              className="w-7 h-10 rounded-md overflow-hidden border border-[#0F1218] bg-[#171C25] shadow-md flex-shrink-0"
              style={{ zIndex: topItems.length - idx }}
            >
              <img
                src={getImageUrl(item.poster_path, 'w300')}
                alt={item.title}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Card variant: aspect-[16/9]
  if (topItems.length === 0) {
    return (
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br ${
          list.is_ranked
            ? 'from-[#231D15] via-[#171C25] to-[#0F1218]'
            : 'from-[#162120] via-[#171C25] to-[#0F1218]'
        } flex items-center justify-center ${className}`}
      >
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_50%_35%,#E9A23B_0%,transparent_60%)]" />
        <div
          className={`relative w-12 h-12 rounded-2xl border flex items-center justify-center ${
            list.is_ranked
              ? 'bg-[#E9A23B]/10 border-[#E9A23B]/30 text-[#E9A23B]'
              : 'bg-[#6FA98A]/10 border-[#6FA98A]/30 text-[#6FA98A]'
          }`}
        >
          {list.is_ranked ? (
            <Trophy className="w-6 h-6" />
          ) : (
            <Layers className="w-6 h-6" />
          )}
        </div>
      </div>
    );
  }

  if (topItems.length === 1) {
    const single = topItems[0];
    return (
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden bg-[#0F1218] ${className}`}
      >
        {single.backdrop_path ? (
          <img
            src={getBackdropUrl(single.backdrop_path, 'w780')}
            alt={single.title}
            loading="lazy"
            className="w-full h-full object-cover opacity-55 scale-105"
          />
        ) : (
          <img
            src={getImageUrl(single.poster_path, 'w500')}
            alt={single.title}
            loading="lazy"
            className="w-full h-full object-cover opacity-35 blur-md scale-110"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#171C25] via-[#0F1218]/40 to-[#0F1218]/30" />
        <div className="absolute inset-0 flex items-center justify-center p-3">
          <div className="relative h-full aspect-[2/3] rounded-xl overflow-hidden border border-[#2B3443] shadow-2xl bg-[#0F1218]">
            <img
              src={getImageUrl(single.poster_path, 'w500')}
              alt={single.title}
              loading="lazy"
              className="w-full h-full object-cover"
            />
            {list.is_ranked && (
              <RankBadge
                rank={1}
                size="xs"
                className="absolute bottom-1.5 left-1.5"
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  if (topItems.length === 2) {
    return (
      <div
        className={`relative aspect-[16/9] w-full overflow-hidden bg-[#0F1218] grid grid-cols-2 gap-0.5 ${className}`}
      >
        {topItems.map((item, idx) => (
          <div key={`${item.media_type}-${item.tmdb_id}`} className="relative w-full h-full overflow-hidden bg-[#171C25]">
            <img
              src={getImageUrl(item.poster_path, 'w500')}
              alt={item.title}
              loading="lazy"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#171C25]/90 via-transparent to-transparent pointer-events-none" />
            {list.is_ranked && (
              <RankBadge
                rank={idx + 1}
                size="xs"
                className="absolute bottom-2 left-2 z-10"
              />
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[16/9] w-full overflow-hidden bg-[#0F1218] grid grid-cols-3 gap-0.5 ${className}`}
    >
      {topItems.map((item, idx) => (
        <div key={`${item.media_type}-${item.tmdb_id}`} className="relative w-full h-full overflow-hidden bg-[#171C25]">
          <img
            src={getImageUrl(item.poster_path, 'w500')}
            alt={item.title}
            loading="lazy"
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#171C25]/90 via-transparent to-transparent pointer-events-none" />
          {list.is_ranked && (
            <RankBadge
              rank={idx + 1}
              size="xs"
              className="absolute bottom-2 left-2 z-10"
            />
          )}
        </div>
      ))}
    </div>
  );
}
