'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { MediaType } from '@/lib/types';

interface DetailBackButtonProps {
  mediaType?: MediaType;
  variant?: 'default' | 'overlay';
}

export default function DetailBackButton({
  mediaType,
  variant = 'default',
}: DetailBackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('bingelog_back_nav', '1');
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      // Fallback navigation if directly accessed through URL
      const fallbackUrl = mediaType === 'movie' ? '/movies' : mediaType === 'tv' ? '/shows' : '/';
      router.push(fallbackUrl);
    }
  };

  const buttonClasses =
    variant === 'overlay'
      ? 'inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#0F1218]/75 hover:bg-[#0F1218]/90 backdrop-blur-md text-xs font-semibold text-[#ECE9E3]/90 hover:text-[#ECE9E3] border border-white/15 hover:border-[#E9A23B]/60 transition-all shadow-lg cursor-pointer active:scale-95'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#171C25] hover:bg-[#1E2531] text-xs font-semibold text-[#8D97A8] hover:text-[#ECE9E3] border border-[#2B3443] transition-colors shadow-sm cursor-pointer active:scale-95';

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Tillbaka till översikten"
      className={buttonClasses}
    >
      <ArrowLeft className="w-3.5 h-3.5 flex-shrink-0" />
      {variant === 'overlay' ? (
        <>
          <span className="sm:hidden">Tillbaka</span>
          <span className="hidden sm:inline">Tillbaka till översikten</span>
        </>
      ) : (
        <span>Tillbaka till översikten</span>
      )}
    </button>
  );
}
