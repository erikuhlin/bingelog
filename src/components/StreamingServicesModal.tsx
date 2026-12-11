'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Tv, Check, X, RotateCcw } from 'lucide-react';
import { SWEDISH_STREAMING_PROVIDERS, getImageUrl } from '@/lib/tmdb';
import { FREE_SWEDISH_PROVIDER_IDS } from '@/lib/streamingServices';
import { useUserProviders } from '@/context/UserProvidersContext';
import { useAuth } from '@/context/AuthContext';

function ModalProviderLogo({
  logoPath,
  name,
  bg,
}: {
  logoPath: string;
  name: string;
  bg?: string;
}) {
  const [imgError, setImgError] = useState(false);

  if (imgError || !logoPath) {
    return (
      <div
        className={`w-9 h-9 rounded-xl ${
          bg || 'bg-[#1E2531]'
        } text-white font-bold text-sm flex items-center justify-center flex-shrink-0 shadow-inner`}
      >
        {name.slice(0, 1)}
      </div>
    );
  }

  return (
    <div className="w-9 h-9 rounded-xl overflow-hidden bg-[#0F1218] border border-[#2B3443] flex-shrink-0 shadow-sm">
      <img
        src={getImageUrl(logoPath, 'w300')}
        alt={name}
        className="w-full h-full object-cover"
        onError={() => setImgError(true)}
      />
    </div>
  );
}

const emptySubscribe = () => () => {};

export default function StreamingServicesModal() {
  const { user } = useAuth();
  const {
    activeProviderIds,
    modalOpen,
    toggleProvider,
    setActiveProviders,
    isProviderActive,
    closeProvidersModal,
  } = useUserProviders();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!modalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeProvidersModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [modalOpen, closeProvidersModal]);

  if (!modalOpen || !mounted || typeof document === 'undefined') {
    return null;
  }

  const activeCount = activeProviderIds.length;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={closeProvidersModal}
      role="dialog"
      aria-modal="true"
      aria-labelledby="streaming-services-modal-title"
    >
      <div
        className="w-full sm:max-w-lg bg-[#171C25] border border-[#2B3443] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-200 text-left max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#2B3443]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E9A23B]/15 border border-[#E9A23B]/30 text-[#E9A23B] flex items-center justify-center flex-shrink-0">
              <Tv className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="streaming-services-modal-title"
                className="text-base sm:text-lg font-black text-[#ECE9E3] tracking-tight"
              >
                Mina streamingtjänster
              </h2>
              <p className="text-xs text-[#8D97A8] mt-0.5 leading-relaxed">
                Välj vilka tjänster du har aktiva just nu för att se vad du kan titta på direkt och vilka prenumerationer du behöver.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeProvidersModal}
            aria-label="Stäng"
            className="w-8 h-8 rounded-full bg-[#1E2531] text-[#8D97A8] hover:text-[#ECE9E3] border border-[#2B3443] flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Provider Grid */}
        <div className="py-4 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {SWEDISH_STREAMING_PROVIDERS.map((provider) => {
              const active = isProviderActive(provider.id);
              const isFree = FREE_SWEDISH_PROVIDER_IDS.has(provider.id);

              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => toggleProvider(provider.id)}
                  aria-pressed={active}
                  className={`relative p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#6FA98A] bg-[#6FA98A]/12 ring-1 ring-[#6FA98A]/40 shadow-sm'
                      : 'bg-[#0F1218]/60 border-[#2B3443] hover:border-[#E9A23B]/50 hover:bg-[#1E2531]/60'
                  }`}
                >
                  <ModalProviderLogo
                    logoPath={provider.logo_path}
                    name={provider.name}
                    bg={provider.bg}
                  />
                  <div className="min-w-0 flex-1 pr-3">
                    <span className="block text-xs font-bold text-[#ECE9E3] truncate">
                      {provider.name}
                    </span>
                    {isFree && (
                      <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-bold text-emerald-300">
                        Gratis
                      </span>
                    )}
                  </div>

                  {active && (
                    <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#6FA98A] text-[#0F1218] flex items-center justify-center shadow-sm">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[#2B3443] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <span className="font-bold text-[#ECE9E3]">
              {activeCount === 0
                ? 'Inga aktiva tjänster valda'
                : activeCount === 1
                ? '1 aktiv tjänst'
                : `${activeCount} aktiva tjänster`}
            </span>
            <span className="text-[#8D97A8] ml-1.5">
              · {user ? 'Sparas på ditt konto' : 'Sparas lokalt'}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            {activeCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveProviders([])}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#8D97A8] hover:text-[#ECE9E3] bg-[#1E2531] border border-[#2B3443] hover:border-[#2B3443]/80 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Rensa</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeProvidersModal}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] shadow-md shadow-[#E9A23B]/20 transition-all cursor-pointer"
            >
              Klar
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
