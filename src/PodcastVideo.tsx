/**
 * PodcastVideo.tsx — 범용 팟캐스트 영상 컴포지션
 * 레이아웃: 상단 헤더+타임스탬프 / 웨이브폼 / 챕터카드(항상표시) / 하단 자막
 */
import React from "react";
import {
  AbsoluteFill, Audio, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig,
  type CalculateMetadataFunction,
} from "remotion";

// ─────────────────────────────────────────────
// 타입 정의
// ─────────────────────────────────────────────
export interface Chapter {
  from: number;
  emoji: string;
  label: string;
  title: string;
  accent: string;
}

export interface SubSeg {
  from: number;
  to: number;
  text: string;
}

export interface VideoConfig {
  channelName: string;
  channelIcon: string;
  podcastLabel: string;
}

export interface PodcastVideoProps {
  audioFile: string;
  totalFrames: number;
  totalDuration: string;
  config: VideoConfig;
  chapters: Chapter[];
  subtitles: SubSeg[];
}

// ─────────────────────────────────────────────
// calculateMetadata — 동적 durationInFrames
// ─────────────────────────────────────────────
export const calculateMetadata: CalculateMetadataFunction<PodcastVideoProps> = async ({ props }) => ({
  durationInFrames: props.totalFrames,
});

export const defaultProps: PodcastVideoProps = {
  audioFile:     "placeholder.mp3",
  totalFrames:   900,
  totalDuration: "00:30",
  config: {
    channelName:  "내 채널",
    channelIcon:  "🎙️",
    podcastLabel: "Podcast",
  },
  chapters: [
    { from: 0, emoji: "🎙️", label: "오프닝", title: "팟캐스트\n제목", accent: "#34d399" },
  ],
  subtitles: [],
};

// ─────────────────────────────────────────────
// 픽셀 레이아웃 (1080 × 1920)
// ─────────────────────────────────────────────
const L = {
  HEADER_TOP:  28,
  HEADER_H:   180,
  PROG_TOP:   218,
  WAVE_TOP:   270,
  WAVE_H:     260,
  CARD_TOP:   590,
  CARD_H:     560,
  SUB_BOTTOM:  52,
};

const BAR_COUNT  = 34;
const FLASH_FRAMES = 10;

// ─────────────────────────────────────────────
// 헬퍼
// ─────────────────────────────────────────────
function getChapterIndex(frame: number, chapters: Chapter[]) {
  let idx = 0;
  for (let i = 0; i < chapters.length; i++) {
    if (frame >= chapters[i].from) idx = i;
  }
  return idx;
}

function getCurrentSubtitle(frame: number, subtitles: SubSeg[]): SubSeg | null {
  return subtitles.find((s) => frame >= s.from && frame < s.to) ?? null;
}

// ─────────────────────────────────────────────
// 자막 박스
// ─────────────────────────────────────────────
const SubtitleBox: React.FC<{ seg: SubSeg; frame: number }> = ({ seg, frame }) => {
  const local = frame - seg.from;
  const dur   = seg.to - seg.from;
  const fadeIn  = interpolate(local, [0, 8],       [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(local, [dur - 8, dur], [1, 0], { extrapolateLeft: "clamp" });
  const ty = interpolate(local, [0, 10], [16, 0], { extrapolateRight: "clamp" });

  return (
    <div style={{
      opacity: Math.min(fadeIn, fadeOut),
      transform: `translateY(${ty}px)`,
      background: "rgba(0,0,0,0.78)",
      backdropFilter: "blur(12px)",
      borderRadius: 20,
      padding: "28px 48px",
      border: "1.5px solid rgba(255,255,255,0.13)",
      width: "100%",
      textAlign: "center",
    }}>
      <div style={{
        fontSize: 58,
        fontWeight: 700,
        color: "#ffffff",
        lineHeight: 1.65,
        letterSpacing: "-0.5px",
        wordBreak: "keep-all" as const,
      }}>
        {seg.text}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// 챕터 카드 (항상 표시, 전환 시 슬라이드)
// ─────────────────────────────────────────────
const ChapterCard: React.FC<{
  chapter: Chapter;
  localFrame: number;
  isFirst: boolean;
}> = ({ chapter, localFrame, isFirst }) => {
  const { fps } = useVideoConfig();

  const slideSpring = spring({
    frame: localFrame,
    fps,
    config: { damping: 20, stiffness: 150, mass: 0.7 },
    durationInFrames: 25,
  });
  const slideX = isFirst ? 0 : interpolate(slideSpring, [0, 1], [1080, 0]);
  const fadeIn  = isFirst ? interpolate(localFrame, [0, 20], [0, 1], { extrapolateRight: "clamp" }) : 1;

  return (
    <div style={{
      position: "absolute",
      top: L.CARD_TOP,
      left: 48, right: 48,
      height: L.CARD_H,
      transform: `translateX(${slideX}px)`,
      opacity: fadeIn,
      borderRadius: 32,
      background: `linear-gradient(140deg, ${chapter.accent}22 0%, ${chapter.accent}10 100%)`,
      border: `2px solid ${chapter.accent}55`,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 20,
      padding: "32px 48px",
      overflow: "hidden",
      boxSizing: "border-box" as const,
    }}>
      <div style={{
        position: "absolute", inset: 0,
        background: `radial-gradient(ellipse at 50% 40%, ${chapter.accent}18 0%, transparent 70%)`,
        pointerEvents: "none",
      }} />

      {/* 라벨 */}
      <div style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        background: `${chapter.accent}25`,
        borderRadius: 100,
        padding: "10px 32px",
        border: `1.5px solid ${chapter.accent}50`,
      }}>
        <span style={{ fontSize: 38 }}>{chapter.emoji}</span>
        <span style={{ fontSize: 38, fontWeight: 700, color: chapter.accent, letterSpacing: "1px" }}>
          {chapter.label}
        </span>
      </div>

      {/* 제목 */}
      <div style={{
        fontSize: 78,
        fontWeight: 900,
        color: "#ffffff",
        lineHeight: 1.3,
        letterSpacing: "-1px",
        textAlign: "center",
        whiteSpace: "pre-line" as const,
      }}>
        {chapter.title}
      </div>

      {/* 하단 액센트 라인 */}
      <div style={{
        position: "absolute",
        bottom: 0, left: 0, right: 0,
        height: 4,
        background: `linear-gradient(90deg, transparent, ${chapter.accent}, transparent)`,
      }} />
    </div>
  );
};

// ─────────────────────────────────────────────
// 웨이브폼
// ─────────────────────────────────────────────
const WaveformBars: React.FC<{ frame: number; accent: string }> = ({ frame, accent }) => {
  const bars = Array.from({ length: BAR_COUNT }, (_, i) => {
    const t = frame * 0.06;
    const phase = (i / BAR_COUNT) * Math.PI * 4;
    const h = (
      Math.sin(t + phase) * 0.38 +
      Math.sin(t * 1.7 + phase * 0.7) * 0.25 +
      Math.sin(t * 0.5 + phase * 1.4) * 0.2 + 1
    ) / 2;
    return { height: Math.max(0.07, h) * (L.WAVE_H - 20), opacity: 0.45 + h * 0.55 };
  });

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, height: L.WAVE_H }}>
      {bars.map((bar, i) => (
        <div key={i} style={{
          width: 19, height: bar.height, borderRadius: 10,
          background: accent, opacity: bar.opacity,
        }} />
      ))}
    </div>
  );
};

// ─────────────────────────────────────────────
// 장면 전환 플래시
// ─────────────────────────────────────────────
const TransitionFlash: React.FC<{ local: number; accent: string }> = ({ local, accent }) => {
  const opacity = interpolate(local, [0, FLASH_FRAMES], [0.45, 0], { extrapolateRight: "clamp" });
  return (
    <div style={{
      position: "absolute", inset: 0,
      background: accent, opacity,
      pointerEvents: "none", zIndex: 50,
    }} />
  );
};

// ─────────────────────────────────────────────
// 메인 컴포지션
// ─────────────────────────────────────────────
export const PodcastVideo: React.FC<PodcastVideoProps> = ({
  audioFile, totalFrames, totalDuration, config, chapters, subtitles,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const chapterIdx  = getChapterIndex(frame, chapters);
  const localFrame  = frame - (chapters[chapterIdx]?.from ?? 0);
  const chapter     = chapters[chapterIdx] ?? defaultProps.chapters[0];
  const isFirst     = chapterIdx === 0;
  const isTransition = !isFirst && localFrame < FLASH_FRAMES;

  const current  = getCurrentSubtitle(frame, subtitles);
  const tagFade  = interpolate(frame, [10, 50], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const entryS   = spring({ frame, fps, config: { damping: 14, stiffness: 90 }, durationInFrames: 35 });
  const bgShift  = Math.sin(frame * 0.006) * 8;

  // 타임스탬프 표시
  const curSec  = Math.floor(frame / fps);
  const curMin  = String(Math.floor(curSec / 60)).padStart(2, "0");
  const curSecS = String(curSec % 60).padStart(2, "0");

  return (
    <AbsoluteFill style={{ background: "#020d07", fontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif" }}>
      {/* ── 배경 ── */}
      <div style={{
        position: "absolute", inset: 0,
        background: `linear-gradient(${162 + bgShift * 0.3}deg, #020d07 0%, #061a10 38%, #021a1a 72%, #020d07 100%)`,
      }} />
      <div style={{
        position: "absolute",
        top: L.WAVE_TOP + L.WAVE_H / 2, left: "50%",
        transform: "translate(-50%, -50%)",
        width: 820, height: 820, borderRadius: "50%",
        background: `radial-gradient(circle, ${chapter.accent}08 0%, transparent 65%)`,
        pointerEvents: "none",
      }} />

      {/* ── 상단 바 ── */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 5,
        background: `linear-gradient(90deg, transparent, ${chapter.accent}, transparent)`,
        opacity: tagFade,
      }} />

      {/* ── 헤더 ── */}
      <div style={{
        position: "absolute",
        top: L.HEADER_TOP, left: 52, right: 52,
        height: L.HEADER_H,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        opacity: Math.min(entryS, tagFade),
      }}>
        {/* 왼쪽: 아이콘 + 채널명 */}
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ fontSize: 70, lineHeight: 1, filter: `drop-shadow(0 0 20px ${chapter.accent}80)` }}>
            {config.channelIcon}
          </div>
          <div>
            <div style={{ fontSize: 56, fontWeight: 900, color: "#ffffff", lineHeight: 1.1 }}>
              {config.channelName}
            </div>
            <div style={{ fontSize: 38, fontWeight: 500, color: "rgba(255,255,255,0.48)" }}>
              {config.podcastLabel}
            </div>
          </div>
        </div>

        {/* 오른쪽: 타임스탬프 */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
          <div style={{ fontSize: 52, fontWeight: 700, color: "#ffffff", fontFamily: "monospace", letterSpacing: "1px" }}>
            {curMin}:{curSecS}
          </div>
          <div style={{ fontSize: 34, color: "rgba(255,255,255,0.30)", fontFamily: "monospace" }}>
            / {totalDuration}
          </div>
        </div>
      </div>

      {/* ── 진행 바 ── */}
      <div style={{
        position: "absolute", top: L.PROG_TOP, left: 52, right: 52,
        height: 4, background: "rgba(255,255,255,0.10)", borderRadius: 2, overflow: "hidden",
      }}>
        <div style={{
          height: "100%",
          width: `${(frame / totalFrames) * 100}%`,
          background: `linear-gradient(90deg, #6366f1, ${chapter.accent})`,
          borderRadius: 2,
        }} />
      </div>

      {/* ── 웨이브폼 ── */}
      <div style={{
        position: "absolute", top: L.WAVE_TOP, left: 0, right: 0,
        display: "flex", justifyContent: "center", opacity: tagFade,
      }}>
        <WaveformBars frame={frame} accent={chapter.accent} />
      </div>

      {/* ── 챕터 카드 ── */}
      <ChapterCard chapter={chapter} localFrame={localFrame} isFirst={isFirst} />

      {/* ── 자막 ── */}
      <div style={{
        position: "absolute",
        bottom: L.SUB_BOTTOM, left: 44, right: 44,
        minHeight: 300,
        display: "flex", alignItems: "flex-end", justifyContent: "center",
      }}>
        {current
          ? <SubtitleBox seg={current} frame={frame} />
          : (
            <div style={{
              padding: "14px 36px", borderRadius: 100,
              border: `1.5px solid ${chapter.accent}30`,
              color: chapter.accent, fontSize: 38, fontWeight: 600,
              opacity: tagFade * 0.45,
            }}>
              {config.channelName}
            </div>
          )
        }
      </div>

      {/* ── 장면 전환 플래시 ── */}
      {isTransition && <TransitionFlash local={localFrame} accent={chapter.accent} />}

      {/* ── 오디오 ── */}
      <Audio src={staticFile(audioFile)} />
    </AbsoluteFill>
  );
};
