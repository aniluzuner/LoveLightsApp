import { test, expect } from '@playwright/test';

const isRealDevice = Boolean(process.env.LOVELIGHTS_DEVICE_URL);

test.describe('device HTTP API', () => {
  test('reports device info that the setup flow uses', async ({ request }) => {
    const response = await request.get('/json/info');

    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(typeof body.name).toBe('string');
    expect(body.name.length).toBeGreaterThan(0);
  });

  test('lists nearby Wi-Fi networks in the shape the app expects', async ({ request }) => {
    const response = await request.get('/json/net');

    expect(response.ok()).toBeTruthy();
    const { networks } = await response.json();
    expect(Array.isArray(networks)).toBe(true);
    for (const network of networks) {
      expect(typeof network.ssid).toBe('string');
      expect(typeof network.rssi).toBe('number');
      expect(typeof network.bssid).toBe('string');
    }
  });

  test('serves the control page in a browser', async ({ page }) => {
    await page.goto('/?sliders');

    await expect(page).toHaveTitle(/LoveLights/);
    await expect(page.getByLabel('Brightness')).toBeVisible();
  });
});

test.describe('Wi-Fi provisioning', () => {
  // Posting credentials would reconfigure a real device, so this only runs against the mock.
  test.skip(isRealDevice, 'Skipped on real hardware to avoid changing its Wi-Fi settings.');

  test('accepts the form-encoded settings the app sends', async ({ request }) => {
    const form = new URLSearchParams({
      CS0: 'HomeNetwork',
      PW0: 'hunter2',
      CM: 'lovelightskitchen',
      AC: '1',
      AB: '0',
    });

    const response = await request.post('/settings/wifi', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      data: form.toString(),
    });

    expect(response.ok()).toBeTruthy();
    const received = await (await request.get('/__mock__/last-settings')).json();
    expect(received).toMatchObject({ CS0: 'HomeNetwork', CM: 'lovelightskitchen' });
  });
});
