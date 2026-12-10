# AGENTS.md

WorkBridge(프리랜서 매칭 플랫폼)는 의뢰인(`CLIENT`)과 프리랜서(`FREELANCER`)를 잇는다. 프로젝트 탐색
→ 지원 → 계약 → 마일스톤 결제(토스페이먼츠) → 정산 → 상호 리뷰가 기본 흐름이고, 메시지, 포트폴리오,
프로젝트 추천이 붙어 있다.

npm 패키지 두 개가 따로 있다. 루트에는 `package.json`이 없으므로 커맨드는 각 패키지 안에서 실행한다.
- `workbridge-server/` — Express + Prisma + PostgreSQL API, **TypeScript**, Vercel 배포.
- `workbridge-client/` — Next.js 14 App Router, **JSX(TS 아님)**, Tailwind, Zustand.

## 커맨드

서버(`workbridge-server/`):
```bash
npm run dev                          # tsx watch, http://localhost:4000
npm run typecheck                    # src/와 test/에 tsc --noEmit
npm run lint                         # typescript-eslint. 기존 `any`는 eslint-suppressions.json에 기록
bash scripts/test-db.sh              # 로컬 workbridge_test 생성 + 마이그레이션 (URL 출력)
npm test                             # 그 실제 Postgres로 vitest (~90초). 모든 테이블을 TRUNCATE
npx vitest run test/<file>.test.ts   # 파일 하나
npx prisma migrate dev --name <name> # 새 마이그레이션 생성·적용, 클라이언트 재생성
npm run db:generate                  # 마이그레이션을 migrate deploy로만 받았을 때 클라이언트 재생성
npm run db:seed                      # 시드 데이터 (docs/SEED_DATA.md)
npm run openapi                      # openapi.json 재생성. 커밋한다(CI가 최신인지 검사)
```

클라이언트(`workbridge-client/`):
```bash
npm run dev     # http://localhost:3000 (/api/*를 :4000으로 전달)
npm run lint    # next lint
npm run build   # 클라이언트의 정합성 검사 — 단위 테스트가 없다
```
E2E는 리포지토리 루트에서 `bash scripts/e2e.sh`(Playwright, `workbridge-client/e2e/`).
앱 전체를 띄우고 확인할 때는 `run-workbridge` 스킬을 쓴다.

Codex에서는 에이전트가 localhost Postgres나 네트워크가 필요한 커맨드(테스트, `test-db.sh`, `prisma migrate dev`, E2E,
`git fetch`·`push`, `gh`)를 돌리지 못한다. 실패하면 다른 방법으로 돌아가지 말고 사용자에게 TUI에서 `!`를 붙여 돌려
달라고 한다(`docs/HARNESS.md` 3절).

## 어디를 읽을지

| 필요할 때 | 문서 |
|---|---|
| 레이어, 요청 흐름, 작업 큐, 클라이언트 구조, 환경 | `docs/ARCHITECTURE.md` |
| 엔드포인트, 요청·응답, 상태 코드와 오류 코드 | `GET /api/docs`(로컬 서버) / `workbridge-server/openapi.json` |
| 제품 결정과 그 이유, 용어, 상태 전이 / DB 불변식, 잠금, FK 삭제 동작 | `docs/domain/` / `docs/DATABASE.md` |
| 환경변수 목록과 뜻 / 값을 넣는 곳과 외부 서비스 설정 | 각 패키지의 `.env.example` / `docs/ENV.md` |
| 배포와 프로덕션 환경의 한계 | `docs/DEPLOYMENT.md` |
| 시드 계정과 화면별 시나리오 | `docs/SEED_DATA.md` |
| 문서·규칙을 어디에 둘지, 에이전트 도구별 설정 위치, 권한 설정의 이유, main 보호 / 리뷰 기준 | `docs/HARNESS.md` / `.github/REVIEW.md` |

## 구조 요약

- 서버: `src/index.ts`가 `/api/*` 라우터를 마운트하고 `export default app`(Vercel). 요청은
  `routes → controllers → services`를 거친다(`docs/ARCHITECTURE.md`).
- 데이터: `User → Project → Application → Contract → Milestone/Payment → Review`.
  `User`와 `Project`는 소프트 삭제(`deletedAt`) — 어디서나 `deletedAt: null`로 거른다.

## 경로별 규칙

`.claude/rules/*.md`에 경로마다 지킬 규칙이 있다. 적용 경로는 각 파일 머리의 `paths:`가 원본이다.
Claude Code는 맞는 파일을 읽거나 고칠 때 이 규칙을 자동으로 불러오므로 따로 읽지 않는다. 다른 에이전트는
아래 경로의 파일을 고치기 전에 해당 규칙 파일을 먼저 읽는다.

| 고치는 곳 | 먼저 읽을 규칙(`.claude/rules/`) |
|---|---|
| `workbridge-server/src/**/*.ts` | `server-layers.md`, `notifications-logging.md` |
| 서버 `src/services/`, `src/jobs/`, `src/controllers/internal.controller.ts` | 위에 더해 `jobs.md` |
| 서버 `src/services/`, `src/jobs/`, `src/schemas/`, `src/lib/{money,time,rateLimit*}.ts`, 결제·마일스톤·정산·계약 컨트롤러 | 위에 더해 `money-time.md` |
| `workbridge-server/test/**`, `vitest.config.ts` | `tests.md`. 작업·돈·시간 테스트는 `jobs.md`, `money-time.md`도 |
| `workbridge-server/prisma/**` | `prisma.md` |
| `workbridge-client/**` | `client.md` |
| `vercel.json`, `package.json`, 서버 `src/index.ts`·`src/env.ts`, `next.config.js`, `.github/workflows/**`, `.env.example` | `deploy.md` |

## 테스트

- 실패한 테스트를 통과시키려고 단언을 지우거나 약하게 바꾸지 않는다. 동작을 바꾸는 것이 요청받은 변경일 때만 테스트를 고친다.
- 기존 코드에 테스트를 붙이다가 버그로 보이는 동작을 만나면 그 동작을 단언으로 고정하지 않고 보고한다.
- 버그를 고치는 PR에는 고치기 전 코드에서 실패하는 회귀 테스트를 넣는다. 자동 테스트로 재현할 수 없으면
  그 이유와 수동 재현 절차를 PR에 적는다.

## 컨벤션

- 언어: 문서·커밋·PR·이슈·리뷰 코멘트와 작업 보고는 한국어(PR·코멘트·보고는 합니다체), 코드·식별자·테스트 이름은 영어.
- 커밋: `type(scope): 한국어 서술` — type은 `feat|fix|docs|test|refactor|style|chore|ci`, scope는 `server|client|harness|deploy`(생략 가능).

## 함정 (모르면 헷갈리기 쉬운 동작)

- 프로젝트 목록·상세 등 일부 GET은 **읽기 전용이 아니다.** 시각에 맞춰 상태를 바꿔 줄 상주 프로세스가 없어서, 읽을 때
  마감이 지난 프로젝트를 닫고 남은 지원을 거절한다(지연 스윕, `docs/domain/projects-contracts.md`). 그래서 이 GET을
  캐시하거나, 빌드 때 정적 렌더링으로 부르거나, "확인만 하려고" 프리뷰·프로덕션에 호출하면 그 환경의 데이터가 바뀐다.
  어느 핸들러인지는 `closeExpiredOpenProjects`와 `rejectPendingApplicationsForClosedProjects`의 호출처로 확인한다.
- 프로덕션에는 상주 작업 워커가 없다. GitHub Actions `jobs.yml`이 15분마다 `POST /api/internal/jobs/run`을
  부르므로 작업은 최대 15분 늦게 돈다. 지급(`JOB_PAYOUT_ENABLED`)과 메일(`JOB_EMAIL_ENABLED`) 작업은 플래그로 꺼져 있다
  (`docs/DEPLOYMENT.md` "프로덕션 환경의 한계").

## Code Review Rules

- PR을 리뷰할 때는 `.github/REVIEW.md`를 읽고 그 번호 항목을 기준으로 삼는다. 항목 위반은 P1로 다루고 지적에 `REVIEW #n`을 붙인다.
- 바뀐 파일의 경로에 해당하는 `.claude/rules/*.md`를 위 "경로별 규칙" 표에서 찾아 읽는다.
- 실제로 틀렸거나 기준을 어긴 것만 지적한다. 스타일과 취향은 지적하지 않는다.
- 리뷰 코멘트는 한국어 합니다체로 쓴다.
