> **아카이브 (2026-07-07)**: 팟캐스트→영상 변환 실험 종료. 영상 자동화 후속은 remotion-youtube.

# 🎙️ podcast-to-video

NotebookLM·논문·팟캐스트 오디오를 **유튜브 쇼츠 영상**으로 자동 변환하는 파이프라인.

> Remotion(React) + Whisper + ffmpeg 기반
> 출력 포맷: **1080×1920 세로형 MP4** (유튜브 쇼츠/인스타그램 릴스)

---

## 결과물 예시

| 요소 | 내용 |
|------|------|
| 해상도 | 1080×1920 (세로형 쇼츠) |
| 프레임레이트 | 30fps |
| 자막 | Whisper 자동 전사 |
| 챕터 카드 | 장면 전환 시 슬라이드 애니메이션 |
| 웨이브폼 | 실시간 오디오 시각화 |

---

## 사전 준비

```bash
# Node.js 18+
node -v

# Python + Whisper
pip install openai-whisper

# ffmpeg (오디오 속도 변환용)
brew install ffmpeg   # macOS
# 또는 apt install ffmpeg

# 의존성 설치
npm install
```

---

## 빠른 시작

### 1단계 — 파일 배치

```
public/audio/my-episode.mp3    ← 오디오 파일
scripts/my-episode.json        ← 스크립트 파일 (아래 참고)
config.json                    ← 채널 정보 (최초 1회)
```

### 2단계 — config.json 편집

```json
{
  "channelName": "내 채널",
  "channelIcon": "🎙️",
  "podcastLabel": "Podcast"
}
```

### 3단계 — 스크립트 JSON 작성

`scripts/my-episode.json` 예시:

```json
{
  "audio": "my-episode.mp3",
  "output": "out/my-episode.mp4",
  "chapters": [
    { "time": "00:00", "emoji": "🎙️", "label": "오프닝",  "title": "제목\n두 번째 줄", "accent": "#34d399" },
    { "time": "02:30", "emoji": "🔥", "label": "핵심",    "title": "핵심 내용",       "accent": "#f59e0b" },
    { "time": "05:00", "emoji": "🌟", "label": "마무리",  "title": "결론",             "accent": "#818cf8" }
  ]
}
```

- `time`: `"mm:ss"` 형식 (해당 챕터 시작 시각)
- `accent`: 챕터별 강조 색상 (hex)
- `title`: `\n`으로 줄바꿈 가능

### 4단계 — 렌더링

```bash
# 전사 + 렌더 + Studio 프리뷰
node make.mjs my-episode

# 1.2배속 오디오로 처리
node make.mjs my-episode --speed 1.2

# Studio 없이 렌더만
node make.mjs my-episode --no-studio

# 자막이 이미 있으면 전사 생략
node make.mjs my-episode --render-only
```

출력 파일: `out/my-episode.mp4`

---

## NotebookLM → 쇼츠 워크플로우

1. **NotebookLM**에서 논문/문서를 학습시킨 후 "오디오 개요" 생성
2. 오디오 파일을 `public/audio/` 에 복사
3. `scripts/` 에 JSON 작성 (챕터는 대략적인 시간대로 먼저 기재)
4. `node make.mjs <name>` 실행 — Whisper가 자막 자동 생성
5. 렌더 완료 후 Studio(http://localhost:3000)에서 확인
6. 챕터 타이밍 미세 조정 후 재렌더

---

## 디렉토리 구조

```
podcast-to-video/
├── config.json              # 채널 브랜딩 설정
├── make.mjs                 # 메인 파이프라인
├── transcribe.mjs           # Whisper 전사 단독 실행
├── public/
│   └── audio/               # 오디오 파일 (*.mp3, *.m4a)
├── scripts/
│   ├── example.json         # 스크립트 예시
│   └── active.json          # make.mjs가 자동 생성 (렌더용)
├── src/
│   ├── index.ts             # Remotion 엔트리포인트
│   ├── Root.tsx             # Composition 등록
│   └── PodcastVideo.tsx     # 메인 비주얼 컴포지션
└── out/                     # 렌더 출력 (자동 생성)
```

---

## Remotion Studio 활용

렌더 전에 Studio로 실시간 프리뷰를 확인할 수 있습니다.

```bash
# Studio 단독 실행
npx remotion studio src/index.ts
```

브라우저에서 `http://localhost:3000` 접속 → 타임라인을 드래그하며 자막·챕터 타이밍 확인.

### Studio에서 챕터 타이밍 조정하는 법

1. Studio에서 챕터 카드가 바뀌는 지점의 프레임 번호를 확인
2. 프레임 ÷ 30 = 초, 초를 `"mm:ss"` 형식으로 변환
3. `scripts/<name>.json`의 `chapters[].time` 수정
4. `node make.mjs <name> --render-only` 로 재렌더 (전사 생략)

### Remotion 핵심 개념

| 개념 | 설명 |
|------|------|
| `useCurrentFrame()` | 현재 프레임 번호 (0부터 시작) |
| `useVideoConfig()` | fps, width, height 등 영상 설정 |
| `interpolate()` | 프레임 기반 값 보간 (애니메이션) |
| `spring()` | 물리 기반 스프링 애니메이션 |
| `staticFile()` | `public/` 폴더의 파일 참조 |
| `calculateMetadata` | 오디오 길이에 따라 영상 길이 동적 설정 |

### `PodcastVideo.tsx` 수정 포인트

| 항목 | 위치 | 변수/상수 |
|------|------|-----------|
| 레이아웃 좌표 | `L` 상수 (69번째 줄) | `CARD_TOP`, `WAVE_TOP` 등 |
| 웨이브폼 막대 수 | `BAR_COUNT` | 기본값 34 |
| 장면 전환 플래시 길이 | `FLASH_FRAMES` | 기본값 10프레임 |
| 자막 폰트 크기 | `SubtitleBox` 컴포넌트 | `fontSize: 58` |
| 챕터 카드 제목 크기 | `ChapterCard` 컴포넌트 | `fontSize: 78` |

---

## Claude Code 스킬로 빠르게 작업하기

이 프로젝트는 **Claude Code CLI**와 함께 쓸 때 가장 편합니다.
Claude Code를 처음 쓴다면: [claude.ai/code](https://claude.ai/code)

### 추천 워크플로우

```
1. Claude Code에서 이 프로젝트 디렉토리를 열기
2. 챕터 JSON 초안을 Claude에게 작성 요청
3. make.mjs 실행 → Studio 확인 → 수정 요청 → 재렌더
```

### 유용한 프롬프트 예시

```
"scripts/my-episode.json 챕터 시간대를 자막 파일 기준으로 다시 잡아줘"

"PodcastVideo.tsx에서 챕터 카드 배경을 더 어둡게 바꿔줘"

"transcribe.mjs를 수정해서 자막 최대 글자수를 20자로 제한해줘"
```

### `.claude/commands/` 로컬 스킬 추가

자주 쓰는 작업은 슬래시 커맨드로 등록하면 편합니다:

```bash
mkdir -p .claude/skills/render
```

`.claude/skills/render/SKILL.md`:

```markdown
---
name: render
description: 현재 에피소드 렌더링 실행
---

scripts/ 폴더의 JSON 파일을 확인하고,
node make.mjs <name> --render-only 를 실행하세요.
```

등록 후 Claude Code에서 `/render` 로 호출.

---

## 커스터마이징

### 챕터 카드 비활성화

챕터를 1개만 두고 전체 영상을 단일 카드로 처리:

```json
"chapters": [
  { "time": "00:00", "emoji": "🎙️", "label": "Podcast", "title": "에피소드 제목", "accent": "#34d399" }
]
```

### 속도 조절

```bash
node make.mjs my-episode --speed 1.3   # 1.3배속
```

`atempo` 필터 한계(2.0x)로 2배 이상은 지원하지 않음.

### 자막 수동 편집

`scripts/<name>-subtitles.json` 에서 직접 수정 후 `--render-only` 플래그로 재렌더.

---

## 트러블슈팅

| 문제 | 해결 |
|------|------|
| `whisper: command not found` | `pip install openai-whisper` |
| 오디오 없음 오류 | `public/audio/` 경로 확인 |
| 한국어 전사 품질 낮음 | `node transcribe.mjs <name> --model medium` |
| 렌더 속도 느림 | `--concurrency 2` 플래그 추가 (Remotion CLI) |

---

## 라이선스

MIT