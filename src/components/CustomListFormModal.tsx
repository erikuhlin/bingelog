'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { X, Trophy, Layers, Trash2, Sparkles, Check } from 'lucide-react';
import { CustomList } from '@/lib/types';
import {
  createCustomList,
  updateCustomList,
  deleteCustomList,
} from '@/lib/customLists';

export interface CustomListPreset {
  title: string;
  description?: string;
  is_ranked: boolean;
}

export const STARTER_LIST_PRESETS: CustomListPreset[] = [
  {
    title: 'Topp 10 filmer',
    description: 'Mina absoluta favoritfilmer genom tiderna, rangordnade.',
    is_ranked: true,
  },
  {
    title: 'Favoritserier',
    description: 'De bästa TV-serierna jag sett.',
    is_ranked: true,
  },
  {
    title: 'Mysiga favoriter',
    description: 'Filmer och serier som alltid gör kvällen bättre.',
    is_ranked: false,
  },
  {
    title: 'Se tillsammans',
    description: 'Titlar att spara till nästa filmkväll ihop.',
    is_ranked: false,
  },
];

interface CustomListFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  initialList?: CustomList | null;
  initialPreset?: CustomListPreset | null;
  onSaved?: (list: CustomList) => void;
  onDeleted?: (listId: string) => void;
}

const emptySubscribe = () => () => {};

function CustomListFormInner({
  mode,
  initialList,
  initialPreset,
  onClose,
  onSaved,
  onDeleted,
}: {
  mode: 'create' | 'edit';
  initialList?: CustomList | null;
  initialPreset?: CustomListPreset | null;
  onClose: () => void;
  onSaved?: (list: CustomList) => void;
  onDeleted?: (listId: string) => void;
}) {
  const [title, setTitle] = useState(
    mode === 'edit' ? initialList?.title || '' : initialPreset?.title || ''
  );
  const [description, setDescription] = useState(
    mode === 'edit'
      ? initialList?.description || ''
      : initialPreset?.description || ''
  );
  const [isRanked, setIsRanked] = useState(
    mode === 'edit'
      ? Boolean(initialList?.is_ranked)
      : Boolean(initialPreset?.is_ranked)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleApplyPreset = (preset: CustomListPreset) => {
    setTitle(preset.title);
    setDescription(preset.description || '');
    setIsRanked(preset.is_ranked);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Ange ett namn för listan.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      let saved: CustomList | null = null;
      if (mode === 'edit' && initialList) {
        saved = await updateCustomList(initialList.id, {
          title: trimmed,
          description: description.trim() || null,
          is_ranked: isRanked,
        });
      } else {
        saved = await createCustomList({
          title: trimmed,
          description: description.trim() || null,
          is_ranked: isRanked,
        });
      }
      if (saved) {
        onSaved?.(saved);
      }
      onClose();
    } catch (err) {
      console.error('Error saving custom list:', err);
      setError('Kunde inte spara listan just nu. Försök igen.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialList) return;
    setDeleting(true);
    try {
      await deleteCustomList(initialList.id);
      onDeleted?.(initialList.id);
      onClose();
    } catch (err) {
      console.error('Error deleting custom list:', err);
      setError('Kunde inte ta bort listan just nu.');
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10000] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-list-form-title"
    >
      <div
        className="w-full sm:max-w-lg bg-[#171C25] border border-[#2B3443] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-200 text-left max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#2B3443]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E9A23B]/15 border border-[#E9A23B]/30 text-[#E9A23B] flex items-center justify-center flex-shrink-0">
              {isRanked ? (
                <Trophy className="w-5 h-5" />
              ) : (
                <Layers className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="custom-list-form-title"
                className="text-base sm:text-lg font-black text-[#ECE9E3] tracking-tight"
              >
                {mode === 'edit' ? 'Redigera lista' : 'Skapa ny lista'}
              </h2>
              <p className="text-xs text-[#8D97A8] mt-0.5">
                {mode === 'edit'
                  ? 'Ändra namn, beskrivning eller växla mellan samling och topplista.'
                  : 'Samla favoriter eller bygg en rangordnad topplista.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Stäng"
            className="w-8 h-8 rounded-full bg-[#1E2531] text-[#8D97A8] hover:text-[#ECE9E3] border border-[#2B3443] flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          {/* Quick-start chips in create mode */}
          {mode === 'create' && (
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8D97A8]">
                <Sparkles className="w-3 h-3 text-[#E9A23B]" />
                <span>Snabbstart</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_LIST_PRESETS.map((preset) => {
                  const isActive =
                    title === preset.title && isRanked === preset.is_ranked;
                  return (
                    <button
                      key={preset.title}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#E9A23B]/20 text-[#E9A23B] border-[#E9A23B]/60'
                          : 'bg-[#0F1218]/60 text-[#ECE9E3]/90 border-[#2B3443] hover:border-[#E9A23B]/50 hover:bg-[#1E2531]'
                      }`}
                    >
                      {preset.is_ranked ? (
                        <Trophy className="w-3 h-3 text-[#E9A23B]" />
                      ) : (
                        <Layers className="w-3 h-3 text-[#6FA98A]" />
                      )}
                      <span>{preset.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* List Name */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="custom-list-name"
                className="text-xs font-bold text-[#ECE9E3]"
              >
                Namn på listan
              </label>
              <span className="text-[10px] text-[#8D97A8] tabular-nums">
                {title.length}/80
              </span>
            </div>
            <input
              id="custom-list-name"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              maxLength={80}
              placeholder="T.ex. Mina bästa sci-fi-filmer"
              autoFocus
              style={{ fontSize: '16px' }}
              className="w-full rounded-xl bg-[#0F1218] border border-[#2B3443] focus:border-[#E9A23B] px-3.5 py-2.5 text-sm text-[#ECE9E3] placeholder-[#8D97A8]/70 focus:outline-none transition-colors"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="custom-list-desc"
                className="text-xs font-bold text-[#ECE9E3]"
              >
                Beskrivning{' '}
                <span className="text-[#8D97A8] font-normal">(valfritt)</span>
              </label>
              <span className="text-[10px] text-[#8D97A8] tabular-nums">
                {description.length}/240
              </span>
            </div>
            <textarea
              id="custom-list-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={240}
              rows={2}
              placeholder="En kort rad om vad som platsar i listan..."
              style={{ fontSize: '16px' }}
              className="w-full rounded-xl bg-[#0F1218] border border-[#2B3443] focus:border-[#E9A23B] px-3.5 py-2.5 text-sm text-[#ECE9E3] placeholder-[#8D97A8]/70 focus:outline-none transition-colors resize-none"
            />
          </div>

          {/* Type Selector: Collection vs Ranked Top List */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-[#ECE9E3] block">
              Typ av lista
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsRanked(false)}
                aria-pressed={!isRanked}
                className={`relative p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  !isRanked
                    ? 'bg-[#6FA98A]/12 border-[#6FA98A] ring-1 ring-[#6FA98A]/40 shadow-sm'
                    : 'bg-[#0F1218]/60 border-[#2B3443] hover:bg-[#1E2531] hover:border-[#6FA98A]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="w-8 h-8 rounded-lg bg-[#6FA98A]/15 border border-[#6FA98A]/30 text-[#6FA98A] flex items-center justify-center">
                    <Layers className="w-4 h-4" />
                  </div>
                  {!isRanked && (
                    <span className="w-5 h-5 rounded-full bg-[#6FA98A] text-[#0F1218] flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-bold text-[#ECE9E3]">
                  Samling
                </p>
                <p className="text-[11px] text-[#8D97A8] mt-0.5 leading-snug">
                  Fri lista utan numrering för favoriter och teman.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setIsRanked(true)}
                aria-pressed={isRanked}
                className={`relative p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  isRanked
                    ? 'bg-[#E9A23B]/12 border-[#E9A23B] ring-1 ring-[#E9A23B]/40 shadow-sm'
                    : 'bg-[#0F1218]/60 border-[#2B3443] hover:bg-[#1E2531] hover:border-[#E9A23B]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="w-8 h-8 rounded-lg bg-[#E9A23B]/15 border border-[#E9A23B]/30 text-[#E9A23B] flex items-center justify-center">
                    <Trophy className="w-4 h-4" />
                  </div>
                  {isRanked && (
                    <span className="w-5 h-5 rounded-full bg-[#E9A23B] text-[#0F1218] flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-bold text-[#ECE9E3]">
                  Topplista (Rangordnad)
                </p>
                <p className="text-[11px] text-[#8D97A8] mt-0.5 leading-snug">
                  Visar #1, #2, #3 och låter dig enkelt ändra placering.
                </p>
              </button>
            </div>
            <p className="text-[11px] text-[#8D97A8]">
              Du kan när som helst slå på eller av rangordning i efterhand.
            </p>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-400 bg-rose-950/30 border border-rose-900/50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {/* Footer actions */}
          <div className="pt-3 border-t border-[#2B3443] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              {mode === 'edit' && initialList && !confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-950/40 border border-transparent hover:border-rose-900/50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Ta bort lista</span>
                </button>
              )}

              {mode === 'edit' && initialList && confirmDelete && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-rose-300">
                    Är du säker?
                  </span>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {deleting ? 'Tar bort...' : 'Ja, ta bort'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#8D97A8] hover:text-[#ECE9E3] bg-[#1E2531] border border-[#2B3443] cursor-pointer"
                  >
                    Avbryt
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#8D97A8] hover:text-[#ECE9E3] bg-[#1E2531] border border-[#2B3443] transition-colors cursor-pointer"
              >
                Avbryt
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] shadow-md shadow-[#E9A23B]/20 transition-all cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? 'Sparar...'
                  : mode === 'edit'
                  ? 'Spara ändringar'
                  : 'Skapa lista'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CustomListFormModal({
  isOpen,
  onClose,
  mode,
  initialList,
  initialPreset,
  onSaved,
  onDeleted,
}: CustomListFormModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted || typeof document === 'undefined') {
    return null;
  }

  const formKey = `${mode}-${initialList?.id || 'new'}-${initialPreset?.title || 'none'}-${initialPreset?.is_ranked ? '1' : '0'}`;

  return createPortal(
    <CustomListFormInner
      key={formKey}
      mode={mode}
      initialList={initialList}
      initialPreset={initialPreset}
      onClose={onClose}
      onSaved={onSaved}
      onDeleted={onDeleted}
    />,
    document.body
  );
}
