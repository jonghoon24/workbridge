const { test, expect, loggedInPage } = require('./helpers/fixtures');
const { ACCOUNTS } = require('./helpers/accounts');
const {
  apiLogin, apiSignup, createProject, applyToProject, acceptApplication,
} = require('./helpers/api');

// Fresh freelancers, because the tabs show counts: park's applications grow with every run.
// `withEach` has one application per status; `pendingOnly` has a single PENDING one.
let withEach;
let pendingOnly;
const projects = {};

/** Signs a freelancer up and fills the profile fields applying requires. */
async function freelancerWithProfile(label) {
  const account = await apiSignup({ label });
  const api = await apiLogin(account.email, account.password);
  await api.patch('/api/users/me', {
    experienceYears: 3,
    hourlyRate: 50000,
    activityCategory: '웹 개발',
    skills: ['React'],
  });
  return { account, api };
}

test.beforeAll(async () => {
  const { account: eachAccount, api: freelancer } = await freelancerWithProfile('tabs');
  const { account: pendingAccount, api: other } = await freelancerWithProfile('tabs-pending');
  withEach = eachAccount;
  pendingOnly = pendingAccount;
  const client = await apiLogin(ACCOUNTS.client.email);

  projects.pending = await createProject(client);
  projects.accepted = await createProject(client);
  projects.rejected = await createProject(client);
  await applyToProject(freelancer, projects.pending);
  const accepted = await applyToProject(freelancer, projects.accepted);
  const rejected = await applyToProject(freelancer, projects.rejected);
  await acceptApplication(client, projects.accepted.id, accepted.id);
  await client.patch(`/api/projects/${projects.rejected.id}/applications/${rejected.id}`, { status: 'REJECTED' });

  await applyToProject(other, await createProject(client));

  await Promise.all([client.dispose(), freelancer.dispose(), other.dispose()]);
});

test('내 지원 현황의 상태 탭은 개수를 보여 주고, 누르면 그 상태의 지원만 보인다', async ({ browser, baseURL }) => {
  const { context, page } = await loggedInPage(browser, baseURL, { email: withEach.email });
  try {
    await page.goto('/my/applications');
    await expect(page.getByRole('heading', { name: '내 지원 현황' })).toBeVisible();

    const all = page.getByRole('button', { name: '전체 3' });
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    const cards = page.getByTestId('application-card');
    await expect(cards).toHaveCount(3);

    const cases = [
      { tab: '검토 중 1', project: projects.pending, badge: '검토 중' },
      { tab: '수락됨 1', project: projects.accepted, badge: '수락됨' },
      { tab: '거절됨 1', project: projects.rejected, badge: '거절됨' },
    ];
    for (const { tab, project, badge } of cases) {
      const button = page.getByRole('button', { name: tab });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(all).toHaveAttribute('aria-pressed', 'false');
      await expect(cards).toHaveCount(1);
      await expect(cards.getByRole('link', { name: project.title })).toBeVisible();
      await expect(cards.getByText(badge, { exact: true })).toBeVisible();
    }

    await all.click();
    await expect(cards).toHaveCount(3);
  } finally {
    await context.close();
  }
});

test('고른 상태의 지원이 없으면 빈 상태 문구가 보인다', async ({ browser, baseURL }) => {
  const { context, page } = await loggedInPage(browser, baseURL, { email: pendingOnly.email });
  try {
    await page.goto('/my/applications');

    const cards = page.getByTestId('application-card');
    await expect(cards).toHaveCount(1);

    await page.getByRole('button', { name: '수락됨 0' }).click();
    await expect(page.getByText('해당 상태의 지원이 없습니다')).toBeVisible();
    await expect(cards).toHaveCount(0);

    await page.getByRole('button', { name: '전체 1' }).click();
    await expect(cards).toHaveCount(1);
  } finally {
    await context.close();
  }
});
