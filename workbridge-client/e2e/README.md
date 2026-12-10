# E2E 테스트 (Playwright)

핵심 흐름을 실제 서버·DB에 대고 브라우저로 확인한다. 스펙 파일 하나가 흐름 하나다(예: 로그인은 `auth.spec.js`, 지원은 `apply.spec.js`). 흐름 목록은 이 폴더의 `*.spec.js` 파일 이름이다.

```bash
bash scripts/e2e.sh                 # 리포지토리 루트에서. DB 생성·마이그레이션·시드 → 서버 :4002, 클라이언트 :3002 → 테스트 → 종료
bash scripts/e2e.sh e2e/apply.spec.js --headed   # 뒤의 인자는 playwright test로 넘어간다
E2E_SKIP_SEED=1 bash scripts/e2e.sh # 시드 없이 같은 DB로 다시 돌린다(재실행 확인)
```

- DB는 `workbridge_e2e`다(`E2E_DB` 또는 `E2E_DATABASE_URL`로 바꾼다). **시드가 모든 테이블을 비우므로** 개발 DB 같은 다른 DB를 가리키지 않는다.
- 포트는 `E2E_SERVER_PORT`와 `E2E_CLIENT_PORT`로 바꾼다. 클라이언트는 기본으로 `next dev`로 뜨고, `CI=true`이거나 `E2E_CLIENT_MODE=prod`이면 `next build && next start`로 뜬다. 변수 전체는 `scripts/e2e.sh` 머리 주석에 있다.
- 서버와 클라이언트가 이미 떠 있으면 `cd workbridge-client && E2E_BASE_URL=http://localhost:3002 npm run e2e`로 테스트만 돌린다.
- **`E2E_BASE_URL`은 로컬 주소(`localhost`, `127.0.0.1`)만 받는다.** 스펙이 `[E2E]` 프로젝트·계약을 실제로 만들기 때문에, 배포된 주소를 가리키면 그 환경의 DB에 테스트 데이터가 남는다. 프로덕션 주소로는 돌리지 않는다. 버려도 되는 환경에서만 `E2E_ALLOW_REMOTE=1`을 함께 준다.
- 각 스펙은 `beforeAll`에서 API(`helpers/api.js`)로 새 프로젝트·지원·계약을 만들고 화면으로만 확인한다. 시드 행을 바꾸지 않으므로 같은 DB에서 몇 번이고 다시 돌릴 수 있다. 계정 자체를 바꾸는 `account`, 프로필 값을 바꾸는 `public-profile`, 지원 개수를 세는 `my-applications-tabs`는 시드 계정 대신 `apiSignup()`으로 매번 새로 가입한 계정을 쓴다. 새 프리랜서가 지원하려면 `PATCH /api/users/me`로 프로필 필수 항목(기술, 활동 분야, 경력, 시급)을 먼저 채운다.
- `helpers/fixtures.js`의 `clientPage`(kim)·`freelancerPage`(park)는 각자 브라우저 컨텍스트로 로그인된 페이지이고, `confirm`/`alert`는 자동 수락하며 메시지를 `page.dialogs`에 남긴다. 다른 시드 계정이 필요하면 같은 파일의 `loggedInPage(browser, baseURL, { email })`로 로그인된 페이지를 만든다.
- 실패하면 `workbridge-client/playwright-report/`(HTML 리포트)와 `test-results/`(trace, 스크린샷, `e2e-logs/`의 서버·클라이언트 로그)를 본다. CI는 이 둘을 아티팩트로 올린다.
