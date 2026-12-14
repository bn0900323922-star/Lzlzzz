import {
  CharacterCard,
  ChatMessage,
  EngineConfig,
  InternalMemoryState,
  UserPersona,
} from '../types';
import { readJsonSafe, toCustomApiPayload } from './apiClient';
import { formatMessageForContext } from './promptBuilder';

export interface TimelineMemoryItem {
  id: string;
  channel: '微信' | '陪伴' | '通话';
  sender: string;
  text: string;
  timestamp: number;
}

/**
 * Collects a character's real conversational messages across WeChat, Companion (excluding desk pet roam lines),
 * and Call transcripts in chronological order so Load preserves seamless memory from start to finish.
 */
export function collectChronologicalConversationForMemory(
  characterId: string,
  characterName: string,
  userName: string,
  wechatMessages: ChatMessage[],
  companionMessages: ChatMessage[],
  callHistoryMessages: ChatMessage[] = []
): TimelineMemoryItem[] {
  const seenIds = new Set<string>();
  const combined: TimelineMemoryItem[] = [];

  const pushMsg = (m: ChatMessage, channel: '微信' | '陪伴' | '通话') => {
    if (!m || m.characterId !== characterId) return;
    if (m.sender === 'system_event') return;
    if (String(m.id || '').startsWith('roam_')) return;
    if (seenIds.has(m.id)) return;
    const text = formatMessageForContext(m, characterName).trim();
    if (!text) return;
    seenIds.add(m.id);
    combined.push({
      id: m.id,
      channel,
      sender: m.sender === 'character' ? characterName : userName || '用户',
      text,
      timestamp: Number(m.timestamp || 0),
    });
  };

  for (const m of wechatMessages) pushMsg(m, '微信');
  for (const m of companionMessages) pushMsg(m, '陪伴');
  for (const m of callHistoryMessages) pushMsg(m, '通话');

  combined.sort((a, b) => a.timestamp - b.timestamp);
  return combined;
}

function buildDeterministicFallbackSummary(
  previousSummary: string,
  batch: TimelineMemoryItem[]
): string {
  const lines = batch
    .slice(-18)
    .map((m) => `[${m.channel}] ${m.sender}：${m.text.slice(0, 72)}`)
    .join('；');
  const merged = previousSummary ? `${previousSummary}\n最近补充：${lines}` : `最近聊过：${lines}`;
  return merged.slice(-1300);
}

/**
 * Automatically consolidates conversation history into Load's internal rolling memory
 * once at least 10 new messages (user + Load combined) have elapsed since last consolidation.
 * Strictly stored inside internalMemories (NEVER written to the user's 记忆本 state.memories).
 */
export async function consolidateInternalMemoryBatch(opts: {
  character: CharacterCard;
  userPersona: UserPersona;
  wechatMessages: ChatMessage[];
  companionMessages: ChatMessage[];
  callHistoryMessages?: ChatMessage[];
  currentInternalMemory?: InternalMemoryState;
  engine: EngineConfig;
}): Promise<InternalMemoryState | null> {
  const timeline = collectChronologicalConversationForMemory(
    opts.character.id,
    opts.character.name,
    opts.userPersona.name || '用户',
    opts.wechatMessages,
    opts.companionMessages,
    opts.callHistoryMessages || []
  );

  const prevCount = opts.currentInternalMemory?.lastConsolidatedCount || 0;
  if (timeline.length - prevCount < 10) {
    return null;
  }

  // Include 4 overlap turns so context bridges cleanly across batches
  const startIdx = Math.max(0, prevCount - 4);
  const batch = timeline.slice(startIdx);
  if (batch.length === 0) return null;

  const previousSummary = opts.currentInternalMemory?.rollingSummary || '';

  try {
    const res = await fetch('/api/consolidate-memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        characterName: opts.character.name,
        userName: opts.userPersona.name || '用户',
        previousSummary,
        messages: batch.map((m) => ({
          channel: m.channel,
          sender: m.sender,
          text: m.text,
        })),
        customConfig: toCustomApiPayload(opts.engine),
      }),
    });

    const parsed = await readJsonSafe<{ summary?: string }>(res);
    const summary = String(parsed.data?.summary || '').trim();
    if (parsed.ok && summary) {
      return {
        rollingSummary: summary,
        lastConsolidatedCount: timeline.length,
        updatedAt: Date.now(),
      };
    }
  } catch {
    // Fallback below keeps internal rolling memory intact even when offline or unconfigured
  }

  return {
    rollingSummary: buildDeterministicFallbackSummary(previousSummary, batch),
    lastConsolidatedCount: timeline.length,
    updatedAt: Date.now(),
  };
}
