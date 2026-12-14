import { LoadEmotion } from '../types';
import { normalizeLoadExpressionEmotion } from './loadExpressions';

export const VN_EMOTIONS: readonly LoadEmotion[] = [
  'neutral',
  'smile',
  'closed_smile',
  'closed_blush_smile',
  'shy',
  'blush',
  'deep_blush',
  'smirk',
  'angry',
  'frown',
  'cold',
  'surprised',
  'sad',
] as const;

export function normalizeVnEmotion(raw?: string): LoadEmotion {
  return normalizeLoadExpressionEmotion(raw);
}
