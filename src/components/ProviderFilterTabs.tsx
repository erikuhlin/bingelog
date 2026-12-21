'use client';

import React, { useState } from 'react';
import { SWEDISH_STREAMING_PROVIDERS, getImageUrl } from '@/lib/tmdb';
import { Sparkles, Check } from 'lucide-react';
import { useUserProviders } from '@/context/UserProvidersContext';

interface ProviderFilterTabsProps {
  selectedProviderIds: number[];
  onSelectProvider: (providerIds: number[]) => void;
  layout?: 'scroll' | 'wrap';
  hidePresetPills?: boolean;
}

export function ProviderLogo({
  logoPath,
  name,
  bg,
  size = 'md',
}: {
  logoPath: string;
  name: string;
  bg?: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const [imgError, setImgError] = useState(false);

  const sizeClasses =
    size === 'xs'
      ? 'w-3.5 h-3.5 rounded-sm text-[8px]'
      : size === 'sm'
      ? 'w-4 h-4 rounded-sm text-[9px]'
      : 'w-5 h-5 rounded-md text-[10px]';

  if (imgError || !logoPath) {
    return (
      <div
        className={`${sizeClasses} ${bg || 'bg-[#1E2531]'} text-white font-bold flex items-center justify-center flex-shrink-0 shadow-inner`}
      >
        {name.slice(0, 1)}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} overflow-hidden bg-[#0F1218] flex-shrink-0 flex items-center justify-center shadow-sm`}
    >
      <img
        src={getImageUrl(logoPath, 'w300')}
        alt={name}
        className="w-full h-full object-cover"
        onError={() => setImgError(true)}
      />
    </div>
  );
}

export default function ProviderFilterTabs({
  selectedProviderIds,
  onSelectProvider,
  layout = 'scroll',
  hidePresetPills = false,
}: ProviderFilterTabsProps) {
  const { activeProviderIds, isLoaded } = useUserProviders();

  const toggle = (id: number) => {
    if (selectedProviderIds.includes(id)) {
      onSelectProvider(selectedProviderIds.filter((p) => p !== id));
    } else {
      onSelectProvider([...selectedProviderIds, id]);
    }
  };

  const isNoneSelected = selectedProviderIds.length === 0;
  const activeSet = new Set(activeProviderIds);
  const isMyServicesSelected =
    isLoaded &&
    activeProviderIds.length > 0 &&
    selectedProviderIds.length === activeSet.size &&
    selectedProviderIds.every((id) => activeSet.has(id));

  const isWrap = layout === 'wrap';

  const content = (
    <>
      {!hidePresetPills && (
        <>
          {/* All providers pill */}
          <button
            type="button"
            onClick={() => onSelectProvider([])}
            className={`flex items-center gap-2 ${
              isWrap
                ? 'px-2.5 py-1.5 rounded-xl'
                : 'px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl'
            } text-xs font-bold whitespace-nowrap transition-all flex-shrink-0 cursor-pointer active:scale-95 ${
              isNoneSelected
                ? 'bg-[#E9A23B] text-[#0F1218] shadow-md shadow-[#E9A23B]/25 border border-[#E9A23B]'
                : 'bg-[#171C25] text-[#8D97A8] hover:text-[#ECE9E3] hover:bg-[#1E2531] border border-[#2B3443]'
            }`}
          >
            <Sparkles
              className={`w-3.5 h-3.5 ${isNoneSelected ? 'text-[#0F1218]' : 'text-[#E9A23B]'}`}
            />
            <span>Alla streamingtjänster</span>
          </button>

          {/* User's active services shortcut pill */}
          {isLoaded && activeProviderIds.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectProvider(isMyServicesSelected ? [] : activeProviderIds)}
              className={`flex items-center gap-1.5 ${
                isWrap
                  ? 'px-2.5 py-1.5 rounded-xl'
                  : 'px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl'
              } text-xs font-bold whitespace-nowrap transition-all flex-shrink-0 border cursor-pointer active:scale-95 ${
                isMyServicesSelected
                  ? 'bg-[#6FA98A] text-[#0F1218] border-[#6FA98A] shadow-md shadow-[#6FA98A]/25'
                  : 'bg-[#171C25] text-[#6FA98A] border-[#6FA98A]/40 hover:bg-[#1E2531]'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Mina tjänster ({activeProviderIds.length})</span>
            </button>
          )}
        </>
      )}

      {/* Streaming services — multi-select */}
      {SWEDISH_STREAMING_PROVIDERS.map((provider) => {
        const isSelected = selectedProviderIds.includes(provider.id);

        return (
          <button
            key={provider.id}
            type="button"
            onClick={() => toggle(provider.id)}
            className={`flex items-center ${
              isWrap
                ? 'gap-1.5 px-2.5 py-1.5 rounded-xl'
                : 'gap-2 sm:gap-2.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl'
            } text-xs whitespace-nowrap transition-all flex-shrink-0 border cursor-pointer active:scale-95 ${
              isSelected
                ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] font-bold shadow-sm shadow-[#E9A23B]/20'
                : isWrap
                ? 'bg-[#0F1218] text-[#ECE9E3]/90 border-[#2B3443] hover:border-[#E9A23B]/50 hover:bg-[#1E2531] font-semibold'
                : 'bg-[#171C25] text-[#ECE9E3] border-[#2B3443] hover:border-[#E9A23B]/50 hover:bg-[#1E2531] font-bold'
            }`}
          >
            <ProviderLogo
              logoPath={provider.logo_path}
              name={provider.name}
              bg={provider.bg}
              size={isWrap ? 'sm' : 'md'}
            />
            <span>{provider.name}</span>
          </button>
        );
      })}
    </>
  );

  if (isWrap) {
    return <div className="flex flex-wrap items-center gap-1.5">{content}</div>;
  }

  return (
    <div className="w-full max-w-full overflow-x-auto pb-2 scrollbar-none overscroll-x-contain">
      <div className="flex items-center gap-2 w-max min-w-full py-0.5">{content}</div>
    </div>
  );
}
