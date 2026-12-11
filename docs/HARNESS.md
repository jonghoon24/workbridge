# 하네스 구성

이 리포지토리는 Claude Code와 Codex CLI 두 에이전트 도구로 작업한다. 하네스 파일은 두 도구가 함께 쓰고,
한 도구만 읽는 형식인 것만 도구별로 둔다.
이 문서는 하네스에 관한 사실 중 다른 곳에 둘 수 없는 것만 적는다.
지시문, 훅의 동작, 스킬의 절차, 워크플로의 동작은 각 파일이 원본이다.

## 1. 어디에 무엇을 적는가

사실 하나에는 집 하나를 둔다. 집은 그 사실이 설명하는 대상에 가장 가까운 곳이다.
코드 주석, 설정 파일 주석, 문서 순으로 고르고, 다른 곳에서는 그 집을 링크한다.

- `AGENTS.md`는 모든 세션의 에이전트가 매번 읽는 지도다. 커맨드, 언제 어떤 문서를 읽을지, 컨벤션, 경로와 상관없이 걸리는 함정만 둔다.
  `CLAUDE.md`는 Claude Code가 `AGENTS.md`를 읽게 하는 import(`@AGENTS.md`)다. Claude Code에만 해당하는 지시만 여기에 더한다.
- `.claude/rules/*.md`는 경로별 규칙이다. Claude Code에서는 `paths:`에 맞는 파일을 읽거나 고칠 때만 컨텍스트에 들어온다.
  그런 파일을 읽기 전에는 rule이 보이지 않는다. Codex에는 같은 기능이 없어서 `AGENTS.md` "경로별 규칙" 표를 보고
  에이전트가 직접 읽는다. rule을 더하거나 `paths:`를 바꾸면 그 표도 고친다.
  rule에는 그 경로에서 할 일과 하지 말 일을 명령문으로 쓴다. 명령마다 한 줄 이유와 `docs/` 링크를 단다.
  서버 파일 하나를 고치면 여러 rule이 함께 들어온다. 그래서 같은 규칙은 한 파일에만 둔다.
- `docs/`는 코드 옆에 둘 수 없는 것을 서술한다. 여러 파일에 걸친 "왜", 리포지토리 밖의 운영 지식, 제품 결정과 그 이유가 여기 온다. rules의 명령문은 다시 적지 않고 링크한다.
- `.github/REVIEW.md`는 로컬 `pre-pr-review` 스킬과 사람 리뷰어가 함께 읽는 리뷰 기준이다. 항목 번호는 `REVIEW #n`으로 참조되므로 바꾸지 않는다.
- 스킬(`.agents/skills/`)은 여러 단계를 거치는 절차를 담는다. 언제 쓰는지는 `description`이 말한다. 본문은 두 도구에서
  모두 따를 수 있게 쓰고, 도구마다 방법이 다른 단계만 나눠 적는다.
- 훅과 워크플로가 무엇을 왜 하는지는 그 파일의 머리 주석이 원본이다. 훅 스크립트는 `jq`가 있어야 돈다.
  Stop 훅은 정적 검사만 돌리고 테스트 스위트는 돌리지 않는다. 스위트는 실제 Postgres가 필요하다.
- 상수, 한도, 개수, 목록 같은 코드의 값은 문서에 옮겨 적지 않는다. 상수 이름이나 파일을 가리킨다.
- 도구가 막을 수 있는 규칙은 도구에 둔다.
  코드 패턴 규칙은 텍스트 패턴을 보는 훅이 아니라 ESLint에 둔다.
  ESLint는 AST를 보므로 주석과 문자열에 오탐하지 않는다.
  또 에디터, Stop 훅, CI에서 사람과 에이전트에게 똑같이 걸린다.

## 2. 도구별 위치

| 종류 | 원본 | Claude Code가 읽는 곳 | Codex가 읽는 곳 |
|---|---|---|---|
| 지시문 | `AGENTS.md` | `CLAUDE.md`의 `@AGENTS.md` | `AGENTS.md` |
| 경로별 규칙 | `.claude/rules/*.md` | 같은 파일(`paths:`로 자동) | `AGENTS.md` "경로별 규칙" 표를 보고 직접 |
| 스킬 | `.agents/skills/` | `.claude/skills`(`.agents/skills`를 가리키는 링크) | 같은 폴더 |
| 훅 | `.claude/hooks/*.sh` | `.claude/settings.json`의 `hooks` | `.codex/hooks.json` |
| 권한 | 도구별 | `.claude/settings.json`의 `permissions` | `.codex/config.toml`의 권한 프로필(파일), `.codex/rules/workbridge.rules`(커맨드) |

- `CLAUDE.md`를 지우고 Claude Code가 `AGENTS.md`를 직접 읽게 두지 않는다. 그 방식은 `CLAUDE.md`나 `CLAUDE.local.md`가
  하나라도 있으면 꺼지므로, `CLAUDE.local.md`를 둔 개발자에게서 팀 지시문이 빠진다.
- 스킬의 실제 파일은 `.agents/skills/`에 두고 Claude Code는 링크인 `.claude/skills`로 읽는다. Codex 샌드박스는 `.agents/`와
  `.codex/`를 읽기 전용으로 보호하므로 Codex가 스킬을 고칠 때는 승인을 거친다. 링크는 git이 심볼릭 링크로 저장하므로
  Windows 체크아웃에는 `core.symlinks`가 필요하다.
- 스킬 프런트매터의 `allowed-tools`, `argument-hint`는 Claude Code만 쓴다. Codex는 무시한다.
- 훅 스크립트 하나가 두 도구의 입력을 함께 읽는다(입력 모양은 `protect-migrations.sh` 머리 주석). 두 도구 모두 셸로
  쓴 파일(`sed -i`, 리다이렉트)은 편집 훅에 걸리지 않는다. 커밋된 마이그레이션은 CI가 최종으로 막는다.

## 3. Codex 처음 설정

클론마다 한 번 한다.

1. 리포지토리 루트에서 `codex`를 띄우고 "Trust this folder?"에서 "Trust and continue"를 고른다.
2. 이어서 뜨는 "Hooks need review"에서 훅 세 개를 검토하고 신뢰한다(나중에는 `/hooks`).

- `.codex/`(설정, 권한 프로필, 규칙, 훅)는 신뢰한 프로젝트에서만 로드된다. 신뢰하지 않으면 통째로 빠지고
  `codex exec`는 "Untrusted project-local configuration is disabled" 경고만 낸다. `AGENTS.md`와 스킬은 신뢰와 상관없이 읽힌다.
- 훅 신뢰는 클론 경로와 훅 정의의 해시로 `~/.codex/config.toml`에 기록된다. `.codex/hooks.json`이 바뀌면 다시 신뢰한다.
  TUI는 신뢰하지 않은 훅을 알려 주지만 `codex exec`는 경고 없이 건너뛴다.
- `git worktree`로 만든 작업 폴더에서는 Codex가 훅 정의를 그 폴더가 아니라 메인 체크아웃의 `.codex/hooks.json`에서
  읽는다. 메인 체크아웃이 이 파일이 없는 브랜치에 있으면 worktree에서도 훅이 돌지 않는다. 훅이 부르는 스크립트는
  worktree의 것이다.
- 개인 `~/.codex/config.toml`이나 고른 프로필에 `sandbox_mode`가 있거나 `--sandbox`/`-s`로 띄우면 권한 프로필이
  꺼져 `.env`가 읽힌다. `sandbox_mode`는 두지 않는다.
- TUI의 `/permissions`에서 모드를 골라도 권한 프로필이 꺼진다. Approve for me를 쓰려면 개인 `~/.codex/config.toml`에
  `approvals_reviewer = "auto_review"`를 적는다.
- 권한 프로필은 네트워크와 localhost를 열고 `.codex/config.toml`에 적은 env 파일 읽기를 막는다. 서버 테스트,
  `test-db.sh`, `npm run openapi`, `gh`는 샌드박스 안에서 돈다. Prisma가 `.env`를 열다 찍는 `EPERM`은 무시해도 된다.
  원격에 쓰는 커맨드와 `psql`은 규칙이 승인을 묻는다(4절).
- env 파일은 글롭이 아니라 경로로 하나씩 적고, env 파일을 새로 두면 목록에 추가한다. `**/.env` 같은 글롭은
  워크스페이스 안의 모든 폴더 삭제와 이름 바꾸기를 막는다.
- `.git`은 샌드박스 안에서 읽기 전용이다. `git fetch`, `add`, `commit`, `push`는 권한 상승을 승인받아 돌린다.
- env 파일을 막는 동안에는 승인한 커맨드도 샌드박스 안에서 돈다. 그래서 `.env`가 필요한 커맨드(개발 서버,
  `prisma migrate dev`, `npm run db:seed`)와 브라우저를 띄우는 커맨드(E2E, 스크린샷, `npx playwright cli`)는 에이전트가
  돌리지 못한다. 브라우저는 macOS 샌드박스 안에서 뜨지 않는다. 이런 커맨드는 개발자가 TUI에서 `!`를 앞에 붙여
  돌리거나(샌드박스 밖에서 돌고 결과가 대화에 남는다) 터미널에서 돌린다.
- Codex CLI 0.172(macOS)에서 확인한 동작이다. 버전을 올려 달라지면 이 항목들과 4절 표의 Codex 열을 고친다.

## 4. 권한 규칙의 이유

목록의 원본은 Claude Code는 `.claude/settings.json`의 `permissions`, Codex는 `.codex/config.toml`의 권한 프로필과
`.codex/rules/workbridge.rules`다. JSON에는 주석을 달 수 없어서 묶음별 이유를 여기 적는다.
어떤 상황에서도 필요 없는 것은 `deny`(Codex `forbidden`)에 둔다. 가끔 필요하지만 되돌리기 어려운 것은 `ask`(Codex `prompt`)에
두고, 실행할 때마다 사람이 승인한다. 가끔 필요한 것까지 `deny`에 두면 막힌 에이전트가 다른 커맨드로 돌아가려 한다.

| 묶음 | 이유 | Codex에서 |
|---|---|---|
| deny: `.env` 계열 Read | 서버 `.env`에 JWT 비밀키, 외부 서비스 키, DB 접속 문자열이 있다. Read deny는 같은 파일의 Edit/Write와 Bash의 `grep … .env`도 막으므로 `.env`는 사람이 만든다. `.env.example`은 걸리지 않는다. | 권한 프로필이 `.codex/config.toml`에 경로로 적은 env 파일을 에이전트가 돌리는 모든 프로세스와 파일 편집에서 막는다. `cat`이든 `dotenv`든 읽지 못한다. 글롭으로 적지 않는 이유는 3절. |
| deny: `migrate reset`, `--force-reset`, `--accept-data-loss` | 스키마와 데이터를 통째로 지운다. 스키마는 새 마이그레이션으로만 바꾼다. | `forbidden`. `prisma migrate reset`과 `npx` 형태, `db push` 바로 뒤에 온 두 플래그만 잡는다. |
| deny: 강제 push | 공유 브랜치의 히스토리를 덮어쓴다. `main`은 5절의 ruleset도 막고, 이 규칙은 기능 브랜치까지 막는다. | `forbidden`. `git push`나 `git push origin` 바로 뒤의 `-f`·`--force`·`--force-with-lease`만 잡는다. 다른 위치의 강제 플래그는 `git push` 전체에 건 `prompt`가 묻는다. |
| deny: `vercel pull`, `vercel env pull` | 프로덕션 비밀값을 로컬 파일로 내려받는다. 그 파일은 `.env` deny 밖에 놓일 수 있다. | `forbidden`. `vercel`과 `npx vercel` 형태. |
| ask: `dropdb`, `DROP TABLE`·`DATABASE`·`SCHEMA`, `TRUNCATE` | 병렬 작업이 만든 로컬 DB를 정리할 때는 필요하지만, 잘못 겨누면 데이터를 잃는다. 테스트 DB는 테스트 코드의 `resetDb()`가 비운다. | `dropdb`와 `psql` 전체를 `prompt`. SQL 문은 인자 안에 있어 규칙으로 못 가른다. 테스트는 `psql`을 거치지 않고 Prisma로 DB를 비우므로 묻지 않고 돈다. |
| ask: `supabase.co`, `supabase.com` | Preview와 Production의 DB와 저장소가 Supabase에 있다. 원격 마이그레이션과 데이터 작업은 워크플로로 하고, 커맨드로 직접 접속할지는 사람이 그때마다 정한다. | `psql`은 위의 `prompt`가 묻는다. 호스트명은 규칙으로 못 잡아서 `curl` 같은 다른 커맨드로 Supabase에 닿는 것은 묻지 않는다. 키는 `.env`에만 있어서 에이전트가 인증된 요청을 보내지 못한다. |
| ask: `gh workflow run` | 수동으로 실행하는 워크플로는 모두 원격 DB나 저장소를 바꾼다. `seed.yml`은 모든 테이블을 비운다. 워크플로의 `confirm` 입력은 에이전트도 넣을 수 있어서 승인을 따로 받는다. | `prompt`. |
| ask: `vercel … --prod`, `vercel promote`, `vercel rollback`, `vercel env …` | 프로덕션 배포는 보통 `main` 머지와 Vercel Git 연동으로 한다. 손으로 프로덕션에 배포·승격·롤백하거나 환경변수를 바꿀 때만 승인한다. | `vercel`과 `npx vercel` 전체를 `prompt`. 플래그 위치가 정해져 있지 않아서다. |
| allow: 검사 커맨드, `npm run openapi`, 읽기 전용 git·gh | 고치고 검사하는 루프가 매번 승인을 묻지 않게 한다. `npm run openapi`는 DB·환경변수·네트워크 없이 `openapi.json` 한 파일만 다시 쓴다. | 규칙 없음. 검사, 서버 테스트, 읽는 git·gh는 샌드박스 안에서 묻지 않고 돈다. E2E는 샌드박스 안에서 브라우저가 뜨지 않고 allow 규칙으로도 샌드박스를 벗어나지 못해서(3절) 규칙을 두지 않는다. |

- 쓰는 git(commit, push 등), `gh pr create`, `prisma migrate dev`는 allow에 일부러 넣지 않았다. 실행할 때 사람이 승인한다.
  Codex는 샌드박스 안 커맨드를 묻지 않고 돌리므로 같은 효과를 규칙으로 낸다. `git push`, PR·이슈를 만들거나 바꾸거나
  코멘트하는 `gh pr`·`gh issue` 하위 커맨드, `gh run rerun`·`cancel`, `gh api`·`release`·`repo`·`secret`·`variable`·`label`
  전체가 `prompt`다. `gh api`는 메서드가 `-X` 플래그라 읽기와 쓰기를 가르지 못한다. `git commit`은 `.git` 쓰기 승인을
  거치고, `prisma migrate dev`는 `.env`가 필요해 개발자가 돌린다(3절).
- 두 도구의 커맨드 규칙은 커맨드 텍스트만 본다. `bash -c '…'`처럼 셸을 한 번 더 감싸 부르면 Claude Code의 Bash 규칙도,
  Codex의 `forbidden`도 걸리지 않는다. 보안 경계가 아니라 흔한 실수를 막는 장치다.
- Claude Code의 deny와 ask의 Bash 패턴은 앞뒤가 `*`인 문자열 포함 패턴이다. 그래서 `grep -rn TRUNCATE` 같은 검색도 걸린다. 검색은 Grep 툴로 한다.
- Codex의 규칙은 문자열 포함이 아니라 argv 앞부분을 비교한다. 위 표에서 "만 잡는다"고 적은 나머지 형태는 Codex에서
  막히지 않는다. Codex 훅은 `ask`를 표현하지 못해서 문자열 패턴을 흉내 내는 Bash 훅은 두지 않는다.
- 한 커맨드가 ask와 deny에 함께 걸리면 deny가 이긴다(Codex도 `forbidden` > `prompt`). 예를 들어 `vercel env pull`은 ask의 `*vercel env *`에도 맞지만 거부된다.
- Claude Code의 allow는 워크스페이스를 신뢰한 뒤에만 적용되고 deny와 ask는 항상 적용된다. Codex는 `forbidden`까지
  포함한 프로젝트 규칙 전체가 신뢰한 뒤에만 적용된다.
- 개인 설정의 `approvals_reviewer`가 `auto_review`이면 Codex의 `prompt`와 권한 상승 요청을 사람 대신 검토 모델이 승인한다.
- 규칙을 고치면 `codex execpolicy check --rules .codex/rules/workbridge.rules -- <커맨드>`로 확인한다. 각 규칙의
  `match`·`not_match` 예시는 Codex가 규칙을 읽을 때 검사한다.

## 5. `main` 보호

리포지토리 ruleset "main 보호"가 `main`을 지킨다. 이 설정은 GitHub에만 있고 리포지토리 파일에는 없다.

- `main`은 PR로만 바뀐다. 협업자가 한 명이라 필요한 승인 수는 0이다.
- `main`의 삭제와 강제 push를 막는다. 관리자를 포함해 아무도 우회할 수 없다.
- 머지 전에 필수 체크 세 개가 통과해야 한다. `ci.yml`의 `workbridge-server`와 `workbridge-client`, `e2e.yml`의 `playwright (chromium)`이다.

## 6. 팀이 공유하는 것 / 내 컴퓨터에만 두는 것

| | Claude Code | Codex |
|---|---|---|
| 팀이 공유(커밋) | `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, `.claude/{rules,hooks}/`, `.claude/skills`(링크) | `AGENTS.md`, `.codex/config.toml`, `.codex/rules/`, `.codex/hooks.json`, `.agents/skills/` |
| 내 컴퓨터에만 | `.claude/settings.local.json`, `CLAUDE.local.md`, `~/.claude/` | `~/.codex/config.toml`, `~/.codex/AGENTS.md`, `~/.codex/rules/` |

- `.gitignore`는 `.claude/`, `.codex/`, `.agents/`에서 위 공유 파일만 추적하고, `CLAUDE.local.md`와 `AGENTS.override.md`를 무시한다.
- Codex에는 프로젝트별 개인 파일이 없다. `AGENTS.override.md`는 같은 폴더의 `AGENTS.md`에 덧붙지 않고 그 파일을
  대신하므로 쓰지 않는다. 개인 지시는 `~/.codex/AGENTS.md`, 개인 설정은 `~/.codex/config.toml`에 둔다.
- Codex TUI에서 "다시 묻지 않기"를 고르면 그 커맨드가 `~/.codex/rules/default.rules`에 기록된다. 팀이 함께 쓸 규칙이면
  `.codex/rules/workbridge.rules`로 옮긴다.
