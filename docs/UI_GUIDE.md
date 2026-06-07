# UI 디자인 가이드

## 디자인 원칙
1. 도구처럼 보여야 한다. 마케팅 페이지가 아니라 크리에이터가 반복해서 쓰는 분석 대시보드.
2. 데이터가 주인공. 장식 요소 없이 숫자·차트·인용이 시각적 위계의 최상단.
3. 색은 의미가 있을 때만. 무채색 기본, 컬러는 감성(긍정/부정/중립)·섹션 식별·우선순위 표현에만 사용. 장식 목적의 색 금지.

## AI 슬롭 안티패턴 — 하지 마라
| 금지 사항 | 이유 |
|-----------|------|
| backdrop-filter: blur() | glass morphism은 AI 템플릿의 가장 흔한 징후 |
| gradient-text (배경 그라데이션 텍스트) | AI가 만든 SaaS 랜딩의 1번 특징 |
| "Powered by AI" 배지 | 기능이 아니라 장식. 사용자에게 가치 없음 |
| box-shadow 글로우 애니메이션 | 네온 글로우 = AI 슬롭 |
| 보라/인디고 브랜드 색상 | "AI = 보라색" 클리셰 |
| 모든 카드에 동일한 rounded-2xl | 균일한 둥근 모서리는 템플릿 느낌 |
| 배경 gradient orb (blur-3xl 원형) | 모든 AI 랜딩 페이지에 있는 장식 |

## 색상
### 배경
| 용도 | 값 |
|------|------|
| 페이지 | #0a0a0a |
| 카드 | #141414 |
| 카드 테두리 | neutral-800 (#262626) |

### 텍스트
| 용도 | 값 |
|------|------|
| 주 텍스트 | text-white |
| 본문 | text-neutral-300 |
| 보조 | text-neutral-400 |
| 비활성 | text-neutral-500 |

### 데이터/시맨틱 색상
| 용도 | 값 |
|------|------|
| 긍정 | #22c55e (green-500) |
| 부정 | #ef4444 (red-500) |
| 중립 | #525252 (neutral-600) |

### 섹션 액센트 팔레트
리포트 카드는 섹션 정체성을 나타내는 액센트 컬러 1개를 갖는다. 액센트는 카드 헤더의 점(dot) 또는 아이콘, 차트/뱃지 색에만 사용하고 배경·테두리는 무채색 기본을 유지한다.

| 섹션 | 액센트 |
|------|--------|
| 긍정/강점 | green-500 |
| 부정 | red-500 |
| 중립 | neutral-500 |
| 액션 아이템 | amber-500 |
| 키워드/정보 | sky-500 |

우선순위 뱃지(액션 아이템): 높음=red / 중간=amber / 낮음=neutral — **색과 텍스트 라벨을 항상 병기** (색상에만 의존하지 않음).

## 컴포넌트
### 카드
```
rounded-lg bg-[#141414] border border-neutral-800 p-6
```

### 차트 (순수 SVG/CSS — 라이브러리 금지, ADR-007)
```
감성 도넛 차트 (SentimentChart):
  SVG circle stroke-dasharray 원호 3개 (긍정/부정/중립 시맨틱 색)
  중앙에 긍정률 大표기 (text-3xl font-semibold tabular-nums)
  우측 범례: 색 + 한국어 라벨 + 개수(천 단위 구분) + % 병기
  접근성: role="img" + 수치 요약 aria-label ("긍정 60% (120개), 부정 20% (40개), …")

키워드 가로 막대 (KeywordChart):
  mentionCount 내림차순 TOP 10, 최대값 기준 비율 폭 (div 폭 기반 순수 CSS)
  막대 색 sky-500, 키워드명 + 횟수("N회") 병기
  리스트 시맨틱 유지 (ol > li)
```

### KPI 카드 (KpiCards)
```
4개: 긍정 비율 % (green, 부정>긍정이면 red) / 분석 댓글 수 / 높은 우선순위 액션 n건 / TOP 키워드
수치는 text-3xl font-semibold tabular-nums, 라벨은 카드 제목 스타일
데스크톱 4열, 모바일 2×2 grid
Report에서 파생 가능한 데이터만 사용 (히스토리 재표시 호환)
```

### 리포트 항목 위계 (강점/액션 아이템 — label + detail 2단)
```
label:  text-sm font-medium text-white   (5~15자 명사형 요약 — 스캔용)
detail: text-sm text-neutral-400         (근거·부연 1~2문장 — 보조)
```

### 버튼
```
Primary: rounded-lg bg-white text-black hover:bg-neutral-200 px-4 py-2 font-medium
Text:    text-neutral-500 hover:text-neutral-300
```

### 입력 필드
```
rounded-lg bg-neutral-900 border border-neutral-800 px-4 py-3
focus: border-neutral-600 outline-none
인라인 검증 실패: border-red-500/50 + 아래 text-xs text-red-400 한 줄
```

### 포커스 (접근성 — 모든 인터랙티브 요소)
```
focus-visible: ring-2 ring-neutral-400 ring-offset-2 ring-offset-[#0a0a0a]
포커스 링을 제거하지 않는다 (outline-none 단독 사용 금지)
```

### 비활성 상태
```
버튼: opacity-50 cursor-not-allowed (분석 진행 중의 분석 버튼 등)
```

### 스켈레톤 (리포트 로딩)
```
rounded bg-neutral-800 animate-pulse — 리포트 섹션 형태를 따라 배치
```

### 토스트 (비차단 알림 — 히스토리 저장 실패 등)
```
하단 우측 고정, rounded-lg bg-neutral-800 border border-neutral-700 px-4 py-3 text-sm
4초 후 자동 제거. 리포트 등 주 콘텐츠를 가리지 않는다
```

### 에러 배너
```
rounded-lg border border-red-500/30 bg-red-500/10 p-4
구조: 원인 한 줄 (text-neutral-200) + 다음 행동 (액션 버튼 또는 링크)
경고(신뢰도 낮음 등)는 amber-500 계열로 동일 구조
```

### 빈 상태 (히스토리 없음 / 최초 방문)
```
중앙 정렬 허용 예외 영역. text-neutral-500 안내 한 줄 + "샘플 리포트 보기" 보조 버튼
(보조 버튼: rounded-lg border border-neutral-700 text-neutral-200 hover:bg-neutral-900 px-4 py-2
 — 첫 방문에서 리포트로 진입하는 핵심 동선이므로 텍스트 링크보다 눈에 띄게)
장식 일러스트 금지
```

### 진행 스텝퍼 (ProgressSteps)
```
3단계: ① 댓글 수집 → ② AI 분석 → ③ 리포트
완료=green-500 체크 아이콘 / 진행 중=스피너 / 대기=text-neutral-500
진행 중 단계 아래에 기존 상세(수집 카운트 n/300, 수집 통계 미리보기) 유지
aria-live="polite" 유지
```

## 레이아웃
- 전체 너비: max-w-5xl mx-auto
- 정렬: 좌측 정렬 기본. 중앙 정렬 금지 (URL 입력 히어로 영역만 예외)
- 간격: 컴포넌트 내부 gap-3~4, 리포트 섹션 간 space-y-8

## 타이포그래피
| 용도 | 스타일 |
|------|--------|
| 페이지 제목 | text-4xl font-semibold text-white |
| 카드 제목 | text-sm font-medium text-neutral-400 (uppercase tracking-wide) |
| 본문 | text-sm text-neutral-300 leading-relaxed |
| 수치 강조 (감성 %) | text-3xl font-semibold tabular-nums |

## 애니메이션
- 허용: fade-in (0.4s, 리포트 등장 시), 분석 진행 스피너, 스켈레톤 pulse, 토스트 등장/퇴장 (150ms)
- 그 외 모든 애니메이션 금지 (호버 트랜지션은 색상 150ms만 허용)

## 아이콘
- SVG 인라인, strokeWidth 1.5
- 아이콘 컨테이너(둥근 배경 박스)로 감싸지 않는다

## 마이크로카피
- 간결한 존댓말. 느낌표·이모지 사용하지 않는다
- 기술 용어 최소화: "API 쿼터" → "사용량", "401 Unauthorized" → "키가 올바르지 않습니다"
- 에러는 항상 2부 구성: ① 무슨 일이 있었나 ② 무엇을 하면 되나. 막다른 메시지 금지
- 버튼 라벨은 동사로: "분석", "다시 시도", "분석만 다시 시도", "설정 열기", "복사"
- 진행 상태는 현재형: "댓글 수집 중 (120/300)", "AI 분석 중"
- 숫자는 천 단위 구분 (1,234) · 날짜는 "2026.06.07 14:30" 형식

## 컴포넌트별 상태 체크리스트 (구현 시 누락 방지)
| 컴포넌트 | 필수 상태 |
|---|---|
| UrlInputForm | 기본 / 입력 중 검증 실패 / 분석 중(비활성+취소 버튼) |
| ProgressSteps | 3단계 스텝퍼: 수집 중(카운트) / 분석 중(수집 통계 미리보기) / 단계별 완료 체크 — aria-live="polite" |
| ReportView | 스켈레톤 / 완료(총평→KPI→차트→강점/액션→대표 댓글) / 신뢰도 경고 배너 / 샘플 배너 |
| KpiCards | 4개 카드 수치 / 부정>긍정 시 긍정률 red 표시 / 모바일 2×2 |
| SentimentChart | 도넛 + 중앙 긍정률 / 범례(개수+%) / 합계 0에서 NaN 없음 / aria-label |
| KeywordChart | TOP 10 절단 / 내림차순 / 횟수 병기 / 0개 빈 상태 |
| StrengthsCard | label+detail 2단 / 항목 수 변동(3~7개) 견딤 |
| ActionItemsCard | label+detail 2단 / 우선순위 뱃지(색+텍스트) / high 우선 정렬 |
| SettingsPanel | 키 마스킹·보기 토글 / 검증 중 / 검증 성공·실패(필드별) / 키 삭제 확인 |
| HistoryList | 빈 상태 / 목록 / 전체 삭제 확인 |
| ErrorBanner | 에러(빨강) / 경고(앰버) — 코드별 액션 버튼 |
| Toast | 등장 → 4초 → 자동 제거 |
