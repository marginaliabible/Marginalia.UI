import { useEffect } from 'react';
import { useAppDispatch } from '../store/hooks';
import { setPanelDetached } from '../store/slices/bibleSlice';
import { useChannelWindows, windowChannel } from '../services/windowChannel';
import type { OpenDocumentPresence, WindowInfo } from '../models/windowMessages';

interface UseWindowRegistryOptions {
  label: string | null;
  /** When set, peers (e.g. Resources in the Bible window) can highlight this document. */
  openDocument?: OpenDocumentPresence | null;
}

/**
 * Announces this window's label and open document to the other windows. Bible and Document windows
 * hide their docked panel while any panel window exists.
 */
export const useWindowRegistry = ({
  label,
  openDocument = null,
}: UseWindowRegistryOptions): readonly WindowInfo[] => {
  const dispatch = useAppDispatch();
  const windows = useChannelWindows();
  const hasPanelWindow = windows.some((entry) => entry.type === 'panel');

  useEffect(() => {
    windowChannel.update({ label, openDocument });
  }, [label, openDocument]);

  useEffect(() => {
    if (!windowChannel.isPanelWindow) {
      dispatch(setPanelDetached(hasPanelWindow));
    }
  }, [dispatch, hasPanelWindow]);

  return windows;
};
