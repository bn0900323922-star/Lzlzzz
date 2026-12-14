import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  Heart,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CharacterCard,
  ChatMessage,
  CompanionOutfit,
  EngineConfig,
  MemoryItem,
  MomentsComment,
  MomentsPost,
  UserLocationSnapshot,
  UserPersona,
  WeatherSnapshot,
  WishItem,
} from '../../types';
import { compressImageFile } from '../../utils/imageCompress';
import {
  decideLoadReactionToUserMoment,
  generateMomentCommentReply,
  generateRealtimeMomentPost,
} from '../../utils/momentsGenerator';
import { AvatarImg } from '../AvatarImg';

interface MomentsPanelProps {
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  moments: MomentsPost[];
  coverImage?: string;
  loadCoverImage?: string;
  weatherSnapshot?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  outfit: CompanionOutfit;
  recentMessages: ChatMessage[];
  memories: MemoryItem[];
  wishes: WishItem[];
  engine: EngineConfig;
  sentCheckinPhotoKeys?: string[];
  usedMomentPhotoKeys?: string[];
  initialViewingTarget?: 'me' | 'character';
  onMarkMomentPhotoUsed?: (photoKey: string) => void;
  onUpdateMoments: (next: MomentsPost[]) => void;
  onUpdateCoverImage?: (nextCover: string) => void;
  onUpdateLoadCoverImage?: (nextCover: string) => void;
  onUpdateCharacterAvatar?: (nextAvatar: string) => void;
}

function formatMomentTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return '刚刚';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}分钟前`;
  const d = new Date(ts);
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (isToday) return `今天 ${hh}:${mm}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
}

export const MomentsPanel: React.FC<MomentsPanelProps> = ({
  activeCharacter,
  userPersona,
  moments,
  coverImage,
  loadCoverImage,
  weatherSnapshot,
  gpsLocation,
  outfit,
  recentMessages,
  memories,
  wishes,
  engine,
  sentCheckinPhotoKeys = [],
  usedMomentPhotoKeys = [],
  initialViewingTarget,
  onMarkMomentPhotoUsed,
  onUpdateMoments,
  onUpdateCoverImage,
  onUpdateLoadCoverImage,
  onUpdateCharacterAvatar,
}) => {
  const charDisplayName =
    activeCharacter.remark || activeCharacter.nickname || activeCharacter.name;
  const userDisplayName = userPersona.name || '用户';
  const charMoments = moments.filter((m) => m.characterId === activeCharacter.id);

  const [viewingTarget, setViewingTarget] = useState<'me' | 'character'>(
    initialViewingTarget || 'me'
  );
  const [showCoverAction, setShowCoverAction] = useState(false);
  const [genMode, setGenMode] = useState<'auto' | 'text' | 'photo'>('auto');
  const [topicFocus, setTopicFocus] = useState<'daily' | 'about_user'>('daily');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  useEffect(() => {
    if (initialViewingTarget) {
      setViewingTarget(initialViewingTarget);
      setShowCoverAction(false);
    }
  }, [initialViewingTarget]);

  const [showUserCompose, setShowUserCompose] = useState(false);
  const [userDraftText, setUserDraftText] = useState('');
  const [userDraftImage, setUserDraftImage] = useState('');
  const [userDraftTopic, setUserDraftTopic] = useState<'daily' | 'about_user'>('daily');
  const userPhotoInputRef = useRef<HTMLInputElement>(null);
  const coverFileInputRef = useRef<HTMLInputElement>(null);

  const [commentTargetId, setCommentTargetId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [replyingPostId, setReplyingPostId] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  void onUpdateCharacterAvatar;

  const handleGenerateCharMoment = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setGenError('');
    try {
      const post = await generateRealtimeMomentPost({
        character: activeCharacter,
        userPersona,
        weather: weatherSnapshot,
        gpsLocation,
        outfit,
        recentMessages,
        memories,
        wishes,
        recentMoments: charMoments,
        engine,
        mode: genMode,
        topicFocus,
        excludeCheckinKeys: sentCheckinPhotoKeys,
        usedMomentKeys: usedMomentPhotoKeys,
      });
      if (post.photoKey) {
        onMarkMomentPhotoUsed?.(post.photoKey);
      }
      onUpdateMoments([post, ...moments]);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : '生成朋友圈失败，请重试');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePublishUserMoment = async () => {
    const cleanText = userDraftText.trim();
    if (!cleanText && !userDraftImage) return;

    const newPost: MomentsPost = {
      id: `mom_u_${Date.now()}`,
      characterId: activeCharacter.id,
      authorType: 'user',
      authorName: userPersona.name || '用户',
      authorAvatar: userPersona.avatar,
      text: cleanText || '分享一张刚拍的照片。',
      imageUrl: userDraftImage || undefined,
      topicKind: userDraftTopic,
      location: gpsLocation?.district || gpsLocation?.city || undefined,
      likedByUser: false,
      likedByChar: false,
      comments: [],
      createdAt: Date.now(),
    };

    const withUserPost = [newPost, ...moments];
    onUpdateMoments(withUserPost);
    setShowUserCompose(false);
    setUserDraftText('');
    setUserDraftImage('');

    // Load decides whether to like and/or comment on user's moment
    setReplyingPostId(newPost.id);
    try {
      const reaction = await decideLoadReactionToUserMoment({
        character: activeCharacter,
        userPersona,
        post: newPost,
        engine,
      });
      const nextComments: MomentsComment[] =
        reaction.shouldComment && reaction.comment
          ? [
              {
                id: `mc_${Date.now()}`,
                authorType: 'character',
                authorName: charDisplayName,
                text: reaction.comment,
                createdAt: Date.now(),
              },
            ]
          : [];
      onUpdateMoments(
        withUserPost.map((p) =>
          p.id === newPost.id
            ? { ...p, likedByChar: reaction.like, comments: nextComments }
            : p
        )
      );
    } catch {
      // keep user's post gracefully without forcing like/comment
    } finally {
      setReplyingPostId(null);
    }
  };

  const handleToggleLike = (postId: string) => {
    onUpdateMoments(
      moments.map((p) => (p.id === postId ? { ...p, likedByUser: !p.likedByUser } : p))
    );
  };

  const handleDeletePost = (postId: string) => {
    onUpdateMoments(moments.filter((p) => p.id !== postId));
  };

  const handleSendComment = async (post: MomentsPost) => {
    const clean = commentInput.trim();
    if (!clean) return;
    setCommentInput('');
    setCommentTargetId(null);

    const userComment: MomentsComment = {
      id: `mc_u_${Date.now()}`,
      authorType: 'user',
      authorName: userPersona.name || '用户',
      text: clean,
      replyToName: post.authorType === 'character' ? charDisplayName : undefined,
      createdAt: Date.now(),
    };

    const updatedPost: MomentsPost = {
      ...post,
      comments: [...post.comments, userComment],
    };
    const nextList = moments.map((p) => (p.id === post.id ? updatedPost : p));
    onUpdateMoments(nextList);

    setReplyingPostId(post.id);
    try {
      const reply = await generateMomentCommentReply({
        character: activeCharacter,
        userPersona,
        post: updatedPost,
        engine,
      });
      const charReply: MomentsComment = {
        id: `mc_c_${Date.now()}`,
        authorType: 'character',
        authorName: charDisplayName,
        text: reply,
        replyToName: userPersona.name || '用户',
        createdAt: Date.now(),
      };
      onUpdateMoments(
        nextList.map((p) =>
          p.id === post.id ? { ...p, comments: [...p.comments, charReply] } : p
        )
      );
    } catch {
      // keep user's comment gracefully
    } finally {
      setReplyingPostId(null);
    }
  };

  const resolvedUserCover =
    coverImage && !coverImage.includes('emptybox')
      ? coverImage
      : '/src/assets/images/painterly_living_room_1796838321842.jpg';

  const resolvedLoadCover =
    loadCoverImage &&
    !loadCoverImage.includes('emptybox') &&
    !loadCoverImage.includes('painterly_night_study')
      ? loadCoverImage
      : '/assets/aistudio/IMG_7888_8fcc13cf.jpeg';

  const isViewingCharacter = viewingTarget === 'character';
  const activeCover = isViewingCharacter ? resolvedLoadCover : resolvedUserCover;
  const activeBannerName = isViewingCharacter ? charDisplayName : userDisplayName;
  const activeBannerBio = isViewingCharacter
    ? activeCharacter.statusText || '只把动态发给你看。'
    : userPersona.description || '记录此刻日常。';
  const activeBannerAvatar = isViewingCharacter ? activeCharacter.avatar : userPersona.avatar;
  const activeUpdateCover = isViewingCharacter
    ? onUpdateLoadCoverImage || onUpdateCoverImage
    : onUpdateCoverImage;

  const displayedMoments = isViewingCharacter
    ? charMoments.filter((post) => post.authorType === 'character')
    : charMoments;

  return (
    <div className="flex-1 flex flex-col bg-[#F4F5F7] text-zinc-900 overflow-hidden relative">
      <div className="flex-1 overflow-y-auto phone-scroll pb-6">
        {/* Moments Cover Banner (Tap cover to reveal change button; Name & Bio below avatar) */}
        <div
          onClick={() => setShowCoverAction((v) => !v)}
          className={`relative h-48 select-none cursor-pointer ${
            isViewingCharacter ? 'bg-gradient-to-b from-white to-[#F4F5F7]' : 'bg-white'
          }`}
        >
          <img
            src={activeCover}
            alt="朋友圈封面"
            className={`w-full h-full object-cover ${isViewingCharacter ? 'opacity-95' : 'opacity-90'}`}
          />
          <div
            className={`absolute inset-0 pointer-events-none ${
              isViewingCharacter
                ? 'bg-gradient-to-t from-[#F4F5F7]/85 via-white/10 to-white/40'
                : 'bg-gradient-to-t from-black/40 via-transparent to-black/15'
            }`}
          />

          <input
            ref={coverFileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              setShowCoverAction(false);
              if (!file || !activeUpdateCover) return;
              const dataUrl = await compressImageFile(file, 840, 0.85);
              if (dataUrl) activeUpdateCover(dataUrl);
            }}
          />

          {/* Top-left: 返回 when inside Load's Moments */}
          {isViewingCharacter && (
            <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewingTarget('me');
                  setShowCoverAction(false);
                }}
                className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white border border-zinc-200 text-zinc-800 text-[10.5px] font-semibold shadow-xs inline-flex items-center gap-0.5"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>返回我的朋友圈</span>
              </button>
            </div>
          )}

          {/* Top-right: 发朋友圈 on user's Moments */}
          {!isViewingCharacter && (
            <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowUserCompose(true);
                }}
                className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white border border-zinc-200 text-zinc-800 text-[10.5px] font-semibold shadow-xs inline-flex items-center gap-1"
              >
                <Camera className="w-3 h-3" />
                <span>发朋友圈</span>
              </button>
            </div>
          )}

          {/* Cover action revealed in bottom-right only after tapping the cover image */}
          {showCoverAction && activeUpdateCover && (
            <div className="absolute right-3 bottom-3 z-20">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  coverFileInputRef.current?.click();
                }}
                className="px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-white border border-zinc-200 text-zinc-900 text-[11px] font-bold shadow-md"
              >
                更换背景图
              </button>
            </div>
          )}
        </div>

        {/* Profile Identity directly BELOW Avatar */}
        <div className="relative z-10 -mt-9 px-4 flex flex-col items-center text-center">
          <div
            className={`rounded-2xl p-0.5 bg-white border ${
              isViewingCharacter ? 'border-zinc-200/80 shadow-sm' : 'border-zinc-200 shadow-lg'
            }`}
          >
            <AvatarImg
              src={activeBannerAvatar}
              name={activeBannerName}
              sizeClass="w-16 h-16"
              roundedClass="rounded-[14px]"
            />
          </div>
          <div className="mt-2 text-[15px] font-bold text-zinc-900">
            {activeBannerName}
          </div>
          <div className="mt-0.5 text-[11.5px] text-zinc-500 max-w-[260px] truncate">
            {activeBannerBio}
          </div>
        </div>

        {/* Control Bar: Let Load Post Moments + User Post (hidden on Load's profile page) */}
        {!isViewingCharacter && (
          <div className="mt-4 mx-3.5 rounded-2xl bg-white border border-zinc-200 p-3.5 shadow-md space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                <button
                  type="button"
                  onClick={() => {
                    setViewingTarget('character');
                    setShowCoverAction(false);
                  }}
                  title={`点击头像查看 ${charDisplayName} 的朋友圈`}
                  className="rounded-lg overflow-hidden border border-zinc-200 hover:opacity-85 transition-opacity shrink-0"
                >
                  <AvatarImg
                    src={activeCharacter.avatar}
                    name={charDisplayName}
                    sizeClass="w-6 h-6"
                    roundedClass="rounded-lg"
                  />
                </button>
                <Sparkles className="w-3.5 h-3.5 text-zinc-600" />
                <span>{charDisplayName} 发朋友圈</span>
              </div>
              <button
                type="button"
                onClick={() => setShowUserCompose(true)}
                className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-[11px] font-semibold flex items-center gap-1"
              >
                <Camera className="w-3 h-3" />
                <span>我也发一条</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'auto', label: '图文随机' },
                  { id: 'photo', label: '实时配图' },
                  { id: 'text', label: '仅纯文字' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGenMode(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    genMode === m.id
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:text-zinc-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              <span className="text-zinc-300 text-xs">|</span>
              {(
                [
                  { id: 'about_user', label: '关于我' },
                  { id: 'daily', label: '发日常' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTopicFocus(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    topicFocus === t.id
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:text-zinc-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerateCharMoment()}
              className="w-full h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 disabled:opacity-50 text-black text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>生成中</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>让 {charDisplayName} 立刻发一条新朋友圈</span>
                </>
              )}
            </button>

            {genError && (
              <div className="text-[11px] text-zinc-700 bg-zinc-100 border border-zinc-300 rounded-xl px-2.5 py-1.5">
                {genError}
              </div>
            )}
          </div>
        )}

        {/* Moments Feed List */}
        <div className="mt-4 px-3.5 space-y-3">
          {displayedMoments.length === 0 ? (
            <div className="rounded-2xl bg-white border border-zinc-200 p-6 text-center space-y-2">
              <p className="text-xs font-medium text-zinc-500">
                {isViewingCharacter
                  ? `${charDisplayName} 还没有发表过朋友圈。`
                  : `朋友圈里还空空的，可以点上方按钮让 ${charDisplayName} 实时发动态，或点右上角自己发一条。`}
              </p>
            </div>
          ) : (
            displayedMoments.map((post) => {
              const isCharPost = post.authorType === 'character';
              const likeNames: string[] = [];
              if (post.likedByChar) likeNames.push(charDisplayName);
              if (post.likedByUser) likeNames.push(userPersona.name || '用户');

              return (
                <div
                  key={post.id}
                  className={`rounded-2xl bg-white border p-3.5 space-y-2.5 ${
                    isViewingCharacter ? 'border-zinc-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)]' : 'border-zinc-200 shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isCharPost ? (
                      <button
                        type="button"
                        onClick={() => setViewingTarget('character')}
                        title={`查看 ${charDisplayName} 的朋友圈`}
                        className="shrink-0 rounded-xl hover:opacity-85 transition-opacity"
                      >
                        <AvatarImg
                          src={activeCharacter.avatar}
                          name={charDisplayName}
                          sizeClass="w-10 h-10"
                          roundedClass="rounded-xl"
                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setViewingTarget('me')}
                        title="回到我的朋友圈"
                        className="shrink-0 rounded-xl hover:opacity-85 transition-opacity"
                      >
                        <AvatarImg
                          src={userPersona.avatar}
                          name={post.authorName}
                          sizeClass="w-10 h-10"
                          roundedClass="rounded-xl"
                        />
                      </button>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[13.5px] font-bold text-zinc-900 truncate">
                            {isCharPost ? charDisplayName : userPersona.name || post.authorName}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label="删除动态"
                          onClick={() => handleDeletePost(post.id)}
                          className={`p-1 rounded-lg shrink-0 ${
                            isViewingCharacter
                              ? 'text-zinc-400 hover:text-zinc-700'
                              : 'text-zinc-600 hover:text-rose-400'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-[13px] text-zinc-800 leading-[1.58] whitespace-pre-wrap break-words select-text text-center">
                        {post.text}
                      </p>

                      {post.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewImageUrl(post.imageUrl!)}
                          className="block w-full max-w-[240px] mx-auto rounded-xl overflow-hidden border border-zinc-200 shadow-sm text-left"
                        >
                          <img
                            src={post.imageUrl}
                            alt="朋友圈配图"
                            className="w-full max-h-[260px] object-cover"
                          />
                        </button>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-2 text-[11px] text-zinc-500 min-w-0">
                          <span className="shrink-0">{formatMomentTime(post.createdAt)}</span>
                          {post.authorType !== 'character' && post.location && (
                            <span className="inline-flex items-center gap-0.5 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{post.location}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(post.id)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors border ${
                              post.likedByUser
                                ? isViewingCharacter
                                  ? 'bg-[#F4F5F7] text-zinc-800 border-zinc-300'
                                  : 'bg-rose-50 text-rose-600 border-rose-200'
                                : isViewingCharacter
                                ? 'bg-white text-zinc-500 border-zinc-200 hover:bg-[#F4F5F7] hover:text-zinc-800'
                                : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200 hover:text-zinc-900'
                            }`}
                          >
                            <Heart
                              className={`w-3 h-3 ${
                                post.likedByUser
                                  ? isViewingCharacter
                                    ? 'fill-zinc-600 text-zinc-600'
                                    : 'fill-rose-400 text-rose-400'
                                  : ''
                              }`}
                            />
                            <span>{post.likedByUser ? '已赞' : '赞'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCommentTargetId(commentTargetId === post.id ? null : post.id);
                              setCommentInput('');
                            }}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                              isViewingCharacter
                                ? 'bg-white hover:bg-[#F4F5F7] border-zinc-200 text-zinc-500 hover:text-zinc-800'
                                : 'bg-zinc-100 hover:bg-zinc-200 border-zinc-200 text-zinc-500 hover:text-zinc-900'
                            }`}
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>评论</span>
                          </button>
                        </div>
                      </div>

                      {(likeNames.length > 0 || post.comments.length > 0 || replyingPostId === post.id) && (
                        <div className="mt-1.5 rounded-xl bg-[#F4F5F7] border border-zinc-200/80 px-2.5 py-2 space-y-1.5 text-[11.5px]">
                          {likeNames.length > 0 && (
                            <div className="flex items-center gap-1.5 text-zinc-700 font-semibold">
                              <Heart
                                className={`w-3 h-3 shrink-0 ${
                                  isViewingCharacter
                                    ? 'text-zinc-600 fill-zinc-500'
                                    : 'text-rose-600 fill-rose-400'
                                }`}
                              />
                              <span className="truncate">{likeNames.join('、')}</span>
                            </div>
                          )}
                          {likeNames.length > 0 && post.comments.length > 0 && (
                            <div className="border-t border-zinc-200" />
                          )}
                          {post.comments.map((c) => (
                            <div key={c.id} className="leading-snug break-words text-zinc-700">
                              <span className="font-bold text-zinc-900">{c.authorName}</span>
                              {c.replyToName ? (
                                <>
                                  <span className="text-zinc-500"> 回复 </span>
                                  <span className="font-bold text-zinc-900">
                                    {c.replyToName}
                                  </span>
                                </>
                              ) : null}
                              <span className="text-zinc-500">：</span>
                              <span>{c.text}</span>
                            </div>
                          ))}
                          {replyingPostId === post.id && (
                            <div className="text-[11px] text-zinc-500 flex items-center gap-1">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>{charDisplayName} 正在回复…</span>
                            </div>
                          )}
                        </div>
                      )}

                      {commentTargetId === post.id && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            autoFocus
                            value={commentInput}
                            onChange={(e) => setCommentInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSendComment(post);
                              }
                            }}
                            placeholder={`评论 ${isCharPost ? charDisplayName : '这条动态'}…`}
                            className="flex-1 h-8 px-2.5 rounded-lg bg-zinc-100 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400"
                          />
                          <button
                            type="button"
                            disabled={!commentInput.trim()}
                            onClick={() => void handleSendComment(post)}
                            className="h-8 px-2.5 rounded-lg bg-zinc-100 disabled:opacity-40 text-black text-xs font-bold flex items-center justify-center shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* User Compose Moment Modal */}
      {showUserCompose && (
        <div
          onClick={() => setShowUserCompose(false)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[325px] rounded-[26px] bg-white border border-zinc-200 p-4 shadow-2xl space-y-3 animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-zinc-900">发一条我的朋友圈</div>
              <button
                type="button"
                onClick={() => setShowUserCompose(false)}
                className="p-1 text-zinc-500 hover:text-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={userDraftText}
              onChange={(e) => setUserDraftText(e.target.value)}
              placeholder="这一刻的想法…"
              className="w-full px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-500 resize-none focus:outline-none focus:border-zinc-400"
            />

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={userPhotoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const dataUrl = await compressImageFile(file, 720, 0.85);
                  if (dataUrl) setUserDraftImage(dataUrl);
                }}
              />
              <button
                type="button"
                onClick={() => userPhotoInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{userDraftImage ? '更换图片' : '配一张图'}</span>
              </button>
              <button
                type="button"
                onClick={() => setUserDraftTopic('daily')}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                  userDraftTopic === 'daily'
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
                }`}
              >
                日常记录
              </button>
              <button
                type="button"
                onClick={() => setUserDraftTopic('about_user')}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                  userDraftTopic === 'about_user'
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
                }`}
              >
                与{charDisplayName}有关
              </button>
            </div>

            {userDraftImage && (
              <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-zinc-200">
                <img src={userDraftImage} alt="预览" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setUserDraftImage('')}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/45 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={!userDraftText.trim() && !userDraftImage}
              onClick={() => void handlePublishUserMoment()}
              className="w-full h-10 rounded-xl bg-zinc-100 hover:bg-white disabled:opacity-40 text-black text-xs font-bold"
            >
              发表（{charDisplayName} 会第一时间看到）
            </button>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {previewImageUrl && (
        <div
          onClick={() => setPreviewImageUrl(null)}
          className="absolute inset-0 z-50 bg-black/92 flex items-center justify-center p-4"
        >
          <img
            src={previewImageUrl}
            alt="朋友圈大图"
            className="max-w-full max-h-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
