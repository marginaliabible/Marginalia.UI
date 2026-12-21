import React, { useEffect, useId, useRef, useState, type RefObject } from 'react';

interface ViewerPageJumpProps {
  page: number;
  pageCount: number;
  onGoToPage: (page: number) => void;
  /** When false, Ctrl+G is ignored (e.g. viewer not mounted for this kind). */
  enabled?: boolean;
  /** Viewer stage / iframe to refocus after Escape so keyboard scrolling works again. */
  focusTargetRef?: RefObject<HTMLElement | null>;
}

function ensureTabbable(element: HTMLElement): void {
  if (!element.hasAttribute('tabindex')) {
    element.tabIndex = -1;
  }
}

/** Focus the element that actually receives keyboard scrolling. */
export function focusViewerBody(target: HTMLElement | null | undefined): void {
  if (!target) {
    return;
  }

  // Markup viewer: put focus inside the srcdoc frame (same as clicking the doc) so
  // the iframe's keydown scroll handler runs. Duck-type iframe-document nodes —
  // `instanceof HTMLElement` from the parent window is false across realms.
  if (target instanceof HTMLIFrameElement) {
    try {
      const doc = target.contentDocument;
      const body = doc?.body ?? null;
      const scrollRoot = doc?.getElementById('page-container');
      target.focus({ preventScroll: true });
      if (scrollRoot && typeof (scrollRoot as HTMLElement).focus === 'function') {
        const focusable = scrollRoot as HTMLElement;
        ensureTabbable(focusable);
        focusable.focus({ preventScroll: true });
        return;
      }
      if (body && typeof (body as HTMLElement).focus === 'function') {
        const focusable = body as HTMLElement;
        ensureTabbable(focusable);
        focusable.focus({ preventScroll: true });
        return;
      }
    } catch {
      // Cross-origin frame: fall through to focusing the iframe element.
    }
    target.focus({ preventScroll: true });
    return;
  }

  const pdfScrollRoot = target.querySelector('.pdf-viewer-container');
  if (pdfScrollRoot instanceof HTMLElement) {
    ensureTabbable(pdfScrollRoot);
    pdfScrollRoot.focus({ preventScroll: true });
    return;
  }

  ensureTabbable(target);
  target.focus({ preventScroll: true });
}

function scheduleFocusViewerBody(target: HTMLElement | null | undefined): void {
  if (!target) {
    return;
  }
  const focus = () => focusViewerBody(target);
  // Wait out React's unmount/blur focus reshuffle, then retry once — unmounting the
  // input often parks focus on document.body after the first focus() attempt.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      focus();
      window.setTimeout(focus, 0);
    });
  });
}

function resolveFocusTarget(
  focusTargetRef: RefObject<HTMLElement | null> | undefined,
  root: HTMLElement | null
): HTMLElement | null {
  const fromRef = focusTargetRef?.current ?? null;
  if (fromRef) {
    return fromRef;
  }
  const doc = root?.ownerDocument ?? document;
  return (
    doc.querySelector<HTMLElement>('iframe.markup-viewer-frame')
    ?? doc.querySelector<HTMLElement>('.pdf-viewer-stage')
    ?? null
  );
}

const JUMP_TOOLTIP = 'Tap to jump to page [Ctrl+G]';

function clampPage(value: number, pageCount: number): number {
  if (pageCount <= 0) {
    return 1;
  }
  return Math.min(pageCount, Math.max(1, Math.floor(value)));
}

function parsePageInput(raw: string, pageCount: number): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return clampPage(parsed, pageCount);
}

const ViewerPageJump: React.FC<ViewerPageJumpProps> = ({
  page,
  pageCount,
  onGoToPage,
  enabled = true,
  focusTargetRef,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const ignoringBlurRef = useRef(false);
  const focusTargetRefInternal = useRef(focusTargetRef);
  focusTargetRefInternal.current = focusTargetRef;
  const inputId = useId();
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const pageCountRef = useRef(pageCount);
  pageCountRef.current = pageCount;
  const pageRef = useRef(page);
  pageRef.current = page;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const displayPage = pageCount > 0 ? page : null;
  const canJump = pageCount > 0 && enabled;

  const beginEdit = () => {
    if (!(pageCountRef.current > 0 && enabledRef.current) || editingRef.current) {
      return;
    }
    setDraft(String(pageRef.current));
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraft('');
  };

  const restoreViewerFocus = () => {
    const target = resolveFocusTarget(focusTargetRefInternal.current, rootRef.current);
    ignoringBlurRef.current = true;
    focusViewerBody(target);
    scheduleFocusViewerBody(target);
    window.setTimeout(() => {
      ignoringBlurRef.current = false;
    }, 100);
  };

  const commitEdit = () => {
    const next = parsePageInput(draft, pageCount);
    if (next == null) {
      cancelEdit();
      return;
    }
    onGoToPage(next);
    setEditing(false);
    setDraft('');
    restoreViewerFocus();
  };

  const cancelEditAndRestoreFocus = () => {
    setEditing(false);
    setDraft('');
    restoreViewerFocus();
  };

  useEffect(() => {
    if (!editing) {
      return;
    }
    const input = inputRef.current;
    if (!input) {
      return;
    }
    input.focus();
    input.select();
  }, [editing]);

  // Capture-phase Escape so restore focus still runs even if the input's React
  // onKeyDown is skipped or the field blurs first.
  useEffect(() => {
    if (!editing) {
      return;
    }
    const hostWindow = rootRef.current?.ownerDocument.defaultView ?? window;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      cancelEditAndRestoreFocus();
    };
    hostWindow.addEventListener('keydown', onKeyDown, true);
    return () => hostWindow.removeEventListener('keydown', onKeyDown, true);
  }, [editing]);

  useEffect(() => {
    const hostWindow = rootRef.current?.ownerDocument.defaultView ?? window;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.shiftKey) {
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'g') {
        return;
      }
      if (!(pageCountRef.current > 0 && enabledRef.current) || editingRef.current) {
        return;
      }

      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      event.preventDefault();
      beginEdit();
    };

    hostWindow.addEventListener('keydown', onKeyDown);
    return () => hostWindow.removeEventListener('keydown', onKeyDown);
  }, []);

  const pageRangeLabel = displayPage != null ? `${displayPage} / ${pageCount}` : '-';

  if (editing && canJump) {
    // Match the displaced "8 / 28" label width so the toolbar doesn't jump.
    const inputWidthCh = Math.max(pageRangeLabel.length, draft.length, 3);
    return (
      <div ref={rootRef} className="viewer-page-jump d-inline-flex align-items-center gap-1 small">
        <label className="text-body-secondary mb-0" htmlFor={inputId}>
          Page
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          className="form-control form-control-sm viewer-page-jump-input"
          style={{ width: `${inputWidthCh}ch` }}
          value={draft}
          aria-label={`Go to page (1–${pageCount})`}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commitEdit();
              return;
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              cancelEditAndRestoreFocus();
            }
          }}
          onBlur={(event) => {
            if (ignoringBlurRef.current) {
              return;
            }
            // Keep editing when the go button is pressed (blur fires before click).
            const next = event.relatedTarget;
            if (next instanceof Node && rootRef.current?.contains(next)) {
              return;
            }
            cancelEdit();
          }}
        />
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary viewer-page-jump-go"
          title="Go to page"
          aria-label="Go to page"
          onMouseDown={(event) => event.preventDefault()}
          onClick={commitEdit}
        >
          <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
        </button>
      </div>
    );
  }

  const label = displayPage != null ? `Page ${pageRangeLabel}` : 'Page -';

  return (
    <div ref={rootRef} className="viewer-page-jump d-inline-flex align-items-center">
      {canJump ? (
        <button
          type="button"
          className="viewer-page-jump-label btn btn-link btn-sm small text-body-secondary text-decoration-none p-0"
          title={JUMP_TOOLTIP}
          aria-label={JUMP_TOOLTIP}
          onClick={beginEdit}
        >
          {label}
        </button>
      ) : (
        <span className="small text-body-secondary">{label}</span>
      )}
    </div>
  );
};

export default ViewerPageJump;
