#!/usr/bin/env node
/**
 * make.mjs — 오디오 처리 + 영상 렌더링 파이프라인
 *
 * 사용법:
 *   node make.mjs <script-name>               # 전사 + 렌더 + Studio
 *   node make.mjs <script-name> --render-only  # 렌더 + Studio (전사 생략)
 *   node make.mjs <script-name> --no-studio    # 전사 + 렌더만
 *   node make.mjs <script-name> --speed 1.2    # 1.2배속 오디오 생성 후 렌더
 *
 * 전제 조건:
 *   - ffmpeg 설치 (오디오 속도 변환용)
 *   - whisper 설치: pip install openai-whisper
 *   - Node.js 18+, npm install 완료
 */

import { readFileSync, writeFileSync, existsSync } from "fs";
import { execSync } from "child_process";
import { join } from "path";

const scriptName = process.argv[2];
const flags      = new Set(process.argv.slice(3));
const speedFlag  = process.argv.indexOf("--speed");
const speedArg   = speedFlag !== -1 ? parseFloat(process.argv[speedFlag + 1]) : null;

if (!scriptName) {
  console.error([
    "사용법: node make.mjs <script-name> [옵션]",
    "",
    "옵션:",
    "  --render-only   전사 건너뛰기 (자막 JSON이 이미 있을 때)",
    "  --no-studio     렌더 후 Studio 열지 않음",
    "  --speed 1.2     오디오를 1.2배속으로 변환 후 진행",
    "",
    "예시:",
    "  node make.mjs my-episode",
    "  node make.mjs my-episode --speed 1.2 --no-studio",
  ].join("\n"));
  process.exit(1);
}

const scriptPath = `scripts/${scriptName}.json`;
if (!existsSync(scriptPath)) {
  console.error(`스크립트 파일 없음: ${scriptPath}`);
  console.error(`scripts/ 폴더에 ${scriptName}.json 을 만들어주세요. (scripts/example.json 참고)`);
  process.exit(1);
}

const script   = JSON.parse(readFileSync(scriptPath, "utf-8"));
const fps      = 30;

const run = (cmd, label) => {
  console.log(`\n${"━".repeat(50)}`);
  console.log(`▶ ${label}`);
  console.log(`  ${cmd}`);
  console.log("━".repeat(50));
  execSync(cmd, { stdio: "inherit" });
};

// ── STEP 0: 오디오 속도 변환 (--speed 플래그) ──────────────────
const speed      = speedArg ?? script.speed ?? 1.0;
const srcAudio   = script.audio;
const fastSuffix = speed !== 1.0 ? `-${speed}x` : "";
const audioFile  = speed !== 1.0
  ? srcAudio.replace(/(\.[^.]+)$/, `${fastSuffix}$1`)
  : srcAudio;

if (speed !== 1.0 && !existsSync(`public/audio/${audioFile}`)) {
  run(
    `ffmpeg -i "public/audio/${srcAudio}" -filter:a "atempo=${speed}" -ac 1 -ar 44100 "public/audio/${audioFile}" -y`,
    `오디오 ${speed}배속 변환`
  );
}

// ── STEP 1: Whisper 전사 ──────────────────────────────────────
const subtitlePath = `scripts/${scriptName}-subtitles.json`;

if (!flags.has("--render-only")) {
  if (existsSync(subtitlePath)) {
    console.log(`\n⏭  자막 파일 존재 → 전사 건너뜀 (${subtitlePath})`);
  } else {
    run(`node transcribe.mjs ${scriptName}`, "Whisper 전사");
  }
} else {
  if (!existsSync(subtitlePath)) {
    console.error(`자막 파일 없음: ${subtitlePath}`);
    console.error("먼저 node transcribe.mjs <script-name> 을 실행하거나 --render-only 플래그를 제거하세요.");
    process.exit(1);
  }
}

// ── STEP 2: active.json 빌드 ──────────────────────────────────
const subtitles = JSON.parse(readFileSync(subtitlePath, "utf-8"));
const lastFrame = subtitles.at(-1)?.to ?? 0;

// "mm:ss" → 프레임 변환
const timeToFrames = (t) => {
  const [m, s] = t.split(":").map(Number);
  return Math.round((m * 60 + s) * fps);
};

const chapters = (script.chapters ?? []).map((ch) => ({
  ...ch,
  from: typeof ch.time === "string" ? timeToFrames(ch.time) : ch.from,
}));

// 총 길이: 자막 마지막 프레임 + 여유
const totalFrames = lastFrame + fps; // 1초 여유

const totalSec = Math.floor(totalFrames / fps);
const totalDuration = `${String(Math.floor(totalSec / 60)).padStart(2, "0")}:${String(totalSec % 60).padStart(2, "0")}`;

// config 읽기
const config = JSON.parse(readFileSync("config.json", "utf-8"));

const activeData = {
  audioFile,
  totalFrames,
  totalDuration,
  config: {
    channelName:  config.channelName,
    channelIcon:  config.channelIcon,
    podcastLabel: config.podcastLabel,
  },
  chapters,
  subtitles,
};

writeFileSync("scripts/active.json", JSON.stringify(activeData, null, 2));
console.log(`\n✅ active.json 생성 (총 ${totalFrames} 프레임 / ${totalDuration})`);

// ── STEP 3: Remotion 렌더 ────────────────────────────────────
if (!flags.has("--audio-only")) {
  const output = script.output ?? `out/${scriptName}.mp4`;
  run(
    `npx remotion render src/index.ts PodcastVideo ${output} --props ./scripts/active.json`,
    "영상 렌더링"
  );
}

// ── STEP 4: Studio ───────────────────────────────────────────
if (!flags.has("--audio-only") && !flags.has("--no-studio")) {
  console.log(`\n${"━".repeat(50)}`);
  console.log("▶ Studio 프리뷰 (Ctrl+C 로 종료)");
  console.log("━".repeat(50));
  execSync("npx remotion studio src/index.ts", { stdio: "inherit" });
}

console.log("\n✅ 완료!");
