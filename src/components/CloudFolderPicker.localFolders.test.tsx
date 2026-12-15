import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CloudFolderPicker, { type CloudFolderSyncApi } from './CloudFolderPicker';
import type { LocalFoldersBinding } from '../models/localFolders';
import { __resetToastsForTests, getToasts } from '../services/toastService';

const cloudSync: CloudFolderSyncApi = {
  listFolderChildrenForSession: jest.fn(async () => []),
  listSupportedFolderContentsForSession: jest.fn(async () => ({ totalBytes: 0, files: [] })),
};

function mockMatchMedia(isDesktop: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width: 992px') ? isDesktop : false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

const emptyGetFolderSize = jest.fn(async () => ({ sizeBytes: 0, children: [] }));

describe('CloudFolderPicker Local Folders right pane', () => {
  beforeEach(() => {
    mockMatchMedia(true);
    jest.clearAllMocks();
    __resetToastsForTests();
    emptyGetFolderSize.mockImplementation(async () => ({ sizeBytes: 0, children: [] }));
  });

  it('shows a Local root in the selected list and expands children via listChildren', async () => {
    const onTargetsChange = jest.fn();
    const listChildren = jest.fn(async (_machineId: string, path: string) => {
      if (path === 'C:/Docs') {
        return [
          { path: 'C:/Docs/Notes', name: 'Notes', kind: 'folder' as const },
          { path: 'C:/Docs/readme.md', name: 'readme.md', kind: 'file' as const, sizeBytes: 128 },
        ];
      }
      return [];
    });
    const getFolderSize = jest.fn(async () => ({
      sizeBytes: 128,
      children: [{ path: 'C:/Docs/Notes', sizeBytes: 0 }],
    }));

    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm1',
        name: 'Desk',
        online: true,
        expanded: true,
        entriesByPath: {
          '': [{ path: 'C:/Docs', name: 'Docs', kind: 'folder' }],
        },
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [{
          id: 'C:/Docs',
          kind: 'folder',
          path: 'C:/Docs',
          name: 'Docs',
          machineId: 'm1',
          tags: ['Study'],
        }],
      }],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange,
      listChildren,
      getFolderSize,
      onEditMachine: jest.fn(),
    };

    render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    // Right-pane paths insert zero-width spaces after `/` for wrapping; match via aria-label.
    expect(await screen.findByLabelText('Stop syncing C:/Docs')).toBeInTheDocument();
    expect(screen.getByTitle('Study')).toBeInTheDocument();

    // Prefer the selected-list expand control (right pane), not the left-tree Docs chevron.
    const selectedExpand = screen.getAllByLabelText('Expand Docs').find((button) => (
      button.closest('.cloud-folder-selected-list') != null
    ));
    expect(selectedExpand).toBeTruthy();
    fireEvent.click(selectedExpand!);

    await waitFor(() => {
      expect(listChildren).toHaveBeenCalledWith('m1', 'C:/Docs');
    });
    expect(await screen.findByText('Notes')).toBeInTheDocument();
    expect(screen.getByText('readme.md')).toBeInTheDocument();
    expect(getFolderSize).toHaveBeenCalledWith('m1', 'C:/Docs', expect.any(Object));
  });

  it('keeps Local selections in the right pane when the machines list briefly goes empty', async () => {
    const onTargetsChange = jest.fn();
    const listChildren = jest.fn(async () => []);
    const machine = {
      machineId: 'm1',
      name: 'Desk',
      online: true,
      expanded: false,
      entriesByPath: {},
      expandedPaths: [],
      loadingPaths: [],
      selectedTargets: [{
        id: 'C:/Docs',
        kind: 'folder' as const,
        path: 'C:/Docs',
        name: 'Docs',
        machineId: 'm1',
        tags: ['Study'],
      }],
    };

    const localFolders: LocalFoldersBinding = {
      machines: [machine],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange,
      listChildren,
      getFolderSize: emptyGetFolderSize,
      onEditMachine: jest.fn(),
    };

    const { rerender } = render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    expect(await screen.findByLabelText('Stop syncing C:/Docs')).toBeInTheDocument();

    rerender(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={{ ...localFolders, machines: [] }}
      />
    );

    expect(screen.getByLabelText('Stop syncing C:/Docs')).toBeInTheDocument();
    expect(onTargetsChange).not.toHaveBeenCalledWith('m1', []);
  });

  it('keeps Local selections in the right pane when cloud sessions bootstrap again', async () => {
    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm1',
        name: 'Desk',
        online: true,
        expanded: false,
        entriesByPath: {},
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [{
          id: 'C:/Docs',
          kind: 'folder',
          path: 'C:/Docs',
          name: 'Docs',
          machineId: 'm1',
          tags: ['Study'],
        }],
      }],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange: jest.fn(),
      listChildren: jest.fn(async () => []),
      getFolderSize: emptyGetFolderSize,
      onEditMachine: jest.fn(),
    };

    const { rerender } = render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    expect(await screen.findByLabelText('Stop syncing C:/Docs')).toBeInTheDocument();

    // Session object identity changes whenever Sanctum refreshes federated auth — that re-runs
    // cloud bootstrap, which used to replace `selected`/`nodes` and drop Local rows.
    rerender(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: { provider: 'microsoft', accessToken: 't' } as never }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: true }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    expect(await screen.findByLabelText('Stop syncing C:/Docs')).toBeInTheDocument();
    expect(screen.getByTitle('Study')).toBeInTheDocument();
  });

  it('includes Local Folders selection bytes and machine name in the usage snapshot', async () => {
    const onUsageSnapshotChange = jest.fn();
    const onTargetsChange = jest.fn();
    const listChildren = jest.fn(async () => []);
    const getFolderSize = jest.fn(async (machineId: string, path: string) => {
      expect(machineId).toBe('m1');
      expect(path).toBe('C:/Docs');
      return {
        sizeBytes: 1500,
        children: [{ path: 'C:/Docs/Notes', sizeBytes: 500 }],
      };
    });

    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm1',
        name: 'Desk',
        online: true,
        expanded: false,
        entriesByPath: {},
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [{
          id: 'C:/Docs',
          kind: 'folder',
          path: 'C:/Docs',
          name: 'Docs',
          machineId: 'm1',
        }],
      }],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange,
      listChildren,
      getFolderSize,
      onEditMachine: jest.fn(),
    };

    render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        onUsageSnapshotChange={onUsageSnapshotChange}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    await waitFor(() => {
      const snapshots = onUsageSnapshotChange.mock.calls.map((call) => call[0]);
      expect(snapshots.some((snapshot) => (
        snapshot.sourceLabelsWithSelection.includes('Desk')
        && snapshot.selectedBytes === 1500
        && snapshot.sizesReady
      ))).toBe(true);
    });
    expect(getFolderSize).toHaveBeenCalledTimes(1);
    expect(listChildren).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(onTargetsChange).toHaveBeenCalledWith('m1', expect.arrayContaining([
        expect.objectContaining({
          id: 'C:/Docs',
          sizeBytes: 1500,
          sizeKnown: true,
        }),
      ]));
    });
  });

  it('paints Local Folders usage from cached sizes then refreshes once from Watchman', async () => {
    const onUsageSnapshotChange = jest.fn();
    const onTargetsChange = jest.fn();
    let resolveFolderSize: (value: { sizeBytes: number; children: Array<{ path: string; sizeBytes: number }> }) => void = () => {};
    const getFolderSize = jest.fn(() => new Promise<{ sizeBytes: number; children: Array<{ path: string; sizeBytes: number }> }>((resolve) => {
      resolveFolderSize = resolve;
    }));

    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm1',
        name: 'Desk',
        online: true,
        expanded: false,
        entriesByPath: {},
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [{
          id: 'C:/Docs',
          kind: 'folder',
          path: 'C:/Docs',
          name: 'Docs',
          machineId: 'm1',
          sizeBytes: 1200,
          sizeKnown: true,
        }],
      }],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange,
      listChildren: jest.fn(async () => []),
      getFolderSize,
      onEditMachine: jest.fn(),
    };

    render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        onUsageSnapshotChange={onUsageSnapshotChange}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    await waitFor(() => {
      const snapshots = onUsageSnapshotChange.mock.calls.map((call) => call[0]);
      expect(snapshots.some((snapshot) => (
        snapshot.selectedBytes === 1200
        && snapshot.sizesReady
      ))).toBe(true);
    });
    expect(getFolderSize).toHaveBeenCalledTimes(1);

    resolveFolderSize({
      sizeBytes: 1800,
      children: [{ path: 'C:/Docs/Notes', sizeBytes: 600 }],
    });

    await waitFor(() => {
      const snapshots = onUsageSnapshotChange.mock.calls.map((call) => call[0]);
      expect(snapshots.some((snapshot) => snapshot.selectedBytes === 1800)).toBe(true);
    });
    await waitFor(() => {
      expect(onTargetsChange).toHaveBeenCalledWith('m1', expect.arrayContaining([
        expect.objectContaining({
          id: 'C:/Docs',
          sizeBytes: 1800,
          sizeKnown: true,
        }),
      ]));
    });
    expect(getFolderSize).toHaveBeenCalledTimes(1);
  });

  it('keeps Local usage at the net root size after an excluded child is sized', async () => {
    const onUsageSnapshotChange = jest.fn();
    const listChildren = jest.fn(async (_machineId: string, path: string) => {
      if (path === 'C:/Docs') {
        return [
          { path: 'C:/Docs/Keep', name: 'Keep', kind: 'folder' as const },
          { path: 'C:/Docs/Skip', name: 'Skip', kind: 'folder' as const },
        ];
      }
      return [];
    });
    const getFolderSize = jest.fn(async (_machineId: string, path: string) => {
      if (path === 'C:/Docs') {
        // Net of exclusions (Skip omitted), matching Watchman getFolderSize.
        return {
          sizeBytes: 2300,
          children: [{ path: 'C:/Docs/Keep', sizeBytes: 2300 }],
        };
      }
      if (path === 'C:/Docs/Skip') {
        return { sizeBytes: 8900, children: [] };
      }
      if (path === 'C:/Docs/Keep') {
        return { sizeBytes: 2300, children: [] };
      }
      return { sizeBytes: 0, children: [] };
    });

    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm1',
        name: 'Desk',
        online: true,
        expanded: false,
        entriesByPath: {},
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [{
          id: 'C:/Docs',
          kind: 'folder',
          path: 'C:/Docs',
          name: 'Docs',
          machineId: 'm1',
          sizeBytes: 2300,
          sizeKnown: true,
          excludedItemIds: ['C:/Docs/Skip'],
        }],
      }],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange: jest.fn(),
      listChildren,
      getFolderSize,
      onEditMachine: jest.fn(),
    };

    render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        onUsageSnapshotChange={onUsageSnapshotChange}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    await waitFor(() => {
      const snapshots = onUsageSnapshotChange.mock.calls.map((call) => call[0]);
      expect(snapshots.some((snapshot) => (
        snapshot.selectedBytes === 2300 && snapshot.sizesReady
      ))).toBe(true);
    });

    const selectedExpand = screen.getAllByLabelText('Expand Docs').find((button) => (
      button.closest('.cloud-folder-selected-list') != null
    ));
    expect(selectedExpand).toBeTruthy();
    fireEvent.click(selectedExpand!);

    expect(await screen.findByText('Skip')).toBeInTheDocument();
    await waitFor(() => {
      expect(getFolderSize).toHaveBeenCalledWith('m1', 'C:/Docs/Skip', expect.any(Object));
    });
    await waitFor(() => {
      const snapshots = onUsageSnapshotChange.mock.calls.map((call) => call[0]);
      const latest = snapshots[snapshots.length - 1];
      expect(latest.selectedBytes).toBe(2300);
      expect(latest.sizesReady).toBe(true);
    });
    // After the net root is known, sizing the excluded child must not subtract it again.
    const allBytes = onUsageSnapshotChange.mock.calls.map((call) => call[0].selectedBytes as number);
    const firstNet = allBytes.indexOf(2300);
    expect(firstNet).toBeGreaterThanOrEqual(0);
    expect(allBytes.slice(firstNet).every((bytes) => bytes === 2300)).toBe(true);
  });

  it('reveals a Local document by expanding the right-pane selection tree', async () => {
    const listChildren = jest.fn(async (_machineId: string, path: string) => {
      if (path === 'G:\\Sample Magazines') {
        return [
          { path: 'G:\\Sample Magazines\\1960s', name: '1960s', kind: 'folder' as const },
        ];
      }
      if (path === 'G:\\Sample Magazines\\1960s') {
        return [
          {
            path: 'G:\\Sample Magazines\\1960s\\1964-7 Review.pdf',
            name: '1964-7 Review.pdf',
            kind: 'file' as const,
            sizeBytes: 2048,
          },
        ];
      }
      return [];
    });

    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm-lucille',
        name: 'Lucille',
        online: true,
        expanded: false,
        entriesByPath: {},
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [{
          id: 'G:\\Sample Magazines',
          kind: 'folder',
          path: 'G:\\Sample Magazines',
          name: 'Sample Magazines',
          machineId: 'm-lucille',
          tags: ['Magazines'],
        }],
      }],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange: jest.fn(),
      listChildren,
      getFolderSize: emptyGetFolderSize,
      onEditMachine: jest.fn(),
    };

    render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        revealRequest={{
          requestId: 1,
          target: {
            kind: 'localFolders',
            machineId: 'm-lucille',
            path: 'G:\\Sample Magazines\\1960s\\1964-7 Review.pdf',
          },
        }}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    expect(await screen.findByLabelText('Stop syncing G:\\Sample Magazines')).toBeInTheDocument();

    await waitFor(() => {
      expect(listChildren).toHaveBeenCalledWith('m-lucille', 'G:\\Sample Magazines');
    });
    await waitFor(() => {
      expect(listChildren).toHaveBeenCalledWith('m-lucille', 'G:\\Sample Magazines\\1960s');
    });

    expect(await screen.findByText('1964-7 Review.pdf')).toBeInTheDocument();
    expect(screen.getByText('1960s')).toBeInTheDocument();
    // Right-pane reveal should not expand the left Local Folders drive browser.
    expect(screen.queryByLabelText('Expand G:\\')).not.toBeInTheDocument();
  });

  it('reveals a Local document when Watchman path casing differs from the document id', async () => {
    const listChildren = jest.fn(async (_machineId: string, path: string) => {
      if (path === 'G:\\OneDrive\\Documents\\Ministry') {
        return [
          {
            path: 'G:\\OneDrive\\Documents\\Ministry\\Way Corps',
            name: 'Way Corps',
            kind: 'folder' as const,
          },
        ];
      }
      if (path === 'G:\\OneDrive\\Documents\\Ministry\\Way Corps') {
        return [
          {
            path: 'G:\\OneDrive\\Documents\\Ministry\\Way Corps\\Way Corps Meetings',
            name: 'Way Corps Meetings',
            kind: 'folder' as const,
          },
        ];
      }
      if (path === 'G:\\OneDrive\\Documents\\Ministry\\Way Corps\\Way Corps Meetings') {
        return [
          {
            path: 'G:\\OneDrive\\Documents\\Ministry\\Way Corps\\Way Corps Meetings\\Corps Meeting - Romans 1_18-32.pdf',
            name: 'Corps Meeting - Romans 1_18-32.pdf',
            kind: 'file' as const,
            sizeBytes: 1024,
          },
        ];
      }
      return [];
    });

    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm-lucille',
        name: 'Lucille',
        online: true,
        expanded: false,
        entriesByPath: {},
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [{
          id: 'G:\\OneDrive\\Documents\\Ministry',
          kind: 'folder',
          path: 'G:\\OneDrive\\Documents\\Ministry',
          name: 'Ministry',
          machineId: 'm-lucille',
          tags: ['Way Corps'],
        }],
      }],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange: jest.fn(),
      listChildren,
      getFolderSize: emptyGetFolderSize,
      onEditMachine: jest.fn(),
    };

    render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        revealRequest={{
          requestId: 2,
          target: {
            kind: 'localFolders',
            machineId: 'm-lucille',
            // Document ids sometimes differ in drive/segment casing from live FS listings.
            path: 'g:\\onedrive\\documents\\ministry\\way corps\\way corps meetings\\Corps Meeting - Romans 1_18-32.pdf',
          },
        }}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    expect(await screen.findByText('Corps Meeting - Romans 1_18-32.pdf')).toBeInTheDocument();
    expect(screen.getByText('Way Corps Meetings')).toBeInTheDocument();
    expect(getToasts().some((toast) => /Unable to locate that document/i.test(toast.message))).toBe(false);
  });

  it('waits for a slow Local listChildren before locating a nested document', async () => {
    // The Promise executor runs synchronously, so this is assigned before the test continues.
    let releaseRoot!: () => void;
    const rootGate = new Promise<void>((resolve) => {
      releaseRoot = resolve;
    });

    const listChildren = jest.fn(async (_machineId: string, path: string) => {
      if (path === 'G:\\Sample Magazines') {
        await rootGate;
        return [
          { path: 'G:\\Sample Magazines\\1960s', name: '1960s', kind: 'folder' as const },
        ];
      }
      if (path === 'G:\\Sample Magazines\\1960s') {
        return [
          {
            path: 'G:\\Sample Magazines\\1960s\\1964-7 Review.pdf',
            name: '1964-7 Review.pdf',
            kind: 'file' as const,
            sizeBytes: 2048,
          },
        ];
      }
      return [];
    });

    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm-lucille',
        name: 'Lucille',
        online: true,
        expanded: false,
        entriesByPath: {},
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [{
          id: 'G:\\Sample Magazines',
          kind: 'folder',
          path: 'G:\\Sample Magazines',
          name: 'Sample Magazines',
          machineId: 'm-lucille',
          tags: ['Magazines'],
        }],
      }],
      onConnect: jest.fn(),
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange: jest.fn(),
      listChildren,
      getFolderSize: emptyGetFolderSize,
      onEditMachine: jest.fn(),
    };

    render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        revealRequest={{
          requestId: 3,
          target: {
            kind: 'localFolders',
            machineId: 'm-lucille',
            path: 'G:\\Sample Magazines\\1960s\\1964-7 Review.pdf',
          },
        }}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    expect(await screen.findByLabelText('Stop syncing G:\\Sample Magazines')).toBeInTheDocument();
    await waitFor(() => {
      expect(listChildren).toHaveBeenCalledWith('m-lucille', 'G:\\Sample Magazines');
    });
    expect(screen.queryByText('1964-7 Review.pdf')).not.toBeInTheDocument();
    expect(getToasts().some((toast) => /Unable to locate that document/i.test(toast.message))).toBe(false);

    releaseRoot();

    expect(await screen.findByText('1964-7 Review.pdf')).toBeInTheDocument();
    expect(getToasts().some((toast) => /Unable to locate that document/i.test(toast.message))).toBe(false);
  });

  it('hides Local Folders Connect when showConnect is false', async () => {
    const localFolders: LocalFoldersBinding = {
      machines: [{
        machineId: 'm1',
        name: 'Desk',
        online: true,
        expanded: false,
        entriesByPath: {},
        expandedPaths: [],
        loadingPaths: [],
        selectedTargets: [],
      }],
      onConnect: jest.fn(),
      showConnect: false,
      onExpandMachine: jest.fn(),
      onExpandPath: jest.fn(),
      onTogglePath: jest.fn(),
      onTargetsChange: jest.fn(),
      listChildren: jest.fn(async () => []),
      getFolderSize: emptyGetFolderSize,
      onEditMachine: jest.fn(),
    };

    render(
      <CloudFolderPicker
        sessions={{ google: null, microsoft: null }}
        initialSelections={{ google: [], microsoft: [] }}
        providerSyncFilesEnabled={{ google: false, microsoft: false }}
        linkedProviders={{ google: false, microsoft: false }}
        focusRequest={null}
        onSelectionsChange={jest.fn()}
        onConnectRequested={jest.fn()}
        cloudSync={cloudSync}
        localFolders={localFolders}
      />
    );

    expect(await screen.findByRole('button', { name: 'Local Folders' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connect a local folder' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Desk' })).toBeInTheDocument();
  });
});
