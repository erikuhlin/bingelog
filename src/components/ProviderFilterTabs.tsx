'use client';

import React, { useState } from 'react';
import { SWEDISH_STREAMING_PROVIDERS, getImageUrl } from '@/lib/tmdb';
import { Sparkles, Check } from 'lucide-react';
import { useUserProviders } from '@/context/UserProvidersContext';

interface ProviderFilterTabsProps {
  selectedProviderIds: number[];
  onSelectProvider: (providerIds: number[]) => void;
}

function ProviderLogo({ logoPath, name, bg }: { logoPath: string; name: string; bg?: string }) {
  const [imgError, setImgError] = useState(false);

  if (imgError || !logoPath) {
    return (
      <div className={`w-5 h-5 rounded-md ${bg || 'bg-[#1E2531]'} text-white font-bold text-[10px] flex items-center justify-center flex-shrink-0 shadow-inner`}>
        {name.slice(0, 1)}
      </div>
    );
  }

  return (
    <div className="w-5 h-5 rounded-md overflow-hidden bg-[#0F1218] flex-shrink-0 flex items-center justify-center shadow-sm">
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

  return (
    <div className="w-full max-w-full overflow-x-auto pb-2 scrollbar-none overscroll-x-contain">
      <div className="flex items-center gap-2 w-max min-w-full py-0.5">
        {/* All providers pill */}
        <button
          type="button"
          onClick={() => onSelectProvider([])}
          className={`flex items-center gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex-shrink-0 cursor-pointer ${
            isNoneSelected
              ? 'bg-[#E9A23B] text-[#0F1218] shadow-lg shadow-[#E9A23B]/30 ring-2 ring-[#E9A23B]/50'
              : 'bg-[#171C25] text-[#8D97A8] hover:text-[#ECE9E3] hover:bg-[#1E2531] border border-[#2B3443]'
          }`}
        >
          <Sparkles className={`w-3.5 h-3.5 ${isNoneSelected ? 'text-[#0F1218]' : 'text-[#E9A23B]'}`} />
          <span>Alla streamingtjänster</span>
        </button>

        {/* User's active services shortcut pill */}
        {isLoaded && activeProviderIds.length > 0 && (
          <button
            type="button"
            onClick={() => onSelectProvider(isMyServicesSelected ? [] : activeProviderIds)}
            className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex-shrink-0 border cursor-pointer ${
              isMyServicesSelected
                ? 'bg-[#6FA98A] text-[#0F1218] border-[#6FA98A] shadow-lg shadow-[#6FA98A]/25 ring-2 ring-[#6FA98A]/40'
                : 'bg-[#171C25] text-[#6FA98A] border-[#6FA98A]/40 hover:bg-[#1E2531]'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Mina tjänster ({activeProviderIds.length})</span>
          </button>
        )}

        {/* Streaming services — multi-select */}
        {SWEDISH_STREAMING_PROVIDERS.map((provider) => {
          const isSelected = selectedProviderIds.includes(provider.id);

          return (
            <button
              key={provider.id}
              type="button"
              onClick={() => toggle(provider.id)}
              className={`flex items-center gap-2 sm:gap-2.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex-shrink-0 border ${
                isSelected
                  ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] shadow-lg ring-2 ring-[#E9A23B]/30 scale-105'
                  : 'bg-[#171C25] text-[#ECE9E3] border-[#2B3443] hover:border-[#E9A23B]/50 hover:bg-[#1E2531]'
              }`}
            >
              <ProviderLogo logoPath={provider.logo_path} name={provider.name} bg={provider.bg} />
              <span>{provider.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
