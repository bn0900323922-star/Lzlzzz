import {
  DesktopFolderItem,
  DesktopGridItem,
  DesktopPageData,
  DesktopWidgetItem,
  DesktopWidgetSize,
  PhoneAppId,
} from '../types';

export const DESKTOP_GRID_COLS = 4;
export const DESKTOP_GRID_ROWS = 5;
export const DESKTOP_CELLS_PER_PAGE = DESKTOP_GRID_COLS * DESKTOP_GRID_ROWS; // 20 cells per page

export const DEFAULT_DESKTOP_GRID_ORDER: PhoneAppId[] = [
  'forum',
  'xforum',
  'wallet',
  'chat',
  'contacts',
  'shop',
  'takeout',
  'location',
  'schedule',
  'game',
  'browser',
  'add_contact',
  'memory',
  'diary',
  'wish',
  'inspiration',
  'music',
];

export const DEFAULT_DESKTOP_DOCK_ORDER: PhoneAppId[] = [
  'engine',
  'character',
  'worldbook',
];

export const CANONICAL_DESKTOP_APPS: PhoneAppId[] = [
  ...DEFAULT_DESKTOP_GRID_ORDER,
  ...DEFAULT_DESKTOP_DOCK_ORDER,
];
const CANONICAL_DESKTOP_SET = new Set<PhoneAppId>(CANONICAL_DESKTOP_APPS);

export function getWidgetSpanForSize(size: DesktopWidgetSize): { colSpan: 1 | 2 | 4; rowSpan: 1 | 2 } {
  switch (size) {
    case '1x1':
      return { colSpan: 1, rowSpan: 1 };
    case '2x1':
      return { colSpan: 2, rowSpan: 1 };
    case '2x2':
      return { colSpan: 2, rowSpan: 2 };
    case '4x1':
      return { colSpan: 4, rowSpan: 1 };
    case '4x2':
      return { colSpan: 4, rowSpan: 2 };
  }
}

export function getGridItemCellCount(
  item: DesktopGridItem,
  widgetMap: Map<string, DesktopWidgetItem>
): number {
  if (item.kind !== 'widget') return 1;
  const widget = widgetMap.get(item.widgetId);
  if (!widget) return 1;
  return widget.colSpan * widget.rowSpan;
}

export function getPageUsedCells(
  items: DesktopGridItem[],
  widgets: DesktopWidgetItem[]
): number {
  const widgetMap = new Map(widgets.map((w) => [w.id, w]));
  return items.reduce((sum, item) => sum + getGridItemCellCount(item, widgetMap), 0);
}

/**
 * Ensures all 21 canonical apps exist once (either in dock, on a page grid, or inside a folder),
 * cleans stale folders/widgets, enforces <= 20 unit cells per page by spilling overflow onto later pages,
 * and ensures at least 2 pages initially when starting fresh (unlimited pages supported).
 */
export function normalizeFullDesktopLayout(input: {
  gridOrder?: PhoneAppId[];
  dockOrder?: PhoneAppId[];
  pages?: DesktopPageData[];
  folders?: DesktopFolderItem[];
  widgets?: DesktopWidgetItem[];
}): {
  gridOrder: PhoneAppId[];
  dockOrder: PhoneAppId[];
  pages: DesktopPageData[];
  folders: DesktopFolderItem[];
  widgets: DesktopWidgetItem[];
} {
  // 1. Normalize Dock (3 unique canonical apps)
  const rawDock =
    Array.isArray(input.dockOrder) && input.dockOrder.length > 0
      ? input.dockOrder
      : DEFAULT_DESKTOP_DOCK_ORDER;
  const dockOrder: PhoneAppId[] = rawDock.filter(
    (id, idx, arr) =>
      id !== 'moments' &&
      id !== 'locks' &&
      CANONICAL_DESKTOP_SET.has(id) &&
      arr.indexOf(id) === idx
  );
  [...DEFAULT_DESKTOP_DOCK_ORDER, ...DEFAULT_DESKTOP_GRID_ORDER].forEach((id) => {
    if (dockOrder.length < 3 && !dockOrder.includes(id)) dockOrder.push(id);
  });
  const resolvedDock = dockOrder.slice(0, 3);
  const dockSet = new Set<PhoneAppId>(resolvedDock);

  // 2. Clean Widgets
  const seenWidgets = new Set<string>();
  const widgets: DesktopWidgetItem[] = (Array.isArray(input.widgets) ? input.widgets : []).filter((w) => {
    if (!w || !w.id || seenWidgets.has(w.id)) return false;
    seenWidgets.add(w.id);
    return true;
  });
  const widgetMap = new Map(widgets.map((w) => [w.id, w]));

  // 3. Clean Folders (dedupe apps and exclude dock apps)
  const usedApps = new Set<PhoneAppId>(resolvedDock);
  const folders: DesktopFolderItem[] = [];
  const rawFolders = Array.isArray(input.folders) ? input.folders : [];
  const seenFolderIds = new Set<string>();
  for (const f of rawFolders) {
    if (!f || !f.id || seenFolderIds.has(f.id)) continue;
    const validAppIds: PhoneAppId[] = [];
    for (const appId of f.appIds || []) {
      if (
        appId !== 'moments' &&
        appId !== 'locks' &&
        CANONICAL_DESKTOP_SET.has(appId) &&
        !dockSet.has(appId) &&
        !usedApps.has(appId)
      ) {
        usedApps.add(appId);
        validAppIds.push(appId);
      }
    }
    if (validAppIds.length > 0) {
      seenFolderIds.add(f.id);
      folders.push({
        id: f.id,
        name: (f.name || '').trim() || '文件夹',
        appIds: validAppIds,
        createdAt: typeof f.createdAt === 'number' ? f.createdAt : Date.now(),
      });
    }
  }
  const folderMap = new Map(folders.map((f) => [f.id, f]));

  // 4. Normalize Pages
  let pages: DesktopPageData[] = [];
  const referencedFolders = new Set<string>();
  const referencedWidgets = new Set<string>();

  if (Array.isArray(input.pages) && input.pages.length > 0) {
    pages = input.pages.map((p, idx) => {
      const cleanItems: DesktopGridItem[] = [];
      for (const item of p.items || []) {
        if (!item) continue;
        if (item.kind === 'app') {
          if (
            item.appId !== 'moments' &&
            item.appId !== 'locks' &&
            CANONICAL_DESKTOP_SET.has(item.appId) &&
            !dockSet.has(item.appId) &&
            !usedApps.has(item.appId)
          ) {
            usedApps.add(item.appId);
            cleanItems.push({ kind: 'app', appId: item.appId });
          }
        } else if (item.kind === 'folder') {
          if (folderMap.has(item.folderId) && !referencedFolders.has(item.folderId)) {
            referencedFolders.add(item.folderId);
            cleanItems.push({ kind: 'folder', folderId: item.folderId });
          }
        } else if (item.kind === 'widget') {
          if (widgetMap.has(item.widgetId) && !referencedWidgets.has(item.widgetId)) {
            referencedWidgets.add(item.widgetId);
            cleanItems.push({ kind: 'widget', widgetId: item.widgetId });
          }
        }
      }
      return {
        id: p.id || `page_${idx + 1}`,
        items: cleanItems,
      };
    });
  } else {
    // Migrate from flat gridOrder
    const baseGrid =
      Array.isArray(input.gridOrder) && input.gridOrder.length > 0
        ? input.gridOrder
        : DEFAULT_DESKTOP_GRID_ORDER;
    const initialItems: DesktopGridItem[] = [];
    for (const id of baseGrid) {
      if (
        id !== 'moments' &&
        id !== 'locks' &&
        CANONICAL_DESKTOP_SET.has(id) &&
        !dockSet.has(id) &&
        !usedApps.has(id)
      ) {
        usedApps.add(id);
        initialItems.push({ kind: 'app', appId: id });
      }
    }
    pages = [
      { id: 'page_1', items: initialItems.slice(0, DESKTOP_CELLS_PER_PAGE) },
      { id: 'page_2', items: initialItems.slice(DESKTOP_CELLS_PER_PAGE) },
    ];
  }

  // Re-attach any orphaned folders (if folder existed in list but wasn't placed on any page)
  for (const f of folders) {
    if (!referencedFolders.has(f.id)) {
      referencedFolders.add(f.id);
      if (pages.length === 0) pages.push({ id: 'page_1', items: [] });
      pages[0].items.push({ kind: 'folder', folderId: f.id });
    }
  }

  // Re-attach any canonical apps missing from pages/folders/dock
  const missingApps: PhoneAppId[] = [];
  for (const id of CANONICAL_DESKTOP_APPS) {
    if (!usedApps.has(id)) {
      usedApps.add(id);
      missingApps.push(id);
    }
  }
  if (missingApps.length > 0) {
    if (pages.length === 0) pages.push({ id: 'page_1', items: [] });
    for (const appId of missingApps) {
      // Put into first page with room, or last page (overflow pass below handles splitting)
      const targetPage =
        pages.find((p) => getPageUsedCells(p.items, widgets) < DESKTOP_CELLS_PER_PAGE) ||
        pages[pages.length - 1];
      targetPage.items.push({ kind: 'app', appId });
    }
  }

  // Keep only widgets that are still referenced on a page (unless orphaned, drop stale)
  const activeWidgets = widgets.filter((w) => referencedWidgets.has(w.id));
  const activeWidgetMap = new Map(activeWidgets.map((w) => [w.id, w]));

  // 5. Enforce <= 20 unit cells per page (spill excess to next page, preserving explicit empty pages!)
  const balancedPages: DesktopPageData[] = [];
  let carryOver: DesktopGridItem[] = [];
  for (let i = 0; i < pages.length; i++) {
    const combined = [...carryOver, ...pages[i].items];
    carryOver = [];
    const kept: DesktopGridItem[] = [];
    let used = 0;
    for (const item of combined) {
      const span = getGridItemCellCount(item, activeWidgetMap);
      if (kept.length > 0 && used + span > DESKTOP_CELLS_PER_PAGE) {
        carryOver.push(item);
      } else {
        kept.push(item);
        used += span;
      }
    }
    balancedPages.push({
      id: pages[i].id || `page_${i + 1}`,
      items: kept,
    });
  }
  while (carryOver.length > 0) {
    const kept: DesktopGridItem[] = [];
    let used = 0;
    const nextCarry: DesktopGridItem[] = [];
    for (const item of carryOver) {
      const span = getGridItemCellCount(item, activeWidgetMap);
      if (kept.length > 0 && used + span > DESKTOP_CELLS_PER_PAGE) {
        nextCarry.push(item);
      } else {
        kept.push(item);
        used += span;
      }
    }
    balancedPages.push({
      id: `page_${balancedPages.length + 1}_${Date.now().toString(36)}`,
      items: kept,
    });
    carryOver = nextCarry;
  }

  if (balancedPages.length === 0) {
    balancedPages.push({ id: 'page_1', items: [] });
  }

  // 6. Derive flat gridOrder for backward compatibility
  const flatGridOrder: PhoneAppId[] = [];
  for (const p of balancedPages) {
    for (const item of p.items) {
      if (item.kind === 'app') {
        flatGridOrder.push(item.appId);
      } else if (item.kind === 'folder') {
        const f = folderMap.get(item.folderId);
        if (f) flatGridOrder.push(...f.appIds);
      }
    }
  }

  return {
    gridOrder: flatGridOrder,
    dockOrder: resolvedDock,
    pages: balancedPages,
    folders,
    widgets: activeWidgets,
  };
}

/**
 * One-time migration helper to remove any leftover 3rd+ desktop page,
 * folding any items into pages 1-2 if space exists.
 */
export function pruneThirdDesktopPage(input: {
  gridOrder?: PhoneAppId[];
  dockOrder?: PhoneAppId[];
  pages?: DesktopPageData[];
  folders?: DesktopFolderItem[];
  widgets?: DesktopWidgetItem[];
}) {
  const normalized = normalizeFullDesktopLayout(input);
  if (normalized.pages.length <= 2) return normalized;

  const extraItems = normalized.pages.slice(2).flatMap((p) => p.items);
  const headPages: DesktopPageData[] = [
    { ...normalized.pages[0], items: [...normalized.pages[0].items] },
    { ...normalized.pages[1], items: [...normalized.pages[1].items] },
  ];

  if (extraItems.length > 0) {
    headPages[1].items.push(...extraItems);
  }

  return normalizeFullDesktopLayout({
    gridOrder: normalized.gridOrder,
    dockOrder: normalized.dockOrder,
    pages: headPages,
    folders: normalized.folders,
    widgets: normalized.widgets,
  });
}

/**
 * Helper to insert one or more grid items at a target page & index (used for left/right drag displacement
 * and multi-select moves), removing any duplicate instances of those items first.
 */
export function moveGridItemsToTarget(
  pages: DesktopPageData[],
  itemsToMove: DesktopGridItem[],
  targetPageIdx: number,
  targetItemIdx: number,
  widgets: DesktopWidgetItem[],
  folders: DesktopFolderItem[],
  dockOrder: PhoneAppId[]
) {
  const moveAppIds = new Set<PhoneAppId>();
  const moveFolderIds = new Set<string>();
  const moveWidgetIds = new Set<string>();

  for (const it of itemsToMove) {
    if (it.kind === 'app') moveAppIds.add(it.appId);
    else if (it.kind === 'folder') moveFolderIds.add(it.folderId);
    else if (it.kind === 'widget') moveWidgetIds.add(it.widgetId);
  }

  // Track exact adjustment if removing from same page before targetItemIdx
  let adjustedTargetIdx = targetItemIdx;
  if (pages[targetPageIdx]) {
    let removedBeforeTarget = 0;
    pages[targetPageIdx].items.forEach((it, idx) => {
      if (idx >= targetItemIdx) return;
      const matched =
        (it.kind === 'app' && moveAppIds.has(it.appId)) ||
        (it.kind === 'folder' && moveFolderIds.has(it.folderId)) ||
        (it.kind === 'widget' && moveWidgetIds.has(it.widgetId));
      if (matched) removedBeforeTarget++;
    });
    adjustedTargetIdx = Math.max(0, targetItemIdx - removedBeforeTarget);
  }

  // Strip moved apps from any existing folder too
  const nextFolders = folders
    .map((f) => ({
      ...f,
      appIds: f.appIds.filter((id) => !moveAppIds.has(id)),
    }))
    .filter((f) => f.appIds.length > 0);
  const survivingFolderIds = new Set(nextFolders.map((f) => f.id));

  const strippedPages: DesktopPageData[] = pages.map((p) => ({
    ...p,
    items: p.items.filter((it) => {
      if (it.kind === 'app') return !moveAppIds.has(it.appId);
      if (it.kind === 'folder') return !moveFolderIds.has(it.folderId) && survivingFolderIds.has(it.folderId);
      if (it.kind === 'widget') return !moveWidgetIds.has(it.widgetId);
      return true;
    }),
  }));

  while (strippedPages.length <= targetPageIdx) {
    strippedPages.push({
      id: `page_${strippedPages.length + 1}_${Date.now().toString(36)}`,
      items: [],
    });
  }

  const targetList = [...strippedPages[targetPageIdx].items];
  const clampedIdx = Math.max(0, Math.min(targetList.length, adjustedTargetIdx));
  targetList.splice(clampedIdx, 0, ...itemsToMove);
  strippedPages[targetPageIdx] = {
    ...strippedPages[targetPageIdx],
    items: targetList,
  };

  return normalizeFullDesktopLayout({
    pages: strippedPages,
    folders: nextFolders,
    widgets,
    dockOrder,
  });
}
