import type { ClipboardTranslationMode, QuickJumpTarget, ThemePreference } from './bible';
import type { PanelTab, VerseContext } from './tab';
import type { AccountSyncRevealTarget, DocumentSubscriptionItem } from './accountSync';
import type { DocumentSyncItem, TranslationRecord } from '../store/slices/uiSlice';
import type { ResourceTagOverrides } from '../utils/sourceSubscriptions';

export type WindowRole = 'bible' | 'document' | 'panel';
export type InteractionKind = WindowRole;
export type VersePanelType = 'translations' | 'resources' | 'links';

export interface WindowInfo {
  id: string;
  /** Fixed for the window's lifetime: a Bible window showing a document is still a Bible window. */
  type: WindowRole;
  lastFocusedAt: number;
  /** Title context: a scripture reference, a document title, or "Panel". */
  label: string | null;
  /** `window.name`, so a click in the same browsing context group can recover a reference via `window.open('', name)`. */
  windowName: string;
  /** The channel id of the window that opened this one; windows sharing an opener can look each other up by name. */
  openerId: string | null;
  /** Document currently open in this window's viewer, if any; peers use this for Resources highlighting. */
  openDocument: OpenDocumentPresence | null;
}

export interface OpenVerseTabsPayload {
  book: string;
  chapter: number;
  verse: number;
  verses?: number[];
  hasResources: boolean;
  preferPanel?: VersePanelType;
}

export interface ShowVersesPayload {
  context: VerseContext;
  /** Also opens the verse tabs on this panel. */
  openPanel?: VersePanelType;
}

/** Stable identity for a library document (`doc` is the content hash when known). */
export interface OpenDocumentResourceLink {
  doc: string;
  lib?: string;
}

/** Enough for Resources to highlight the open document without the full viewer payload. */
export interface OpenDocumentPresence {
  sourceUrl: string;
  resourceLink?: OpenDocumentResourceLink | null;
}

export interface OpenDocumentPayload {
  sourceUrl: string;
  title?: string;
  page?: number;
  matchRaws?: string[];
  kind?: 'pdf' | 'markup';
  syncItem?: DocumentSyncItem | null;
  subscriptionItem?: DocumentSubscriptionItem | null;
  shared?: boolean;
  /** When set, Resources can highlight this document without relying on viewer URLs. */
  resourceLink?: OpenDocumentResourceLink | null;
}

export const toOpenDocumentPresence = (
  viewer: Pick<OpenDocumentPayload, 'sourceUrl' | 'resourceLink'> | null | undefined
): OpenDocumentPresence | null => (
  viewer?.sourceUrl
    ? {
      sourceUrl: viewer.sourceUrl,
      ...(viewer.resourceLink ? { resourceLink: viewer.resourceLink } : {}),
    }
    : null
);

export interface StartHelpTourPayload {
  tourId: string;
  stepIndex?: number;
}

export type WindowCommand =
  | { kind: 'panel'; type: 'open-verse-tabs'; payload: OpenVerseTabsPayload }
  | { kind: 'panel'; type: 'run-search'; payload: { query: string; action: 'replace' | 'new'; translationIds: string[] } }
  | { kind: 'panel'; type: 'open-help' }
  | { kind: 'panel'; type: 'select-tab'; payload: { tabType: 'search' | 'translations' | 'resources' | 'links' | 'help' } }
  | { kind: 'panel'; type: 'start-help-tour'; payload: StartHelpTourPayload }
  | { kind: 'bible'; type: 'show-verses'; payload: ShowVersesPayload }
  | { kind: 'bible'; type: 'go-to-reference'; payload: { target: QuickJumpTarget; translationId?: string } }
  | { kind: 'bible'; type: 'focus-search' }
  | { kind: 'bible'; type: 'reveal-account-sync'; payload: AccountSyncRevealTarget }
  | { kind: 'bible'; type: 'start-help-tour'; payload: StartHelpTourPayload }
  | { kind: 'document'; type: 'open-document'; payload: OpenDocumentPayload }
  | { kind: 'document'; type: 'open-document-link'; payload: { hash: string } };

/** Persisted settings every window keeps in step. */
export interface SharedSettings {
  translationRecords: TranslationRecord[];
  selectedLanguages: string[];
  sourceUrls: string[];
  sourceUrlAddedAt: Record<string, number>;
  sourceUrlTombstones: Record<string, number>;
  disabledSourceItems: string[];
  resourceTagOverrides: ResourceTagOverrides;
  resourceHiddenTags: string[];
  theme: ThemePreference;
  translatorItalics: boolean;
  translatorParagraphMarks: boolean;
  clipboardLinkReference: boolean;
  clipboardTranslationInReference: ClipboardTranslationMode;
}

export interface SharedSelection {
  book: string | null;
  chapter: number;
  verses: number[];
  translationId: string | null;
}

export interface PanelHandoffState {
  tabs: PanelTab[];
  activeTabId: string | null;
  lastVersePanelType: VersePanelType;
  selection: SharedSelection;
}

export type ChannelMessage =
  | { type: 'hello' | 'announce'; from: string; info: WindowInfo }
  | { type: 'bye'; from: string }
  | { type: 'command'; from: string; to: string; command: WindowCommand }
  | { type: 'focus' | 'restore-document' | 'panel-state-request'; from: string; to: string }
  | { type: 'settings'; from: string; settings: SharedSettings }
  | { type: 'selection'; from: string; selection: SharedSelection }
  | { type: 'panel-state'; from: string; to: string; state: PanelHandoffState };

export type ChannelMessageType = ChannelMessage['type'];
