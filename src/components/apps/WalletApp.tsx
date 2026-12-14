import React, { useState } from 'react';
import {
  Wallet as WalletIcon,
  Pencil,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { CharacterCard, ExtraCardItem, FamilyCardInfo } from '../../types';
import { AppHeader } from '../AppHeader';
import { AvatarImg } from '../AvatarImg';
import { WhitePuppyContactlessCard } from '../PosCardTerminalModal';

export type WalletExtraCard = ExtraCardItem;

interface WalletAppProps {
  timeText: string;
  activeCharacter: CharacterCard;
  walletName: string;
  cardNumber: string;
  cardMasked: boolean;
  balance: number;
  familyCard: FamilyCardInfo;
  extraCards?: WalletExtraCard[];
  onDeleteExtraCard?: (id: string) => void;
  onBack: () => void;
  onUpdateWalletName: (name: string) => void;
  onToggleCardMask: () => void;
  onRegenerateCardNumber: () => void;
}

function formatCardNumberDisplay(raw: string, masked: boolean): string {
  const clean = (raw || '6228481903756429').replace(/\D/g, '').padEnd(16, '0').slice(0, 16);
  const g1 = masked ? '••••' : clean.slice(0, 4);
  const g2 = masked ? '••••' : clean.slice(4, 8);
  const g3 = masked ? '••••' : clean.slice(8, 12);
  const g4 = clean.slice(12, 16);
  return `${g1}  ${g2}  ${g3}  ${g4}`;
}

export const WalletApp: React.FC<WalletAppProps> = ({
  timeText,
  activeCharacter,
  walletName,
  cardNumber,
  cardMasked,
  balance,
  familyCard,
  extraCards = [],
  onDeleteExtraCard,
  onBack,
  onUpdateWalletName,
  onToggleCardMask,
  onRegenerateCardNumber,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(walletName);
  const [isSpinning, setIsSpinning] = useState(false);

  const handleRefreshCard = () => {
    setIsSpinning(true);
    onRegenerateCardNumber();
    setTimeout(() => setIsSpinning(false), 300);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden relative">
      <AppHeader timeText={timeText} title="钱包" onBack={onBack} />

      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-4 phone-scroll pb-6">
        {/* Main Bank Card (Pure White) */}
        <div className="relative overflow-hidden rounded-[26px] bg-white border border-zinc-200 text-zinc-900 p-5 shadow-2xl space-y-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-zinc-50/60 via-transparent to-white"
          />

          <div className="relative z-10 space-y-4">
            {/* Top Row: Wallet Name + EMV Chip */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {editingName ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateWalletName(draftName.trim() || '星屿联合银行');
                      setEditingName(false);
                    }}
                    className="flex items-center gap-1.5 flex-1"
                  >
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="px-2.5 py-1 rounded-lg bg-white/90 border border-zinc-300 text-xs text-zinc-900 focus:outline-none flex-1 min-w-0"
                    />
                    <button
                      type="submit"
                      aria-label="保存钱包名称"
                      className="p-1.5 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <WalletIcon className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span className="text-xs font-extrabold text-zinc-900 truncate">
                      {walletName}
                    </span>
                    <button
                      type="button"
                      aria-label="编辑钱包名称"
                      onClick={() => {
                        setDraftName(walletName);
                        setEditingName(true);
                      }}
                      className="p-1 rounded-md hover:bg-white/60 text-zinc-500 hover:text-zinc-950 shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0" aria-hidden="true">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-zinc-500" fill="none">
                  <path
                    d="M8.5 16.5a6.5 6.5 0 0 0 0-9M12 18.5a9.5 9.5 0 0 0 0-13M15.5 20.5a12.5 12.5 0 0 0 0-17"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
                <svg viewBox="0 0 38 28" className="w-9 h-7">
                  <defs>
                    <linearGradient id="goldMetallicChip" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FFF2A8" />
                      <stop offset="35%" stopColor="#ECC44D" />
                      <stop offset="72%" stopColor="#CFA02B" />
                      <stop offset="100%" stopColor="#A97914" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="1"
                    y="1"
                    width="36"
                    height="26"
                    rx="5"
                    fill="url(#goldMetallicChip)"
                    stroke="#B8881C"
                    strokeWidth="0.95"
                  />
                  <path
                    d="M13 1.5v25M25 1.5v25M1.5 9.5h11.5M25 9.5h11.5M1.5 18.5h11.5M25 18.5h11.5"
                    stroke="#7D540B"
                    strokeOpacity="0.55"
                    strokeWidth="1"
                  />
                </svg>
              </div>
            </div>

            {/* Balance Row */}
            <div>
              <div className="text-[11px] font-bold text-zinc-500">卡片可用余额</div>
              <div className="text-[32px] font-extrabold tracking-tight text-zinc-900 tabular-nums leading-tight mt-0.5">
                ¥{balance.toFixed(2)}
              </div>
            </div>

            {/* 16-Digit Segmented Card Number + Mask & Refresh Controls */}
            <div className="flex items-center justify-between gap-2 bg-white/80 border border-zinc-200/90 rounded-2xl px-3 py-2">
              <span className="font-mono text-[13px] font-bold text-zinc-800 tracking-[0.09em] tabular-nums select-all">
                {formatCardNumberDisplay(cardNumber, cardMasked)}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={cardMasked ? '显示完整卡号' : '隐藏前12位卡号'}
                  title={cardMasked ? '显示卡号' : '隐藏卡号'}
                  onClick={onToggleCardMask}
                  className="w-8 h-8 rounded-lg hover:bg-zinc-200/70 text-zinc-500 hover:text-zinc-950 flex items-center justify-center transition-colors"
                >
                  {cardMasked ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  aria-label="随机更换卡号"
                  title="换一组随机卡号"
                  onClick={handleRefreshCard}
                  className="w-8 h-8 rounded-lg hover:bg-zinc-200/70 text-zinc-500 hover:text-zinc-950 flex items-center justify-center transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 transition-transform duration-300 ${
                      isSpinning ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Family Card (亲属卡): Gray Card + EMV Chip */}
        <div className="relative overflow-hidden bg-[#D9DCE2] border border-zinc-300 rounded-[24px] p-4 pb-6 space-y-3 shadow-sm">
          {/* Faceless solid-white fox head silhouette in bottom-right */}
          <svg
            viewBox="0 0 96 84"
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 bottom-1.5 w-16 h-14 z-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
          >
            {/* Pointy fox ears + angular fluffy cheek fox head silhouette (no facial features) */}
            <path
              d="M20 8 L38 24 C44 22 52 22 58 24 L76 8 C80 18 79 30 74 39 C81 46 84 53 76 60 C68 67 57 74 48 77 C39 74 28 67 20 60 C12 53 15 46 22 39 C17 30 16 18 20 8 Z"
              fill="#FFFFFF"
            />
          </svg>

          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AvatarImg
                src={activeCharacter.avatar}
                name={activeCharacter.name}
                sizeClass="w-10 h-10"
                roundedClass="rounded-xl"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-zinc-900">
                    {activeCharacter.nickname || activeCharacter.name} 的亲属卡
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      familyCard.bound
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                        : 'bg-white text-zinc-500 border border-zinc-200'
                    }`}
                  >
                    {familyCard.bound ? '已绑定' : '已解绑'}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                  {familyCard.bound
                    ? `卡号尾号 ${familyCard.cardNumber.slice(-4)} · 默认已绑定可用`
                    : '已通过银行客服解绑'}
                </div>
              </div>
            </div>

            {/* EMV Chip */}
            <svg viewBox="0 0 38 28" className="w-8 h-6 shrink-0" aria-hidden="true">
              <defs>
                <linearGradient id="goldMetallicChipFamily" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFF2A8" />
                  <stop offset="35%" stopColor="#ECC44D" />
                  <stop offset="72%" stopColor="#CFA02B" />
                  <stop offset="100%" stopColor="#A97914" />
                </linearGradient>
              </defs>
              <rect
                x="1"
                y="1"
                width="36"
                height="26"
                rx="5"
                fill="url(#goldMetallicChipFamily)"
                stroke="#B8881C"
                strokeWidth="0.95"
              />
              <path
                d="M13 1.5v25M25 1.5v25M1.5 9.5h11.5M25 9.5h11.5M1.5 18.5h11.5M25 18.5h11.5"
                stroke="#7D540B"
                strokeOpacity="0.55"
                strokeWidth="1"
              />
            </svg>
          </div>

          {familyCard.bound ? (
            <div className="relative z-10 bg-white/80 backdrop-blur-[1px] border border-zinc-200/80 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                <span>
                  本月剩余额度：
                  <strong className="text-zinc-900 font-extrabold">
                    ¥{Math.max(0, familyCard.monthlyLimit - familyCard.monthlySpent).toFixed(2)}
                  </strong>
                </span>
                <span className="text-zinc-500">
                  已用 ¥{familyCard.monthlySpent.toFixed(2)} / ¥{familyCard.monthlyLimit.toFixed(0)}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (familyCard.monthlySpent / Math.max(1, familyCard.monthlyLimit)) * 100
                    )}%`,
                  }}
                />
              </div>
              <div className="text-[10.5px] text-zinc-500 pr-12">
                如需解绑或重新绑定亲属卡，请前往微信联系「银行客服」办理。
              </div>
            </div>
          ) : (
            <div className="relative z-10 bg-white/80 backdrop-blur-[1px] border border-zinc-200/80 rounded-2xl p-3 text-[11px] text-zinc-500 pr-12">
              当前亲属卡已解除绑定；解绑后需冷却 2 天，方可前往微信联系「银行客服」重新绑定。
            </div>
          )}
        </div>

        {/* Secondary Cards Section (Issued via Bank Customer Service) */}
        <div className="bg-white border border-zinc-200 rounded-[24px] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-zinc-900">我的副卡</div>
              <div className="text-[10.5px] text-zinc-500 mt-0.5">
                办理副卡需前往微信联系「银行客服」，填表提交即可办妥
              </div>
            </div>
          </div>

          {extraCards.length === 0 ? (
            <div className="rounded-2xl bg-[#E4E6EB] border border-zinc-300/80 py-4 px-3 flex flex-col items-center gap-2 text-center">
              <WhitePuppyContactlessCard variant="gray" className="w-[104px] h-[66px]" />
              <span className="text-[11px] text-zinc-600">
                暂无副卡，请前往微信联系「银行客服」发送「办理副卡」申请
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {extraCards.map((card) => (
                <div
                  key={card.id}
                  className="rounded-2xl bg-[#D9DCE2] border border-zinc-300 p-3 space-y-2.5 shadow-2xs"
                >
                  <div className="flex items-center gap-3">
                    <WhitePuppyContactlessCard
                      variant="gray"
                      className="w-[74px] h-[48px] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <div className="text-xs font-extrabold text-zinc-900 truncate">
                          {card.name}
                        </div>
                        {typeof card.amount === 'number' && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white/80 border border-zinc-300 text-[10px] font-extrabold text-zinc-800 tabular-nums shrink-0">
                            额度 ¥{card.amount.toFixed(2)}
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[10.5px] text-zinc-700 tabular-nums mt-0.5">
                        {formatCardNumberDisplay(card.cardNumber, cardMasked)}
                      </div>
                    </div>
                    {onDeleteExtraCard && (
                      <button
                        type="button"
                        onClick={() => onDeleteExtraCard(card.id)}
                        aria-label={`删除 ${card.name}`}
                        className="w-8 h-8 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-white/60 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {(card.holderName || card.cardColor || card.phone) && (
                    <div className="rounded-xl bg-white/75 border border-zinc-300/70 px-2.5 py-2 flex items-center justify-between gap-2 text-[10.5px] text-zinc-700">
                      <div className="min-w-0 space-y-0.5">
                        {card.holderName && (
                          <div className="truncate">
                            办理人：<span className="font-bold text-zinc-900">{card.holderName}</span>
                            {card.cardColor ? ` · ${card.cardColor}` : ''}
                          </div>
                        )}
                        {card.phone && (
                          <div className="truncate text-zinc-500 tabular-nums">
                            电话：{card.phone}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
