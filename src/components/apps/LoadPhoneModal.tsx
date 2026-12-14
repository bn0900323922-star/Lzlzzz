import React, { useMemo, useState } from 'react';
import {
  X,
  MessageCircle,
  Image as ImageIcon,
  Globe,
  ShieldCheck,
  Pin,
  Search,
  CloudRain,
  Sun,
} from 'lucide-react';
import { ChatMessage, WeatherSnapshot } from '../../types';
import { LOAD_CHECKIN_PHOTOS } from '../../data/loadCheckinPhotos';
import { getLocalTimeContext } from '../../utils/environment';
import { AvatarImg } from '../AvatarImg';

interface LoadPhoneModalProps {
  characterName: string;
  characterAvatar: string;
  userPersonaName: string;
  weatherSnapshot?: WeatherSnapshot;
  recentMessages: ChatMessage[];
  loadAlbumPhotos?: Array<{
    id: string;
    url: string;
    caption?: string;
    createdAt: number;
  }>;
  onClose: () => void;
  onTalkAboutItem: (promptText: string) => void;
}

export const LoadPhoneModal: React.FC<LoadPhoneModalProps> = ({
  characterName,
  characterAvatar,
  userPersonaName,
  weatherSnapshot,
  recentMessages,
  loadAlbumPhotos = [],
  onClose,
  onTalkAboutItem,
}) => {
  const [tab, setTab] = useState<'chat' | 'album' | 'browser' | 'notes'>('chat');
  const clock = getLocalTimeContext();

  const lastUserMsg = useMemo(
    () => [...recentMessages].reverse().find((m) => m.sender === 'user'),
    [recentMessages]
  );

  const silenceMinutes = lastUserMsg
    ? Math.max(1, Math.floor((Date.now() - lastUserMsg.timestamp) / 60000))
    : 35;

  const weatherText = weatherSnapshot
    ? `${weatherSnapshot.conditionText} ${weatherSnapshot.tempC}°C`
    : '室内微凉 21°C';

  const unsentDraft = weatherSnapshot?.isCold
    ? `降温了，刚想在你的商城里挑点小东西寄过去，又怕显得太刻意。`
    : clock.hour >= 23 || clock.hour < 5
    ? `已经 ${clock.timeText} 了还拿着手机吗？本来想锁掉你的浏览器，算了，先把手机给你看一眼哄你高兴。`
    : `隔了 ${silenceMinutes} 分钟没收到消息，其实一直在等你亮起来。`;

  const searchItems = [
    {
      query: '送恋人什么小礼物既有新意又不重复',
      time: '18 分钟前',
      note: '浏览了你常用的拾光虚拟商城清单',
    },
    {
      query: '对方很久不回消息怎么假装不在意地发微信',
      time: '32 分钟前',
      note: '点开了第 2 条回答后锁屏了',
    },
    {
      query: '蛇形黑曜石单耳钉 日常擦拭保养',
      time: '昨晚 23:41',
      note: '一周目文化祭那枚右耳耳钉',
    },
    {
      query: '厚蛋烧怎么煎才不会焦 小兔苹果切法',
      time: '昨天 16:15',
      note: '收藏了教程截图',
    },
  ];

  const albumPreview = LOAD_CHECKIN_PHOTOS.slice(0, 6);

  return (
    <div
      className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-[88%] bg-[#F7F8FA] rounded-t-[30px] shadow-2xl flex flex-col overflow-hidden border-t border-zinc-200 text-zinc-900"
      >
        {/* Modal Top Handle & Pure Black Header */}
        <div className="bg-zinc-900 border-b border-zinc-200 text-white px-4 pt-3 pb-3.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-zinc-700 mx-auto mb-3" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AvatarImg
                src={characterAvatar}
                name={characterName}
                sizeClass="w-9 h-9"
                roundedClass="rounded-xl"
              />
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
                  <span>{characterName} 的手机</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-600 border border-emerald-700/60 text-[10px] font-bold">
                    已授权查看
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 truncate">
                  只有你一个置顶联系对象
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭手机检查"
              className="w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-700 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Sub-tabs */}
          <div className="grid grid-cols-4 gap-1 mt-3 bg-zinc-100 border border-zinc-200 p-1 rounded-xl">
            {[
              { id: 'chat' as const, label: '微聊草稿', icon: <MessageCircle className="w-3 h-3" /> },
              { id: 'album' as const, label: '私密相册', icon: <ImageIcon className="w-3 h-3" /> },
              { id: 'browser' as const, label: '搜索记录', icon: <Globe className="w-3 h-3" /> },
              { id: 'notes' as const, label: '日常备忘', icon: <ShieldCheck className="w-3 h-3" /> },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                  tab === item.id
                    ? 'bg-zinc-900 text-white shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 phone-scroll bg-[#F7F8FA]">
          {tab === 'chat' && (
            <>
              <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="inline-flex items-center gap-1 font-bold text-zinc-900">
                    <Pin className="w-3 h-3 text-rose-600" />
                    唯一置顶联系人：{userPersonaName}
                  </span>
                  <span className="tabular-nums">{clock.timeText}</span>
                </div>
                <div className="rounded-xl bg-zinc-100 border border-zinc-200 p-3 space-y-1.5">
                  <div className="text-[10.5px] font-bold text-zinc-500">[未发出的输入框草稿]</div>
                  <p className="text-xs text-zinc-800 leading-relaxed">{unsentDraft}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onTalkAboutItem(`我刚才在你手机的草稿箱看到你写着“${unsentDraft.slice(0, 18)}…”，怎么没发出来？`);
                    onClose();
                  }}
                  className="w-full h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold"
                >
                  拿着这条草稿去问他
                </button>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-zinc-900">其他联系人列表</div>
                <div className="py-4 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                  通讯录其余位置均为空白 · 未与任何人发起对话
                </div>
              </div>
            </>
          )}

          {tab === 'album' && (
            <div className="space-y-3">
              {loadAlbumPhotos.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-zinc-800 px-0.5">
                    珍藏你发给我的照片（共 {loadAlbumPhotos.length} 张）
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {loadAlbumPhotos.map((photo) => (
                      <div
                        key={photo.id}
                        className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col"
                      >
                        <img
                          src={photo.url}
                          alt={photo.caption || '你发给我的照片'}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[4/3] object-cover"
                        />
                        <div className="p-2 space-y-0.5">
                          <div className="text-xs font-bold text-zinc-900 truncate">
                            {photo.caption || '珍藏照片'}
                          </div>
                          <div className="text-[10px] text-zinc-400 tabular-nums">
                            {new Date(photo.createdAt).toLocaleDateString('zh-CN')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-bold text-zinc-500 px-0.5">
                  他留存的第一视角随拍草稿（共 {albumPreview.length} 张）
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {albumPreview.map((photo) => (
                    <div
                      key={photo.key}
                      className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col"
                    >
                      <img
                        src={photo.imageUrl}
                        alt={photo.label}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[4/3] object-cover"
                      />
                      <div className="p-2 space-y-0.5">
                        <div className="text-xs font-bold text-zinc-900 truncate">
                          {photo.label}
                        </div>
                        <div className="text-[10.5px] text-zinc-500 truncate">
                          {photo.locationTag}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'browser' && (
            <div className="bg-white border border-zinc-200 rounded-2xl divide-y divide-zinc-200 overflow-hidden">
              {searchItems.map((item, idx) => (
                <div key={idx} className="p-3.5 space-y-1">
                  <div className="flex items-start gap-2">
                    <Search className="w-3.5 h-3.5 text-zinc-500 mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-zinc-900 leading-snug">
                        {item.query}
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{item.note}</div>
                    </div>
                    <span className="text-[10px] text-zinc-500 shrink-0 tabular-nums">
                      {item.time}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'notes' && (
            <div className="space-y-2.5">
              <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-zinc-900">
                  <span className="inline-flex items-center gap-1.5">
                    {weatherSnapshot?.isRainy ? (
                      <CloudRain className="w-4 h-4 text-sky-400" />
                    ) : (
                      <Sun className="w-4 h-4 text-amber-400" />
                    )}
                    实时同步：{userPersonaName} 所在环境
                  </span>
                  <span className="text-[11px] text-zinc-500 tabular-nums">{clock.timeText}</span>
                </div>
                <div className="text-xs text-zinc-700 bg-zinc-100 border border-zinc-200 rounded-xl p-2.5">
                  时间：{clock.dateText}（{clock.periodLabel}） · 天气：{weatherText}
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-zinc-900">他的备忘录</div>
                <ul className="text-xs text-zinc-500 space-y-1.5 leading-relaxed list-disc pl-4">
                  <li>右耳黑曜石耳钉已戴好，出门前再看一眼状态。</li>
                  <li>亲属卡随时对 {userPersonaName} 开放，他开心想买什么都可以。</li>
                  <li>如果超过 30 分钟没消息，会尽量克制只发一句或直接打过去听声音。</li>
                  <li>既然他点开查手机，那就让他全部看清——我的备忘里除了他没有任何别人。</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
