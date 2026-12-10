const { test, expect, loggedInPage } = require('./helpers/fixtures');
const { uniqueTitle } = require('./helpers/accounts');
const { apiLogin, apiSignup, createProject, applyToProject, acceptApplication } = require('./helpers/api');

test('filters applications by status and keeps the total for each filter', async ({ browser, baseURL }) => {
  const clientAccount = await apiSignup({ role: 'CLIENT', label: 'application-owner' });
  const freelancerAccount = await apiSignup({ label: 'application-filters' });
  const client = await apiLogin(clientAccount.email);
  const freelancer = await apiLogin(freelancerAccount.email);

  const pendingTitle = uniqueTitle('검토 중 프로젝트');
  const acceptedTitle = uniqueTitle('수락된 프로젝트');
  const rejectedTitle = uniqueTitle('거절된 프로젝트');
  try {
    await Promise.all([
      client.patch('/api/users/me', { companyName: 'E2E Company', businessField: '소프트웨어 개발' }),
      freelancer.patch('/api/users/me', {
        skills: ['React'],
        activityCategory: '웹 개발',
        experienceYears: 1,
        hourlyRate: 45000,
      }),
    ]);

    const pending = await createProject(client, { title: pendingTitle });
    const accepted = await createProject(client, { title: acceptedTitle });
    const rejected = await createProject(client, { title: rejectedTitle });
    await applyToProject(freelancer, pending);
    const acceptedApplication = await applyToProject(freelancer, accepted);
    const rejectedApplication = await applyToProject(freelancer, rejected);
    await acceptApplication(client, accepted.id, acceptedApplication.id);
    await client.patch(`/api/projects/${rejected.id}/applications/${rejectedApplication.id}`, {
      status: 'REJECTED',
    });
  } finally {
    await Promise.all([client.dispose(), freelancer.dispose()]);
  }

  const { context, page } = await loggedInPage(browser, baseURL, freelancerAccount);
  try {
    await page.goto('/my/applications');
    const filters = page.getByRole('group', { name: '지원 상태' });
    const all = filters.getByRole('button', { name: '전체 3', exact: true });
    const cards = page.getByTestId('application-card');
    const projectLinks = cards.getByRole('link', { name: /^\[E2E\]/ });
    const allProjects = [rejectedTitle, acceptedTitle, pendingTitle];

    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(filters.getByRole('button')).toHaveText(['전체 3', '검토 중 1', '수락됨 1', '거절됨 1']);
    await expect(projectLinks).toHaveText(allProjects);

    for (const [name, title] of [['검토 중 1', pendingTitle], ['수락됨 1', acceptedTitle], ['거절됨 1', rejectedTitle]]) {
      const filter = filters.getByRole('button', { name, exact: true });
      await filter.click();
      await expect(filters.getByRole('button', { pressed: true })).toHaveText(name);
      await expect(cards).toHaveCount(1);
      await expect(projectLinks).toHaveText([title]);
    }

    await all.focus();
    await all.press('Enter');
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(projectLinks).toHaveText(allProjects);
    await expect(filters.getByRole('button')).toHaveText(['전체 3', '검토 중 1', '수락됨 1', '거절됨 1']);
  } finally {
    await context.close();
  }
});

test('shows an empty state for each filter when there are no applications', async ({ browser, baseURL }) => {
  const account = await apiSignup({ label: 'empty-applications' });
  const { context, page } = await loggedInPage(browser, baseURL, account);
  try {
    await page.goto('/my/applications');
    const filters = page.getByRole('group', { name: '지원 상태' });
    await expect(filters.getByRole('button')).toHaveText(['전체 0', '검토 중 0', '수락됨 0', '거절됨 0']);
    await expect(page.getByText('아직 지원한 프로젝트가 없습니다', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: '프로젝트 찾기 →' })).toHaveAttribute('href', '/projects');

    for (const [name, message] of [
      ['검토 중 0', '검토 중인 지원이 없습니다'],
      ['수락됨 0', '수락된 지원이 없습니다'],
      ['거절됨 0', '거절된 지원이 없습니다'],
    ]) {
      await filters.getByRole('button', { name, exact: true }).click();
      await expect(page.getByText(message, { exact: true })).toBeVisible();
      await expect(page.getByTestId('application-card')).toHaveCount(0);
    }
  } finally {
    await context.close();
  }
});
