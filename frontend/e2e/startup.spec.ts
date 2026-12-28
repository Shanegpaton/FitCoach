import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => {
  await context.route('https://api.example.com/**', route => route.abort());
});

for (const cached of [true, false]) {
  test(`a stalled session refresh opens ${cached ? 'cached workouts' : 'sign-in'}`, async ({ page }) => {
    await page.addInitScript(cached => {
      localStorage.setItem('sb-fitcoach-e2e-auth-token', JSON.stringify({
        access_token: 'test-token', refresh_token: 'test-refresh', expires_at: 1, user: { id: 'startup-user' },
      }));
      if (cached) localStorage.setItem('fitcoach:https://fitcoach-e2e.supabase.co:last-user', 'startup-user');
    }, cached);
    const refreshUrl = /\/auth\/v1\/token\?grant_type=refresh_token/;
    await page.route(refreshUrl, () => {});
    const refresh = page.waitForRequest(refreshUrl);
    await page.goto('/');
    await refresh;

    if (cached) {
      await page.getByRole('button', { name: 'Skip for now' }).click({ timeout: 6000 });
      await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
      await expect(page.getByText('Offline access for this account.', { exact: false })).toBeVisible();
      await page.getByRole('link', { name: 'Create a plan', exact: true }).click();
      await page.getByRole('button', { name: 'New plan', exact: true }).click();
      await page.getByLabel('Plan name', { exact: true }).fill('Offline plan');
      await page.getByLabel('Workout name', { exact: true }).fill('Offline workout');
      await page.getByRole('combobox', { name: 'Schedule', exact: true }).selectOption('rotation');
      await page.getByRole('button', { name: 'Add exercise', exact: true }).click();
      await page.getByRole('dialog', { name: 'Choose an exercise' }).getByRole('button', { name: /Barbell squat/ }).click();
      await page.getByRole('button', { name: 'Save plan', exact: true }).click();
      await page.getByRole('link', { name: 'Today', exact: true }).click();
      await page.getByRole('button', { name: 'Start workout', exact: true }).click();
      await page.getByRole('spinbutton', { name: 'Weight set 1 Barbell squat', exact: true }).fill('100');
      await page.getByRole('spinbutton', { name: 'Reps set 1 Barbell squat', exact: true }).fill('8');
      const loggedSet = page.getByRole('button', { name: 'Uncomplete set 1 Barbell squat', exact: true });
      await page.getByRole('button', { name: 'Complete set 1 Barbell squat', exact: true }).click();
      await expect(loggedSet).toBeVisible();
      await page.reload();
      await expect(loggedSet).toBeVisible();
      await expect(page.getByRole('spinbutton', { name: 'Weight set 1 Barbell squat', exact: true })).toHaveValue('100');
    } else {
      await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled({ timeout: 5000 });
      await expect(page.getByRole('alert')).toContainText('Sign-in is taking longer than expected.');
    }
  });
}

for (const blocked of ['legacy', 'account'] as const) {
  test(`a stalled ${blocked} database shows ${blocked === 'legacy' ? 'the app' : 'a storage retry'}`, async ({ page }) => {
    await page.addInitScript(blocked => {
      localStorage.setItem('sb-fitcoach-e2e-auth-token', JSON.stringify({
        access_token: 'test-token', refresh_token: 'test-refresh', expires_at: 4102444800, user: { id: 'startup-user' },
      }));
      const open = IDBFactory.prototype.open;
      const blockedName = blocked === 'legacy' ? 'fitcoach-v1' : 'fitcoach-user-startup-user';
      IDBFactory.prototype.open = function (name, version) {
        // Simulate a browser that delivers neither success nor error.
        return name === blockedName ? new EventTarget() as IDBOpenDBRequest : open.call(this, name, version);
      };
    }, blocked);
    await page.goto('/');

    if (blocked === 'legacy') {
      await page.getByRole('button', { name: 'Skip for now' }).click({ timeout: 3500 });
      await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    } else {
      await expect(page.getByRole('heading', { name: 'Couldn’t open workout storage' })).toBeVisible({ timeout: 6000 });
      await expect(page.getByRole('button', { name: 'Retry' })).toBeEnabled();
    }
  });
}
