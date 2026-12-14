import React from 'react';
import {
  CharacterCard,
  ChatMessage,
  CompanionOutfit,
  EngineConfig,
  MemoryItem,
  MomentsPost,
  UserLocationSnapshot,
  UserPersona,
  WeatherSnapshot,
  WishItem,
} from '../../types';
import { AppHeader } from '../AppHeader';
import { MomentsPanel } from './MomentsPanel';

interface MomentsAppProps {
  timeText: string;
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
  onBack: () => void;
  onUpdateMoments: (next: MomentsPost[]) => void;
  onUpdateCoverImage: (nextCover: string) => void;
  onUpdateLoadCoverImage?: (nextCover: string) => void;
  onUpdateCharacterAvatar?: (nextAvatar: string) => void;
}

export const MomentsApp: React.FC<MomentsAppProps> = ({
  timeText,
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
  onBack,
  onUpdateMoments,
  onUpdateCoverImage,
  onUpdateLoadCoverImage,
  onUpdateCharacterAvatar,
}) => {
  return (
    <div className="flex-1 flex flex-col bg-[#F4F5F7] overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="朋友圈"
        tone="dark"
        bgClass="bg-white border-zinc-200"
        onBack={onBack}
      />
      <MomentsPanel
        activeCharacter={activeCharacter}
        userPersona={userPersona}
        moments={moments}
        coverImage={coverImage}
        loadCoverImage={loadCoverImage}
        weatherSnapshot={weatherSnapshot}
        gpsLocation={gpsLocation}
        outfit={outfit}
        recentMessages={recentMessages}
        memories={memories}
        wishes={wishes}
        engine={engine}
        sentCheckinPhotoKeys={sentCheckinPhotoKeys}
        usedMomentPhotoKeys={usedMomentPhotoKeys}
        initialViewingTarget={initialViewingTarget}
        onMarkMomentPhotoUsed={onMarkMomentPhotoUsed}
        onUpdateMoments={onUpdateMoments}
        onUpdateCoverImage={onUpdateCoverImage}
        onUpdateLoadCoverImage={onUpdateLoadCoverImage}
        onUpdateCharacterAvatar={onUpdateCharacterAvatar}
      />
    </div>
  );
};
