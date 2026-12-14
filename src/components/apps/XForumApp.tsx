import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Camera,
  CheckCircle2,
  Crown,
  Eye,
  Heart,
  ImagePlus,
  MessageCircle,
  Pencil,
  RefreshCw,
  Repeat2,
  Search,
  Send,
  Sparkles,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ExtraCardItem,
  XForumComment,
  XForumCreator,
  XForumMembership,
  XForumNotification,
  XForumPost,
  XForumUserProfile,
} from '../../types';
import { PhoneStatusBar } from '../PhoneStatusBar';
import { compressImageFile } from '../../utils/imageCompress';
import { PaymentTicketModal } from './ChatInteractiveModals';
import {
  ensureUniqueXForumMetrics,
  generateXForumDataForCycle,
  tryMatchRealForumPhoto,
  XFORUM_MEMBERSHIP_PLANS,
  XFORUM_REFRESH_MS,
  XForumPostWithHint,
} from '../../data/xForumData';

interface XForumAppProps {
  timeText: string;
  userName: string;
  userAvatar: string;
  userProfile?: XForumUserProfile;
  followedIds?: string[];
  notifications?: XForumNotification[];
  walletBalance: number;
  extraCards?: ExtraCardItem[];
  onAddExtraCard?: (name: string) => ExtraCardItem | void;
  posts: XForumPost[];
  membership: XForumMembership;
  refreshCycle: number;
  lastRefreshAt: number;
  onUpdatePosts: (next: XForumPost[]) => void;
  onUpdateUserProfile?: (next: XForumUserProfile) => void;
  onUpdateFollowedIds?: (next: string[]) => void;
  onUpdateNotifications?: (next: XForumNotification[]) => void;
  onSchedulePostReactions?: (post: XForumPost) => void;
  onPurchaseMembership: (
    plan: 'weekly' | 'monthly' | 'permanent',
    price: number,
    durationMs: number | null,
    label: string,
    cardLabel?: string
  ) => boolean;
  onRefreshCycle: (nextPosts: XForumPost[]) => void;
  onBack: () => void;
}

/**
 * Blue Hexagon Verified Badge (#1D9BF0) with crisp white checkmark inside.
 */
export const BlueHexagonBadge: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    className={`inline-block shrink-0 ${className}`}
    aria-label="会员徽章"
  >
    <polygon
      points="12,1.5 21.2,6.75 21.2,17.25 12,22.5 2.8,17.25 2.8,6.75"
      fill="#1D9BF0"
    />
    <path
      d="M8.3 12.4l2.5 2.5 5.1-5.5"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function formatMetric(n: number): string {
  if (n >= 10000) {
    return `${(n / 10000).toFixed(n >= 100000 ? 0 : 1)}万`;
  }
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1)}k`;
  }
  return String(n);
}

function formatRelativeTime(createdAt: number, now: number): string {
  const diffMin = Math.max(1, Math.floor((now - createdAt) / 60000));
  if (diffMin < 60) return `${diffMin}分钟前`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}小时前`;
  return `${Math.floor(diffHr / 24)}天前`;
}

function formatRemainingMembership(membership: XForumMembership, now: number): string {
  if (!membership.active) return '暂未开通会员';
  if (membership.plan === 'permanent' || membership.expiresAt === null) {
    return '永久会员 · 长期有效';
  }
  const rem = membership.expiresAt - now;
  if (rem <= 0) return '会员已到期';
  const days = Math.floor(rem / (24 * 60 * 60 * 1000));
  const hours = Math.floor((rem % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  const mins = Math.floor((rem % (60 * 60 * 1000)) / (60 * 1000));
  if (days > 0) return `${membership.plan === 'weekly' ? '周卡' : '月卡'}有效 · 剩 ${days}天${hours}小时`;
  return `${membership.plan === 'weekly' ? '周卡' : '月卡'}有效 · 剩 ${hours}小时${mins}分`;
}

function isShopOrTakeoutAsset(url?: string): boolean {
  if (!url) return false;
  return url.includes('/assets/shop') || url.includes('/assets/takeout');
}

function isInvalidForumPhoto(url?: string): boolean {
  if (!url) return false;
  return isShopOrTakeoutAsset(url) || url.startsWith('data:image/svg+xml');
}

const CANONICAL_TOPIC_ORDER = [
  '#摄影随拍',
  '#光影抓拍',
  '#深夜厨房',
  '#手感烘焙',
  '#猫猫日常',
  '#早起买花记',
  '#数码桌搭',
  '#外设心得',
  '#周末露营',
  '#手作陶艺',
  '#夜间散步',
  '#连载漫画幕后',
  '#原画设定',
  '#极简穿搭',
  '#读书笔记',
  '#独立音乐',
  '#独立开发日记',
];

export const XForumApp: React.FC<XForumAppProps> = ({
  timeText,
  userName,
  userAvatar,
  userProfile,
  followedIds: followedIdsProp,
  notifications: notificationsProp,
  walletBalance,
  extraCards = [],
  onAddExtraCard,
  posts,
  membership,
  refreshCycle,
  lastRefreshAt,
  onUpdatePosts,
  onUpdateUserProfile,
  onUpdateFollowedIds,
  onUpdateNotifications,
  onSchedulePostReactions,
  onPurchaseMembership,
  onRefreshCycle,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'for_you' | 'following'>('for_you');
  const [selectedTopic, setSelectedTopic] = useState<string>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [toast, setToast] = useState('');

  // Initially follows nobody ([])
  const [localFollowedIds, setLocalFollowedIds] = useState<string[]>(
    () => (Array.isArray(followedIdsProp) ? followedIdsProp : [])
  );
  const followedIds = Array.isArray(followedIdsProp) ? followedIdsProp : localFollowedIds;
  const [localNotifications, setLocalNotifications] = useState<XForumNotification[]>(
    () => (Array.isArray(notificationsProp) ? notificationsProp : [])
  );
  const notifications = Array.isArray(notificationsProp) ? notificationsProp : localNotifications;
  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedCreator, setSelectedCreator] = useState<XForumCreator | null>(null);
  const [showComposeModal, setShowComposeModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [composeText, setComposeText] = useState('');
  const [composeTag, setComposeTag] = useState('');
  const [composeImages, setComposeImages] = useState<string[]>([]);
  const [generatingComposePhoto, setGeneratingComposePhoto] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');

  // Top-right Membership purchase modal + linked Wallet POS payment sheet
  const [showMembershipModal, setShowMembershipModal] = useState(false);
  const [pendingPlanToPay, setPendingPlanToPay] = useState<
    (typeof XFORUM_MEMBERSHIP_PLANS)[number] | null
  >(null);

  // User editable profile modal
  const [showProfileModal, setShowProfileModal] = useState(false);
  const resolvedNickname = useMemo(() => {
    const profileNick = userProfile?.nickname?.trim() || '';
    const personaName = userName?.trim() || '';
    if (profileNick && (profileNick !== '小鱼日记' || Boolean(userProfile?.updatedAt))) {
      return profileNick;
    }
    if (personaName && personaName !== '用户') {
      return personaName;
    }
    return profileNick || personaName || '小鱼日记';
  }, [userProfile?.nickname, userProfile?.updatedAt, userName]);

  const resolvedProfile: XForumUserProfile = useMemo(
    () => ({
      nickname: resolvedNickname,
      handle: userProfile?.handle || '@daily_notes',
      avatar: userProfile?.avatar || userAvatar,
      coverImage: userProfile?.coverImage || '',
      bio: userProfile?.bio || '记录日常小事、喜欢的好天气与随手拍。',
      updatedAt: userProfile?.updatedAt,
    }),
    [resolvedNickname, userProfile, userAvatar]
  );
  const [draftNickname, setDraftNickname] = useState(resolvedProfile.nickname);
  const [draftHandle, setDraftHandle] = useState(resolvedProfile.handle);
  const [draftBio, setDraftBio] = useState(resolvedProfile.bio);
  const [draftAvatar, setDraftAvatar] = useState(resolvedProfile.avatar);
  const [draftCoverImage, setDraftCoverImage] = useState(resolvedProfile.coverImage || '');

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const profileAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const profileCoverInputRef = useRef<HTMLInputElement | null>(null);
  const generatedPhotoPostIdsRef = useRef<Set<string>>(new Set());

  const showNotice = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const tid = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(tid);
  }, [toast]);

  // Real-time clock ticker for membership expiration & 24-hour refresh
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      setNowTick(now);
      if (lastRefreshAt > 0 && now - lastRefreshAt >= XFORUM_REFRESH_MS) {
        const nextCycle = refreshCycle + 1;
        const fresh = generateXForumDataForCycle(nextCycle);
        generatedPhotoPostIdsRef.current.clear();
        onRefreshCycle(fresh.posts);
        showNotice('广场动态已更新');
      }
    };
    check();
    const tid = window.setInterval(check, 20000);
    return () => window.clearInterval(tid);
  }, [lastRefreshAt, refreshCycle, onRefreshCycle]);

  const cycleData = useMemo(() => generateXForumDataForCycle(refreshCycle), [refreshCycle]);

  // Keep built-in posts locked to their exact topic-matched real photographs, purge shop photos,
  // and guarantee >5 comments + strictly unique views/likes/shares/comment counts per post.
  const effectivePosts: XForumPostWithHint[] = useMemo(() => {
    const base = posts.length > 0 ? posts : cycleData.posts;
    const sanitized = base.map((p) => {
      const seedMatch = cycleData.posts.find((sp) => sp.id === p.id);
      if (seedMatch) {
        const seedImg = seedMatch.images?.[0];
        const curImg = p.images?.[0];
        const imagesOutOfSync =
          (p.images?.length || 0) !== (seedMatch.images?.length || 0) ||
          curImg !== seedImg;
        if (imagesOutOfSync || isShopOrTakeoutAsset(p.authorAvatar) || p.topicTag !== seedMatch.topicTag) {
          return {
            ...p,
            authorAvatar: isShopOrTakeoutAsset(p.authorAvatar) ? seedMatch.authorAvatar : p.authorAvatar,
            topicTag: seedMatch.topicTag,
            photoPromptHint: seedMatch.photoPromptHint,
            images: seedMatch.images,
          };
        }
        return p;
      }

      const hasInvalidPhoto =
        isShopOrTakeoutAsset(p.authorAvatar) ||
        (p.images || []).some((img) => isInvalidForumPhoto(img));
      if (!hasInvalidPhoto) return p;
      const matched = tryMatchRealForumPhoto(`${p.topicTag || ''} ${p.content}`);
      return {
        ...p,
        images: matched ? [matched] : undefined,
      };
    });
    return ensureUniqueXForumMetrics(sanitized, refreshCycle);
  }, [posts, cycleData.posts, refreshCycle]);

  const effectivePostsRef = useRef(effectivePosts);
  effectivePostsRef.current = effectivePosts;

  // Persist sanitized/unique-metric forum posts once whenever stored posts lack >5 comments,
  // contain colliding numbers, or carry stale shop photos.
  useEffect(() => {
    if (posts.length === 0) {
      if (effectivePosts.length > 0) {
        onUpdatePosts(effectivePosts);
      }
      return;
    }
    const seenV = new Set<number>();
    const seenL = new Set<number>();
    const seenS = new Set<number>();
    const seenC = new Set<number>();
    let needsPersist = false;
    for (let i = 0; i < posts.length; i += 1) {
      const p = posts[i];
      const ep = effectivePosts[i];
      if (!ep) {
        needsPersist = true;
        break;
      }
      if (
        p.views !== ep.views ||
        p.likes !== ep.likes ||
        p.shares !== ep.shares ||
        p.comments.length !== ep.comments.length ||
        p.images?.[0] !== ep.images?.[0] ||
        isShopOrTakeoutAsset(p.authorAvatar)
      ) {
        needsPersist = true;
        break;
      }
      if (p.creatorId !== 'user_self') {
        if (
          p.comments.length <= 5 ||
          seenV.has(p.views) ||
          seenL.has(p.likes) ||
          seenS.has(p.shares) ||
          seenC.has(p.comments.length)
        ) {
          needsPersist = true;
          break;
        }
        seenV.add(p.views);
        seenL.add(p.likes);
        seenS.add(p.shares);
        seenC.add(p.comments.length);
      }
    }
    if (needsPersist) {
      onUpdatePosts(effectivePosts);
    }
  }, [posts, effectivePosts, onUpdatePosts]);

  const availableTopics = useMemo(() => {
    const present = new Set<string>();
    for (const p of effectivePosts) {
      if (p.topicTag) present.add(p.topicTag);
    }
    const ordered = CANONICAL_TOPIC_ORDER.filter((t) => present.has(t));
    for (const t of present) {
      if (!ordered.includes(t)) ordered.push(t);
    }
    return ['全部', ...ordered];
  }, [effectivePosts]);

  // Real-time photo generation via /api/xforum-photo for posts needing unique live photography
  useEffect(() => {
    let cancelled = false;
    const targets = effectivePostsRef.current.filter((p) => {
      if (generatedPhotoPostIdsRef.current.has(p.id)) return false;
      const firstImg = p.images?.[0] || '';
      const isSvgFallback = firstImg.startsWith('data:image/svg+xml');
      return Boolean((p as XForumPostWithHint).photoPromptHint) && (!firstImg || isSvgFallback);
    });

    if (targets.length === 0) return;

    const run = async () => {
      for (const target of targets) {
        if (cancelled) break;
        generatedPhotoPostIdsRef.current.add(target.id);
        const hint =
          (target as XForumPostWithHint).photoPromptHint ||
          `${target.topicTag || ''} ${target.content.slice(0, 60)}`;
        try {
          const res = await fetch('/api/xforum-photo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              topicTag: target.topicTag || '',
              content: target.content || '',
              prompt: hint,
              seed: `${target.id}_${refreshCycle}_${Date.now().toString(36)}`,
            }),
          });
          if (!res.ok) continue;
          const data = (await res.json()) as { ok?: boolean; imageUrl?: string | null };
          if (!cancelled && data.ok && data.imageUrl) {
            onUpdatePosts(
              effectivePostsRef.current.map((p) =>
                p.id === target.id ? { ...p, images: [data.imageUrl!] } : p
              )
            );
          }
        } catch {
          // keep curated topic-matched real photo
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [refreshCycle, onUpdatePosts]);

  const isUserVerified = useMemo(() => {
    if (!membership.active) return false;
    if (membership.plan === 'permanent' || membership.expiresAt === null) return true;
    return nowTick < membership.expiresAt;
  }, [membership, nowTick]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectivePosts.filter((p) => {
      if (
        activeTab === 'following' &&
        !followedIds.includes(p.creatorId) &&
        p.creatorId !== 'user_self'
      ) {
        return false;
      }
      if (selectedTopic !== '全部' && p.topicTag !== selectedTopic) {
        return false;
      }
      if (!q) return true;
      return (
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.authorRole.toLowerCase().includes(q) ||
        (p.topicTag || '').toLowerCase().includes(q)
      );
    });
  }, [effectivePosts, activeTab, followedIds, selectedTopic, searchQuery]);

  const selectedPost = useMemo(
    () => effectivePosts.find((p) => p.id === selectedPostId) || null,
    [effectivePosts, selectedPostId]
  );

  const toggleLike = (postId: string) => {
    onUpdatePosts(
      effectivePosts.map((p) =>
        p.id === postId
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likes: p.likedByMe ? Math.max(0, p.likes - 1) : p.likes + 1,
            }
          : p
      )
    );
  };

  const toggleShare = (postId: string) => {
    onUpdatePosts(
      effectivePosts.map((p) =>
        p.id === postId
          ? {
              ...p,
              sharedByMe: !p.sharedByMe,
              shares: p.sharedByMe ? Math.max(0, p.shares - 1) : p.shares + 1,
            }
          : p
      )
    );
    showNotice('已转发到你的主页');
  };

  const toggleFollow = (creatorId: string, name: string) => {
    const exists = followedIds.includes(creatorId);
    const next = exists
      ? followedIds.filter((id) => id !== creatorId)
      : [...followedIds, creatorId];
    if (onUpdateFollowedIds) {
      onUpdateFollowedIds(next);
    } else {
      setLocalFollowedIds(next);
    }
    showNotice(exists ? `已取消关注 ${name}` : `已关注 ${name}`);
  };

  const handleOpenPost = (post: XForumPost) => {
    onUpdatePosts(
      effectivePosts.map((p) => (p.id === post.id ? { ...p, views: p.views + 1 } : p))
    );
    setSelectedPostId(post.id);
    setCommentDraft('');
  };

  const handleOpenCreator = (post: XForumPost) => {
    if (post.creatorId === 'user_self') {
      openProfileEditor();
      return;
    }
    const found = cycleData.creators.find((c) => c.id === post.creatorId);
    if (found) {
      setSelectedCreator(found);
      return;
    }
    setSelectedCreator({
      id: post.creatorId,
      name: post.authorName,
      handle: post.authorHandle,
      avatar: post.authorAvatar,
      role: post.authorRole,
      bio: post.authorBio,
      isVerified: post.authorVerified,
      followersCount: 4200,
    });
  };

  const openProfileEditor = () => {
    setDraftNickname(resolvedProfile.nickname);
    setDraftHandle(resolvedProfile.handle);
    setDraftBio(resolvedProfile.bio);
    setDraftAvatar(resolvedProfile.avatar);
    setDraftCoverImage(resolvedProfile.coverImage || '');
    setShowProfileModal(true);
  };

  const syncUserSelfInPosts = (nextProfile: XForumUserProfile) => {
    onUpdatePosts(
      effectivePostsRef.current.map((p) => {
        const updatedPost =
          p.creatorId === 'user_self'
            ? {
                ...p,
                authorName: nextProfile.nickname,
                authorHandle: nextProfile.handle,
                authorAvatar: nextProfile.avatar,
                authorBio: nextProfile.bio,
              }
            : p;
        return {
          ...updatedPost,
          comments: updatedPost.comments.map((cm) =>
            cm.authorHandle === resolvedProfile.handle || cm.authorHandle === '@me_local'
              ? {
                  ...cm,
                  authorName: nextProfile.nickname,
                  authorHandle: nextProfile.handle,
                  authorAvatar: nextProfile.avatar,
                }
              : cm
          ),
        };
      })
    );
  };

  const handleSaveProfile = () => {
    const cleanName = draftNickname.trim() || resolvedProfile.nickname || '小鱼日记';
    const rawHandle = draftHandle.trim() || '@daily_notes';
    const cleanHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const cleanBio = draftBio.trim() || '记录日常小事、喜欢的好天气与随手拍。';
    const nextProfile: XForumUserProfile = {
      nickname: cleanName,
      handle: cleanHandle,
      avatar: draftAvatar || resolvedProfile.avatar,
      coverImage: draftCoverImage,
      bio: cleanBio,
      updatedAt: Date.now(),
    };
    onUpdateUserProfile?.(nextProfile);
    syncUserSelfInPosts(nextProfile);
    setShowProfileModal(false);
    showNotice('个人资料已保存');
  };

  const applyImmediateProfileAvatar = (nextAvatar: string) => {
    setDraftAvatar(nextAvatar);
    const nextProfile: XForumUserProfile = {
      ...resolvedProfile,
      nickname: showProfileModal ? draftNickname.trim() || resolvedProfile.nickname : resolvedProfile.nickname,
      handle: showProfileModal
        ? (() => {
            const raw = draftHandle.trim() || resolvedProfile.handle;
            return raw.startsWith('@') ? raw : `@${raw}`;
          })()
        : resolvedProfile.handle,
      bio: showProfileModal ? draftBio.trim() || resolvedProfile.bio : resolvedProfile.bio,
      coverImage: showProfileModal ? draftCoverImage : resolvedProfile.coverImage,
      avatar: nextAvatar,
      updatedAt: Date.now(),
    };
    onUpdateUserProfile?.(nextProfile);
    syncUserSelfInPosts(nextProfile);
    showNotice('论坛头像已保存');
  };

  const handlePickProfileAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 0.86);
      if (compressed) {
        applyImmediateProfileAvatar(compressed);
        return;
      }
    } catch {
      // fallback
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyImmediateProfileAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyImmediateProfileCover = (nextCover: string, noticeText = '论坛背景图已保存') => {
    setDraftCoverImage(nextCover);
    const nextProfile: XForumUserProfile = {
      ...resolvedProfile,
      nickname: showProfileModal ? draftNickname.trim() || resolvedProfile.nickname : resolvedProfile.nickname,
      handle: showProfileModal
        ? (() => {
            const raw = draftHandle.trim() || resolvedProfile.handle;
            return raw.startsWith('@') ? raw : `@${raw}`;
          })()
        : resolvedProfile.handle,
      bio: showProfileModal ? draftBio.trim() || resolvedProfile.bio : resolvedProfile.bio,
      avatar: showProfileModal ? draftAvatar || resolvedProfile.avatar : resolvedProfile.avatar,
      coverImage: nextCover,
      updatedAt: Date.now(),
    };
    onUpdateUserProfile?.(nextProfile);
    showNotice(noticeText);
  };

  const handlePickProfileCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 960, 0.84);
      if (compressed) {
        applyImmediateProfileCover(compressed);
        return;
      }
    } catch {
      // fallback
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyImmediateProfileCover(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePickComposeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 0.82);
      if (compressed) {
        setComposeImages((prev) => [...prev.slice(0, 3), compressed]);
        return;
      }
    } catch {
      // fallback
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setComposeImages((prev) => [...prev.slice(0, 3), reader.result as string]);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateComposeLivePhoto = async () => {
    if (generatingComposePhoto) return;
    const cleanText = composeText.trim();
    const cleanTag = composeTag.trim();
    if (!cleanText && !cleanTag) {
      showNotice('请先输入帖子正文或话题标签，才能生成贴合内容的配图');
      return;
    }
    setGeneratingComposePhoto(true);
    const seedKey = `compose_${Date.now()}`;
    const promptHint = [cleanTag, cleanText].filter(Boolean).join(' ');
    try {
      const res = await fetch('/api/xforum-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicTag: cleanTag || '#日常碎片',
          content: cleanText || cleanTag,
          prompt: promptHint,
          seed: seedKey,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; imageUrl?: string | null };
        if (data.ok && data.imageUrl) {
          setComposeImages((prev) => [...prev.slice(0, 3), data.imageUrl!]);
          setGeneratingComposePhoto(false);
          return;
        }
      }
    } catch {
      // fallback to strict semantic real photo match below
    }
    const matchedRealPhoto = tryMatchRealForumPhoto(promptHint);
    if (matchedRealPhoto) {
      setComposeImages((prev) => [...prev.slice(0, 3), matchedRealPhoto]);
    } else {
      showNotice('未匹配到与当前话题一致的图库照片，可点击左侧相册上传');
    }
    setGeneratingComposePhoto(false);
  };

  const handleUpdateNotificationsList = (next: XForumNotification[]) => {
    if (onUpdateNotifications) {
      onUpdateNotifications(next);
    } else {
      setLocalNotifications(next);
    }
  };

  const handleOpenNotifications = () => {
    setShowNotificationsModal(true);
  };

  const handleMarkAllNotificationsRead = () => {
    handleUpdateNotificationsList(notifications.map((n) => ({ ...n, read: true })));
  };

  const handleClickNotificationItem = (item: XForumNotification) => {
    handleUpdateNotificationsList(
      notifications.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    setShowNotificationsModal(false);
    const target = effectivePosts.find((p) => p.id === item.postId);
    if (target) {
      setSelectedCreator(null);
      setSelectedPostId(target.id);
    } else {
      showNotice('该动态已刷新或移除');
    }
  };

  const handlePublishPost = () => {
    const clean = composeText.trim();
    if (!clean && composeImages.length === 0) return;
    const now = Date.now();
    const newPost: XForumPostWithHint = {
      id: `xf_user_${now}`,
      creatorId: 'user_self',
      authorName: resolvedProfile.nickname,
      authorHandle: resolvedProfile.handle,
      authorAvatar: resolvedProfile.avatar,
      authorRole: '日常分享',
      authorBio: resolvedProfile.bio,
      authorVerified: isUserVerified,
      content: clean || '分享一张随手拍',
      topicTag: composeTag.trim()
        ? composeTag.trim().startsWith('#')
          ? composeTag.trim()
          : `#${composeTag.trim()}`
        : '#日常碎片',
      images: composeImages.length > 0 ? composeImages : undefined,
      createdAt: now,
      views: 36,
      likes: 0,
      shares: 0,
      comments: [],
    };
    onUpdatePosts([newPost, ...effectivePosts]);
    onSchedulePostReactions?.(newPost);
    setComposeText('');
    setComposeTag('');
    setComposeImages([]);
    setShowComposeModal(false);
    setActiveTab('for_you');
    setSelectedTopic('全部');
    showNotice('已发布新动态，大家正在赶来看哦');
  };

  const handleAddComment = (postId: string) => {
    const clean = commentDraft.trim();
    if (!clean) return;
    const now = Date.now();
    const newComment: XForumComment = {
      id: `xf_cm_${now}`,
      authorName: resolvedProfile.nickname,
      authorHandle: resolvedProfile.handle,
      authorAvatar: resolvedProfile.avatar,
      isVerified: isUserVerified,
      text: clean,
      createdAt: now,
      likes: 1,
    };
    onUpdatePosts(
      effectivePosts.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [...p.comments, newComment],
            }
          : p
      )
    );
    setCommentDraft('');
    showNotice('已发表评论');
  };

  const handleManualRefreshFeed = () => {
    const nextCycle = refreshCycle + 1;
    const fresh = generateXForumDataForCycle(nextCycle);
    generatedPhotoPostIdsRef.current.clear();
    setSelectedTopic('全部');
    onRefreshCycle(fresh.posts);
    showNotice('已换一批新话题与配图');
  };

  const handleSelectPlanToPurchase = (plan: (typeof XFORUM_MEMBERSHIP_PLANS)[number]) => {
    if (walletBalance < plan.price) {
      showNotice(`钱包余额不足，需 ¥${plan.price.toFixed(1)}`);
      return;
    }
    setShowMembershipModal(false);
    setPendingPlanToPay(plan);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden relative">
      <PhoneStatusBar timeText={timeText} tone="dark" />

      {/* Editorial Community Header (no X logo) */}
      <div className="px-3.5 py-2.5 bg-white border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (selectedPost) {
                setSelectedPostId(null);
              } else if (selectedCreator) {
                setSelectedCreator(null);
              } else {
                onBack();
              }
            }}
            className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-700 shrink-0"
            aria-label="返回"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={openProfileEditor}
            className="relative shrink-0 rounded-full focus:outline-none active:scale-95 transition-transform"
            title="编辑我的论坛资料"
          >
            <img
              src={resolvedProfile.avatar}
              alt={resolvedProfile.nickname}
              className="w-8 h-8 rounded-full object-cover border border-zinc-200 bg-zinc-100"
            />
          </button>

          <div className="min-w-0">
            <span className="text-[15px] font-extrabold text-zinc-900 truncate block leading-tight">
              {selectedPost ? '帖子正文' : selectedCreator ? selectedCreator.name : resolvedProfile.nickname}
            </span>
            {!selectedPost && !selectedCreator && (
              <span className="text-[10px] text-zinc-400 block truncate">
                点击头像可修改头像与背景图
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!selectedPost && !selectedCreator && (
            <button
              type="button"
              onClick={handleManualRefreshFeed}
              title="刷新广场与配图"
              aria-label="刷新广场与配图"
              className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 flex items-center justify-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenNotifications}
            title="互动通知"
            aria-label="互动通知"
            className="relative w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center justify-center shrink-0"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadNotifCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-extrabold flex items-center justify-center leading-none border border-white tabular-nums">
                {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowMembershipModal(true)}
            className={`h-8 px-2.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 shrink-0 transition-colors ${
              isUserVerified
                ? 'bg-zinc-100 border-zinc-300 text-zinc-800'
                : 'bg-zinc-900 border-zinc-900 text-white hover:bg-zinc-800'
            }`}
          >
            {isUserVerified ? (
              <>
                <BlueHexagonBadge className="w-3.5 h-3.5" />
                <span>会员</span>
              </>
            ) : (
              <>
                <Crown className="w-3.5 h-3.5" />
                <span>会员</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-white border border-zinc-200 text-zinc-800 text-[11px] font-bold flex items-center gap-1.5 shadow-sm animate-bubble-pop shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      {/* Main Content */}
      {selectedPost ? (
        <div className="flex-1 flex flex-col overflow-hidden bg-white">
          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 phone-scroll">
            {/* Post Author */}
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => handleOpenCreator(selectedPost)}
                className="flex items-center gap-2.5 text-left min-w-0"
              >
                <img
                  src={selectedPost.authorAvatar}
                  alt={selectedPost.authorName}
                  className="w-11 h-11 rounded-full object-cover border border-zinc-200 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-[13.5px] font-extrabold text-zinc-900 truncate">
                      {selectedPost.authorName}
                    </span>
                    {(selectedPost.creatorId === 'user_self'
                      ? isUserVerified
                      : selectedPost.authorVerified) && <BlueHexagonBadge className="w-4 h-4" />}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    {selectedPost.authorHandle} · {selectedPost.authorRole}
                  </div>
                </div>
              </button>
              {selectedPost.creatorId !== 'user_self' && (
                <button
                  type="button"
                  onClick={() => toggleFollow(selectedPost.creatorId, selectedPost.authorName)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold border shrink-0 ${
                    followedIds.includes(selectedPost.creatorId)
                      ? 'bg-zinc-100 text-zinc-700 border-zinc-300'
                      : 'bg-zinc-900 text-white border-zinc-900'
                  }`}
                >
                  {followedIds.includes(selectedPost.creatorId) ? '已关注' : '关注'}
                </button>
              )}
            </div>

            {/* Post Body */}
            <div className="space-y-2.5">
              <p className="text-[13.5px] leading-relaxed text-zinc-900 whitespace-pre-wrap">
                {selectedPost.content}
              </p>
              {selectedPost.topicTag && (
                <div className="text-[11.5px] font-bold text-sky-600">
                  {selectedPost.topicTag}
                </div>
              )}
              {selectedPost.images && selectedPost.images.length > 0 && (
                <div className="grid grid-cols-1 gap-2">
                  {selectedPost.images.map((img, i) => (
                    <img
                      key={i}
                      src={img}
                      alt=""
                      className="w-full max-h-64 object-cover rounded-2xl border border-zinc-200"
                    />
                  ))}
                </div>
              )}
              <div className="text-[11px] text-zinc-400 pt-1">
                {formatRelativeTime(selectedPost.createdAt, nowTick)} · 浏览{' '}
                <span className="font-bold text-zinc-700 tabular-nums">
                  {formatMetric(selectedPost.views)}
                </span>
              </div>
            </div>

            {/* Engagement Row */}
            <div className="py-2.5 border-y border-zinc-200 grid grid-cols-4 gap-1 text-xs text-zinc-600">
              <div className="flex items-center justify-center gap-1 tabular-nums">
                <MessageCircle className="w-4 h-4 text-zinc-500" />
                <span>{selectedPost.comments.length}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleShare(selectedPost.id)}
                className={`flex items-center justify-center gap-1 tabular-nums ${
                  selectedPost.sharedByMe ? 'text-emerald-600 font-bold' : ''
                }`}
              >
                <Repeat2 className="w-4 h-4" />
                <span>{formatMetric(selectedPost.shares)}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleLike(selectedPost.id)}
                className={`flex items-center justify-center gap-1 tabular-nums ${
                  selectedPost.likedByMe ? 'text-rose-600 font-bold' : ''
                }`}
              >
                <Heart className={`w-4 h-4 ${selectedPost.likedByMe ? 'fill-rose-500' : ''}`} />
                <span>{formatMetric(selectedPost.likes)}</span>
              </button>
              <div className="flex items-center justify-center gap-1 tabular-nums">
                <Eye className="w-4 h-4 text-zinc-500" />
                <span>{formatMetric(selectedPost.views)}</span>
              </div>
            </div>

            {/* Comments List */}
            <div className="space-y-2.5 pt-1">
              <div className="text-xs font-extrabold text-zinc-700">
                全部评论 ({selectedPost.comments.length})
              </div>
              {selectedPost.comments.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-400">
                  暂无评论，快来抢沙发
                </div>
              ) : (
                selectedPost.comments.map((cm) => (
                  <div
                    key={cm.id}
                    className="p-2.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 flex items-start gap-2.5"
                  >
                    <img
                      src={cm.authorAvatar}
                      alt={cm.authorName}
                      className="w-8 h-8 rounded-full object-cover border border-zinc-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-xs font-extrabold text-zinc-900 truncate">
                            {cm.authorName}
                          </span>
                          {cm.isVerified && <BlueHexagonBadge className="w-3.5 h-3.5" />}
                          <span className="text-[10px] text-zinc-400 truncate">
                            {cm.authorHandle}
                          </span>
                        </div>
                        <span className="text-[10px] text-zinc-400 shrink-0">
                          {formatRelativeTime(cm.createdAt, nowTick)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-800 leading-relaxed">{cm.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Reply Input */}
          <div className="p-3 bg-white border-t border-zinc-200 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddComment(selectedPost.id);
              }}
              placeholder="写下你的评论…"
              className="flex-1 h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
            />
            <button
              type="button"
              disabled={!commentDraft.trim()}
              onClick={() => handleAddComment(selectedPost.id)}
              className="h-9 px-3.5 rounded-xl bg-zinc-900 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>回复</span>
            </button>
          </div>
        </div>
      ) : selectedCreator ? (
        <div className="flex-1 overflow-y-auto bg-white phone-scroll">
          {selectedCreator.id === 'user_self' && resolvedProfile.coverImage ? (
            <div className="h-28 border-b border-zinc-200 overflow-hidden bg-zinc-100">
              <img
                src={resolvedProfile.coverImage}
                alt="个人背景图"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="h-24 bg-gradient-to-r from-zinc-200 via-zinc-100 to-zinc-200 border-b border-zinc-200" />
          )}
          <div className="px-4 pb-4 -mt-9 space-y-2.5 border-b border-zinc-200">
            <div className="flex items-end justify-between">
              <img
                src={selectedCreator.avatar}
                alt={selectedCreator.name}
                className="w-16 h-16 rounded-full object-cover border-4 border-white shadow-sm bg-zinc-100"
              />
              {selectedCreator.id !== 'user_self' && (
                <button
                  type="button"
                  onClick={() => toggleFollow(selectedCreator.id, selectedCreator.name)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 ${
                    followedIds.includes(selectedCreator.id)
                      ? 'bg-zinc-100 text-zinc-700 border-zinc-300'
                      : 'bg-zinc-900 text-white border-zinc-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{followedIds.includes(selectedCreator.id) ? '已关注' : '关注'}</span>
                </button>
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[15px] font-extrabold text-zinc-900">
                  {selectedCreator.name}
                </span>
                {selectedCreator.isVerified && <BlueHexagonBadge className="w-4 h-4" />}
              </div>
              <div className="text-[11px] text-zinc-500">
                {selectedCreator.handle} · {selectedCreator.role}
              </div>
            </div>
            <p className="text-xs text-zinc-700 leading-relaxed">{selectedCreator.bio}</p>
            <div className="flex items-center gap-4 text-[11px] text-zinc-500">
              <span>
                <strong className="text-zinc-900 tabular-nums">
                  {formatMetric(selectedCreator.followersCount)}
                </strong>{' '}
                粉丝
              </span>
              <span>
                身份：
                <strong className="text-zinc-800">
                  {selectedCreator.isVerified ? '蓝标会员用户' : '普通用户'}
                </strong>
              </span>
            </div>
          </div>

          <div className="divide-y divide-zinc-200">
            {effectivePosts
              .filter((p) => p.creatorId === selectedCreator.id)
              .map((p) => (
                <div
                  key={p.id}
                  onClick={() => handleOpenPost(p)}
                  className="p-3.5 space-y-2 hover:bg-zinc-50 cursor-pointer"
                >
                  <p className="text-xs text-zinc-900 leading-relaxed">{p.content}</p>
                  {p.images && p.images[0] && (
                    <img
                      src={p.images[0]}
                      alt=""
                      className="w-full h-40 object-cover rounded-xl border border-zinc-200"
                    />
                  )}
                  <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1 tabular-nums">
                    <span>评论 {p.comments.length}</span>
                    <span>转发 {formatMetric(p.shares)}</span>
                    <span>喜欢 {formatMetric(p.likes)}</span>
                    <span>浏览 {formatMetric(p.views)}</span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <>
          {/* Clean Two-Tab Strip + Personal Profile Trigger */}
          <div className="px-3 bg-white border-b border-zinc-200 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-4">
              {[
                { id: 'for_you' as const, label: '广场精选' },
                {
                  id: 'following' as const,
                  label:
                    followedIds.length > 0 ? `正在关注 ${followedIds.length}` : '正在关注',
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`py-2.5 text-xs font-extrabold border-b-2 transition-colors ${
                    activeTab === t.id
                      ? 'text-zinc-900 border-zinc-900'
                      : 'text-zinc-400 border-transparent hover:text-zinc-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={openProfileEditor}
              className="h-7 px-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-bold flex items-center gap-1"
            >
              <Pencil className="w-3 h-3" />
              <span>我的资料</span>
            </button>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden bg-[#F7F8FA]">
            {/* Search & Redesigned Editorial Topic Underline Strip */}
            <div className="px-3 pt-2.5 pb-0 bg-white border-b border-zinc-200/90 space-y-1.5 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索帖子、作者或热门话题"
                  className="w-full h-8 pl-8 pr-8 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-4 overflow-x-auto phone-scroll -mx-0.5 px-0.5">
                {availableTopics.map((topic) => {
                  const active = selectedTopic === topic;
                  const displayLabel = topic === '全部' ? '全部' : topic.replace(/^#/, '');
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setSelectedTopic(topic)}
                      className={`relative py-2.5 text-[12px] whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'font-extrabold text-zinc-900'
                          : 'font-semibold text-zinc-400 hover:text-zinc-700'
                      }`}
                    >
                      <span>{displayLabel}</span>
                      {active && (
                        <span className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-zinc-900" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Card Feed Stream */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 phone-scroll pb-20">
              {filteredPosts.length === 0 ? (
                <div className="py-14 text-center text-xs text-zinc-400 space-y-2 bg-white rounded-2xl border border-zinc-200/80 mx-0.5">
                  <Sparkles className="w-6 h-6 mx-auto text-zinc-300" />
                  <div>
                    {activeTab === 'following' && followedIds.length === 0
                      ? '你还没有关注任何人，去广场看看喜欢的内容吧'
                      : '暂无匹配的帖子内容'}
                  </div>
                </div>
              ) : (
                filteredPosts.map((post) => {
                  const verified =
                    post.creatorId === 'user_self' ? isUserVerified : post.authorVerified;
                  const isFollowed = followedIds.includes(post.creatorId);
                  return (
                    <article
                      key={post.id}
                      className="rounded-2xl bg-white border border-zinc-200/90 p-3.5 shadow-2xs space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenCreator(post)}
                          className="flex items-center gap-2 min-w-0 text-left"
                        >
                          <img
                            src={post.authorAvatar}
                            alt={post.authorName}
                            className="w-9 h-9 rounded-full object-cover border border-zinc-200 bg-zinc-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-[13px] font-extrabold text-zinc-900 truncate">
                                {post.authorName}
                              </span>
                              {verified && <BlueHexagonBadge className="w-3.5 h-3.5" />}
                            </div>
                            <div className="text-[10.5px] text-zinc-400 truncate">
                              {post.authorRole} · {formatRelativeTime(post.createdAt, nowTick)}
                            </div>
                          </div>
                        </button>
                        {post.creatorId !== 'user_self' && (
                          <button
                            type="button"
                            onClick={() => toggleFollow(post.creatorId, post.authorName)}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border shrink-0 transition-colors ${
                              isFollowed
                                ? 'bg-zinc-100 text-zinc-600 border-zinc-200'
                                : 'bg-white text-zinc-800 border-zinc-300 hover:bg-zinc-50'
                            }`}
                          >
                            {isFollowed ? '已关注' : '+ 关注'}
                          </button>
                        )}
                      </div>

                      <div
                        onClick={() => handleOpenPost(post)}
                        className="space-y-2 cursor-pointer"
                      >
                        <p className="text-[12.5px] text-zinc-800 leading-relaxed whitespace-pre-wrap">
                          {post.content}
                        </p>
                        {post.topicTag && (
                          <div className="text-[11px] font-bold text-sky-600">
                            {post.topicTag}
                          </div>
                        )}
                        {post.images && post.images.length > 0 && (
                          <div className="rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
                            <img
                              src={post.images[0]}
                              alt=""
                              className="w-full max-h-52 object-cover"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-zinc-100 text-[11px] text-zinc-500 tabular-nums">
                        <button
                          type="button"
                          onClick={() => handleOpenPost(post)}
                          className="flex items-center gap-1 hover:text-zinc-900"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{post.comments.length}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleShare(post.id)}
                          className={`flex items-center gap-1 ${
                            post.sharedByMe ? 'text-emerald-600 font-bold' : 'hover:text-zinc-900'
                          }`}
                        >
                          <Repeat2 className="w-3.5 h-3.5" />
                          <span>{formatMetric(post.shares)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLike(post.id)}
                          className={`flex items-center gap-1 ${
                            post.likedByMe ? 'text-rose-600 font-bold' : 'hover:text-zinc-900'
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-rose-500' : ''}`}
                          />
                          <span>{formatMetric(post.likes)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenPost(post)}
                          className="flex items-center gap-1 hover:text-zinc-900"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{formatMetric(post.views)}</span>
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {/* Compose Floating Button */}
            <button
              type="button"
              onClick={() => setShowComposeModal(true)}
              className="absolute bottom-5 right-4 h-11 px-4 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold shadow-lg flex items-center gap-1.5 active:scale-95 transition-transform"
              aria-label="发帖"
            >
              <span className="text-base leading-none">+</span>
              <span>发帖</span>
            </button>
          </div>
        </>
      )}

      {/* Top-Right Membership Purchase Choice Modal (No parentheses anywhere on weekly/monthly plans!) */}
      {showMembershipModal && (
        <div
          onClick={() => setShowMembershipModal(false)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[84%] rounded-t-[26px] bg-white border-t border-zinc-200 p-4 space-y-3 shadow-2xl overflow-y-auto phone-scroll"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BlueHexagonBadge className="w-5 h-5" />
                <span className="text-sm font-extrabold text-zinc-900">社区会员中心</span>
              </div>
              <button
                type="button"
                onClick={() => setShowMembershipModal(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-zinc-900 truncate">
                  {resolvedProfile.nickname} · {formatRemainingMembership(membership, nowTick)}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  付款成功立即激活蓝色六角形会员徽章
                </div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-white border border-zinc-200 text-zinc-700 tabular-nums shrink-0">
                钱包 ¥{walletBalance.toFixed(1)}
              </span>
            </div>

            <div className="space-y-2.5">
              {XFORUM_MEMBERSHIP_PLANS.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-2xl bg-white border border-zinc-200 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[13.5px] font-extrabold text-zinc-900">
                        {plan.label}
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{plan.desc}</div>
                    </div>
                    <div className="text-base font-black text-zinc-900 tabular-nums shrink-0">
                      ¥{plan.price.toFixed(1)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectPlanToPurchase(plan)}
                    className="w-full h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold transition-colors"
                  >
                    {isUserVerified && membership.plan === plan.id
                      ? `前往钱包付款续费 ${plan.shortLabel}`
                      : `前往钱包付款开通 ${plan.shortLabel}`}
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowMembershipModal(false)}
              className="w-full h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-xs font-bold"
            >
              暂不开通
            </button>
          </div>
        </div>
      )}

      {/* Linked Wallet POS Checkout Modal for Membership Purchase */}
      {pendingPlanToPay && (
        <PaymentTicketModal
          mode="transfer"
          recipientName={`${resolvedProfile.nickname} · ${pendingPlanToPay.label}`}
          balance={walletBalance}
          allowFamilyCard={false}
          extraCards={extraCards}
          onAddExtraCard={onAddExtraCard}
          initialAmount={pendingPlanToPay.price}
          initialNote={`开通${pendingPlanToPay.label}`}
          skipAmountStep
          onClose={() => setPendingPlanToPay(null)}
          onConfirm={(_payload, _usedFamily, cardLabel) => {
            const plan = pendingPlanToPay;
            setPendingPlanToPay(null);
            const ok = onPurchaseMembership(
              plan.id,
              plan.price,
              plan.durationMs,
              plan.label,
              cardLabel
            );
            if (ok) {
              showNotice(`已付款开通${plan.shortLabel}，蓝标徽章已激活`);
            } else {
              showNotice('钱包扣款失败，请确认余额');
            }
          }}
        />
      )}

      {/* Editable User Profile Modal */}
      {showProfileModal && (
        <div
          onClick={() => setShowProfileModal(false)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-[26px] bg-white border-t border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-zinc-900">
                <User className="w-4 h-4" />
                <span>编辑我的资料</span>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cover Image Preview & Picker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-zinc-500">主页背景图</span>
                <div className="flex items-center gap-1.5">
                  {draftCoverImage && (
                    <button
                      type="button"
                      onClick={() => applyImmediateProfileCover('', '已移除背景图')}
                      className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[10.5px] font-bold text-zinc-600"
                    >
                      恢复默认
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => profileCoverInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[10.5px] font-bold text-zinc-800 flex items-center gap-1"
                  >
                    <ImagePlus className="w-3 h-3" />
                    <span>更换背景图</span>
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => profileCoverInputRef.current?.click()}
                className="relative w-full h-20 rounded-xl overflow-hidden border border-zinc-200 bg-gradient-to-r from-zinc-200 via-slate-100 to-zinc-200 block group"
              >
                {draftCoverImage ? (
                  <img
                    src={draftCoverImage}
                    alt="背景图预览"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] text-zinc-500 flex items-center justify-center w-full h-full">
                    点击上传个人主页背景图
                  </span>
                )}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => profileAvatarInputRef.current?.click()}
                className="relative w-14 h-14 rounded-full overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0 group"
              >
                <img
                  src={draftAvatar || resolvedProfile.avatar}
                  alt="头像"
                  className="w-full h-full object-cover"
                />
                <span className="absolute inset-0 bg-black/35 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="w-4 h-4" />
                </span>
              </button>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => profileAvatarInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800"
                >
                  更换头像
                </button>
                <p className="text-[10.5px] text-zinc-400">
                  已关注 {followedIds.length} 人
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                  昵称
                </label>
                <input
                  type="text"
                  value={draftNickname}
                  onChange={(e) => setDraftNickname(e.target.value)}
                  placeholder="输入你的论坛昵称"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                  账号标识
                </label>
                <input
                  type="text"
                  value={draftHandle}
                  onChange={(e) => setDraftHandle(e.target.value)}
                  placeholder="@daily_notes"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                  个人简介
                </label>
                <textarea
                  rows={2}
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  placeholder="写点关于自己的日常简介"
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 resize-none focus:outline-none focus:border-zinc-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="h-9 px-4 rounded-xl bg-zinc-100 text-zinc-700 text-xs font-bold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="h-9 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold"
              >
                保存资料
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compose Post Modal */}
      {showComposeModal && (
        <div
          onClick={() => setShowComposeModal(false)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-[26px] bg-white border-t border-zinc-200 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-zinc-900">
                <span>发布新动态</span>
                {isUserVerified && <BlueHexagonBadge className="w-4 h-4" />}
              </div>
              <button
                type="button"
                onClick={() => setShowComposeModal(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={4}
              value={composeText}
              onChange={(e) => setComposeText(e.target.value)}
              placeholder="分享照片或发起一个话题…"
              className="w-full p-3 rounded-2xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 resize-none focus:outline-none focus:border-zinc-400"
            />

            <input
              type="text"
              value={composeTag}
              onChange={(e) => setComposeTag(e.target.value)}
              placeholder="可选话题标签，例如 #摄影随拍"
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
            />

            {composeImages.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {composeImages.map((img, i) => (
                  <div key={i} className="relative w-16 h-16 shrink-0">
                    <img
                      src={img}
                      alt=""
                      className="w-full h-full object-cover rounded-xl border border-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={() => setComposeImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-zinc-900 text-white text-[10px] flex items-center justify-center"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="h-9 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1.5"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>相册选图</span>
                </button>
                <button
                  type="button"
                  disabled={generatingComposePhoto}
                  onClick={() => void handleGenerateComposeLivePhoto()}
                  className="h-9 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{generatingComposePhoto ? '生成中…' : '实时配图'}</span>
                </button>
              </div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handlePickComposeImage}
                className="hidden"
              />
              <button
                type="button"
                disabled={!composeText.trim() && composeImages.length === 0}
                onClick={handlePublishPost}
                className="h-9 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-extrabold"
              >
                发布
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Drawer / Sheet */}
      {showNotificationsModal && (
        <div
          onClick={() => setShowNotificationsModal(false)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[82%] rounded-t-[26px] bg-white border-t border-zinc-200 p-4 flex flex-col gap-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-zinc-900" />
                <span className="text-sm font-extrabold text-zinc-900">互动通知</span>
                {unreadNotifCount > 0 && (
                  <span className="text-[11px] font-bold text-rose-600 tabular-nums">
                    {unreadNotifCount} 条未读
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {notifications.length > 0 && unreadNotifCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllNotificationsRead}
                    className="h-7 px-2.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-bold"
                  >
                    全部已读
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNotificationsModal(false)}
                  className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 phone-scroll">
              {notifications.length === 0 ? (
                <div className="py-12 text-center space-y-2 text-zinc-400">
                  <Bell className="w-6 h-6 mx-auto text-zinc-300" />
                  <div className="text-xs">暂无点赞、转发或留言通知</div>
                  <div className="text-[11px] text-zinc-400">
                    发一条新动态试试看，社区里的大家很快就会来互动
                  </div>
                </div>
              ) : (
                notifications.map((n) => {
                  const actionLabel =
                    n.kind === 'like'
                      ? '赞了你的动态'
                      : n.kind === 'share'
                      ? '转发分享了你的动态'
                      : '留言评论了你';
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleClickNotificationItem(n)}
                      className={`w-full text-left p-3 rounded-2xl border flex items-start gap-2.5 transition-colors ${
                        n.read
                          ? 'bg-white border-zinc-200/80 hover:bg-zinc-50'
                          : 'bg-sky-50/55 border-sky-200/80 hover:bg-sky-50'
                      }`}
                    >
                      <img
                        src={n.actorAvatar}
                        alt={n.actorName}
                        className="w-9 h-9 rounded-full object-cover border border-zinc-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-xs font-extrabold text-zinc-900 truncate">
                              {n.actorName}
                            </span>
                            {n.actorVerified && <BlueHexagonBadge className="w-3.5 h-3.5" />}
                            <span className="text-[11px] text-zinc-500 shrink-0">
                              {actionLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] text-zinc-400">
                              {formatRelativeTime(n.createdAt, nowTick)}
                            </span>
                            {!n.read && <span className="w-2 h-2 rounded-full bg-rose-500" />}
                          </div>
                        </div>
                        {n.commentText && (
                          <p className="text-xs text-zinc-800 leading-snug line-clamp-2">
                            “{n.commentText}”
                          </p>
                        )}
                        <div className="text-[10.5px] text-zinc-400 truncate">
                          动态：{n.postSnippet}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
      <input
        ref={profileAvatarInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickProfileAvatar}
        className="hidden"
      />
      <input
        ref={profileCoverInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickProfileCover}
        className="hidden"
      />
    </div>
  );
};
