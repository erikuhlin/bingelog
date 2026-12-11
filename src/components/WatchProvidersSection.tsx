'use client';

import React, { useState } from 'react';
import { Tv, ExternalLink, Info, Check, Lock } from 'lucide-react';
import { WatchProvider } from '@/lib/types';
import { getImageUrl } from '@/lib/tmdb';
import { useUserProviders } from '@/context/UserProvidersContext';
import { normalizeSwedishProviderId } from '@/lib/streamingServices';

interface WatchProvidersSectionProps {
  providers?: {
    link?: string;
    flatrate?: WatchProvider[];
    rent?: WatchProvider[];
    buy?: WatchProvider[];
  };
  releaseService?: string;
  networks?: { id: number; name: string; logo_path: string | null }[];
  isUpcoming?: boolean;
  mediaType?: 'movie' | 'tv';
}

function ProviderItem({ p, isActive = false }: { p: WatchProvider; isActive?: boolean }) {
  const [imgErr, setImgErr] = useState(false);

  return (
    <div
      title={p.provider_name}
      className={`group flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-all shadow-sm ${
        isActive
          ? 'border-[#6FA98A]/70 bg-[#6FA98A]/10'
          : 'bg-[#1E2531] border-[#2B3443] hover:border-[#E9A23B]/60'
      }`}
    >
      {imgErr || !p.logo_path ? (
        <div className="w-7 h-7 rounded-lg bg-[#0F1218] text-[#ECE9E3] font-bold text-xs flex items-center justify-center border border-[#2B3443]">
          {p.provider_name.slice(0, 1)}
        </div>
      ) : (
        <img
          src={getImageUrl(p.logo_path, 'w300')}
          alt={p.provider_name}
          className="w-7 h-7 rounded-lg object-cover shadow-sm"
          onError={() => setImgErr(true)}
        />
      )}
      <span className="text-xs font-semibold text-[#ECE9E3]">{p.provider_name}</span>
      {isActive && (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#6FA98A]/20 text-[#6FA98A] border border-[#6FA98A]/30 text-[10px] font-bold">
          <Check className="w-2.5 h-2.5 stroke-[3]" />
          <span>Du har denna</span>
        </span>
      )}
    </div>
  );
}

export default function WatchProvidersSection({
  providers,
  releaseService,
  networks,
  isUpcoming,
  mediaType,
}: WatchProvidersSectionProps) {
  const { activeProviderIds, isLoaded, isProviderActive, openProvidersModal } = useUserProviders();
  const stream = providers?.flatrate || [];
  const rent = providers?.rent || [];
  const buy = providers?.buy || [];
  const hasAny = stream.length > 0 || rent.length > 0 || buy.length > 0;

  const displayService = releaseService || networks?.[0]?.name;

  const checkProviderActive = (p: WatchProvider) =>
    isLoaded && isProviderActive(normalizeSwedishProviderId(p.provider_id, p.provider_name));

  const hasActiveServices = isLoaded && activeProviderIds.length > 0;
  const hasMatchingActive = stream.some((p) => checkProviderActive(p));

  return (
    <div className="p-4 md:p-5 rounded-2xl bg-[#171C25] border border-[#2B3443] shadow-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <Tv className="w-4 h-4 text-[#E9A23B]" />
            <h3 className="text-xs md:text-sm font-bold uppercase tracking-wider text-[#ECE9E3]">
              {isUpcoming ? 'Var kommer den att visas?' : 'Var kan man se den i Sverige?'}
            </h3>
          </div>

          {isLoaded && stream.length > 0 && (
            hasActiveServices ? (
              hasMatchingActive ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#6FA98A]/15 text-[#6FA98A] border border-[#6FA98A]/30 text-[11px] font-bold">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                  <span>Ingår i dina tjänster</span>
                </span>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E9A23B]/15 text-[#E9A23B] border border-[#E9A23B]/30 text-[11px] font-bold">
                    <Lock className="w-3 h-3" />
                    <span>Kräver annan tjänst</span>
                  </span>
                  <button
                    type="button"
                    onClick={openProvidersModal}
                    className="text-[11px] font-semibold text-[#8D97A8] hover:text-[#E9A23B] underline underline-offset-2 transition-colors cursor-pointer"
                  >
                    Ändra mina tjänster
                  </button>
                </div>
              )
            ) : (
              <button
                type="button"
                onClick={openProvidersModal}
                className="text-[11px] font-semibold text-[#E9A23B] hover:underline transition-colors cursor-pointer"
              >
                Välj dina tjänster
              </button>
            )
          )}
        </div>
        {providers?.link && (
          <a
            href={providers.link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-[#8D97A8] hover:text-[#ECE9E3] flex items-center gap-1 transition-colors"
          >
            <span>Data via JustWatch</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {!hasAny ? (
        displayService && displayService !== 'Biopremiär' ? (
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#E9A23B]/10 border border-[#E9A23B]/30">
            <div className="p-2 rounded-lg bg-[#E9A23B]/20 text-[#E9A23B] flex-shrink-0">
              <Tv className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#ECE9E3]">
                {isUpcoming ? 'Kommer att släppas på' : 'Sänds på'}{' '}
                <span className="text-[#E9A23B]">{displayService}</span>
              </p>
              <p className="text-[11px] text-[#8D97A8] mt-0.5">
                {isUpcoming
                  ? 'Titeln har ännu inte haft premiär och visas på ovanstående streamingtjänst/kanal vid släpp.'
                  : 'Officiell sändande plattform.'}
              </p>
            </div>
          </div>
        ) : isUpcoming && mediaType === 'movie' ? (
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#1E2531] border border-[#2B3443]">
            <div className="p-2 rounded-lg bg-[#0F1218] text-[#E9A23B] flex-shrink-0">
              <Tv className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#ECE9E3]">
                Planerad biopremiär
              </p>
              <p className="text-[11px] text-[#8D97A8] mt-0.5">
                Filmen har planerad biopremiär innan den blir tillgänglig för streaming i Sverige.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 py-2 text-xs text-[#8D97A8]">
            <Info className="w-4 h-4 text-[#8D97A8] flex-shrink-0" />
            <span>
              Finns för närvarande inte tillgänglig på de stora svenska streamingtjänsterna (eller saknar officiell streamingdata).
            </span>
          </div>
        )
      ) : (
        <>
          {/* Stream (Abonnemang) */}
          {stream.length > 0 && (
            <div>
              <span className="text-[11px] font-semibold text-[#6FA98A] block mb-2">
                Streama med abonnemang
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                {stream.map((p) => (
                  <ProviderItem key={p.provider_id} p={p} isActive={checkProviderActive(p)} />
                ))}
              </div>
            </div>
          )}

          {/* Rent / Buy */}
          {(rent.length > 0 || buy.length > 0) && (
            <div className="pt-2 border-t border-[#2B3443]/60 flex flex-col sm:flex-row gap-4">
              {rent.length > 0 && (
                <div>
                  <span className="text-[11px] font-semibold text-[#8D97A8] block mb-2">
                    Hyrfilm
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {rent.slice(0, 5).map((p) => (
                      <div
                        key={p.provider_id}
                        title={p.provider_name}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#1E2531] border border-[#2B3443] text-[11px] text-[#ECE9E3]"
                      >
                        <img
                          src={getImageUrl(p.logo_path, 'w300')}
                          alt={p.provider_name}
                          className="w-4 h-4 rounded-md object-cover"
                        />
                        <span>{p.provider_name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {buy.length > 0 && (
                <div>
                  <span className="text-[11px] font-semibold text-[#8D97A8] block mb-2">
                    Köpfilm
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {buy.slice(0, 5).map((p) => (
                      <div
                        key={p.provider_id}
                        title={p.provider_name}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#1E2531] border border-[#2B3443] text-[11px] text-[#ECE9E3]"
                      >
                        <img
                          src={getImageUrl(p.logo_path, 'w300')}
                          alt={p.provider_name}
                          className="w-4 h-4 rounded-md object-cover"
                        />
                        <span>{p.provider_name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
