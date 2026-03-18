#!/usr/bin/env node
/**
 * transcribe.mjs — Whisper로 오디오 전사 → 자막 JSON 생성
 *
 * 사용법:
 *   node transcribe.mjs <script-name>
 *   node transcribe.mjs <script-name> --model medium  (기본: small)
 *
 * 결과: scripts/<script-name>-subtitles.json
 *
 * 사전 준비: pip install openai-whisper
 */

import { execSync, spawnSync } from "child_process";
import { readFileSync, writeFileSync, existsSync } from "fs";

const scriptName = process.argv[2];
const modelFlag = process.argv.indexOf("--model");
const model = modelFlag !== -1 ? process.argv[modelFlag + 1] : "small";

if (!scriptName) {
  console.error("사용법: node transcribe.mjs <script-name> [--model small|medium|large]");
  process.exit(1);
}

const scriptPath = `scripts/${scriptName}.json`;
if (!existsSync(scriptPath)) {
  console.error(`스크립트 파일 없음: ${scriptPath}`);
  process.exit(1);
}

const script = JSON.parse(readFileSync(scriptPath, "utf-8"));
const audioFile = `public/audio/${script.audio}`;

if (!existsSync(audioFile)) {
  console.error(`오디오 파일 없음: ${audioFile}`);
  console.error("public/audio/ 폴더에 오디오 파일을 넣어주세요.");
  process.exit(1);
}

const outPath = `scripts/${scriptName}-subtitles.json`;
const tmpDir = `/tmp/whisper_${scriptName}`;

console.log(`\n▶ Whisper 전사 시작`);
console.log(`  모델: ${model}`);
console.log(`  파일: ${audioFile}`);
console.log(`  언어: 자동 감지 (한국어 우선)\n`);

// Whisper 실행
execSync(
  `whisper "${audioFile}" --model ${model} --output_format json --output_dir ${tmpDir}`,
  { stdio: "inherit" }
);

// JSON 파싱 → 프레임 기반 자막 변환
const whisperOut = JSON.parse(
  readFileSync(`${tmpDir}/${script.audio.replace(/\.[^.]+$/, "")}.json`, "utf-8")
);

const fps = 30;
const subtitles = whisperOut.segments.map((s) => ({
  from: Math.round(s.start * fps),
  to:   Math.round(s.end   * fps),
  text: s.text.trim(),
}));

writeFileSync(outPath, JSON.stringify(subtitles, null, 2));
console.log(`\n✅ 자막 저장 완료: ${outPath}`);
console.log(`   총 ${subtitles.length}개 세그먼트`);
console.log(`   마지막 자막: ${(subtitles.at(-1).to / fps).toFixed(1)}s`);
