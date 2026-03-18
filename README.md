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
