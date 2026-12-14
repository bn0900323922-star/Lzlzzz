import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crop,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppLockInfo,
  CharacterCard,
  DesktopFolderItem,
  DesktopGridItem,
  DesktopPageData,
  DesktopTheme,
  DesktopWidgetAspect,
  DesktopWidgetItem,
  PhoneAppId,
} from '../types';
import { compressImageFile } from '../utils/imageCompress';
import {
  DESKTOP_CELLS_PER_PAGE,
  getPageUsedCells,
  moveGridItemsToTarget,
  normalizeFullDesktopLayout,
} from '../utils/desktopLayout';
import { deleteWidgetMediaBlob, loadWidgetMediaObjectUrl } from '../utils/widgetMediaDb';
import { DesktopMediaCropModal } from './DesktopMediaCropModal';
import { PhoneStatusBar } from './PhoneStatusBar';
import { APP_ICON_STYLE_PRESETS, HomeAppIconArt } from './HomeIcons';
import { MoodStatusBar } from './MoodStatusBar';

interface HomeDesktopProps {
  timeText: string;
  wallpaper: string;
  desktopTheme: DesktopTheme;
  gridColumns: 2 | 3;
  footerText: string;
  activeCharacter: CharacterCard;
  unreadHint?: string;
  worldbookCount: number;
  memoryCount: number;
  walletBalance: number;
  shopCount: number;
  browserCount: number;
  wishCount?: number;
  musicTrackCount?: number;
  momentsCount?: number;
  companionSubtitle?: string;
  lockedApps?: Partial<Record<PhoneAppId, AppLockInfo>>;
  customAppIcons?: Partial<Record<PhoneAppId, string>>;
  currentPage: number;
  onChangePage: (page: number) => void;
  gridOrder?: PhoneAppId[];
  dockOrder?: PhoneAppId[];
  desktopPages?: DesktopPageData[];
  desktopFolders?: DesktopFolderItem[];
  desktopWidgets?: DesktopWidgetItem[];
  onUpdateIconOrder?: (gridOrder: PhoneAppId[], dockOrder: PhoneAppId[]) => void;
  onUpdateDesktopLayout?: (next: {
    gridOrder: PhoneAppId[];
    dockOrder: PhoneAppId[];
    pages: DesktopPageData[];
    folders: DesktopFolderItem[];
    widgets: DesktopWidgetItem[];
  }) => void;
  onUpdateWallpaper?: (wallpaperValue: string) => void;
  onUpdateCustomAppIcon?: (appId: PhoneAppId, iconValue: string | null) => void;
  onOpenApp: (appId: PhoneAppId) => void;
  moodScore?: number;
  timePage?: number;
  timeSlot?: 'top' | 'bottom';
  moodPage?: number;
  moodSlot?: 'top' | 'bottom';
  headerOrder?: 'time_first' | 'mood_first';
  onUpdateBuiltInPlacement?: (next: {
    timePage?: number;
    timeSlot?: 'top' | 'bottom';
    moodPage?: number;
    moodSlot?: 'top' | 'bottom';
    headerOrder?: 'time_first' | 'mood_first';
  }) => void;
}

export const MONOCHROME_RIBBED_WALLPAPER_STYLE: React.CSSProperties = {
  backgroundColor: '#f8f9fb',
  backgroundImage: [
    'radial-gradient(ellipse 75% 55% at 18% 18%, rgba(255,255,255,0.98) 0%, rgba(244,245,248,0.85) 55%, transparent 82%)',
    'radial-gradient(ellipse 65% 50% at 84% 78%, rgba(235,238,244,0.85) 0%, rgba(248,249,251,0.4) 60%, transparent 90%)',
    'linear-gradient(180deg, #ffffff 0%, #f4f5f7 100%)',
  ].join(', '),
};

const QUICK_LIGHT_WALLPAPERS = [
  { id: 'pure_white', label: '极简纯白', value: 'linear-gradient(180deg, #ffffff 0%, #f4f5f7 100%)' },
  { id: 'light_cream', label: '浅灰奶白', value: '/src/assets/images/theme_wallpaper_light_1796446273674.jpg' },
  { id: 'linen_daylight', label: '晨光纱帘', value: '/src/assets/images/wallpaper_desktop_1796439321258.jpg' },
  { id: 'star_light', label: '浅灰白星星', value: '/assets/aistudio/IMG_7888_8fcc13cf.jpeg' },
];

function getDesktopBgStyle(wallpaper: string): React.CSSProperties {
  if (!wallpaper || wallpaper === 'monochrome_ribbed_dark' || wallpaper === 'pure_white') {
    return MONOCHROME_RIBBED_WALLPAPER_STYLE;
  }
  if (wallpaper.includes('gradient')) {
    return { background: wallpaper };
  }
  return {
    backgroundImage: `url(${wallpaper})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

function aspectToCss(aspect: DesktopWidgetAspect): string | undefined {
  switch (aspect) {
    case '1:1':
      return '1 / 1';
    case '4:3':
      return '4 / 3';
    case '3:4':
      return '3 / 4';
    case '16:9':
      return '16 / 9';
    case '9:16':
      return '9 / 16';
    default:
      return undefined;
  }
}

interface DesktopAppMeta {
  id: PhoneAppId;
  label: string;
  subtitle: string;
  badgeCount?: number;
}

interface WidgetMediaViewProps {
  widget: DesktopWidgetItem;
  className?: string;
}

const WidgetMediaView: React.FC<WidgetMediaViewProps> = ({ widget, className = '' }) => {
  const [resolvedUrl, setResolvedUrl] = useState<string>(widget.mediaUrl || '');

  useEffect(() => {
    let cancelled = false;
    if (widget.localBlobId) {
      void loadWidgetMediaObjectUrl(widget.localBlobId).then((objUrl) => {
        if (!cancelled && objUrl) {
          setResolvedUrl(objUrl);
        }
      });
    } else {
      setResolvedUrl(widget.mediaUrl || '');
    }
    return () => {
      cancelled = true;
    };
  }, [widget.localBlobId, widget.mediaUrl]);

  const crop = widget.crop || { x: 0, y: 0, w: 1, h: 1 };
  const isFullCrop =
    Math.abs(crop.x) < 0.005 &&
    Math.abs(crop.y) < 0.005 &&
    Math.abs(crop.w - 1) < 0.005 &&
    Math.abs(crop.h - 1) < 0.005;

  const mediaStyle: React.CSSProperties = isFullCrop
    ? { width: '100%', height: '100%', objectFit: 'cover' }
    : {
        position: 'absolute',
        width: `${(1 / Math.max(0.05, crop.w)) * 100}%`,
        height: `${(1 / Math.max(0.05, crop.h)) * 100}%`,
        left: `${-(crop.x / Math.max(0.05, crop.w)) * 100}%`,
        top: `${-(crop.y / Math.max(0.05, crop.h)) * 100}%`,
        maxWidth: 'none',
        maxHeight: 'none',
        objectFit: 'fill',
      };

  if (!resolvedUrl) {
    return (
      <div className={`w-full h-full bg-zinc-100 flex items-center justify-center text-zinc-400 ${className}`}>
        <ImageIcon className="w-5 h-5" />
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-zinc-900/5 ${className}`}>
      {widget.mediaKind === 'video' ? (
        <video
          src={resolvedUrl}
          autoPlay
          loop
          muted
          playsInline
          style={mediaStyle}
          className="pointer-events-none block"
        />
      ) : (
        <img
          src={resolvedUrl}
          alt={widget.title || '桌面模组'}
          style={mediaStyle}
          className="pointer-events-none block select-none"
        />
      )}
    </div>
  );
};

interface DraggingItemState {
  kind: 'app' | 'folder' | 'widget' | 'multi_app';
  zone: 'grid' | 'dock';
  pageIdx: number;
  index: number;
  appId?: PhoneAppId;
  multiAppIds?: PhoneAppId[];
  folderId?: string;
  widgetId?: string;
  x: number;
  y: number;
}

interface HoverMergeTarget {
  pageIdx: number;
  itemIdx: number;
  kind: 'app' | 'folder';
  targetId: string;
}

export const HomeDesktop: React.FC<HomeDesktopProps> = ({
  timeText,
  wallpaper,
  desktopTheme,
  footerText,
  activeCharacter,
  unreadHint,
  worldbookCount,
  memoryCount,
  walletBalance,
  shopCount,
  browserCount,
  wishCount = 0,
  musicTrackCount = 0,
  momentsCount = 0,
  companionSubtitle,
  lockedApps,
  customAppIcons,
  currentPage,
  onChangePage,
  gridOrder,
  dockOrder,
  desktopPages,
  desktopFolders,
  desktopWidgets,
  onUpdateIconOrder,
  onUpdateDesktopLayout,
  onUpdateWallpaper,
  onUpdateCustomAppIcon,
  onOpenApp,
  moodScore,
  timePage = 0,
  timeSlot = 'top',
  moodPage = 1,
  moodSlot = 'top',
  headerOrder = 'time_first',
  onUpdateBuiltInPlacement,
}) => {
  const activeLockCount = Object.values(lockedApps || {}).filter(
    (info) => info && info.unlockAt > Date.now()
  ).length;

  const [isReordering, setIsReordering] = useState(false);
  const [selectedAppIds, setSelectedAppIds] = useState<PhoneAppId[]>([]);
  const [showFolderSelectModal, setShowFolderSelectModal] = useState(false);

  const [blankMenuOpen, setBlankMenuOpen] = useState(false);
  const [wallpaperPickerOpen, setWallpaperPickerOpen] = useState(false);
  const [editingIconAppId, setEditingIconAppId] = useState<PhoneAppId | null>(null);

  // Folder popup modal state
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [folderEditMode, setFolderEditMode] = useState(false);
  const [showAddToFolderList, setShowAddToFolderList] = useState(false);

  // Module / Cropper modal state
  const [cropModalFile, setCropModalFile] = useState<File | null>(null);
  const [cropEditingWidget, setCropEditingWidget] = useState<DesktopWidgetItem | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [previewWidgetId, setPreviewWidgetId] = useState<string | null>(null);

  // Swipe & drag states
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [draggingSlot, setDraggingSlot] = useState<DraggingItemState | null>(null);
  const [hoverMergeTarget, setHoverMergeTarget] = useState<HoverMergeTarget | null>(null);
  const [hoverEdgeSide, setHoverEdgeSide] = useState<{
    pageIdx: number;
    itemIdx: number;
    side: 'left' | 'right';
  } | null>(null);

  const swipeStartRef = useRef<{ x: number; y: number; active: boolean; lockedHorizontal: boolean }>({
    x: 0,
    y: 0,
    active: false,
    lockedHorizontal: false,
  });
  const longPressTimerRef = useRef<number | null>(null);
  const wallpaperPressTimerRef = useRef<number | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const iconPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const moduleFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingOpenAppTimerRef = useRef<{ appId: PhoneAppId; timerId: number } | null>(null);
  const suppressNextClickRef = useRef(false);
  const lastEdgeFlipAtRef = useRef(0);
  const lastSwapAtRef = useRef(0);
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRafRef = useRef<number | null>(null);
  const dragGhostRef = useRef<HTMLDivElement | null>(null);
  const hoverMergeTargetRef = useRef<HoverMergeTarget | null>(null);
  hoverMergeTargetRef.current = hoverMergeTarget;
  const draggingSlotRef = useRef<DraggingItemState | null>(null);
  draggingSlotRef.current = draggingSlot;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const safeCurrentPageRef = useRef(0);
  const handleSlotMoveRef = useRef<(clientX: number, clientY: number) => void>(() => {});
  const handleSlotUpRef = useRef<() => void>(() => {});

  // Movable Time & Mood Progress Bar drag states
  const [draggingBuiltIn, setDraggingBuiltIn] = useState<{
    kind: 'time' | 'mood';
    x: number;
    y: number;
  } | null>(null);
  const [builtInDropPreview, setBuiltInDropPreview] = useState<{
    pageIdx: number;
    slot: 'top' | 'bottom';
    headerOrder?: 'time_first' | 'mood_first';
  } | null>(null);
  const draggingBuiltInRef = useRef<{ kind: 'time' | 'mood'; x: number; y: number } | null>(null);
  draggingBuiltInRef.current = draggingBuiltIn;
  const builtInDropPreviewRef = useRef<{
    pageIdx: number;
    slot: 'top' | 'bottom';
    headerOrder?: 'time_first' | 'mood_first';
  } | null>(null);
  builtInDropPreviewRef.current = builtInDropPreview;
  const builtInGhostRef = useRef<HTMLDivElement | null>(null);
  const builtInPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const builtInLongPressRef = useRef<number | null>(null);
  const builtInSuppressClickRef = useRef(false);
  const timeElemRef = useRef<HTMLDivElement | null>(null);
  const moodElemRef = useRef<HTMLDivElement | null>(null);

  const clearBuiltInLongPress = () => {
    if (builtInLongPressRef.current) {
      window.clearTimeout(builtInLongPressRef.current);
      builtInLongPressRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (pendingOpenAppTimerRef.current) {
        window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
        pendingOpenAppTimerRef.current = null;
      }
      clearBuiltInLongPress();
    };
  }, []);

  const normalizedLayout = useMemo(
    () =>
      normalizeFullDesktopLayout({
        gridOrder,
        dockOrder,
        pages: desktopPages,
        folders: desktopFolders,
        widgets: desktopWidgets,
      }),
    [gridOrder, dockOrder, desktopPages, desktopFolders, desktopWidgets]
  );

  const pages = normalizedLayout.pages;
  const folders = normalizedLayout.folders;
  const widgets = normalizedLayout.widgets;
  const resolvedDockOrder = normalizedLayout.dockOrder;
  const safeCurrentPage = Math.max(0, Math.min(pages.length - 1, currentPage));
  safeCurrentPageRef.current = safeCurrentPage;

  const resolvedTimePage = Math.max(0, Math.min(pages.length - 1, timePage));
  const resolvedMoodPage = Math.max(0, Math.min(pages.length - 1, moodPage));

  useEffect(() => {
    if (safeCurrentPage !== currentPage) {
      onChangePage(safeCurrentPage);
    }
  }, [safeCurrentPage, currentPage, onChangePage]);

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const widgetMap = useMemo(() => new Map(widgets.map((w) => [w.id, w])), [widgets]);

  const latestLayoutRef = useRef(normalizedLayout);
  latestLayoutRef.current = normalizedLayout;

  const commitLayout = (next: ReturnType<typeof normalizeFullDesktopLayout>) => {
    latestLayoutRef.current = next;
    if (onUpdateDesktopLayout) {
      onUpdateDesktopLayout({
        gridOrder: next.gridOrder,
        dockOrder: next.dockOrder,
        pages: next.pages,
        folders: next.folders,
        widgets: next.widgets,
      });
    } else if (onUpdateIconOrder) {
      onUpdateIconOrder(next.gridOrder, next.dockOrder);
    }
  };

  const appMetaMap: Record<PhoneAppId, DesktopAppMeta> = {
    forum: { id: 'forum', label: '陪伴', subtitle: companionSubtitle || '陪伴' },
    xforum: { id: 'xforum', label: '论坛', subtitle: '动态社区' },
    schedule: { id: 'schedule', label: '日程', subtitle: '今日作息' },
    game: { id: 'game', label: '小游戏', subtitle: `${activeCharacter.name} 陪玩` },
    wallet: { id: 'wallet', label: '钱包', subtitle: `¥${walletBalance.toFixed(0)}` },
    chat: {
      id: 'chat',
      label: '微信',
      subtitle: unreadHint || '即时聊天',
    },
    shop: { id: 'shop', label: '商城', subtitle: `${shopCount} 款好物` },
    takeout: { id: 'takeout', label: '外卖', subtitle: '专送与收据' },
    location: { id: 'location', label: '位置', subtitle: '附近与行踪' },
    character: { id: 'character', label: '人设卡', subtitle: activeCharacter.name },
    worldbook: { id: 'worldbook', label: '世界书', subtitle: `${worldbookCount} 词条` },
    memory: { id: 'memory', label: '记忆本', subtitle: `${memoryCount} 条记忆` },
    diary: { id: 'diary', label: '日记', subtitle: '随手记' },
    browser: { id: 'browser', label: '浏览器', subtitle: `${browserCount} 条足迹` },
    engine: { id: 'engine', label: '设定', subtitle: '参数与存档' },
    locks: {
      id: 'locks',
      label: 'APP锁',
      subtitle: activeLockCount > 0 ? `${activeLockCount} 项锁定` : '无锁定',
      badgeCount: activeLockCount > 0 ? activeLockCount : undefined,
    },
    wish: { id: 'wish', label: '许愿', subtitle: `${wishCount} 个心愿` },
    inspiration: { id: 'inspiration', label: '灵感', subtitle: '聊天灵感与抽签' },
    music: { id: 'music', label: '播放器', subtitle: `${musicTrackCount} 首曲目` },
    moments: { id: 'moments', label: '朋友圈', subtitle: momentsCount > 0 ? `${momentsCount} 条动态` : '图文日常' },
    contacts: { id: 'contacts', label: '联系人', subtitle: '信息与电话' },
    add_contact: { id: 'add_contact', label: '添加', subtitle: '导入或新建角色' },
  };

  const dockApps = resolvedDockOrder.map((id) => appMetaMap[id]).filter(Boolean);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const clearWallpaperLongPress = () => {
    if (wallpaperPressTimerRef.current) {
      window.clearTimeout(wallpaperPressTimerRef.current);
      wallpaperPressTimerRef.current = null;
    }
  };

  const toggleSelectApp = (appId: PhoneAppId) => {
    setSelectedAppIds((prev) =>
      prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId]
    );
  };

  const handleAddNewPage = () => {
    const cur = latestLayoutRef.current;
    const nextPages: DesktopPageData[] = [
      ...cur.pages,
      { id: `page_${cur.pages.length + 1}_${Date.now().toString(36)}`, items: [] },
    ];
    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: cur.folders,
      widgets: cur.widgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
    onChangePage(next.pages.length - 1);
  };

  const handleDeleteEmptyPage = (pageIdx: number) => {
    const cur = latestLayoutRef.current;
    if (cur.pages.length <= 1) return;
    const page = cur.pages[pageIdx];
    if (!page || page.items.length > 0) return;
    const nextPages = cur.pages.filter((_, idx) => idx !== pageIdx);
    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: cur.folders,
      widgets: cur.widgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
    onChangePage(Math.max(0, Math.min(next.pages.length - 1, pageIdx)));
  };

  const handleCreateFolderFromAppIds = (appIdsToBundle: PhoneAppId[], targetPageIdx?: number) => {
    const uniqueApps = Array.from(new Set(appIdsToBundle));
    if (uniqueApps.length === 0) return;
    const cur = latestLayoutRef.current;
    const newFolderId = `folder_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const newFolder: DesktopFolderItem = {
      id: newFolderId,
      name: '文件夹',
      appIds: uniqueApps,
      createdAt: Date.now(),
    };

    const bundledSet = new Set(uniqueApps);
    const cleanedFolders = cur.folders
      .map((f) => ({ ...f, appIds: f.appIds.filter((id) => !bundledSet.has(id)) }))
      .filter((f) => f.appIds.length > 0);
    const survivingFolderIds = new Set(cleanedFolders.map((f) => f.id));

    let inserted = false;
    const pageToInsert =
      typeof targetPageIdx === 'number'
        ? Math.max(0, Math.min(cur.pages.length - 1, targetPageIdx))
        : safeCurrentPage;

    const nextPages = cur.pages.map((p, pIdx) => {
      const nextItems: DesktopGridItem[] = [];
      for (const it of p.items) {
        if (it.kind === 'app' && bundledSet.has(it.appId)) {
          if (!inserted && (typeof targetPageIdx !== 'number' || pIdx === pageToInsert)) {
            inserted = true;
            nextItems.push({ kind: 'folder', folderId: newFolderId });
          }
          continue;
        }
        if (it.kind === 'folder' && !survivingFolderIds.has(it.folderId)) continue;
        nextItems.push(it);
      }
      if (!inserted && pIdx === pageToInsert) {
        inserted = true;
        nextItems.push({ kind: 'folder', folderId: newFolderId });
      }
      return { ...p, items: nextItems };
    });

    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: [...cleanedFolders, newFolder],
      widgets: cur.widgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
    setSelectedAppIds([]);
  };

  const handleAddAppsToExistingFolder = (folderId: string, appIdsToAdd: PhoneAppId[]) => {
    const uniqueAdd = Array.from(new Set(appIdsToAdd));
    if (uniqueAdd.length === 0) return;
    const cur = latestLayoutRef.current;
    const addSet = new Set(uniqueAdd);

    const nextFolders = cur.folders
      .map((f) => {
        if (f.id === folderId) {
          const merged = [...f.appIds];
          for (const id of uniqueAdd) {
            if (!merged.includes(id)) merged.push(id);
          }
          return { ...f, appIds: merged };
        }
        return { ...f, appIds: f.appIds.filter((id) => !addSet.has(id)) };
      })
      .filter((f) => f.appIds.length > 0);

    const survivingSet = new Set(nextFolders.map((f) => f.id));
    const nextPages = cur.pages.map((p) => ({
      ...p,
      items: p.items.filter((it) => {
        if (it.kind === 'app' && addSet.has(it.appId)) return false;
        if (it.kind === 'folder' && !survivingSet.has(it.folderId)) return false;
        return true;
      }),
    }));

    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: nextFolders,
      widgets: cur.widgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
    setSelectedAppIds([]);
    setShowFolderSelectModal(false);
  };

  const handleMoveSelectedAppsToPage = (targetPageIdx: number) => {
    if (selectedAppIds.length === 0) return;
    const cur = latestLayoutRef.current;
    const itemsToMove: DesktopGridItem[] = selectedAppIds.map((appId) => ({
      kind: 'app',
      appId,
    }));
    const targetLen = cur.pages[targetPageIdx]?.items.length ?? 0;
    const next = moveGridItemsToTarget(
      cur.pages,
      itemsToMove,
      targetPageIdx,
      targetLen,
      cur.widgets,
      cur.folders,
      cur.dockOrder
    );
    commitLayout(next);
    setSelectedAppIds([]);
    onChangePage(Math.min(next.pages.length - 1, targetPageIdx));
  };

  const handleRemoveAppFromFolder = (folderId: string, appId: PhoneAppId) => {
    const cur = latestLayoutRef.current;
    let folderPageIdx = safeCurrentPage;
    let folderItemIdx = 0;
    cur.pages.forEach((p, pIdx) => {
      const idx = p.items.findIndex((it) => it.kind === 'folder' && it.folderId === folderId);
      if (idx >= 0) {
        folderPageIdx = pIdx;
        folderItemIdx = idx;
      }
    });

    const nextFolders = cur.folders
      .map((f) => (f.id === folderId ? { ...f, appIds: f.appIds.filter((id) => id !== appId) } : f))
      .filter((f) => f.appIds.length > 0);
    const folderStillExists = nextFolders.some((f) => f.id === folderId);

    const nextPages = cur.pages.map((p, pIdx) => {
      if (pIdx !== folderPageIdx) return p;
      const items = [...p.items];
      if (folderStillExists) {
        items.splice(folderItemIdx + 1, 0, { kind: 'app', appId });
      } else {
        items.splice(folderItemIdx, 1, { kind: 'app', appId });
      }
      return { ...p, items };
    });

    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: nextFolders,
      widgets: cur.widgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
    if (!folderStillExists) {
      setOpenFolderId(null);
      setFolderEditMode(false);
    }
  };

  const handleDissolveFolder = (folderId: string) => {
    const cur = latestLayoutRef.current;
    const folder = cur.folders.find((f) => f.id === folderId);
    if (!folder) return;

    const nextFolders = cur.folders.filter((f) => f.id !== folderId);
    const nextPages = cur.pages.map((p) => {
      const idx = p.items.findIndex((it) => it.kind === 'folder' && it.folderId === folderId);
      if (idx < 0) return p;
      const items = [...p.items];
      const replacement: DesktopGridItem[] = folder.appIds.map((appId) => ({
        kind: 'app',
        appId,
      }));
      items.splice(idx, 1, ...replacement);
      return { ...p, items };
    });

    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: nextFolders,
      widgets: cur.widgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
    setOpenFolderId(null);
    setFolderEditMode(false);
  };

  const handleRenameFolder = (folderId: string, nextName: string) => {
    const cur = latestLayoutRef.current;
    const nextFolders = cur.folders.map((f) =>
      f.id === folderId ? { ...f, name: nextName } : f
    );
    const next = normalizeFullDesktopLayout({
      pages: cur.pages,
      folders: nextFolders,
      widgets: cur.widgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
  };

  const handleDeleteWidget = (widgetId: string) => {
    const cur = latestLayoutRef.current;
    const target = cur.widgets.find((w) => w.id === widgetId);
    if (target?.localBlobId) {
      void deleteWidgetMediaBlob(target.localBlobId);
    }
    const nextWidgets = cur.widgets.filter((w) => w.id !== widgetId);
    const nextPages = cur.pages.map((p) => ({
      ...p,
      items: p.items.filter((it) => !(it.kind === 'widget' && it.widgetId === widgetId)),
    }));
    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: cur.folders,
      widgets: nextWidgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
    if (previewWidgetId === widgetId) setPreviewWidgetId(null);
  };

  const handleConfirmWidgetCrop = ({
    widget,
    targetPageIdx,
    isEdit,
  }: {
    widget: DesktopWidgetItem;
    targetPageIdx: number;
    isEdit: boolean;
  }) => {
    const cur = latestLayoutRef.current;
    let nextWidgets: DesktopWidgetItem[];
    let nextPages: DesktopPageData[];

    if (isEdit) {
      const old = cur.widgets.find((w) => w.id === widget.id);
      if (old?.localBlobId && old.localBlobId !== widget.localBlobId) {
        void deleteWidgetMediaBlob(old.localBlobId);
      }
      nextWidgets = cur.widgets.map((w) => (w.id === widget.id ? widget : w));
      const curWidgetPageIdx = cur.pages.findIndex((p) =>
        p.items.some((it) => it.kind === 'widget' && it.widgetId === widget.id)
      );
      if (curWidgetPageIdx !== targetPageIdx) {
        const moved = moveGridItemsToTarget(
          cur.pages,
          [{ kind: 'widget', widgetId: widget.id }],
          targetPageIdx,
          cur.pages[targetPageIdx]?.items.length ?? 0,
          nextWidgets,
          cur.folders,
          cur.dockOrder
        );
        commitLayout(moved);
        setCropModalOpen(false);
        setCropModalFile(null);
        setCropEditingWidget(null);
        const placedPageIdx = moved.pages.findIndex((p) =>
          p.items.some((it) => it.kind === 'widget' && it.widgetId === widget.id)
        );
        if (placedPageIdx >= 0) onChangePage(placedPageIdx);
        return;
      }
      nextPages = cur.pages;
    } else {
      nextWidgets = [...cur.widgets, widget];
      nextPages = [...cur.pages];
      while (nextPages.length <= targetPageIdx) {
        nextPages.push({
          id: `page_${nextPages.length + 1}_${Date.now().toString(36)}`,
          items: [],
        });
      }
      const pageItems = [...nextPages[targetPageIdx].items];
      const usedNow = getPageUsedCells(pageItems, cur.widgets);
      const needed = widget.colSpan * widget.rowSpan;
      if (usedNow + needed <= DESKTOP_CELLS_PER_PAGE) {
        pageItems.push({ kind: 'widget', widgetId: widget.id });
      } else {
        // Place on target page & let normalize overflow trailing items onto the next page seamlessly
        pageItems.unshift({ kind: 'widget', widgetId: widget.id });
      }
      nextPages[targetPageIdx] = { ...nextPages[targetPageIdx], items: pageItems };
    }

    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: cur.folders,
      widgets: nextWidgets,
      dockOrder: cur.dockOrder,
    });
    commitLayout(next);
    setCropModalOpen(false);
    setCropModalFile(null);
    setCropEditingWidget(null);
    if (!isEdit) {
      const placedPageIdx = next.pages.findIndex((p) =>
        p.items.some((it) => it.kind === 'widget' && it.widgetId === widget.id)
      );
      if (placedPageIdx >= 0) onChangePage(placedPageIdx);
    }
  };

  const swapWithDock = (
    fromZone: 'grid' | 'dock',
    fromPageIdx: number,
    fromIdx: number,
    toDockIdx: number
  ) => {
    const cur = latestLayoutRef.current;
    const nextDock = [...cur.dockOrder];
    if (fromZone === 'dock') {
      const a = nextDock[fromIdx];
      const b = nextDock[toDockIdx];
      if (!a || !b || fromIdx === toDockIdx) return;
      nextDock[fromIdx] = b;
      nextDock[toDockIdx] = a;
      const next = normalizeFullDesktopLayout({
        pages: cur.pages,
        folders: cur.folders,
        widgets: cur.widgets,
        dockOrder: nextDock,
      });
      commitLayout(next);
      return;
    }

    // Grid app <-> Dock app
    const page = cur.pages[fromPageIdx];
    const gridItem = page?.items[fromIdx];
    const dockApp = nextDock[toDockIdx];
    if (!gridItem || gridItem.kind !== 'app' || !dockApp) return;

    const nextPages = cur.pages.map((p, idx) => {
      if (idx !== fromPageIdx) return p;
      const items = [...p.items];
      items[fromIdx] = { kind: 'app', appId: dockApp };
      return { ...p, items };
    });
    nextDock[toDockIdx] = gridItem.appId;

    const next = normalizeFullDesktopLayout({
      pages: nextPages,
      folders: cur.folders,
      widgets: cur.widgets,
      dockOrder: nextDock,
    });
    commitLayout(next);
  };

  const startDragForTile = (
    e: React.PointerEvent<HTMLElement>,
    params: Omit<DraggingItemState, 'x' | 'y'>
  ) => {
    clearLongPress();
    clearWallpaperLongPress();
    suppressNextClickRef.current = false;

    // If multi-select is active and user drags one of the selected apps, drag all selected apps together
    let resolvedParams = params;
    if (
      params.kind === 'app' &&
      params.appId &&
      selectedAppIds.length > 1 &&
      selectedAppIds.includes(params.appId)
    ) {
      resolvedParams = {
        ...params,
        kind: 'multi_app',
        multiAppIds: [...selectedAppIds],
      };
    }

    if (isReordering) {
      e.stopPropagation();
      dragPosRef.current = { x: e.clientX, y: e.clientY };
      setDraggingSlot({ ...resolvedParams, x: e.clientX, y: e.clientY });
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    longPressTimerRef.current = window.setTimeout(() => {
      if (pendingOpenAppTimerRef.current) {
        window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
        pendingOpenAppTimerRef.current = null;
      }
      suppressNextClickRef.current = true;
      setIsSwiping(false);
      setDragOffsetPx(0);
      swipeStartRef.current.active = false;
      dragPosRef.current = { x: startX, y: startY };
      setIsReordering(true);
      setDraggingSlot({ ...resolvedParams, x: startX, y: startY });
    }, 280);
  };

  const handleSlotMoveClient = (clientX: number, clientY: number) => {
    const dragging = draggingSlotRef.current;
    if (!dragging) return;
    suppressNextClickRef.current = true;
    dragPosRef.current = { x: clientX, y: clientY };

    if (dragRafRef.current === null) {
      dragRafRef.current = window.requestAnimationFrame(() => {
        dragRafRef.current = null;
        const ghost = dragGhostRef.current;
        if (ghost) {
          ghost.style.transform = `translate3d(${dragPosRef.current.x - 24}px, ${
            dragPosRef.current.y - 24
          }px, 0) scale(1.08)`;
        }
      });
    }

    const now = Date.now();
    const curPage = safeCurrentPageRef.current;
    // Cross-page edge flip (left/right edge of desktop viewport)
    if (now - lastEdgeFlipAtRef.current > 520) {
      const parentRect = viewportRef.current?.getBoundingClientRect();
      if (parentRect) {
        const curPagesLen = latestLayoutRef.current.pages.length;
        if (curPage > 0 && clientX < parentRect.left + 28) {
          lastEdgeFlipAtRef.current = now;
          onChangePage(curPage - 1);
          return;
        }
        if (curPage < curPagesLen - 1 && clientX > parentRect.right - 28) {
          lastEdgeFlipAtRef.current = now;
          onChangePage(curPage + 1);
          return;
        }
      }
    }

    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;

    // 1. Check Dock drop target
    const dockBtn = el?.closest('[data-drop-zone="dock"]') as HTMLElement | null;
    if (dockBtn && dragging.kind === 'app') {
      const dockIdx = Number(dockBtn.dataset.dropIndex);
      if (
        !Number.isNaN(dockIdx) &&
        !(dragging.zone === 'dock' && dragging.index === dockIdx)
      ) {
        const rect = dockBtn.getBoundingClientRect();
        const insideCore =
          clientX >= rect.left + rect.width * 0.14 &&
          clientX <= rect.right - rect.width * 0.14 &&
          clientY >= rect.top + rect.height * 0.14 &&
          clientY <= rect.bottom - rect.height * 0.14;
        if (insideCore && now - lastSwapAtRef.current >= 150) {
          lastSwapAtRef.current = now;
          setHoverMergeTarget(null);
          setHoverEdgeSide(null);
          swapWithDock(dragging.zone, dragging.pageIdx, dragging.index, dockIdx);
          setDraggingSlot((prev) =>
            prev ? { ...prev, zone: 'dock', index: dockIdx, pageIdx: safeCurrentPage } : null
          );
        }
      }
      return;
    }

    // 2. Check Grid Item drop target (Directional Left/Right shift OR Center Overlap Folder)
    const gridTile = el?.closest('[data-grid-page]') as HTMLElement | null;
    if (gridTile) {
      const targetPageIdx = Number(gridTile.dataset.gridPage);
      const targetItemIdx = Number(gridTile.dataset.gridIndex);
      const targetKind = gridTile.dataset.itemKind as 'app' | 'folder' | 'widget';
      const targetId = gridTile.dataset.itemId || '';

      if (Number.isNaN(targetPageIdx) || Number.isNaN(targetItemIdx)) return;

      const isSelf =
        dragging.zone === 'grid' &&
        dragging.pageIdx === targetPageIdx &&
        dragging.index === targetItemIdx;
      if (isSelf) {
        setHoverMergeTarget(null);
        setHoverEdgeSide(null);
        return;
      }

      const rect = gridTile.getBoundingClientRect();
      const relX = (clientX - rect.left) / Math.max(1, rect.width);
      const relY = (clientY - rect.top) / Math.max(1, rect.height);

      const draggedAppsOnly = dragging.kind === 'app' || dragging.kind === 'multi_app';
      const canMerge =
        draggedAppsOnly &&
        dragging.zone === 'grid' &&
        (targetKind === 'app' || targetKind === 'folder');

      // Center overlap zone => Merge into Folder on pointerUp!
      if (canMerge && relX >= 0.28 && relX <= 0.72 && relY >= 0.14 && relY <= 0.86) {
        setHoverEdgeSide(null);
        setHoverMergeTarget({
          pageIdx: targetPageIdx,
          itemIdx: targetItemIdx,
          kind: targetKind,
          targetId,
        });
        return;
      }

      setHoverMergeTarget(null);

      // Left edge vs Right edge directional insert:
      // - Dropped on target's LEFT -> insert BEFORE target => target shifts RIGHT!
      // - Dropped on target's RIGHT -> insert AFTER target => target shifts LEFT (if dragged was on left)!
      const side: 'left' | 'right' = relX < 0.5 ? 'left' : 'right';
      setHoverEdgeSide({ pageIdx: targetPageIdx, itemIdx: targetItemIdx, side });

      if (now - lastSwapAtRef.current < 140) return;

      // Avoid jitter if already immediately in that relative position on same page
      if (dragging.zone === 'grid' && dragging.pageIdx === targetPageIdx) {
        if (side === 'left' && dragging.index === targetItemIdx - 1) return;
        if (side === 'right' && dragging.index === targetItemIdx + 1) return;
      }

      const cur = latestLayoutRef.current;
      let itemsToMove: DesktopGridItem[] = [];
      if (dragging.kind === 'multi_app' && dragging.multiAppIds?.length) {
        itemsToMove = dragging.multiAppIds.map((appId) => ({ kind: 'app', appId }));
      } else if (dragging.kind === 'app' && dragging.appId) {
        itemsToMove = [{ kind: 'app', appId: dragging.appId }];
      } else if (dragging.kind === 'folder' && dragging.folderId) {
        itemsToMove = [{ kind: 'folder', folderId: dragging.folderId }];
      } else if (dragging.kind === 'widget' && dragging.widgetId) {
        itemsToMove = [{ kind: 'widget', widgetId: dragging.widgetId }];
      }
      if (itemsToMove.length === 0) return;

      // If dragging from Dock onto Grid item, swap dock app with target grid app directly
      if (dragging.zone === 'dock' && dragging.appId) {
        if (targetKind === 'app') {
          lastSwapAtRef.current = now;
          swapWithDock('grid', targetPageIdx, targetItemIdx, dragging.index);
          setDraggingSlot((prev) =>
            prev ? { ...prev, zone: 'grid', pageIdx: targetPageIdx, index: targetItemIdx } : null
          );
        }
        return;
      }

      lastSwapAtRef.current = now;
      const insertRawIdx = side === 'left' ? targetItemIdx : targetItemIdx + 1;
      const next = moveGridItemsToTarget(
        cur.pages,
        itemsToMove,
        targetPageIdx,
        insertRawIdx,
        cur.widgets,
        cur.folders,
        cur.dockOrder
      );
      commitLayout(next);

      // Relocate draggingSlot coordinates to follow the moved item
      const leadItem = itemsToMove[0];
      let newPageIdx = targetPageIdx;
      let newIdx = 0;
      next.pages.forEach((p, pIdx) => {
        const found = p.items.findIndex((it) => {
          if (it.kind !== leadItem.kind) return false;
          if (it.kind === 'app' && leadItem.kind === 'app') return it.appId === leadItem.appId;
          if (it.kind === 'folder' && leadItem.kind === 'folder')
            return it.folderId === leadItem.folderId;
          if (it.kind === 'widget' && leadItem.kind === 'widget')
            return it.widgetId === leadItem.widgetId;
          return false;
        });
        if (found >= 0) {
          newPageIdx = pIdx;
          newIdx = found;
        }
      });
      setDraggingSlot((prev) =>
        prev ? { ...prev, pageIdx: newPageIdx, index: newIdx, x: clientX, y: clientY } : null
      );
      return;
    }

    // 3. Empty page drop area (e.g., dragged onto a blank or partially filled different page)
    const emptyPageEl = el?.closest('[data-page-canvas]') as HTMLElement | null;
    if (emptyPageEl && dragging.zone === 'grid') {
      const targetPageIdx = Number(emptyPageEl.dataset.pageCanvas);
      if (!Number.isNaN(targetPageIdx) && targetPageIdx !== dragging.pageIdx && now - lastSwapAtRef.current >= 160) {
        const cur = latestLayoutRef.current;
        let itemsToMove: DesktopGridItem[] = [];
        if (dragging.kind === 'multi_app' && dragging.multiAppIds?.length) {
          itemsToMove = dragging.multiAppIds.map((appId) => ({ kind: 'app', appId }));
        } else if (dragging.kind === 'app' && dragging.appId) {
          itemsToMove = [{ kind: 'app', appId: dragging.appId }];
        } else if (dragging.kind === 'folder' && dragging.folderId) {
          itemsToMove = [{ kind: 'folder', folderId: dragging.folderId }];
        } else if (dragging.kind === 'widget' && dragging.widgetId) {
          itemsToMove = [{ kind: 'widget', widgetId: dragging.widgetId }];
        }
        if (itemsToMove.length > 0) {
          lastSwapAtRef.current = now;
          setHoverMergeTarget(null);
          setHoverEdgeSide(null);
          const next = moveGridItemsToTarget(
            cur.pages,
            itemsToMove,
            targetPageIdx,
            cur.pages[targetPageIdx]?.items.length ?? 0,
            cur.widgets,
            cur.folders,
            cur.dockOrder
          );
          commitLayout(next);
          const leadItem = itemsToMove[0];
          let newPageIdx = targetPageIdx;
          let newIdx = 0;
          next.pages.forEach((p, pIdx) => {
            const found = p.items.findIndex((it) => {
              if (it.kind !== leadItem.kind) return false;
              if (it.kind === 'app' && leadItem.kind === 'app') return it.appId === leadItem.appId;
              if (it.kind === 'folder' && leadItem.kind === 'folder')
                return it.folderId === leadItem.folderId;
              if (it.kind === 'widget' && leadItem.kind === 'widget')
                return it.widgetId === leadItem.widgetId;
              return false;
            });
            if (found >= 0) {
              newPageIdx = pIdx;
              newIdx = found;
            }
          });
          setDraggingSlot((prev) =>
            prev ? { ...prev, pageIdx: newPageIdx, index: newIdx, x: clientX, y: clientY } : null
          );
        }
      }
    }
  };

  const handleSlotPointerUp = () => {
    clearLongPress();
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }

    const dragging = draggingSlotRef.current;
    const mergeTarget = hoverMergeTargetRef.current;
    setHoverMergeTarget(null);
    setHoverEdgeSide(null);

    if (dragging && mergeTarget) {
      const draggedAppIds: PhoneAppId[] =
        dragging.kind === 'multi_app' && dragging.multiAppIds?.length
          ? dragging.multiAppIds
          : dragging.kind === 'app' && dragging.appId
          ? [dragging.appId]
          : [];

      if (draggedAppIds.length > 0) {
        if (mergeTarget.kind === 'folder') {
          handleAddAppsToExistingFolder(mergeTarget.targetId, draggedAppIds);
        } else if (mergeTarget.kind === 'app') {
          const targetAppId = mergeTarget.targetId as PhoneAppId;
          if (!draggedAppIds.includes(targetAppId)) {
            handleCreateFolderFromAppIds([targetAppId, ...draggedAppIds], mergeTarget.pageIdx);
          }
        }
      }
    } else if (dragging && dragging.zone === 'grid' && dragging.pageIdx !== safeCurrentPageRef.current) {
      const targetPageIdx = safeCurrentPageRef.current;
      const cur = latestLayoutRef.current;
      let itemsToMove: DesktopGridItem[] = [];
      if (dragging.kind === 'multi_app' && dragging.multiAppIds?.length) {
        itemsToMove = dragging.multiAppIds.map((appId) => ({ kind: 'app', appId }));
      } else if (dragging.kind === 'app' && dragging.appId) {
        itemsToMove = [{ kind: 'app', appId: dragging.appId }];
      } else if (dragging.kind === 'folder' && dragging.folderId) {
        itemsToMove = [{ kind: 'folder', folderId: dragging.folderId }];
      } else if (dragging.kind === 'widget' && dragging.widgetId) {
        itemsToMove = [{ kind: 'widget', widgetId: dragging.widgetId }];
      }
      if (itemsToMove.length > 0 && cur.pages[targetPageIdx]) {
        const next = moveGridItemsToTarget(
          cur.pages,
          itemsToMove,
          targetPageIdx,
          cur.pages[targetPageIdx].items.length,
          cur.widgets,
          cur.folders,
          cur.dockOrder
        );
        commitLayout(next);
      }
    }

    if (dragging) {
      setDraggingSlot(null);
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 90);
    }
  };

  handleSlotMoveRef.current = handleSlotMoveClient;
  handleSlotUpRef.current = handleSlotPointerUp;

  const startBuiltInDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    kind: 'time' | 'mood'
  ) => {
    clearBuiltInLongPress();
    clearLongPress();
    clearWallpaperLongPress();
    builtInSuppressClickRef.current = false;

    if (isReordering) {
      e.stopPropagation();
      builtInPosRef.current = { x: e.clientX, y: e.clientY };
      setDraggingBuiltIn({ kind, x: e.clientX, y: e.clientY });
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    builtInLongPressRef.current = window.setTimeout(() => {
      builtInSuppressClickRef.current = true;
      setIsSwiping(false);
      setDragOffsetPx(0);
      swipeStartRef.current.active = false;
      builtInPosRef.current = { x: startX, y: startY };
      setDraggingBuiltIn({ kind, x: startX, y: startY });
    }, 200);
  };

  const isDraggingGridActive = Boolean(draggingSlot);
  useEffect(() => {
    if (!isDraggingGridActive) return;
    const onWinMove = (ev: PointerEvent) => {
      handleSlotMoveRef.current(ev.clientX, ev.clientY);
    };
    const onWinUp = () => {
      handleSlotUpRef.current();
    };
    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
  }, [isDraggingGridActive]);

  const isDraggingBuiltInActive = Boolean(draggingBuiltIn);
  useEffect(() => {
    if (!isDraggingBuiltInActive) return;
    const onWinMove = (ev: PointerEvent) => {
      const cur = draggingBuiltInRef.current;
      if (!cur) return;
      builtInPosRef.current = { x: ev.clientX, y: ev.clientY };
      if (builtInGhostRef.current) {
        builtInGhostRef.current.style.transform = `translate3d(${ev.clientX - 60}px, ${ev.clientY - 22}px, 0) scale(1.04)`;
      }
      const now = Date.now();
      const curPage = safeCurrentPageRef.current;
      const parentRect = viewportRef.current?.getBoundingClientRect();
      if (parentRect && now - lastEdgeFlipAtRef.current > 520) {
        const totalPages = latestLayoutRef.current.pages.length;
        if (curPage > 0 && ev.clientX < parentRect.left + 28) {
          lastEdgeFlipAtRef.current = now;
          onChangePage(curPage - 1);
          return;
        }
        if (curPage < totalPages - 1 && ev.clientX > parentRect.right - 28) {
          lastEdgeFlipAtRef.current = now;
          onChangePage(curPage + 1);
          return;
        }
      }
      const canvasEl = viewportRef.current?.querySelector(
        `[data-page-canvas="${curPage}"]`
      ) as HTMLElement | null;
      if (canvasEl) {
        const rect = canvasEl.getBoundingClientRect();
        const relY = (ev.clientY - rect.top) / Math.max(1, rect.height);
        const slot: 'top' | 'bottom' = relY >= 0.56 ? 'bottom' : 'top';
        let nextOrder: 'time_first' | 'mood_first' | undefined;
        if (slot === 'top') {
          if (cur.kind === 'time' && resolvedMoodPage === curPage && moodSlot === 'top' && moodElemRef.current) {
            const mRect = moodElemRef.current.getBoundingClientRect();
            nextOrder = ev.clientY <= mRect.top + mRect.height / 2 ? 'time_first' : 'mood_first';
          } else if (cur.kind === 'mood' && resolvedTimePage === curPage && timeSlot === 'top' && timeElemRef.current) {
            const tRect = timeElemRef.current.getBoundingClientRect();
            nextOrder = ev.clientY <= tRect.top + tRect.height / 2 ? 'mood_first' : 'time_first';
          }
        }
        setBuiltInDropPreview({ pageIdx: curPage, slot, headerOrder: nextOrder });
      }
    };
    const onWinUp = () => {
      const cur = draggingBuiltInRef.current;
      const drop = builtInDropPreviewRef.current;
      setDraggingBuiltIn(null);
      setBuiltInDropPreview(null);
      if (cur) {
        const targetPage = drop ? drop.pageIdx : safeCurrentPageRef.current;
        const targetSlot = drop ? drop.slot : cur.kind === 'time' ? timeSlot : moodSlot;
        onUpdateBuiltInPlacement?.(
          cur.kind === 'time'
            ? {
                timePage: targetPage,
                timeSlot: targetSlot,
                ...(drop?.headerOrder ? { headerOrder: drop.headerOrder } : {}),
              }
            : {
                moodPage: targetPage,
                moodSlot: targetSlot,
                ...(drop?.headerOrder ? { headerOrder: drop.headerOrder } : {}),
              }
        );
      }
      window.setTimeout(() => {
        builtInSuppressClickRef.current = false;
      }, 120);
    };
    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
  }, [isDraggingBuiltInActive, moodSlot, onChangePage, onUpdateBuiltInPlacement, resolvedMoodPage, resolvedTimePage, timeSlot]);

  const handleSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    clearWallpaperLongPress();
    if (isReordering || draggingSlot || draggingBuiltIn) return;

    const targetEl = e.target as HTMLElement | null;
    const pressedTile = Boolean(
      targetEl?.closest('button[data-drop-zone], [data-grid-page], [data-builtin-widget], button')
    );

    if (!pressedTile) {
      wallpaperPressTimerRef.current = window.setTimeout(() => {
        swipeStartRef.current.active = false;
        setIsSwiping(false);
        setDragOffsetPx(0);
        setBlankMenuOpen(true);
      }, 480);
    }

    swipeStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      active: true,
      lockedHorizontal: false,
    };
    hasAutoFlippedGestureRef.current = false;
    setDragOffsetPx(0);
  };

  const wheelFlipAtRef = useRef(0);
  const hasAutoFlippedGestureRef = useRef(false);

  const handleSwipeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current.active || isReordering || draggingSlot || draggingBuiltIn) return;
    if (hasAutoFlippedGestureRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    if (Math.hypot(dx, dy) > 8) {
      clearWallpaperLongPress();
      clearBuiltInLongPress();
    }
    if (
      !swipeStartRef.current.lockedHorizontal &&
      Math.abs(dx) > 6 &&
      Math.abs(dx) >= Math.abs(dy) * 0.75
    ) {
      swipeStartRef.current.lockedHorizontal = true;
      setIsSwiping(true);
      clearLongPress();
      clearBuiltInLongPress();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    if (swipeStartRef.current.lockedHorizontal) {
      suppressNextClickRef.current = true;
      if (dx < -16 && safeCurrentPage < pages.length - 1) {
        hasAutoFlippedGestureRef.current = true;
        swipeStartRef.current.active = false;
        setIsSwiping(false);
        setDragOffsetPx(0);
        onChangePage(safeCurrentPage + 1);
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 140);
        return;
      }
      if (dx > 16 && safeCurrentPage > 0) {
        hasAutoFlippedGestureRef.current = true;
        swipeStartRef.current.active = false;
        setIsSwiping(false);
        setDragOffsetPx(0);
        onChangePage(safeCurrentPage - 1);
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 140);
        return;
      }
      const resisting =
        (safeCurrentPage === 0 && dx > 0) || (safeCurrentPage === pages.length - 1 && dx < 0);
      setDragOffsetPx(resisting ? dx * 0.25 : Math.max(-360, Math.min(360, dx)));
    }
  };

  const handleSwipeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    clearLongPress();
    clearWallpaperLongPress();
    const s = swipeStartRef.current;
    const lastOffset = dragOffsetPx;
    swipeStartRef.current.active = false;
    setIsSwiping(false);
    setDragOffsetPx(0);

    if (hasAutoFlippedGestureRef.current) {
      hasAutoFlippedGestureRef.current = false;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 110);
      return;
    }

    if (!s.active || isReordering || draggingSlot) return;
    const rawDx = e.clientX - s.x;
    const dx = Math.abs(rawDx) > 4 ? rawDx : lastOffset;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 10 && (s.lockedHorizontal || Math.abs(dx) > Math.abs(dy) * 0.7)) {
      suppressNextClickRef.current = true;
      if (dx < 0 && safeCurrentPage < pages.length - 1) {
        onChangePage(safeCurrentPage + 1);
      } else if (dx > 0 && safeCurrentPage > 0) {
        onChangePage(safeCurrentPage - 1);
      }
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 110);
    } else {
      suppressNextClickRef.current = false;
    }
  };

  const handleWheelSwipe = (e: React.WheelEvent<HTMLDivElement>) => {
    if (isReordering || draggingSlot) return;
    if (Math.abs(e.deltaX) < 18 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    const now = Date.now();
    if (now - wheelFlipAtRef.current < 340) return;
    wheelFlipAtRef.current = now;
    if (e.deltaX > 0 && safeCurrentPage < pages.length - 1) {
      onChangePage(safeCurrentPage + 1);
    } else if (e.deltaX < 0 && safeCurrentPage > 0) {
      onChangePage(safeCurrentPage - 1);
    }
  };

  const handleUploadWallpaperFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateWallpaper) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateWallpaper(reader.result);
        setWallpaperPickerOpen(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePickModuleMediaFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCropEditingWidget(null);
    setCropModalFile(file);
    setCropModalOpen(true);
    setBlankMenuOpen(false);
  };

  const renderAppTile = (
    app: DesktopAppMeta,
    zone: 'grid' | 'dock',
    pageIdx: number,
    slotIndex: number,
    showLabel = true
  ) => {
    const lockInfo = lockedApps?.[app.id];
    const isAppLocked = Boolean(lockInfo && lockInfo.unlockAt > Date.now());
    const isSelected = zone === 'grid' && isReordering && selectedAppIds.includes(app.id);
    const isDraggingThis =
      (draggingSlot?.zone === zone &&
        draggingSlot?.index === slotIndex &&
        (zone === 'dock' || draggingSlot?.pageIdx === pageIdx)) ||
      (draggingSlot?.kind === 'multi_app' &&
        Boolean(draggingSlot.multiAppIds?.includes(app.id)));
    const isMergeHighlight =
      hoverMergeTarget?.pageIdx === pageIdx && hoverMergeTarget?.itemIdx === slotIndex;
    const edgeDrop =
      hoverEdgeSide?.pageIdx === pageIdx && hoverEdgeSide?.itemIdx === slotIndex
        ? hoverEdgeSide.side
        : null;

    return (
      <button
        key={`${zone}-${pageIdx}-${app.id}-${slotIndex}`}
        type="button"
        data-drop-zone={zone}
        data-drop-index={slotIndex}
        {...(zone === 'grid'
          ? {
              'data-grid-page': pageIdx,
              'data-grid-index': slotIndex,
              'data-item-kind': 'app',
              'data-item-id': app.id,
            }
          : {})}
        onPointerDown={(e) =>
          startDragForTile(e, {
            kind: 'app',
            zone,
            pageIdx,
            index: slotIndex,
            appId: app.id,
          })
        }
        onPointerUp={() => {
          clearLongPress();
        }}
        onPointerCancel={() => {
          clearLongPress();
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (pendingOpenAppTimerRef.current) {
            window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
            pendingOpenAppTimerRef.current = null;
          }
          clearLongPress();
          if (!isReordering) {
            setEditingIconAppId(app.id);
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
          }
          if (isReordering) {
            if (zone === 'grid') {
              toggleSelectApp(app.id);
            }
            return;
          }
          if (
            pendingOpenAppTimerRef.current &&
            pendingOpenAppTimerRef.current.appId === app.id
          ) {
            window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
            pendingOpenAppTimerRef.current = null;
            setEditingIconAppId(app.id);
            return;
          }
          if (pendingOpenAppTimerRef.current) {
            window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
            pendingOpenAppTimerRef.current = null;
          }
          const timerId = window.setTimeout(() => {
            if (pendingOpenAppTimerRef.current?.timerId === timerId) {
              pendingOpenAppTimerRef.current = null;
              onOpenApp(app.id);
            }
          }, 215);
          pendingOpenAppTimerRef.current = { appId: app.id, timerId };
        }}
        className={`relative group flex flex-col items-center justify-start focus-visible:outline-2 focus-visible:outline-white/80 rounded-xl transition-all duration-150 select-none touch-manipulation ${
          isDraggingThis
            ? 'opacity-30 scale-90'
            : isMergeHighlight
            ? 'scale-110 z-20'
            : isReordering
            ? 'animate-[wiggle_0.34s_ease-in-out_infinite_alternate] cursor-grab active:cursor-grabbing'
            : 'active:scale-[0.94]'
        }`}
      >
        {edgeDrop === 'left' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-1 bottom-3 w-[3px] rounded-full bg-zinc-900 shadow-sm z-30"
          />
        )}
        {edgeDrop === 'right' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-1 bottom-3 w-[3px] rounded-full bg-zinc-900 shadow-sm z-30"
          />
        )}

        <div
          className={`relative w-[49px] h-[49px] rounded-[13px] transition-all duration-150 ${
            isMergeHighlight
              ? 'ring-3 ring-zinc-900/80 bg-zinc-200/80 scale-110 p-0.5'
              : isSelected
              ? 'ring-2 ring-zinc-900 shadow-md'
              : isReordering
              ? 'ring-1 ring-zinc-900/35'
              : 'group-hover:scale-[1.03]'
          } bg-white border border-zinc-200/90 shadow-[0_4px_12px_rgba(15,23,42,0.08)]`}
        >
          <div className="w-full h-full rounded-[12px] overflow-hidden relative bg-white">
            <HomeAppIconArt
              appId={app.id}
              theme={desktopTheme}
              characterAvatar={activeCharacter.avatar}
              customIcon={customAppIcons?.[app.id]}
            />
            {isAppLocked && (
              <div
                aria-label="已上锁"
                className="absolute inset-0 bg-white/86 backdrop-blur-[1px] flex flex-col items-center justify-center gap-0.5"
              >
                <Lock className="w-3 h-3 text-red-500" />
                <span className="pixel-lock-text text-[9px] font-bold leading-none">
                  已锁
                </span>
              </div>
            )}
          </div>

          {zone === 'grid' && isReordering && (
            <span
              className={`absolute -top-1.5 -left-1.5 w-4 h-4 rounded-full border flex items-center justify-center shadow-xs transition-colors ${
                isSelected
                  ? 'bg-zinc-900 border-white text-white'
                  : 'bg-white/95 border-zinc-400 text-transparent'
              }`}
            >
              <Check className="w-2.5 h-2.5" />
            </span>
          )}

          {typeof app.badgeCount === 'number' && app.badgeCount > 0 && !isAppLocked && !isReordering && (
            <span
              aria-label={`${app.badgeCount}条新提醒`}
              className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#e23b32] text-white text-[9px] font-extrabold flex items-center justify-center shadow-sm ring-1 ring-white tabular-nums"
            >
              {app.badgeCount}
            </span>
          )}
        </div>

        {isMergeHighlight && (
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-zinc-900 text-white text-[9px] font-extrabold whitespace-nowrap shadow-md z-30">
            建文件夹
          </span>
        )}

        {showLabel && (
          <span
            className={`mt-1 text-[10px] font-bold leading-tight whitespace-nowrap tracking-tight truncate max-w-[68px] ${
              isAppLocked
                ? 'pixel-lock-text font-bold'
                : 'text-zinc-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]'
            }`}
          >
            {app.label}
          </span>
        )}
      </button>
    );
  };

  const renderFolderTile = (folder: DesktopFolderItem, pageIdx: number, slotIndex: number) => {
    const isDraggingThis =
      draggingSlot?.zone === 'grid' &&
      draggingSlot?.pageIdx === pageIdx &&
      draggingSlot?.index === slotIndex;
    const isMergeHighlight =
      hoverMergeTarget?.pageIdx === pageIdx && hoverMergeTarget?.itemIdx === slotIndex;
    const edgeDrop =
      hoverEdgeSide?.pageIdx === pageIdx && hoverEdgeSide?.itemIdx === slotIndex
        ? hoverEdgeSide.side
        : null;

    return (
      <button
        key={`folder-${pageIdx}-${folder.id}-${slotIndex}`}
        type="button"
        data-grid-page={pageIdx}
        data-grid-index={slotIndex}
        data-item-kind="folder"
        data-item-id={folder.id}
        onPointerDown={(e) =>
          startDragForTile(e, {
            kind: 'folder',
            zone: 'grid',
            pageIdx,
            index: slotIndex,
            folderId: folder.id,
          })
        }
        onPointerUp={() => {
          clearLongPress();
        }}
        onPointerCancel={() => {
          clearLongPress();
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
          }
          setOpenFolderId(folder.id);
          setFolderEditMode(isReordering);
          setShowAddToFolderList(false);
        }}
        className={`relative group flex flex-col items-center justify-start rounded-xl transition-all duration-150 select-none touch-manipulation ${
          isDraggingThis
            ? 'opacity-30 scale-90'
            : isMergeHighlight
            ? 'scale-110 z-20'
            : isReordering
            ? 'animate-[wiggle_0.34s_ease-in-out_infinite_alternate] cursor-grab active:cursor-grabbing'
            : 'active:scale-[0.94]'
        }`}
      >
        {edgeDrop === 'left' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-1 bottom-3 w-[3px] rounded-full bg-zinc-900 shadow-sm z-30"
          />
        )}
        {edgeDrop === 'right' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-1 bottom-3 w-[3px] rounded-full bg-zinc-900 shadow-sm z-30"
          />
        )}

        <div
          className={`relative w-[49px] h-[49px] rounded-[13px] p-[3.5px] grid grid-cols-3 grid-rows-3 gap-[2px] backdrop-blur-md transition-all ${
            isMergeHighlight
              ? 'ring-3 ring-zinc-900/80 bg-white/95 scale-110'
              : isReordering
              ? 'ring-1 ring-zinc-900/40 bg-white/85'
              : 'bg-white/75 group-hover:scale-[1.03]'
          } border border-zinc-200/90 shadow-[0_4px_12px_rgba(15,23,42,0.08)]`}
        >
          {folder.appIds.slice(0, 9).map((appId) => (
            <div key={appId} className="w-full h-full rounded-[3px] overflow-hidden bg-white">
              <HomeAppIconArt
                appId={appId}
                theme={desktopTheme}
                characterAvatar={activeCharacter.avatar}
                customIcon={customAppIcons?.[appId]}
              />
            </div>
          ))}
        </div>

        {isMergeHighlight && (
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-zinc-900 text-white text-[9px] font-extrabold whitespace-nowrap shadow-md z-30">
            放入文件夹
          </span>
        )}

        <span className="mt-1 text-[10px] font-bold leading-tight whitespace-nowrap tracking-tight truncate max-w-[68px] text-zinc-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]">
          {folder.name}
        </span>
      </button>
    );
  };

  const renderWidgetTile = (widget: DesktopWidgetItem, pageIdx: number, slotIndex: number) => {
    const isDraggingThis =
      draggingSlot?.zone === 'grid' &&
      draggingSlot?.pageIdx === pageIdx &&
      draggingSlot?.index === slotIndex;
    const edgeDrop =
      hoverEdgeSide?.pageIdx === pageIdx && hoverEdgeSide?.itemIdx === slotIndex
        ? hoverEdgeSide.side
        : null;

    const spanClass =
      widget.colSpan === 4 && widget.rowSpan === 2
        ? 'col-span-4 row-span-2'
        : widget.colSpan === 4
        ? 'col-span-4 row-span-1'
        : widget.colSpan === 2 && widget.rowSpan === 2
        ? 'col-span-2 row-span-2'
        : widget.colSpan === 2
        ? 'col-span-2 row-span-1'
        : 'col-span-1 row-span-1';

    const cssAspect = aspectToCss(widget.aspect);

    return (
      <div
        key={`widget-${pageIdx}-${widget.id}-${slotIndex}`}
        data-grid-page={pageIdx}
        data-grid-index={slotIndex}
        data-item-kind="widget"
        data-item-id={widget.id}
        onPointerDown={(e) =>
          startDragForTile(e, {
            kind: 'widget',
            zone: 'grid',
            pageIdx,
            index: slotIndex,
            widgetId: widget.id,
          })
        }
        onPointerUp={() => {
          clearLongPress();
        }}
        onPointerCancel={() => {
          clearLongPress();
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
          }
          if (isReordering) {
            setCropModalFile(null);
            setCropEditingWidget(widget);
            setCropModalOpen(true);
            return;
          }
          setPreviewWidgetId(widget.id);
        }}
        className={`${spanClass} relative flex items-center justify-center p-0.5 select-none touch-manipulation transition-all duration-150 ${
          isDraggingThis
            ? 'opacity-30 scale-95'
            : isReordering
            ? 'animate-[wiggle_0.34s_ease-in-out_infinite_alternate] cursor-grab active:cursor-grabbing'
            : 'cursor-pointer active:scale-[0.98]'
        }`}
      >
        {edgeDrop === 'left' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-1 bottom-1 w-[3px] rounded-full bg-zinc-900 shadow-sm z-30"
          />
        )}
        {edgeDrop === 'right' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-1 bottom-1 w-[3px] rounded-full bg-zinc-900 shadow-sm z-30"
          />
        )}

        <div
          style={
            cssAspect
              ? {
                  aspectRatio: cssAspect,
                  maxWidth: '100%',
                  maxHeight: '100%',
                  width: widget.colSpan === 1 ? '54px' : undefined,
                  height: widget.aspect === '9:16' || widget.aspect === '3:4' ? '100%' : undefined,
                }
              : { width: '100%', height: '100%' }
          }
          className={`relative rounded-[14px] overflow-hidden border border-white/85 shadow-[0_6px_16px_rgba(15,23,42,0.10)] bg-white/60 ${
            !cssAspect ? 'w-full h-full' : ''
          }`}
        >
          <WidgetMediaView widget={widget} />
        </div>

        {isReordering && (
          <>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteWidget(widget.id);
              }}
              aria-label="删除模组"
              className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-zinc-900 text-white border border-white shadow-md flex items-center justify-center z-30"
            >
              <X className="w-3 h-3" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setCropModalFile(null);
                setCropEditingWidget(widget);
                setCropModalOpen(true);
              }}
              aria-label="调整裁切与大小"
              className="absolute -top-1 -right-1 h-5 px-1.5 rounded-full bg-white text-zinc-900 border border-zinc-300 shadow-md flex items-center gap-0.5 text-[9px] font-extrabold z-30"
            >
              <Crop className="w-2.5 h-2.5" />
              <span>裁切</span>
            </button>
          </>
        )}
      </div>
    );
  };

  const openFolder = openFolderId ? folderMap.get(openFolderId) || null : null;
  const previewWidget = previewWidgetId ? widgetMap.get(previewWidgetId) || null : null;

  // All grid apps outside the currently open folder (for "+ 添加 App 到此文件夹")
  const availableGridAppsForFolder = useMemo(() => {
    if (!openFolder) return [];
    const list: PhoneAppId[] = [];
    for (const p of pages) {
      for (const it of p.items) {
        if (it.kind === 'app' && !openFolder.appIds.includes(it.appId)) {
          list.push(it.appId);
        }
      }
    }
    return list;
  }, [openFolder, pages]);

  return (
    <div
      ref={viewportRef}
      style={getDesktopBgStyle(wallpaper)}
      onContextMenu={(e) => e.preventDefault()}
      className="phone-page-viewport relative flex-1 flex flex-col overflow-hidden select-none bg-[#f8f9fb]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-b from-white/35 via-white/10 to-white/45"
      />

      <PhoneStatusBar timeText={timeText} tone="dark" hideTime />

      <input
        ref={moduleFileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handlePickModuleMediaFile}
        className="hidden"
      />

      {/* Main Home Content: Unlimited Swipeable Pages (4 cols x 5 rows per page) */}
      <div
        onPointerDown={handleSwipeDown}
        onPointerMove={handleSwipeMove}
        onPointerUp={handleSwipeUp}
        onPointerCancel={handleSwipeUp}
        onWheel={handleWheelSwipe}
        className="relative z-10 flex-1 flex flex-col justify-between px-3.5 pt-2 pb-2 overflow-hidden touch-none"
      >
        <div className="flex-1 flex flex-col justify-start min-h-0">
          {isReordering && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-bold text-zinc-800 bg-white/94 border border-zinc-200 rounded-xl py-1 px-2.5 shadow-2xs shrink-0"
            >
              <span className="truncate">点选可多选移动 · 拖到图标中间合并文件夹</span>
              <button
                type="button"
                onClick={() => {
                  setIsReordering(false);
                  setSelectedAppIds([]);
                  setShowFolderSelectModal(false);
                }}
                className="h-6 px-2.5 rounded-lg bg-zinc-900 text-white text-[10.5px] font-extrabold flex items-center gap-1 shrink-0 active:scale-95 transition-transform"
              >
                <Check className="w-3 h-3" />
                <span>完成</span>
              </button>
            </div>
          )}

          {/* Unlimited Pages Viewport */}
          <div className="overflow-hidden flex-1 min-h-0">
            <div
              className={`flex h-full ${
                isSwiping ? '' : 'transition-transform duration-300 ease-out'
              }`}
              style={{
                width: `${pages.length * 100}%`,
                transform: `translateX(calc(-${(safeCurrentPage * 100) / pages.length}% + ${dragOffsetPx}px))`,
              }}
            >
              {pages.map((page, pageIdx) => {
                const showTimeTop = resolvedTimePage === pageIdx && timeSlot === 'top';
                const showTimeBottom = resolvedTimePage === pageIdx && timeSlot === 'bottom';
                const showMoodTop = resolvedMoodPage === pageIdx && moodSlot === 'top';
                const showMoodBottom = resolvedMoodPage === pageIdx && moodSlot === 'bottom';
                const dropTopActive =
                  builtInDropPreview?.pageIdx === pageIdx && builtInDropPreview.slot === 'top';
                const dropBottomActive =
                  builtInDropPreview?.pageIdx === pageIdx && builtInDropPreview.slot === 'bottom';

                const renderTimeBlock = () => (
                  <div
                    key="builtin-time"
                    ref={resolvedTimePage === pageIdx ? timeElemRef : undefined}
                    data-builtin-widget="time"
                    onPointerDown={(e) => startBuiltInDrag(e, 'time')}
                    onPointerUp={clearBuiltInLongPress}
                    onPointerCancel={clearBuiltInLongPress}
                    className={`flex justify-center py-1 shrink-0 select-none touch-manipulation transition-all ${
                      draggingBuiltIn?.kind === 'time'
                        ? 'opacity-30 scale-95'
                        : isReordering
                        ? 'animate-[wiggle_0.34s_ease-in-out_infinite_alternate] cursor-grab active:cursor-grabbing'
                        : 'cursor-grab'
                    }`}
                  >
                    <span className="text-[36px] leading-none font-black tracking-tight text-zinc-400 tabular-nums drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]">
                      {timeText}
                    </span>
                  </div>
                );

                const renderMoodBlock = () => (
                  <div
                    key="builtin-mood"
                    ref={resolvedMoodPage === pageIdx ? moodElemRef : undefined}
                    data-builtin-widget="mood"
                    onPointerDown={(e) => startBuiltInDrag(e, 'mood')}
                    onPointerUp={clearBuiltInLongPress}
                    onPointerCancel={clearBuiltInLongPress}
                    className={`w-full shrink-0 select-none touch-manipulation transition-all ${
                      draggingBuiltIn?.kind === 'mood'
                        ? 'opacity-30 scale-95'
                        : isReordering
                        ? 'animate-[wiggle_0.34s_ease-in-out_infinite_alternate] cursor-grab active:cursor-grabbing'
                        : ''
                    }`}
                  >
                    <MoodStatusBar
                      score={moodScore ?? 58}
                      characterName={
                        activeCharacter.remark || activeCharacter.nickname || activeCharacter.name
                      }
                      compact
                      onClickCard={() => {
                        if (builtInSuppressClickRef.current || isReordering) return;
                        onOpenApp('character');
                      }}
                    />
                  </div>
                );

                const topBlocks =
                  headerOrder === 'mood_first'
                    ? [showMoodTop ? renderMoodBlock() : null, showTimeTop ? renderTimeBlock() : null]
                    : [showTimeTop ? renderTimeBlock() : null, showMoodTop ? renderMoodBlock() : null];

                const bottomBlocks =
                  headerOrder === 'mood_first'
                    ? [showMoodBottom ? renderMoodBlock() : null, showTimeBottom ? renderTimeBlock() : null]
                    : [showTimeBottom ? renderTimeBlock() : null, showMoodBottom ? renderMoodBlock() : null];

                const hasTopBlocks = showTimeTop || showMoodTop;
                const hasBottomBlocks = showTimeBottom || showMoodBottom;

                return (
                  <div
                    key={page.id}
                    data-page-canvas={pageIdx}
                    style={{ width: `${100 / pages.length}%` }}
                    className="relative h-full px-0.5 flex flex-col justify-start overflow-y-auto phone-scroll"
                  >
                    {dropTopActive && (
                      <div className="mb-1.5 h-1 rounded-full bg-zinc-900/70 shrink-0" />
                    )}

                    {hasTopBlocks && (
                      <div className="mb-2 flex flex-col gap-2 shrink-0">
                        {topBlocks}
                      </div>
                    )}

                    {page.items.length === 0 ? (
                      <div
                        className={`flex-1 min-h-[220px] rounded-2xl transition-colors ${
                          draggingSlot?.zone === 'grid' && safeCurrentPage === pageIdx
                            ? 'border-2 border-dashed border-zinc-900/35 bg-white/35'
                            : ''
                        }`}
                      />
                    ) : (
                      <div
                        style={{ gridAutoRows: '66px' }}
                        className="relative z-10 grid grid-cols-4 gap-x-2 gap-y-1.5 grid-flow-dense pt-0.5"
                      >
                        {page.items.map((item, idx) => {
                          if (item.kind === 'app') {
                            const meta = appMetaMap[item.appId];
                            if (!meta) return null;
                            return renderAppTile(meta, 'grid', pageIdx, idx, true);
                          }
                          if (item.kind === 'folder') {
                            const folder = folderMap.get(item.folderId);
                            if (!folder) return null;
                            return renderFolderTile(folder, pageIdx, idx);
                          }
                          if (item.kind === 'widget') {
                            const widget = widgetMap.get(item.widgetId);
                            if (!widget) return null;
                            return renderWidgetTile(widget, pageIdx, idx);
                          }
                          return null;
                        })}
                      </div>
                    )}

                    {hasBottomBlocks && (
                      <div className="mt-2.5 flex flex-col gap-2 shrink-0">
                        {bottomBlocks}
                      </div>
                    )}

                    {dropBottomActive && (
                      <div className="mt-1.5 h-1 rounded-full bg-zinc-900/70 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Multi-Select Batch Action Toolbar */}
        {isReordering && selectedAppIds.length > 0 && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="mb-1.5 rounded-2xl bg-white/95 backdrop-blur-md border border-zinc-200 px-2.5 py-2 shadow-lg space-y-1.5 shrink-0"
          >
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-extrabold text-zinc-900">
                已选中 {selectedAppIds.length} 个 App（可直接拖动或点下方操作）
              </span>
              <button
                type="button"
                onClick={() => setSelectedAppIds([])}
                className="text-zinc-500 hover:text-zinc-900 font-bold"
              >
                取消
              </button>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleCreateFolderFromAppIds(selectedAppIds, safeCurrentPage)}
                className="h-7 px-2.5 rounded-lg bg-zinc-900 text-white text-[10.5px] font-extrabold flex items-center gap-1"
              >
                <FolderPlus className="w-3 h-3" />
                <span>合并建文件夹</span>
              </button>
              {folders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowFolderSelectModal((v) => !v)}
                  className="h-7 px-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[10.5px] font-bold"
                >
                  放入已有文件夹
                </button>
              )}
              {pages.map((p, idx) => (
                <button
                  key={`move-page-${p.id}`}
                  type="button"
                  onClick={() => handleMoveSelectedAppsToPage(idx)}
                  className={`h-7 px-2.5 rounded-lg text-[10.5px] font-bold ${
                    idx !== safeCurrentPage
                      ? 'bg-zinc-900/10 hover:bg-zinc-900/15 text-zinc-900'
                      : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                  }`}
                >
                  移到第 {idx + 1} 页
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleMoveSelectedAppsToPage(pages.length)}
                className="h-7 px-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[10.5px] font-bold"
              >
                + 移到新页
              </button>
            </div>
            {showFolderSelectModal && folders.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-zinc-100">
                {folders.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleAddAppsToExistingFolder(f.id, selectedAppIds)}
                    className="h-6 px-2 rounded-md bg-zinc-900/5 hover:bg-zinc-900/10 border border-zinc-200 text-[10px] font-bold text-zinc-800"
                  >
                    放入「{f.name}」({f.appIds.length})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bottom Pagination Indicator + Dock */}
        <div className="pt-1.5 space-y-2 shrink-0">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => onOpenApp('engine')}
              className="text-[10px] font-bold px-3 py-0.5 rounded-lg transition-colors truncate max-w-full text-zinc-500 hover:text-zinc-900"
            >
              {footerText || '陪伴 · 只属于 Load 与你的局部世界'}
            </button>

            <div className="flex items-center justify-center">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full backdrop-blur-md bg-white/80 border border-zinc-200 shadow-2xs max-w-[300px] overflow-x-auto phone-scroll">
                {pages.map((p, pageIdx) => {
                  const active = safeCurrentPage === pageIdx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={`切换到第 ${pageIdx + 1} 页`}
                      onClick={() => onChangePage(pageIdx)}
                      className={`h-1.5 rounded-full transition-all shrink-0 ${
                        active ? 'w-4 bg-zinc-900' : 'w-1.5 bg-zinc-300'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="w-full max-w-[276px] mx-auto rounded-[20px] px-4 py-2 grid grid-cols-3 gap-2 backdrop-blur-xl bg-white/82 border border-zinc-200/90 shadow-[0_10px_28px_rgba(15,23,42,0.08)]">
            {dockApps.map((app, i) => renderAppTile(app, 'dock', safeCurrentPage, i, false))}
          </div>
        </div>
      </div>

      {/* Floating Drag Ghost Preview */}
      {draggingSlot && (
        <div
          ref={dragGhostRef}
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${dragPosRef.current.x - 24}px, ${
              dragPosRef.current.y - 24
            }px, 0) scale(1.08)`,
          }}
          className="pointer-events-none fixed z-50 w-12 h-12 rounded-[14px] overflow-visible shadow-[0_14px_30px_rgba(0,0,0,0.28)] opacity-95 will-change-transform"
        >
          {draggingSlot.kind === 'multi_app' && draggingSlot.multiAppIds?.length ? (
            <div className="relative w-12 h-12">
              <div className="w-12 h-12 rounded-[14px] overflow-hidden ring-2 ring-white bg-white">
                <HomeAppIconArt
                  appId={draggingSlot.multiAppIds[0]}
                  theme={desktopTheme}
                  customIcon={customAppIcons?.[draggingSlot.multiAppIds[0]]}
                />
              </div>
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-zinc-900 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white shadow">
                {draggingSlot.multiAppIds.length}
              </span>
            </div>
          ) : draggingSlot.kind === 'app' && draggingSlot.appId ? (
            <div className="w-12 h-12 rounded-[14px] overflow-hidden ring-2 ring-white bg-white">
              <HomeAppIconArt
                appId={draggingSlot.appId}
                theme={desktopTheme}
                customIcon={customAppIcons?.[draggingSlot.appId]}
              />
            </div>
          ) : draggingSlot.kind === 'folder' && draggingSlot.folderId ? (
            <div className="w-12 h-12 rounded-[14px] p-1 grid grid-cols-3 grid-rows-3 gap-0.5 bg-white/90 ring-2 ring-white">
              {(folderMap.get(draggingSlot.folderId)?.appIds || []).slice(0, 9).map((id) => (
                <div key={id} className="rounded-[2px] overflow-hidden bg-white">
                  <HomeAppIconArt appId={id} theme={desktopTheme} customIcon={customAppIcons?.[id]} />
                </div>
              ))}
            </div>
          ) : draggingSlot.kind === 'widget' && draggingSlot.widgetId ? (
            <div className="w-14 h-14 rounded-[14px] overflow-hidden ring-2 ring-white bg-white">
              {widgetMap.get(draggingSlot.widgetId) && (
                <WidgetMediaView widget={widgetMap.get(draggingSlot.widgetId)!} />
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Floating Built-in Time / Mood Drag Ghost Preview */}
      {draggingBuiltIn && (
        <div
          ref={builtInGhostRef}
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${builtInPosRef.current.x - 60}px, ${
              builtInPosRef.current.y - 22
            }px, 0) scale(1.04)`,
          }}
          className="pointer-events-none fixed z-50 opacity-90 will-change-transform"
        >
          {draggingBuiltIn.kind === 'time' ? (
            <span className="text-[36px] leading-none font-black tracking-tight text-zinc-400 tabular-nums drop-shadow-md">
              {timeText}
            </span>
          ) : (
            <div className="w-[240px] rounded-2xl shadow-xl opacity-95">
              <MoodStatusBar
                score={moodScore ?? 58}
                characterName={
                  activeCharacter.remark || activeCharacter.nickname || activeCharacter.name
                }
                compact
              />
            </div>
          )}
        </div>
      )}

      {/* iPhone-style Expanded Folder Modal */}
      {openFolder && (
        <div
          onClick={() => {
            setOpenFolderId(null);
            setFolderEditMode(false);
            setShowAddToFolderList(false);
          }}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-[28px] bg-white/92 backdrop-blur-xl border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={openFolder.name}
                onChange={(e) => handleRenameFolder(openFolder.id, e.target.value)}
                aria-label="文件夹名称"
                className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-zinc-100/90 border border-zinc-200 text-sm font-extrabold text-zinc-900 text-center focus:outline-none focus:border-zinc-400"
              />
              <button
                type="button"
                onClick={() => setFolderEditMode((v) => !v)}
                className={`h-8 px-2.5 rounded-xl text-[11px] font-bold shrink-0 ${
                  folderEditMode
                    ? 'bg-zinc-900 text-white'
                    : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                }`}
              >
                {folderEditMode ? '完成' : '整理'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 py-1 max-h-[260px] overflow-y-auto phone-scroll">
              {openFolder.appIds.map((appId) => {
                const meta = appMetaMap[appId];
                if (!meta) return null;
                return (
                  <div key={appId} className="relative flex flex-col items-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (folderEditMode) {
                          handleRemoveAppFromFolder(openFolder.id, appId);
                        } else {
                          setOpenFolderId(null);
                          onOpenApp(appId);
                        }
                      }}
                      className="flex flex-col items-center group active:scale-95 transition-transform"
                    >
                      <div className="w-12 h-12 rounded-[14px] overflow-hidden border border-zinc-200 bg-white shadow-sm">
                        <HomeAppIconArt
                          appId={appId}
                          theme={desktopTheme}
                          characterAvatar={activeCharacter.avatar}
                          customIcon={customAppIcons?.[appId]}
                        />
                      </div>
                      <span className="mt-1 text-[10.5px] font-bold text-zinc-900 truncate max-w-[74px]">
                        {meta.label}
                      </span>
                    </button>
                    {folderEditMode && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAppFromFolder(openFolder.id, appId)}
                        className="absolute -top-1.5 right-2 w-5 h-5 rounded-full bg-zinc-900 text-white border border-white flex items-center justify-center shadow"
                        title="移出到桌面"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {showAddToFolderList && (
              <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-2.5 space-y-1.5">
                <div className="text-[10.5px] font-bold text-zinc-600">
                  点击要放入「{openFolder.name}」的 App：
                </div>
                {availableGridAppsForFolder.length === 0 ? (
                  <div className="text-[10px] text-zinc-400">暂无可添加的桌面 App</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto phone-scroll">
                    {availableGridAppsForFolder.map((appId) => (
                      <button
                        key={appId}
                        type="button"
                        onClick={() => handleAddAppsToExistingFolder(openFolder.id, [appId])}
                        className="h-7 px-2 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 text-[10.5px] font-bold text-zinc-800 flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{appMetaMap[appId]?.label || appId}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-200/70">
              <button
                type="button"
                onClick={() => setShowAddToFolderList((v) => !v)}
                className="h-8 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[11px] font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>添加 App</span>
              </button>
              <button
                type="button"
                onClick={() => handleDissolveFolder(openFolder.id)}
                className="h-8 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-bold"
              >
                解散文件夹
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Long-Press Blank Space Action Sheet: Choose Module vs Add Page vs Reorder vs Wallpaper */}
      {blankMenuOpen && (
        <div
          onClick={() => setBlankMenuOpen(false)}
          className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[24px] bg-white border border-zinc-200 p-4 space-y-2.5 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-1">
              <div className="text-[13.5px] font-extrabold text-zinc-900">桌面背景菜单</div>
              <button
                type="button"
                onClick={() => setBlankMenuOpen(false)}
                className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setBlankMenuOpen(false);
                moduleFileInputRef.current?.click();
              }}
              className="w-full h-11 rounded-2xl bg-zinc-900 text-white text-xs font-extrabold flex items-center justify-center gap-2"
            >
              <ImageIcon className="w-4 h-4" />
              <span>添加桌面模组（图片 / 动态图 / 影片）</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setBlankMenuOpen(false);
                  handleAddNewPage();
                }}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>添加页面</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBlankMenuOpen(false);
                  setIsReordering(true);
                  setSelectedAppIds([]);
                }}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>整理桌面</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setBlankMenuOpen(false);
                setWallpaperPickerOpen(true);
              }}
              className="w-full h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>更换桌面壁纸</span>
            </button>
            {pages.length > 2 && safeCurrentPage >= 2 && pages[safeCurrentPage]?.items.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setBlankMenuOpen(false);
                  handleDeleteEmptyPage(safeCurrentPage);
                }}
                className="w-full h-10 rounded-xl bg-zinc-100 hover:bg-rose-50 text-zinc-700 hover:text-rose-600 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>删除当前空白页</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Widget Fullscreen Lightbox Viewer */}
      {previewWidget && (
        <div
          onClick={() => setPreviewWidgetId(null)}
          className="absolute inset-0 z-50 bg-black/82 backdrop-blur-md flex flex-col items-center justify-center p-4 gap-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              aspectRatio: aspectToCss(previewWidget.aspect) || '1 / 1',
              maxWidth: '100%',
              maxHeight: '70%',
              width: '300px',
            }}
            className="rounded-2xl overflow-hidden border border-white/25 shadow-2xl bg-black"
          >
            <WidgetMediaView widget={previewWidget} />
          </div>
          <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const target = previewWidget;
                setPreviewWidgetId(null);
                setCropModalFile(null);
                setCropEditingWidget(target);
                setCropModalOpen(true);
              }}
              className="h-9 px-3.5 rounded-xl bg-white text-zinc-900 text-xs font-extrabold flex items-center gap-1.5"
            >
              <Crop className="w-3.5 h-3.5" />
              <span>裁切 / 换尺寸</span>
            </button>
            <button
              type="button"
              onClick={() => handleDeleteWidget(previewWidget.id)}
              className="h-9 px-3.5 rounded-xl bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>移除</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewWidgetId(null)}
              className="h-9 px-3.5 rounded-xl bg-white/15 text-white text-xs font-bold"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Wallpaper Picker Modal */}
      {wallpaperPickerOpen && (
        <div
          onClick={() => setWallpaperPickerOpen(false)}
          className="absolute inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[14px] font-extrabold text-zinc-900">自定桌布照片</h3>
                <p className="text-[11px] font-semibold text-zinc-500">
                  长按桌面空白处可随时更换壁纸或添加模组
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWallpaperPickerOpen(false)}
                className="w-7 h-7 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => wallpaperInputRef.current?.click()}
              className="w-full py-2.5 rounded-2xl bg-zinc-900 text-white text-[12.5px] font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <ImageIcon className="w-4 h-4" />
              <span>从手机相册选照片当桌布</span>
            </button>
            <input
              ref={wallpaperInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadWallpaperFile}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-2">
              {QUICK_LIGHT_WALLPAPERS.map((wp) => {
                const selected = wallpaper === wp.value;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => {
                      onUpdateWallpaper?.(wp.value);
                      setWallpaperPickerOpen(false);
                    }}
                    className={`rounded-xl p-2 text-left border transition-colors ${
                      selected
                        ? 'border-zinc-900 bg-zinc-100 text-zinc-900'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <div
                      style={getDesktopBgStyle(wp.value)}
                      className="w-full h-11 rounded-lg mb-1.5 border border-zinc-200"
                    />
                    <span className="text-[11px] font-bold block truncate">{wp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Double-Click Per-App Icon Style Customizer Modal */}
      {editingIconAppId && appMetaMap[editingIconAppId] && (
        <div
          onClick={() => setEditingIconAppId(null)}
          className="absolute inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-[14px] overflow-hidden border border-zinc-200 shadow-xs shrink-0">
                  <HomeAppIconArt
                    appId={editingIconAppId}
                    theme={desktopTheme}
                    characterAvatar={activeCharacter.avatar}
                    customIcon={customAppIcons?.[editingIconAppId]}
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[14px] font-extrabold text-zinc-900 truncate">
                    修改「{appMetaMap[editingIconAppId].label}」图标样式
                  </h3>
                  <p className="text-[11px] font-medium text-zinc-500">
                    双击任意 App 图标可随时切换配色或上传自定义图片
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingIconAppId(null)}
                className="w-7 h-7 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-600 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {APP_ICON_STYLE_PRESETS.map((preset) => {
                const styleToken = `style:${preset.id}`;
                const active = customAppIcons?.[editingIconAppId] === styleToken;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onUpdateCustomAppIcon?.(editingIconAppId, styleToken);
                    }}
                    className={`rounded-xl p-1.5 border flex flex-col items-center gap-1 transition-all ${
                      active
                        ? 'border-zinc-900 bg-zinc-100 ring-1 ring-zinc-900'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-[11px] overflow-hidden border border-zinc-200/80 shadow-2xs">
                      <HomeAppIconArt
                        appId={editingIconAppId}
                        theme={desktopTheme}
                        customIcon={styleToken}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-zinc-700 truncate max-w-full">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => iconPhotoInputRef.current?.click()}
                className="flex-1 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>上传本地图片当图标</span>
              </button>
              {customAppIcons?.[editingIconAppId] && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateCustomAppIcon?.(editingIconAppId, null);
                  }}
                  className="h-10 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>默认</span>
                </button>
              )}
            </div>
            <input
              ref={iconPhotoInputRef}
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file || !editingIconAppId) return;
                try {
                  const compressed = await compressImageFile(file, 256, 0.85);
                  if (compressed) {
                    onUpdateCustomAppIcon?.(editingIconAppId, compressed);
                    return;
                  }
                } catch {
                  // fallback below
                }
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string' && editingIconAppId) {
                    onUpdateCustomAppIcon?.(editingIconAppId, reader.result);
                  }
                };
                reader.readAsDataURL(file);
              }}
              className="hidden"
            />
          </div>
        </div>
      )}

      {/* Mandatory Media Cropper Modal (Auto-opens on image/GIF/video pick or widget edit) */}
      <DesktopMediaCropModal
        isOpen={cropModalOpen}
        initialFile={cropModalFile}
        editingWidget={cropEditingWidget}
        pageCount={pages.length}
        defaultPageIdx={
          cropEditingWidget
            ? Math.max(
                0,
                pages.findIndex((p) =>
                  p.items.some((it) => it.kind === 'widget' && it.widgetId === cropEditingWidget.id)
                )
              )
            : safeCurrentPage
        }
        onClose={() => {
          setCropModalOpen(false);
          setCropModalFile(null);
          setCropEditingWidget(null);
        }}
        onConfirm={handleConfirmWidgetCrop}
      />
    </div>
  );
};
