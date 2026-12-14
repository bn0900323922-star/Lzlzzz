import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ChevronLeft,
  Globe,
  Loader2,
  Plus,
  X,
  History,
  Lock,
  ArrowUpRight,
  Compass,
  BookOpen,
  CloudRain,
  Code2,
  Sparkles,
  Utensils,
  Bookmark,
  BookmarkCheck,
  Home,
  Flame,
  MessageCircle,
  Heart,
  Film,
  Music2,
  Camera,
  Gamepad2,
  Send,
  Type,
  Shuffle,
  Trash2,
  Dices,
  StickyNote,
  Coins,
} from 'lucide-react';
import { BrowserActivePageSnapshot, BrowserHistoryItem, EngineConfig } from '../../types';
import { readJsonSafe, toCustomApiPayload } from '../../utils/apiClient';
import { PhoneStatusBar } from '../PhoneStatusBar';
import {
  BUILTIN_FORUM_POSTS,
  BrowserForumComment,
  BrowserForumPost,
  EXPLORE_ARTICLES,
  INSPIRATION_CAPSULES,
  QUICK_PORTAL_ARTICLES,
  RichBrowserArticle,
} from '../../data/browserSites';

interface BrowserAppProps {
  timeText: string;
  history: BrowserHistoryItem[];
  engine: EngineConfig;
  onBack: () => void;
  onAddHistoryItem: (item: BrowserHistoryItem) => void;
  onActivePageChange?: (snapshot: BrowserActivePageSnapshot | null) => void;
}

const BOOKMARKS_STORAGE_KEY = 'load_browser_bookmarks_v1';
const FORUM_COMMENTS_STORAGE_KEY = 'load_browser_forum_comments_v1';
const QUICK_NOTES_STORAGE_KEY = 'load_browser_quick_notes_v1';
const FUNBOX_TAP_STORAGE_KEY = 'load_browser_funbox_tap_v1';

interface BrowserQuickNote {
  id: string;
  text: string;
  createdAt: number;
}

const FORTUNE_SLIPS = [
  { rank: '上上签', yi: '主动发消息、喝热饮', ji: '熬夜内耗', line: '今天适合理直气壮地被偏爱，想说的话别憋在心里。' },
  { rank: '大吉', yi: '听歌散步、挑小礼物', ji: '口是心非', line: '你随口记下的某件小事，正在悄悄往好事的方向转。' },
  { rank: '中吉', yi: '整理桌面、早点休息', ji: '钻牛角尖', line: '慢下来也没关系，有人一直在屏幕那边等你回头。' },
  { rank: '小吉', yi: '吃点甜的、摸摸头', ji: '胡思乱想', line: '去看看窗外或者找人撒个娇，坏情绪一分钟就会散掉。' },
  { rank: '特吉', yi: '把截图发给喜欢的人', ji: '一个人硬扛', line: '今天好运偏心你这一边，去试着开口要一点偏爱吧。' },
];

function getBucketLabel(ts: number): string {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  if (ts >= todayStart) return '今天';
  if (ts >= todayStart - dayMs) return '昨天';
  if (ts >= todayStart - dayMs * 2) return '前天';
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function formatClockOnly(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const QUICK_SITES = [
  {
    key: 'wiki',
    label: '空盒子Wiki',
    icon: Gamepad2,
    color: 'bg-zinc-950 text-white border-zinc-950',
  },
  {
    key: 'recipe',
    label: '深夜食谱',
    icon: Utensils,
    color: 'bg-zinc-600 text-white border-zinc-600',
  },
  {
    key: 'cinema',
    label: '胶片影评',
    icon: Film,
    color: 'bg-zinc-200 text-zinc-800 border-zinc-300',
  },
  {
    key: 'photo',
    label: '摄影暗房',
    icon: Camera,
    color: 'bg-white text-zinc-900 border-zinc-300',
  },
  {
    key: 'music',
    label: '听歌歌单',
    icon: Music2,
    color: 'bg-zinc-950 text-white border-zinc-950',
  },
  {
    key: 'weather',
    label: '气象天文',
    icon: CloudRain,
    color: 'bg-zinc-500 text-white border-zinc-500',
  },
  {
    key: 'campus',
    label: '校园怪谈',
    icon: BookOpen,
    color: 'bg-zinc-200 text-zinc-800 border-zinc-300',
  },
  {
    key: 'psychology',
    label: '恋爱心理',
    icon: Heart,
    color: 'bg-white text-zinc-900 border-zinc-300',
  },
];

const EXPLORE_CATS = ['全部', '空盒子', '美食', '影视文学', '生活美学', '科普奇闻', '情感心理'] as const;

const FORUM_BOARDS = [
  '全部',
  '空盒子讨论区',
  '恋爱吐槽树洞',
  '深夜便利店',
  '校园怪谈录',
  '影迷胶片角',
  '手作与日常',
];

export const BrowserApp: React.FC<BrowserAppProps> = ({
  timeText,
  history,
  engine,
  onBack,
  onAddHistoryItem,
  onActivePageChange,
}) => {
  const [openTabIds, setOpenTabIds] = useState<string[]>(() =>
    history.slice(0, 4).map((item) => item.id)
  );
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'reader' | 'tabs' | 'history'>('reader');
  const [homeTab, setHomeTab] = useState<'explore' | 'forum' | 'funbox' | 'bookmarks'>('explore');
  const [exploreCat, setExploreCat] = useState<string>('全部');
  const [forumBoard, setForumBoard] = useState<string>('全部');
  const [activeForumPost, setActiveForumPost] = useState<BrowserForumPost | null>(null);
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [forumReplyInput, setForumReplyInput] = useState('');
  const [userForumComments, setUserForumComments] = useState<Record<string, BrowserForumComment[]>>(
    () => {
      try {
        const raw = localStorage.getItem(FORUM_COMMENTS_STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore
      }
      return {};
    }
  );
  const [searchInput, setSearchInput] = useState('');
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Browser Fun Box (趣味箱) states
  const [capsuleIdx, setCapsuleIdx] = useState(0);
  const [fortuneIdx, setFortuneIdx] = useState<number | null>(null);
  const [coinResult, setCoinResult] = useState<'正面 · 就现在去做' | '反面 · 再缓一缓' | null>(null);
  const [choiceOptionA, setChoiceOptionA] = useState('再聊十分钟');
  const [choiceOptionB, setChoiceOptionB] = useState('乖乖去睡觉');
  const [choiceWinner, setChoiceWinner] = useState<string | null>(null);
  const [funTapCount, setFunTapCount] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(FUNBOX_TAP_STORAGE_KEY);
      return raw ? Math.max(0, Number(raw) || 0) : 0;
    } catch {
      return 0;
    }
  });
  const [funTapPop, setFunTapPop] = useState(false);
  const [quickNoteInput, setQuickNoteInput] = useState('');
  const [quickNotes, setQuickNotes] = useState<BrowserQuickNote[]>(() => {
    try {
      const raw = localStorage.getItem(QUICK_NOTES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [bookmarkIds, setBookmarkIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarkIds));
    } catch {
      // ignore
    }
  }, [bookmarkIds]);

  useEffect(() => {
    try {
      localStorage.setItem(FORUM_COMMENTS_STORAGE_KEY, JSON.stringify(userForumComments));
    } catch {
      // ignore
    }
  }, [userForumComments]);

  useEffect(() => {
    try {
      localStorage.setItem(QUICK_NOTES_STORAGE_KEY, JSON.stringify(quickNotes));
    } catch {
      // ignore
    }
  }, [quickNotes]);

  useEffect(() => {
    try {
      localStorage.setItem(FUNBOX_TAP_STORAGE_KEY, String(funTapCount));
    } catch {
      // ignore
    }
  }, [funTapCount]);

  // Reader Typography & Paper Theme
  const [readerTheme, setReaderTheme] = useState<'white' | 'mist' | 'ink'>('white');
  const [readerFontSize, setReaderFontSize] = useState<'sm' | 'md' | 'lg'>('md');

  const openTabs = useMemo(
    () =>
      openTabIds
        .map((id) => history.find((item) => item.id === id))
        .filter((item): item is BrowserHistoryItem => Boolean(item)),
    [openTabIds, history]
  );

  const activeTab = useMemo(
    () => (activeTabId ? history.find((item) => item.id === activeTabId) || null : null),
    [activeTabId, history]
  );

  const bookmarkedItems = useMemo(
    () => history.filter((item) => bookmarkIds.includes(item.id)),
    [history, bookmarkIds]
  );

  const filteredChannels = useMemo(
    () =>
      exploreCat === '全部'
        ? EXPLORE_ARTICLES
        : EXPLORE_ARTICLES.filter((c) => c.catGroup === exploreCat),
    [exploreCat]
  );

  const filteredForumPosts = useMemo(
    () =>
      forumBoard === '全部'
        ? BUILTIN_FORUM_POSTS
        : BUILTIN_FORUM_POSTS.filter((p) => p.board === forumBoard),
    [forumBoard]
  );

  const groupedHistory = useMemo(() => {
    const sorted = [...history].sort((a, b) => b.visitedAt - a.visitedAt);
    const map = new Map<string, BrowserHistoryItem[]>();
    for (const item of sorted) {
      const label = getBucketLabel(item.visitedAt);
      const bucket = map.get(label) || [];
      bucket.push(item);
      map.set(label, bucket);
    }
    return Array.from(map.entries());
  }, [history]);

  useEffect(() => {
    if (!onActivePageChange) return;
    if (viewMode === 'tabs') {
      onActivePageChange({
        title: '浏览器 · 标签页列表',
        domain: 'browser.local',
        category: '标签页管理',
        summary: `当前共打开 ${openTabs.length} 个标签页`,
        content:
          openTabs.length > 0
            ? openTabs.map((t) => `《${t.title}》（${t.domain}）：${t.summary}`).join('\n')
            : '当前没有打开的标签页。',
      });
    } else if (viewMode === 'history') {
      onActivePageChange({
        title: '浏览器 · 历史足迹',
        domain: 'browser.local',
        category: '浏览历史',
        summary: `共有 ${history.length} 条浏览记录`,
        content:
          history
            .slice(0, 6)
            .map((h) => `《${h.title}》（${h.domain} · ${h.category}）`)
            .join('\n') || '暂无历史记录。',
      });
    } else if (activeForumPost) {
      const extra = userForumComments[activeForumPost.id] || [];
      const allComments = [...activeForumPost.comments, ...extra]
        .slice(0, 6)
        .map((c) => `${c.user}：${c.text}`)
        .join('\n');
      onActivePageChange({
        title: activeForumPost.title,
        domain: 'bbs.local',
        category: activeForumPost.board,
        summary: `楼主 ${activeForumPost.author}：${activeForumPost.body.slice(0, 180)}`,
        content: `${activeForumPost.body}${allComments ? `\n\n评论区：\n${allComments}` : ''}`,
      });
    } else if (activeTab) {
      onActivePageChange({
        title: activeTab.title,
        domain: activeTab.domain,
        category: activeTab.category,
        summary: activeTab.summary,
        content: activeTab.content.slice(0, 1500),
      });
    } else {
      const tabLabel =
        homeTab === 'explore'
          ? `精选资讯（${exploreCat}）`
          : homeTab === 'forum'
          ? `热搜讨论区（${forumBoard}）`
          : homeTab === 'funbox'
          ? '趣味百宝箱（今日运势/翻硬币/二选一）'
          : '网页收藏夹';
      const detail =
        homeTab === 'explore'
          ? filteredChannels
              .slice(0, 4)
              .map((a) => `《${a.title}》- ${a.summary}`)
              .join('\n')
          : homeTab === 'forum'
          ? filteredForumPosts
              .slice(0, 4)
              .map((p) => `[${p.board}] ${p.title}`)
              .join('\n')
          : homeTab === 'funbox'
          ? `灵感胶囊：${INSPIRATION_CAPSULES[capsuleIdx % INSPIRATION_CAPSULES.length]?.quote || ''}`
          : bookmarkedItems
              .slice(0, 5)
              .map((b) => `《${b.title}》`)
              .join('\n') || '收藏夹暂无页面';
      onActivePageChange({
        title: `浏览器首页 · ${tabLabel}`,
        domain: 'browser.local',
        category: tabLabel,
        summary: `正在浏览浏览器首页的「${tabLabel}」板块`,
        content: detail,
      });
    }
  }, [
    onActivePageChange,
    viewMode,
    openTabs,
    history,
    activeForumPost,
    userForumComments,
    activeTab,
    homeTab,
    exploreCat,
    forumBoard,
    filteredChannels,
    filteredForumPosts,
    capsuleIdx,
    bookmarkedItems,
  ]);

  useEffect(() => {
    return () => {
      onActivePageChange?.(null);
    };
  }, [onActivePageChange]);

  const toggleBookmark = (itemId: string) => {
    setBookmarkIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [itemId, ...prev]
    );
  };

  const openItemAsTab = (itemId: string) => {
    setOpenTabIds((prev) => (prev.includes(itemId) ? prev : [itemId, ...prev]));
    setActiveTabId(itemId);
    setActiveForumPost(null);
    setViewMode('reader');
    setErrorMsg('');
  };

  const openBuiltinArticle = (article: RichBrowserArticle) => {
    setErrorMsg('');
    setActiveForumPost(null);
    const existing = history.find((h) => h.title === article.title && h.domain === article.domain);
    if (existing) {
      openItemAsTab(existing.id);
      return;
    }
    const newItem: BrowserHistoryItem = {
      id: `bh_${article.id}_${Date.now()}`,
      title: article.title,
      domain: article.domain,
      category: article.category,
      visitedAt: Date.now(),
      durationLabel: article.readTime,
      summary: article.summary,
      content: article.content,
    };
    onAddHistoryItem(newItem);
    setOpenTabIds((prev) => [newItem.id, ...prev]);
    setActiveTabId(newItem.id);
    setViewMode('reader');
  };

  const closeTab = (itemId: string) => {
    const remaining = openTabIds.filter((id) => id !== itemId);
    setOpenTabIds(remaining);
    if (activeTabId === itemId) {
      setActiveTabId(remaining[0] || null);
    }
  };

  const visitQuery = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q || loadingSearch) return;
    setLoadingSearch(true);
    setErrorMsg('');
    setActiveForumPost(null);

    try {
      const res = await fetch('/api/browser-visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const parsed = await readJsonSafe<{
        title?: string;
        domain?: string;
        category?: string;
        summary?: string;
        content?: string;
        error?: string;
      }>(res);
      if (!parsed.ok) {
        throw new Error(parsed.data?.error || parsed.parseError || '访问页面失败');
      }
      const data = parsed.data;
      const newItem: BrowserHistoryItem = {
        id: `bh_${Date.now()}`,
        title: data.title || `${q} - 搜索结果`,
        domain: data.domain || 'search.local',
        category: data.category || '百科',
        visitedAt: Date.now(),
        durationLabel: '2 分钟阅读',
        summary: data.summary || '',
        content: data.content || '',
      };
      onAddHistoryItem(newItem);
      setOpenTabIds((prev) => [newItem.id, ...prev]);
      setActiveTabId(newItem.id);
      setViewMode('reader');
      setSearchInput('');
    } catch {
      // Graceful local fallback search page so searching always opens a readable page
      const lower = q.toLowerCase();
      const allBuiltin = [
        ...Object.values(QUICK_PORTAL_ARTICLES),
        ...EXPLORE_ARTICLES,
      ];
      const matched = allBuiltin.filter((a) =>
        `${a.title} ${a.tag} ${a.summary} ${a.content} ${a.query}`.toLowerCase().includes(lower)
      );

      const fallbackContent =
        matched.length > 0
          ? matched
              .slice(0, 3)
              .map((m) => `【站内关联 · ${m.title}】\n${m.summary}\n\n${m.content.slice(0, 260)}…`)
              .join('\n\n')
          : `【关于「${q}」的本地检索摘要】\n当前处于离线或未连接远程生成接口状态，暂未拉取外部网页正文。\n\n你可以：\n1. 返回浏览器首页逛逛「空盒子Wiki」「深夜食谱」「胶片影评」「校园怪谈」等完整专题页面；\n2. 在「热搜帖」里查看或参与大家正在讨论的话题；\n3. 在桌面「设定 → 接口设置」连通 API 后，再次点击搜索获取实时生成的长篇网页内容。`;

      const fallbackItem: BrowserHistoryItem = {
        id: `bh_local_${Date.now()}`,
        title: `${q} - 站内检索结果`,
        domain: 'search.local',
        category: matched[0]?.category || '百科',
        visitedAt: Date.now(),
        durationLabel: '1 分钟阅读',
        summary:
          matched.length > 0
            ? `为你找到 ${matched.length} 条站内关联内容，已整理重点摘要如下。`
            : `已为你整理关于「${q}」的站内浏览指引。`,
        content: fallbackContent,
      };
      onAddHistoryItem(fallbackItem);
      setOpenTabIds((prev) => [fallbackItem.id, ...prev]);
      setActiveTabId(fallbackItem.id);
      setViewMode('reader');
      setSearchInput('');
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    visitQuery(searchInput);
  };

  const handleAddForumReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForumPost) return;
    const text = forumReplyInput.trim();
    if (!text) return;
    const nextComment: BrowserForumComment = {
      user: '我（匿名路过）',
      text,
      time: '刚刚',
    };
    setUserForumComments((prev) => ({
      ...prev,
      [activeForumPost.id]: [...(prev[activeForumPost.id] || []), nextComment],
    }));
    setForumReplyInput('');
  };

  const renderCategoryIcon = (category: string) => {
    if (category.includes('气象')) return <CloudRain className="w-4 h-4 text-zinc-700" />;
    if (category.includes('料理')) return <Utensils className="w-4 h-4 text-zinc-700" />;
    if (category.includes('技术')) return <Code2 className="w-4 h-4 text-zinc-900" />;
    if (category.includes('手工')) return <Sparkles className="w-4 h-4 text-zinc-700" />;
    if (category.includes('校园')) return <Compass className="w-4 h-4 text-zinc-800" />;
    if (category.includes('空盒子') || category.includes('攻略') || category.includes('乙游'))
      return <Gamepad2 className="w-4 h-4 text-zinc-900" />;
    if (category.includes('影评')) return <Film className="w-4 h-4 text-zinc-800" />;
    if (category.includes('情感')) return <Heart className="w-4 h-4 text-zinc-700" />;
    return <BookOpen className="w-4 h-4 text-zinc-600" />;
  };

  /* -------------------- 2-Column Mobile Tab Switcher View -------------------- */
  if (viewMode === 'tabs') {
    return (
      <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
        <div className="bg-white border-b border-zinc-200 shrink-0">
          <PhoneStatusBar timeText={timeText} tone="dark" />
          <div className="h-[50px] px-2 flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[44px] min-h-[44px] px-2 flex items-center gap-0.5 text-sm font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>桌面</span>
            </button>
            <h1 className="text-[15px] font-extrabold text-zinc-900 whitespace-nowrap">
              标签页 ({openTabs.length})
            </h1>
            <button
              type="button"
              onClick={() => setViewMode('history')}
              className="min-w-[44px] min-h-[44px] px-2.5 flex items-center gap-1 text-xs font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
            >
              <History className="w-4 h-4" />
              <span>足迹</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3.5 phone-scroll">
          {openTabs.length === 0 ? (
            <div className="bg-white rounded-3xl border border-zinc-200 p-8 text-center space-y-3 mt-4 shadow-xs">
              <Globe className="w-8 h-8 text-zinc-300 mx-auto" />
              <div className="text-sm font-bold text-zinc-900">暂无打开的标签页</div>
              <p className="text-xs text-zinc-400">
                点击下方新建标签页搜索或阅读精选专题，也可以从历史足迹重新打开
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveTabId(null);
                  setViewMode('reader');
                }}
                className="px-4 py-2 rounded-full bg-zinc-900 text-white text-xs font-extrabold whitespace-nowrap"
              >
                新建标签页
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {openTabs.map((tab) => {
                const isActive = tab.id === activeTabId;
                return (
                  <div
                    key={tab.id}
                    onClick={() => {
                      setActiveTabId(tab.id);
                      setActiveForumPost(null);
                      setViewMode('reader');
                    }}
                    className={`group rounded-2xl bg-white overflow-hidden cursor-pointer flex flex-col justify-between shadow-xs transition-all active:scale-[0.98] ${
                      isActive
                        ? 'ring-2 ring-zinc-900 border border-zinc-900'
                        : 'border border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    <div className="px-2.5 py-2 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {renderCategoryIcon(tab.category)}
                        <span className="text-[11px] font-semibold text-zinc-500 truncate font-mono">
                          {tab.domain}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`关闭标签 ${tab.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTab(tab.id);
                        }}
                        className="w-6 h-6 rounded-full hover:bg-zinc-200 text-zinc-400 flex items-center justify-center shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <h3 className="text-xs font-bold text-zinc-900 leading-snug line-clamp-2">
                          {tab.title}
                        </h3>
                        <p className="text-[11px] text-zinc-500 leading-relaxed line-clamp-3">
                          {tab.summary}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-zinc-100 text-[10px] text-zinc-400 tabular-nums truncate">
                        {formatClockOnly(tab.visitedAt)} · {tab.category}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="h-[56px] px-3 bg-white border-t border-zinc-200 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTabId(null);
              setActiveForumPost(null);
              setViewMode('reader');
            }}
            className="min-h-[44px] px-3 rounded-xl hover:bg-zinc-100 text-xs font-bold text-zinc-700 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>新建标签</span>
          </button>

          {openTabs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setOpenTabIds([]);
                setActiveTabId(null);
              }}
              className="min-h-[44px] px-3 rounded-xl hover:bg-zinc-100 text-xs font-bold text-zinc-700 whitespace-nowrap shrink-0"
            >
              全部关闭
            </button>
          )}

          <button
            type="button"
            onClick={() => setViewMode('reader')}
            className="min-h-[40px] px-4 rounded-full bg-zinc-900 text-white text-xs font-extrabold whitespace-nowrap shrink-0"
          >
            完成
          </button>
        </div>
      </div>
    );
  }

  /* -------------------- Timestamped History Drawer View -------------------- */
  if (viewMode === 'history') {
    return (
      <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
        <div className="bg-white border-b border-zinc-200 shrink-0">
          <PhoneStatusBar timeText={timeText} tone="dark" />
          <div className="h-[50px] px-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMode('tabs')}
              className="min-w-[44px] min-h-[44px] px-2 flex items-center gap-0.5 text-sm font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>标签页</span>
            </button>
            <h1 className="text-[15px] font-extrabold text-zinc-900 whitespace-nowrap">
              历史足迹 ({history.length})
            </h1>
            <button
              type="button"
              onClick={() => setViewMode('reader')}
              className="min-w-[44px] min-h-[44px] px-2.5 text-xs font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
            >
              返回浏览
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4 phone-scroll pb-6">
          {groupedHistory.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center text-xs text-zinc-400">
              还没有浏览记录
            </div>
          ) : (
            groupedHistory.map(([dayLabel, items]) => (
              <section key={dayLabel} className="space-y-1.5">
                <div className="px-1 text-xs font-bold text-zinc-400">
                  {dayLabel} · {items.length} 条记录
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl divide-y divide-zinc-100 overflow-hidden shadow-xs">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openItemAsTab(item.id)}
                      className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-zinc-50 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-center shrink-0">
                        {renderCategoryIcon(item.category)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold text-zinc-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums truncate">
                          {formatClockOnly(item.visitedAt)} · {item.domain} · {item.category}
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-zinc-300 shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    );
  }

  const isBookmarked = activeTab ? bookmarkIds.includes(activeTab.id) : false;

  const activePostExtraComments = activeForumPost
    ? userForumComments[activeForumPost.id] || []
    : [];
  const activePostAllComments = activeForumPost
    ? [...activeForumPost.comments, ...activePostExtraComments]
    : [];

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      {/* Crisp White Browser Chrome */}
      <div className="bg-white border-b border-zinc-200 shrink-0">
        <PhoneStatusBar timeText={timeText} tone="dark" />
        <div className="h-[50px] px-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={
              activeForumPost
                ? () => setActiveForumPost(null)
                : activeTab
                ? () => setActiveTabId(null)
                : onBack
            }
            className="min-w-[44px] min-h-[44px] px-2 flex items-center gap-0.5 text-sm font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>{activeForumPost || activeTab ? '首页' : '桌面'}</span>
          </button>

          <div className="min-w-0 flex items-center justify-center gap-1.5 text-xs text-zinc-500 font-mono truncate">
            {activeForumPost ? (
              <span className="font-sans font-bold text-zinc-900 truncate">
                {activeForumPost.board}
              </span>
            ) : activeTab ? (
              <>
                <Lock className="w-3 h-3 text-zinc-700 shrink-0" />
                <span className="truncate">{activeTab.domain}</span>
              </>
            ) : (
              <span className="font-sans font-extrabold text-zinc-900 tracking-tight">
                浏览器
              </span>
            )}
          </div>

          <div className="flex items-center shrink-0">
            {activeTab && !activeForumPost && (
              <button
                type="button"
                aria-label="收藏网页"
                onClick={() => toggleBookmark(activeTab.id)}
                className="w-9 h-9 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-xl"
              >
                {isBookmarked ? (
                  <BookmarkCheck className="w-4 h-4 text-zinc-950" />
                ) : (
                  <Bookmark className="w-4 h-4" />
                )}
              </button>
            )}
            <button
              type="button"
              aria-label="打开历史足迹"
              onClick={() => setViewMode('history')}
              className="w-9 h-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 rounded-xl shrink-0"
            >
              <History className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Reader / Forum Post / Rich Start Page */}
      <div className="flex-1 overflow-y-auto px-3 py-3 phone-scroll">
        {errorMsg && (
          <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-800">
            {errorMsg}
          </div>
        )}

        {activeForumPost ? (
          <div className="space-y-3 pb-4">
            <article className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-white font-bold">
                  {activeForumPost.board}
                </span>
                <span>{activeForumPost.time}</span>
              </div>
              <h2 className="text-[16px] font-extrabold text-zinc-900 leading-snug">
                {activeForumPost.title}
              </h2>
              <div className="text-[11px] font-semibold text-zinc-500">
                楼主：{activeForumPost.author}
              </div>
              <p className="text-[13.5px] text-zinc-700 leading-relaxed whitespace-pre-wrap">
                {activeForumPost.body}
              </p>
              <div className="pt-2 border-t border-zinc-100 flex items-center gap-4 text-xs text-zinc-500">
                <button
                  type="button"
                  onClick={() =>
                    setLikedPostIds((prev) => ({
                      ...prev,
                      [activeForumPost.id]: !prev[activeForumPost.id],
                    }))
                  }
                  className={`flex items-center gap-1 font-bold ${
                    likedPostIds[activeForumPost.id] ? 'text-zinc-950' : 'text-zinc-500'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      likedPostIds[activeForumPost.id] ? 'fill-zinc-950' : ''
                    }`}
                  />
                  <span>
                    {activeForumPost.likes + (likedPostIds[activeForumPost.id] ? 1 : 0)}
                  </span>
                </button>
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" />
                  {activeForumPost.replies + activePostExtraComments.length} 回复
                </span>
              </div>
            </article>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="text-xs font-extrabold text-zinc-800">
                全部评论 ({activePostAllComments.length})
              </div>
              <div className="divide-y divide-zinc-100">
                {activePostAllComments.map((c, i) => (
                  <div key={i} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-zinc-800">{c.user}</span>
                      <span className="text-zinc-400">{c.time}</span>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddForumReply} className="pt-2 border-t border-zinc-100 flex items-center gap-2">
                <input
                  type="text"
                  value={forumReplyInput}
                  onChange={(e) => setForumReplyInput(e.target.value)}
                  placeholder="发一条友善的跟帖评论…"
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
                />
                <button
                  type="submit"
                  disabled={!forumReplyInput.trim()}
                  className="h-9 px-3 rounded-xl bg-zinc-900 disabled:opacity-35 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>回复</span>
                </button>
              </form>
            </div>
          </div>
        ) : activeTab ? (
          <div className="space-y-4 pb-4">
            {/* Editorial Reader Controls (Paper Tone & Font Size) */}
            <div className="bg-white border border-zinc-200 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-1">
                {(['white', 'mist', 'ink'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReaderTheme(t)}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition-colors ${
                      readerTheme === t
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {t === 'white' ? '纸白' : t === 'mist' ? '雾灰' : '曜黑'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <Type className="w-3.5 h-3.5 text-zinc-400 mr-0.5" />
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setReaderFontSize(sz)}
                    className={`w-6 h-6 rounded-lg text-[10.5px] font-bold border transition-colors ${
                      readerFontSize === sz
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {sz === 'sm' ? '小' : sz === 'md' ? '中' : '大'}
                  </button>
                ))}
              </div>
            </div>

            <article
              className={`rounded-2xl p-5 space-y-4 shadow-xs border transition-colors ${
                readerTheme === 'ink'
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                  : readerTheme === 'mist'
                  ? 'bg-[#EAECEF] border-zinc-300 text-zinc-900'
                  : 'bg-white border-zinc-200 text-zinc-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex items-center gap-2 text-xs tabular-nums min-w-0 ${
                    readerTheme === 'ink' ? 'text-zinc-400' : 'text-zinc-500'
                  }`}
                >
                  {renderCategoryIcon(activeTab.category)}
                  <span className="font-semibold shrink-0">{activeTab.category}</span>
                  <span>·</span>
                  <span className="shrink-0">{formatClockOnly(activeTab.visitedAt)}</span>
                  <span>·</span>
                  <span className="truncate">{activeTab.durationLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleBookmark(activeTab.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 shrink-0 ${
                    readerTheme === 'ink'
                      ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-900'
                      : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  {isBookmarked ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>已收藏</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>收藏</span>
                    </>
                  )}
                </button>
              </div>

              <h2 className="text-lg font-extrabold leading-snug text-balance">
                {activeTab.title}
              </h2>

              <div
                className={`border rounded-xl p-3.5 text-xs leading-relaxed ${
                  readerTheme === 'ink'
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                }`}
              >
                {activeTab.summary}
              </div>

              <div className="space-y-3">
                {activeTab.content.split(/\n{2,}/).map((block, idx) => {
                  const trimmed = block.trim();
                  if (!trimmed) return null;
                  const lines = trimmed.split('\n');
                  const firstLine = lines[0] || '';
                  const isSection = /^【[^】]+】/.test(firstLine);
                  const bodyTextClass =
                    readerFontSize === 'sm'
                      ? 'text-[12.5px]'
                      : readerFontSize === 'lg'
                      ? 'text-[15px]'
                      : 'text-[13.5px]';
                  if (isSection && lines.length > 1) {
                    return (
                      <div key={idx} className="space-y-1.5">
                        <h3 className={`${bodyTextClass} font-extrabold`}>{firstLine}</h3>
                        <p
                          className={`${bodyTextClass} leading-relaxed whitespace-pre-wrap ${
                            readerTheme === 'ink' ? 'text-zinc-300' : 'text-zinc-700'
                          }`}
                        >
                          {lines.slice(1).join('\n')}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <p
                      key={idx}
                      className={`${bodyTextClass} leading-relaxed whitespace-pre-wrap ${
                        isSection
                          ? 'font-extrabold'
                          : readerTheme === 'ink'
                          ? 'text-zinc-200'
                          : 'text-zinc-800'
                      }`}
                    >
                      {trimmed}
                    </p>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-400">想看更多延伸细节？</span>
                <button
                  type="button"
                  disabled={loadingSearch}
                  onClick={() => visitQuery(`${activeTab.title} 深入解读`)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
                >
                  {loadingSearch ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>AI 延伸搜一搜</span>
                </button>
              </div>
            </article>

            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-zinc-700">顺手再看一页</span>
                <button
                  type="button"
                  onClick={() => setViewMode('tabs')}
                  className="text-zinc-500 hover:text-zinc-900 font-bold whitespace-nowrap"
                >
                  管理全部标签 ({openTabs.length})
                </button>
              </div>
              <div className="divide-y divide-zinc-100">
                {history
                  .filter((item) => item.id !== activeTab.id)
                  .slice(0, 3)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openItemAsTab(item.id)}
                      className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:opacity-80"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-zinc-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                          {item.domain} · {formatClockOnly(item.visitedAt)}
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                    </button>
                  ))}
              </div>
            </div>
          </div>
        ) : (
          /* Textured Monochrome Start Page: Explore | Forum | Bookmarks */
          <div className="space-y-3.5 pb-4">
            {/* Two Monochrome Function Rows */}
            <div className="bg-white border border-zinc-300 rounded-2xl p-3 space-y-2.5 shadow-2xs">
              <div className="grid grid-cols-4 gap-2">
                {QUICK_SITES.map((site) => {
                  const Icon = site.icon;
                  const article = QUICK_PORTAL_ARTICLES[site.key];
                  return (
                    <button
                      key={site.key}
                      type="button"
                      onClick={() => article && openBuiltinArticle(article)}
                      className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-zinc-100 active:scale-[0.97] transition-all"
                    >
                      <span
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shadow-2xs ${site.color}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-[10.5px] font-semibold text-zinc-800 truncate max-w-full">
                        {site.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-4 gap-1 bg-zinc-200 p-1 rounded-xl border border-zinc-300">
                {[
                  { id: 'explore' as const, label: '探索', tone: 'bg-zinc-950 text-white border-zinc-950' },
                  { id: 'forum' as const, label: '热搜帖', tone: 'bg-zinc-700 text-white border-zinc-700' },
                  { id: 'funbox' as const, label: '趣味箱', tone: 'bg-zinc-500 text-white border-zinc-500' },
                  {
                    id: 'bookmarks' as const,
                    label: `书签(${bookmarkedItems.length})`,
                    tone: 'bg-zinc-300 text-zinc-900 border-zinc-400',
                  },
                ].map((t) => {
                  const active = homeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHomeTab(t.id)}
                      className={`h-8 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-all ${
                        active ? `${t.tone} shadow-xs ring-1 ring-black/25` : `${t.tone} opacity-80 hover:opacity-100`
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {homeTab === 'explore' && (
              <>
                <div className="bg-white border border-zinc-200 rounded-3xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-zinc-900 shrink-0">
                      <Compass className="w-4 h-4 text-zinc-700" />
                      <h2 className="text-sm font-extrabold">精选专题杂志</h2>
                    </div>
                    <span className="text-[10.5px] text-zinc-400">点击即看正文</span>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 phone-scroll">
                    {EXPLORE_CATS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setExploreCat(c)}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                          exploreCat === c
                            ? 'bg-zinc-950 text-white border-zinc-950'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {filteredChannels.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => openBuiltinArticle(ch)}
                        className="p-3 rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200/80 text-left space-y-1.5 transition-colors active:scale-[0.98]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-[9.5px] font-bold text-zinc-500 truncate">
                            {ch.tag}
                          </span>
                          <span className="text-[9.5px] text-zinc-400 shrink-0">{ch.readTime}</span>
                        </div>
                        <div className="text-xs font-bold text-zinc-900 leading-snug line-clamp-2">
                          {ch.title}
                        </div>
                        <div className="text-[10.5px] text-zinc-400 line-clamp-2">{ch.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {history.length > 0 && (
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2 shadow-xs">
                    <div className="text-xs font-bold text-zinc-500">最近常看</div>
                    <div className="divide-y divide-zinc-100">
                      {history.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openItemAsTab(item.id)}
                          className="w-full py-2.5 flex items-center justify-between gap-2 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-zinc-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              {item.domain} · {formatClockOnly(item.visitedAt)}
                            </div>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {homeTab === 'forum' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 phone-scroll">
                  {FORUM_BOARDS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setForumBoard(b)}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                        forumBoard === b
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-white text-zinc-600 border-zinc-200'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>

                {filteredForumPosts.map((post) => {
                  const extraCount = (userForumComments[post.id] || []).length;
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => setActiveForumPost(post)}
                      className="w-full bg-white border border-zinc-200 rounded-2xl p-4 text-left space-y-2 shadow-xs hover:border-zinc-300 transition-colors"
                    >
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="flex items-center gap-1 font-bold text-zinc-700">
                          {post.hot && <Flame className="w-3 h-3 text-zinc-900" />}
                          {post.board}
                        </span>
                        <span className="text-zinc-400">{post.time}</span>
                      </div>
                      <div className="text-[13.5px] font-extrabold text-zinc-900 leading-snug">
                        {post.title}
                      </div>
                      <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                        {post.body}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1">
                        <span>@{post.author}</span>
                        <span className="flex items-center gap-3 tabular-nums">
                          <span className="flex items-center gap-0.5">
                            <Heart className="w-3 h-3" />{' '}
                            {post.likes + (likedPostIds[post.id] ? 1 : 0)}
                          </span>
                          <span className="flex items-center gap-0.5">
                            <MessageCircle className="w-3 h-3" /> {post.replies + extraCount}
                          </span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {homeTab === 'funbox' && (
              <div className="space-y-3">
                {/* 1. 色彩灵感胶囊 */}
                {(() => {
                  const cap = INSPIRATION_CAPSULES[capsuleIdx % INSPIRATION_CAPSULES.length];
                  return (
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-4 h-4 rounded-full border border-zinc-300 shrink-0"
                            style={{ backgroundColor: cap.color }}
                          />
                          <h3 className="text-[13px] font-extrabold text-zinc-900">
                            每日情绪胶囊 · {cap.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCapsuleIdx((i) => (i + 1) % INSPIRATION_CAPSULES.length)}
                          className="h-7 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Shuffle className="w-3 h-3" />
                          <span>摇一颗</span>
                        </button>
                      </div>
                      <p className="text-[13px] font-semibold text-zinc-800 leading-relaxed">
                        「{cap.quote}」
                      </p>
                      <div className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200/80 text-[11.5px] text-zinc-600">
                        今日小建议：{cap.action}
                      </div>
                    </div>
                  );
                })()}

                {/* 2. 今日签筒 & 解压木鱼 */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-zinc-900 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-zinc-700" />
                        今日签筒
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFortuneIdx(Math.floor(Math.random() * FORTUNE_SLIPS.length))
                        }
                        className="px-2 py-0.5 rounded-md bg-zinc-900 text-white text-[10.5px] font-bold"
                      >
                        {fortuneIdx === null ? '抽一签' : '重抽'}
                      </button>
                    </div>
                    {fortuneIdx !== null ? (
                      <div className="space-y-1">
                        <div className="text-sm font-black text-zinc-900">
                          {FORTUNE_SLIPS[fortuneIdx].rank}
                        </div>
                        <div className="text-[10.5px] text-zinc-500">
                          宜：{FORTUNE_SLIPS[fortuneIdx].yi}
                        </div>
                        <div className="text-[10.5px] text-zinc-500">
                          忌：{FORTUNE_SLIPS[fortuneIdx].ji}
                        </div>
                        <p className="text-[11px] text-zinc-700 leading-snug pt-0.5">
                          {FORTUNE_SLIPS[fortuneIdx].line}
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        点右上角抽一签，看看今天适合做什么～
                      </p>
                    )}
                  </div>

                  <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-zinc-900">解压木鱼</span>
                      <span className="text-[10.5px] font-bold text-zinc-400 tabular-nums">
                        {funTapCount} 次
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFunTapCount((c) => c + 1);
                        setFunTapPop(true);
                        window.setTimeout(() => setFunTapPop(false), 180);
                      }}
                      className={`w-full py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold transition-transform ${
                        funTapPop ? 'scale-95' : 'scale-100'
                      }`}
                    >
                      {funTapPop ? '咚！烦恼 -1' : '敲一下解压'}
                    </button>
                    <p className="text-[10.5px] text-zinc-400 text-center">
                      心里烦躁时随便点两下
                    </p>
                  </div>
                </div>

                {/* 3. 纠结抛硬币 & 二选一转盘 */}
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
                      <Dices className="w-4 h-4 text-zinc-700" />
                      <span>选择困难终结器</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCoinResult(
                          Math.random() < 0.5 ? '正面 · 就现在去做' : '反面 · 再缓一缓'
                        )
                      }
                      className="h-7 px-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Coins className="w-3 h-3" />
                      <span>抛硬币</span>
                    </button>
                  </div>
                  {coinResult && (
                    <div className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-bold text-center">
                      硬币结果：{coinResult}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={choiceOptionA}
                      onChange={(e) => setChoiceOptionA(e.target.value)}
                      placeholder="选项 A"
                      className="h-8 px-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                    <input
                      type="text"
                      value={choiceOptionB}
                      onChange={(e) => setChoiceOptionB(e.target.value)}
                      placeholder="选项 B"
                      className="h-8 px-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-zinc-700 truncate">
                      {choiceWinner ? `帮我选了：${choiceWinner}` : '输入两个纠结的事让网页帮你选'}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const a = choiceOptionA.trim() || '选项 A';
                        const b = choiceOptionB.trim() || '选项 B';
                        setChoiceWinner(Math.random() < 0.5 ? a : b);
                      }}
                      className="h-8 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11.5px] font-bold shrink-0"
                    >
                      帮我决定
                    </button>
                  </div>
                </div>

                {/* 4. 浏览器随手便签 */}
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
                      <StickyNote className="w-4 h-4 text-zinc-700" />
                      <span>浏览器随手便签</span>
                    </div>
                    <span className="text-[10.5px] text-zinc-400">{quickNotes.length} 条</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={quickNoteInput}
                      onChange={(e) => setQuickNoteInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && quickNoteInput.trim()) {
                          e.preventDefault();
                          setQuickNotes((prev) => [
                            {
                              id: `qn_${Date.now()}`,
                              text: quickNoteInput.trim(),
                              createdAt: Date.now(),
                            },
                            ...prev,
                          ]);
                          setQuickNoteInput('');
                        }
                      }}
                      placeholder="记一句想买的东西、备忘或小情绪…"
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                    />
                    <button
                      type="button"
                      disabled={!quickNoteInput.trim()}
                      onClick={() => {
                        const txt = quickNoteInput.trim();
                        if (!txt) return;
                        setQuickNotes((prev) => [
                          { id: `qn_${Date.now()}`, text: txt, createdAt: Date.now() },
                          ...prev,
                        ]);
                        setQuickNoteInput('');
                      }}
                      className="h-8 px-3 rounded-xl bg-zinc-900 disabled:opacity-35 text-white text-[11.5px] font-bold shrink-0"
                    >
                      记下
                    </button>
                  </div>
                  {quickNotes.length > 0 && (
                    <div className="divide-y divide-zinc-100">
                      {quickNotes.map((n) => (
                        <div key={n.id} className="py-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-zinc-700 break-words">{n.text}</span>
                          <button
                            type="button"
                            aria-label="删除便签"
                            onClick={() =>
                              setQuickNotes((prev) => prev.filter((item) => item.id !== n.id))
                            }
                            className="p-1 text-zinc-400 hover:text-rose-600 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {homeTab === 'bookmarks' && (
              <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-xs">
                <div className="flex items-center gap-2 text-zinc-900">
                  <BookmarkCheck className="w-5 h-5 text-zinc-900" />
                  <h2 className="text-base font-extrabold">我的网页书签</h2>
                </div>
                {bookmarkedItems.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-6 text-center">
                    暂无收藏的网页，打开任意文章点击右上角书签即可加入收藏。
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {bookmarkedItems.map((item) => (
                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openItemAsTab(item.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="text-xs font-bold text-zinc-900 truncate">{item.title}</div>
                          <div className="text-[10.5px] text-zinc-400 truncate">
                            {item.domain} · {item.category}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(item.id)}
                          className="p-1.5 text-zinc-400 hover:text-zinc-900 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom White Browser Toolbar */}
      <div className="bg-white border-t border-zinc-200 px-2.5 py-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="回到浏览器首页"
            onClick={() => {
              setActiveTabId(null);
              setActiveForumPost(null);
            }}
            className="w-10 h-10 rounded-xl hover:bg-zinc-100 text-zinc-600 flex items-center justify-center shrink-0"
          >
            <Home className="w-4 h-4" />
          </button>

          <form onSubmit={handleSearchSubmit} className="flex-1 min-w-0">
            <div className="h-10 flex items-center gap-2 bg-zinc-100 rounded-full px-3 border border-zinc-200 focus-within:border-zinc-400 focus-within:bg-white transition-colors">
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="搜索话题、攻略或输入任何问题…"
                className="flex-1 min-w-0 bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
              {loadingSearch ? (
                <Loader2 className="w-3.5 h-3.5 text-zinc-500 animate-spin shrink-0" />
              ) : (
                searchInput.trim() && (
                  <button
                    type="submit"
                    className="text-[11px] font-extrabold text-zinc-900 whitespace-nowrap shrink-0"
                  >
                    前往
                  </button>
                )
              )}
            </div>
          </form>

          <button
            type="button"
            aria-label="新建标签页"
            onClick={() => {
              setActiveTabId(null);
              setActiveForumPost(null);
            }}
            className="w-10 h-10 rounded-xl hover:bg-zinc-100 text-zinc-600 flex items-center justify-center shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label={`打开标签切换视图，当前 ${openTabs.length} 个标签`}
            onClick={() => setViewMode('tabs')}
            className="w-10 h-10 rounded-xl hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0"
          >
            <span className="w-[22px] h-[22px] rounded-[6px] border-[1.75px] border-zinc-600 text-[11px] font-extrabold tabular-nums flex items-center justify-center leading-none">
              {openTabs.length}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
