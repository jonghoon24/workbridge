const { test, expect, loggedInPage } = require('./helpers/fixtures');
const { ACCOUNTS, uniqueTitle } = require('./helpers/accounts');
const {
  apiLogin,
  apiSignup,
  createProject,
  applyToProject,
  acceptApplication,
  rejectApplication,
} = require('./helpers/api');

// A fresh freelancer per run: park's application count grows with every run of other specs, so
// the tab counts could not be pinned on a seed account.
let freelancerAccount;
let projects;
let applications;

test.beforeAll(async () => {
  freelancerAccount = await apiSignup({ role: 'FREELANCER', label: 'tabs' });
  const client = await apiLogin(ACCOUNTS.client.email);
  const freelancer = await apiLogin(freelancerAccount.email);
  // 지원하려면 프리랜서 프로필 필수 항목이 채워져 있어야 한다(PROFILE_INCOMPLETE)
  await freelancer.patch('/api/users/me', {
    experienceYears: 3,
    hourlyRate: 50000,
    activityCategory: '웹 개발',
    skills: ['React'],
  });

  projects = [];
  for (const label of ['탭 수락', '탭 검토', '탭 거절']) {
    projects.push(await createProject(client, { title: `${uniqueTitle(label)}-${projects.length}` }));
  }
  applications = [];
  for (const project of projects) {
    applications.push(await applyToProject(freelancer, project));
  }
  await acceptApplication(client, projects[0].id, applications[0].id);

  await client.dispose();
  await freelancer.dispose();
});

test('내 지원 현황의 상태 탭이 개수를 보여 주고 고른 상태의 지원만 보여 준다', async ({ browser, baseURL }) => {
  const { context, page } = await loggedInPage(browser, baseURL, { email: freelancerAccount.email });
  const cards = page.getByTestId('application-card');
  const tab = (name) => page.getByRole('tab', { name });

  await page.goto('/my/applications');
  await expect(page.getByRole('heading', { name: '내 지원 현황' })).toBeVisible();
  await expect(tab('전체 3')).toHaveAttribute('aria-selected', 'true');
  await expect(tab('검토 중 2')).toBeVisible();
  await expect(tab('수락됨 1')).toBeVisible();
  await expect(tab('거절됨 0')).toBeVisible();
  await expect(cards).toHaveCount(3);

  // 고른 탭에 지원이 없으면 빈 상태 문구가 보인다
  await tab('거절됨 0').click();
  await expect(tab('거절됨 0')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('거절된 지원이 없습니다')).toBeVisible();
  await expect(cards).toHaveCount(0);

  // 의뢰인이 하나를 거절하면 다시 불러온 목록의 개수가 바뀐다
  const client = await apiLogin(ACCOUNTS.client.email);
  await rejectApplication(client, projects[2].id, applications[2].id);
  await client.dispose();
  await page.reload();

  const expectations = [
    ['검토 중 1', projects[1]],
    ['수락됨 1', projects[0]],
    ['거절됨 1', projects[2]],
  ];
  for (const [name, project] of expectations) {
    await tab(name).click();
    await expect(tab(name)).toHaveAttribute('aria-selected', 'true');
    await expect(cards).toHaveCount(1);
    await expect(cards.getByRole('link', { name: project.title })).toBeVisible();
  }

  await tab('전체 3').click();
  await expect(cards).toHaveCount(3);

  await context.close();
});
