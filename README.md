# 불과 얼음 — 2인 협동 쿼터뷰 복셀 던전 슈팅

불 마법사(P1)와 얼음 마법사(P2)가 원소 반응으로 던전을 돌파하는 로컬 협동 게임. Vite + TypeScript + Three.js, 외부 에셋 없이 큐브와 코드로 만든 그래픽·소리.

```
npm install
npm run dev     # http://localhost:5173
npm run build
```

## 조작
| | P1 🔥 불 마법사 | P2 ❄️ 얼음 마법사 |
|---|---|---|
| 이동 | WASD | 패드 왼스틱 / 방향키 |
| 조준 | 마우스 | 패드 오른스틱 / (키보드는 이동 방향 + 자동 보정) |
| 발사 | 좌클릭 | RT / 넘패드1 (`,`) |
| 스킬 | Q 화염구 · E 불길 대시 | LB 서리 폭발 · RB 얼음벽 / 넘패드2·3 (`.` `/`) |
| 궁극기 | R 메테오 | Y 블리자드 / 넘패드5 (`;`) |
| 회피 | Space | A / 넘패드0 (오른쪽 Shift) |
| 부활 | F 누르고 있기 | X / Enter |

- 1인 플레이(타이틀에서 K): Tab으로 캐릭터 전환, G로 AI 동료 따라오기/대기
- 휴대폰: 왼쪽 이동 스틱 + 오른쪽 조준 스틱(끄는 동안 발사)
- 개발 모드(`npm run dev`): Tab 조작 캐릭터 교체 · F2 적 제거 · F3 다음 방 · F4 게이지 가득

## 원소 반응 (`src/coop/reactions.ts`)
- **증기 폭발**: 화상 적에게 얼음 / 냉기 적에게 불 → 범위 피해 + 넉백
- **산산조각**: 빙결 적에게 불 → 3배 피해 + 얼음 파편
- **수증기 장막**: 불길 위에 서리 폭발 → 3초간 적이 플레이어를 못 봄
- **극한의 소용돌이**: 반응으로 협동 게이지를 채운 뒤, 붙어서 둘이 거의 동시에 궁극기

## 구조
`src/config.ts`(모든 수치) · `core`(게임 루프·입력·월드) · `players` · `skills` · `status` · `coop` · `dungeon`(절차 생성·퍼즐) · `entities`(적·보스·투사체·장판) · `ui`

## 배경음악 (`src/assets/music`)
외부 음원 없이 `tools/music/render.py`가 파이썬으로 연주해서 만든 mp3. 끊김 없이 반복되도록 끝의 여운을 앞으로 접어 넣었다.

| 파일 | 언제 |
|---|---|
| `title` | 제목·캐릭터 선택·로비 |
| `camp` | 층 사이 야영 |
| `explore_forest` · `_ice` · `_lava` · `_storm` · `_desert` · `_crystal` · `_dark` | 지금 있는 방의 테마 |
| `battle` | 전투방 |
| `boss` | 층 보스 |
| `final` | 원소의 왕 |
| `victory` · `defeat` | 결과 화면 (한 번만) |

- 곡 고치기: `tools/music/songs.py`의 악보를 고치고 `python3 tools/music/render.py src/assets/music 곡이름` (numpy·scipy·ffmpeg 필요)
- 직접 구한 곡으로 바꾸기: 같은 이름의 mp3로 덮어쓰고 `src/assets/music/index.ts`의 `len`(초)을 그 곡 길이로, 한 번만 나오는 곡이면 `loop: false`
- 파일이 없거나 못 불러오면 예전 코드 합성 음악이 대신 나온다
- 음량·페이드·메모리에 둘 곡 수: `config.ts`의 `audio.files`
