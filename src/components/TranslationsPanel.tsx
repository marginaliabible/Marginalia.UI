import React, { useState, useMemo, useEffect } from 'react';
import type { PanelTab, VerseContext } from '../models/tab';
import type { BibleTranslationMeta, TranslationRecord } from '../models/bible';
import { bibleService } from '../services/bibleService';
import { useAppSelector } from '../store/hooks';
import { useRevealVerseSelectionInBible } from '../hooks/useDocumentScriptureNavigation';
import { MAX_PANEL_VISIBLE_VERSES } from '../utils/documentTextMatch';
import { versesFromContext } from '../utils/selectedVerseContext';
import { markupFlagsFromBible } from '../utils/verseMarkup';
import { missingVerseLabel, missingVerseNotice } from '../utils/translationAvailability';
import { VerseReferenceLabel, VerseTextList } from './VersePreview';
import { formatTranslationId } from '../utils/formatTranslationId';
import {
  formatTranslationLicenseLine,
  openTranslationLicense,
} from '../utils/translationLicense';

interface TranslationsPanelProps {
  tab: PanelTab;
  isActive: boolean;
  translationRecords: TranslationRecord[];
  translationMetadataById: Map<string, BibleTranslationMeta>;
  addableTranslations: BibleTranslationMeta[];
  onAddTranslation: (id: string) => void;
  onRemoveTranslation: (id: string) => void;
  onToggleStar: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  /** Runs before revealing a verse in the Bible pane (e.g. to collapse the mobile panel). */
  onBeforeNavigate?: () => void;
}

const TranslationsPanel: React.FC<TranslationsPanelProps> = ({
  tab,
  isActive,
  translationRecords,
  translationMetadataById,
  addableTranslations,
  onAddTranslation,
  onRemoveTranslation,
  onToggleStar,
  onReorder,
  onBeforeNavigate,
}) => {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [translationFilter, setTranslationFilter] = useState('');
  const [verseTextByTranslation, setVerseTextByTranslation] = useState<Map<string, Array<{ verse: number; text: string }>>>(new Map());
  const [markupFlagsByTranslation, setMarkupFlagsByTranslation] = useState<Map<string, ReturnType<typeof markupFlagsFromBible>>>(new Map());
  const { translatorItalics, translatorParagraphMarks } = useAppSelector((state) => state.ui);
  const verseMarkupSettings = useMemo(() => ({
    italics: translatorItalics,
    paragraphMarks: translatorParagraphMarks,
  }), [translatorItalics, translatorParagraphMarks]);
  const verseContext = tab.verseContext as VerseContext | undefined;
  const selectedVerseNumbers = verseContext ? versesFromContext(verseContext) : [];
  const revealInBible = useRevealVerseSelectionInBible();

  const filteredAddableTranslations = useMemo(() => {
    const query = translationFilter.trim().toLowerCase();
    if (!query) {
      return addableTranslations;
    }

    return addableTranslations.filter((translation) => {
      const haystack = `${translation.id} ${translation.label}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [addableTranslations, translationFilter]);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    let cancelled = false;

    const loadVerseTexts = async () => {
      if (!verseContext) {
        if (!cancelled) {
          setVerseTextByTranslation(new Map());
          setMarkupFlagsByTranslation(new Map());
        }
        return;
      }

      const { book, chapter } = verseContext;
      const verseNumbers = versesFromContext(verseContext);
      // Load only what the panel will show; ANY|ALL / full selection still use all verses.
      const visibleVerseNumbers = verseNumbers.slice(0, MAX_PANEL_VISIBLE_VERSES);
      const entries = await Promise.all(
        translationRecords.map(async (record) => {
          const [verseTexts, bible] = await Promise.all([
            Promise.all(
              visibleVerseNumbers.map(async (verse) => ({
                verse,
                text: await bibleService.loadVerseText(record.id, book, chapter, verse),
              }))
            ),
            bibleService.loadTranslation(record.id),
          ]);
          return [record.id, verseTexts, markupFlagsFromBible(bible)] as const;
        })
      );

      if (!cancelled) {
        setVerseTextByTranslation(new Map(entries.map(([id, verses]) => [id, verses])));
        setMarkupFlagsByTranslation(new Map(entries.map(([id, , flags]) => [id, flags])));
      }
    };

    void loadVerseTexts();
    return () => {
      cancelled = true;
    };
  }, [isActive, verseContext, translationRecords]);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.dataTransfer.effectAllowed = 'move';
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (targetIndex: number) => {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      return;
    }

    onReorder(draggedIndex, targetIndex);
    setDraggedIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  if (!verseContext) {
    return (
      <div className="card border-0 shadow-sm">
        <div className="card-body d-flex flex-column justify-content-center align-items-center text-center">
          <p className="text-body-secondary mb-0">Click a verse or verse number to open translations</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card border-0 shadow-sm d-flex flex-column">
      <div className="card-body d-flex flex-column gap-3 flex-grow-1 translations-panel-shell translations-panel-body">
        {/* Verse reference header */}
        <div className="d-flex align-items-center justify-content-between">
          <VerseReferenceLabel
            verseContext={verseContext}
            className="small fw-semibold"
            onClick={() => {
              onBeforeNavigate?.();
              revealInBible(verseContext);
            }}
          />
        </div>

        <div className="translations-panel-layout">
          <div className="translations-panel-verse-column" data-help="translations-selected">
            <div className="translations-verse-grid">
              {translationRecords.length === 0 ? (
                <div className="translations-verse-grid-empty">
                  <p className="text-body-secondary text-center mb-0">Select translations above</p>
                </div>
              ) : (
                (() => {
                  const starredCount = translationRecords.filter((r) => r.starred).length;

                  return translationRecords.map((record, index) => {
                  const meta = translationMetadataById.get(record.id);
                  const displayId = formatTranslationId(record.id);
                  const label = meta?.label ?? displayId;
                  const chipText = `${displayId}: ${label}`;
                  const verseTexts = verseTextByTranslation.get(record.id) ?? [];
                  const isTranslationLoaded = verseTextByTranslation.has(record.id);
                  const hasAnyVerseText = verseTexts.some((entry) => entry.text.length > 0);
                  const isLastStarred = record.starred && starredCount === 1;

                  return (
                    <div key={record.id} className="translations-verse-grid-item">
                      <div
                        onDragOver={handleDragOver}
                        onDrop={() => handleDrop(index)}
                        className={`card border p-2 translation-verse-card ${
                          draggedIndex === index ? 'opacity-50' : ''
                        }`}
                      >
                        <div
                          className="d-flex align-items-center justify-content-between mb-2 translation-verse-card-header"
                          draggable
                          onDragStart={(event) => handleDragStart(event, index)}
                          onDragEnd={handleDragEnd}
                        >
                          <div className="d-flex align-items-center gap-2 flex-grow-1">
                            <span
                              className="text-muted translation-drag-handle"
                              title="Drag to reorder"
                              data-help="translations-drag-handle"
                            >
                              ⋮
                            </span>
                            <button
                              type="button"
                              className={`btn btn-sm btn-link p-0 ${record.starred ? 'text-warning' : 'text-muted'}`}
                              data-help={`translations-${record.starred ? 'star' : 'unstar'}`}
                              onClick={() => {
                                if (!isLastStarred) {
                                  onToggleStar(record.id);
                                }
                              }}
                              disabled={isLastStarred}
                              aria-label={
                                isLastStarred
                                  ? 'Cannot remove the last translation'
                                  : record.starred
                                    ? 'Remove from parallel translations'
                                    : 'Include in parallel translations'
                              }
                              title={
                                isLastStarred
                                  ? 'Cannot unstar the last starred translation'
                                  : record.starred
                                    ? 'Remove from parallel translations'
                                    : 'Include in parallel translations'
                              }
                            >
                              <i className={`fa-${record.starred ? 'solid' : 'regular'} fa-star`} aria-hidden="true"></i>
                            </button>
                            <span className="small fw-semibold" title={chipText}>
                              {label}
                            </span>
                          </div>

                          <div className="d-flex align-items-center gap-1">
                            <button
                              type="button"
                              className="btn btn-sm p-0 border-0 bg-transparent text-body-secondary fs-5 lh-1 text-decoration-none"
                              onClick={() => onRemoveTranslation(record.id)}
                              aria-label={isLastStarred ? 'Cannot remove the last starred translation' : 'Remove translation'}
                              title={isLastStarred ? 'Cannot remove the last starred translation' : 'Remove translation'}
                              disabled={isLastStarred}
                            >
                              ×
                            </button>
                          </div>
                        </div>

                        <div className="text-body text-small lh-base">
                          {hasAnyVerseText ? (
                            <VerseTextList
                              verses={verseTexts}
                              totalVerseCount={selectedVerseNumbers.length}
                              markupFlags={markupFlagsByTranslation.get(record.id) ?? {}}
                              verseMarkupSettings={verseMarkupSettings}
                              onOverflowClick={verseContext
                                ? () => {
                                  onBeforeNavigate?.();
                                  revealInBible(verseContext);
                                }
                                : undefined}
                            />
                          ) : (
                            <span
                              className="text-muted"
                              title={missingVerseNotice(isTranslationLoaded, selectedVerseNumbers.length)}
                            >
                              {missingVerseLabel(isTranslationLoaded)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                });
                })()
              )}
            </div>
          </div>

          <div className="translations-panel-add-column" data-help="translations-more">
            <label htmlFor="moreTranslationsFilter" className="form-label text-uppercase small fw-semibold mb-1">
              More Translations
            </label>
            <div className="mb-2">
              <input
                id="moreTranslationsFilter"
                type="search"
                className="form-control form-control-sm"
                placeholder="Filter"
                data-help="translations-filter"
                value={translationFilter}
                onChange={(event) => setTranslationFilter(event.target.value)}
              />
            </div>
            {addableTranslations.length === 0 ? (
              <p className="text-body-secondary small mb-0">No additional translations available for selected languages.</p>
            ) : filteredAddableTranslations.length === 0 ? (
              <p className="text-body-secondary small mb-0">No matching translations.</p>
            ) : (
              <div className="d-flex flex-column gap-1" data-help="translations-add-list">
                {filteredAddableTranslations.map((translation) => (
                  <a
                    key={translation.id}
                    href="#"
                    className="small"
                    onClick={(event) => {
                      event.preventDefault();
                      onAddTranslation(translation.id);
                    }}
                    title={`${formatTranslationId(translation.id)} - ${translation.label}`}
                  >
                    {translation.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {(() => {
          const unstarred = translationRecords.filter((record) => !record.starred);
          if (unstarred.length === 0) {
            return null;
          }
          return (
            <div
              className="translations-panel-licenses border-top pt-2 mt-1"
              aria-label="Translation licenses"
            >
              {unstarred.map((record) => {
                const meta = translationMetadataById.get(record.id);
                return (
                  <button
                    key={record.id}
                    type="button"
                    className="btn btn-link btn-sm p-0 d-block text-start text-body-secondary text-decoration-none"
                    title={formatTranslationLicenseLine(record.id, meta)}
                    onClick={() => openTranslationLicense(meta)}
                  >
                    {formatTranslationLicenseLine(record.id, meta)}
                  </button>
                );
              })}
            </div>
          );
        })()}

      </div>
    </div>
  );
};

export default TranslationsPanel;
