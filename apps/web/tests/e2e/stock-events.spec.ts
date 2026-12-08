import { test, expect } from '@playwright/test';

// Runs after inventory.spec (alphabetical, one worker): MAIN holds 37 White Chiavari Chairs.
test('event form shows live availability and saves a draft (005 quickstart 1)', async ({ page }) => {
  await page.goto('/sign-in', { waitUntil: 'networkidle' });
  await page.getByLabel('Username, email or phone').fill('owner');
  await page.getByLabel('Password').fill('e2e-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Events dashboard', level: 1 })).toBeVisible();

  await page.goto('/events/new', { waitUntil: 'networkidle' });
  await page.getByLabel('Event name').fill('Sharma–Verma wedding');
  await page.getByLabel('Venue name').fill('Palace Grounds');
  await page.getByLabel('Leaves the warehouse').fill('2027-01-10T09:00');
  // Event Start Date follows the leave date (+1 day) until it is changed; there is no end date.
  await expect(page.getByLabel('Event Start Date')).toHaveValue('2027-01-11T09:00');
  await expect(page.getByLabel('Ends')).toHaveCount(0);
  await expect(page.getByLabel('Site contact')).toHaveCount(0);
  await page.getByLabel('Event Start Date').fill('2027-01-10T18:00');
  await page.getByLabel('Expected return date').fill('2027-01-12');
  // No latitude/longitude on the form; items are added by typing and choosing a suggestion.
  await expect(page.getByLabel('Latitude')).toHaveCount(0);
  await page.getByLabel('Add item', { exact: true }).fill('chiavari');
  await page.getByRole('option', { name: /ITM-00001 · White Chiavari Chair/ }).click();
  await expect(page.getByLabel('Item', { exact: true })).toHaveValue('ITM-00001 · White Chiavari Chair');
  await expect(page.getByLabel('Quantity', { exact: true })).toBeFocused();
  await page.getByLabel('Quantity', { exact: true }).fill('50');
  await expect(page.getByTestId('avail-0-0')).toHaveText('37 available — 13 short');
  await page.getByLabel('Quantity', { exact: true }).fill('20');
  await expect(page.getByTestId('avail-0-0')).toHaveText('37 available');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('heading', { name: /Sharma–Verma wedding · EVT-\d{4}-0001/ })).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();
  // History shows who created it, with the items.
  await expect(page.getByTestId('event-history').getByText('Created the event')).toBeVisible();
  await expect(page.getByTestId('event-history').getByText('Items: White Chiavari Chair × 20')).toBeVisible();
  // The Admin edits details; items are left to the event's managers.
  await expect(page.getByRole('link', { name: 'Edit details' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit items' })).toHaveCount(0);

  // The draft appears in the "New" column of the Events dashboard, and the list view shows it too.
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByRole('region', { name: 'New' }).getByRole('link', { name: /Sharma–Verma wedding/ })).toBeVisible();
  await page.getByRole('button', { name: 'List' }).click();
  await expect(page.getByTestId('events-list').getByRole('link', { name: 'Sharma–Verma wedding' })).toBeVisible();
  await page.getByRole('button', { name: 'Board' }).click();

  // The item page lists the event under "Events using this item".
  await page.goto('/inventory', { waitUntil: 'networkidle' });
  await page.getByLabel('Choose an item').fill('chair');
  await page.getByRole('option', { name: /White Chiavari Chair/ }).click();
  await expect(page.getByTestId('item-events-current').getByRole('link', { name: /Sharma–Verma wedding/ })).toBeVisible();
});
