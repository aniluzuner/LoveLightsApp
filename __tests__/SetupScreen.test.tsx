/**
 * @format
 */
import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react-native';
import SetupScreen from '../src/screens/SetupScreen';

const INFO_URL = 'http://4.3.2.1/json/info';
const NET_URL = 'http://4.3.2.1/json/net';
const WIFI_URL = 'http://4.3.2.1/settings/wifi';

const jsonResponse = (body: unknown, ok = true, status = 200) => ({
  ok,
  status,
  json: async () => body,
});

const deviceInfo = jsonResponse({ name: 'LoveLights Kitchen' });
const networks = jsonResponse({
  networks: [
    { ssid: 'Home', rssi: -70, bssid: 'aa:aa' },
    { ssid: 'Cafe', rssi: -60, bssid: 'bb:bb' },
    { ssid: 'Home', rssi: -50, bssid: 'cc:cc' },
  ],
});

/** Routes fetch calls by URL. Unknown URLs fail, so unexpected requests surface in tests. */
function mockDevice(routes: Record<string, (init?: RequestInit) => unknown>) {
  const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
    const route = routes[url];
    if (!route) throw new Error(`Unexpected request: ${url}`);
    return route(init);
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const renderSetup = () => {
  const onSetupComplete = jest.fn();
  const onCancel = jest.fn();
  render(<SetupScreen onSetupComplete={onSetupComplete} onCancel={onCancel} />);
  return { onSetupComplete, onCancel };
};

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => {
  alertSpy.mockRestore();
});

describe('SetupScreen: device discovery', () => {
  it('waits on the device access point while it is unreachable', async () => {
    const fetchMock = mockDevice({ [INFO_URL]: () => { throw new Error('offline'); } });

    renderSetup();

    expect(screen.getByText(/Lütfen eklemek istediğiniz LoveLights cihazının/)).toBeOnTheScreen();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(INFO_URL));
    expect(screen.queryByText(/Cihaz Bulundu/)).not.toBeOnTheScreen();
  });

  it('moves to network selection once the device responds', async () => {
    mockDevice({ [INFO_URL]: () => deviceInfo, [NET_URL]: () => networks });

    renderSetup();

    expect(await screen.findByText('Cihaz Bulundu: LoveLights Kitchen')).toBeOnTheScreen();
  });

  it('lists each SSID once, keeping the strongest signal', async () => {
    mockDevice({ [INFO_URL]: () => deviceInfo, [NET_URL]: () => networks });

    renderSetup();

    expect(await screen.findByText('Home (-50 dBm)')).toBeOnTheScreen();
    expect(screen.getByText('Cafe (-60 dBm)')).toBeOnTheScreen();
    expect(screen.queryByText('Home (-70 dBm)')).not.toBeOnTheScreen();
  });

  it('retries the network scan and alerts when no networks are found', async () => {
    jest.useFakeTimers();
    try {
      mockDevice({
        [INFO_URL]: () => deviceInfo,
        [NET_URL]: () => jsonResponse({ networks: [] }),
      });

      renderSetup();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(20_000);
      });

      expect(alertSpy).toHaveBeenCalledWith('Uyarı', 'Çevrede WiFi ağı bulunamadı.');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('SetupScreen: credentials', () => {
  const selectNetwork = async (ssid: string) => {
    fireEvent.press(await screen.findByText(new RegExp(`^${ssid} \\(`)));
  };

  beforeEach(() => {
    mockDevice({ [INFO_URL]: () => deviceInfo, [NET_URL]: () => networks });
  });

  it('shows the chosen network on the password step', async () => {
    renderSetup();
    await selectNetwork('Cafe');

    expect(screen.getByText('Seçilen Ağ: Cafe')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('WiFi Şifresini Girin')).toBeOnTheScreen();
  });

  it('asks for a password before sending anything', async () => {
    renderSetup();
    await selectNetwork('Cafe');

    fireEvent.press(screen.getByText('Ağa Bağlan'));

    expect(alertSpy).toHaveBeenCalledWith('Hata', 'Lütfen WiFi şifrenizi girin.');
  });

  it('sends encoded credentials and completes setup with a device id derived from the name', async () => {
    const fetchMock = mockDevice({
      [INFO_URL]: () => deviceInfo,
      [NET_URL]: () => networks,
      [WIFI_URL]: () => jsonResponse({}),
    });
    const { onSetupComplete } = renderSetup();
    await selectNetwork('Cafe');

    fireEvent.changeText(screen.getByPlaceholderText('WiFi Şifresini Girin'), 'hunter2');
    fireEvent.press(screen.getByText('Ağa Bağlan'));

    expect(await screen.findByText('✅ WiFi bilgileri gönderildi')).toBeOnTheScreen();

    const wifiCall = fetchMock.mock.calls.find(([url]) => url === WIFI_URL);
    const body = new URLSearchParams(wifiCall?.[1]?.body as string);
    expect(body.get('CS0')).toBe('Cafe');
    expect(body.get('PW0')).toBe('hunter2');
    expect(body.get('CM')).toBe('lovelightskitchen');

    fireEvent.press(screen.getByText('Tamam'));
    expect(onSetupComplete).toHaveBeenCalledWith({
      id: 'lovelightskitchen',
      name: 'LoveLights Kitchen',
    });
  });

  it('keeps the password step and alerts when the device rejects credentials', async () => {
    mockDevice({
      [INFO_URL]: () => deviceInfo,
      [NET_URL]: () => networks,
      [WIFI_URL]: () => jsonResponse({}, false, 500),
    });
    renderSetup();
    await selectNetwork('Cafe');

    fireEvent.changeText(screen.getByPlaceholderText('WiFi Şifresini Girin'), 'hunter2');
    fireEvent.press(screen.getByText('Ağa Bağlan'));

    await waitFor(() =>
      expect(alertSpy).toHaveBeenCalledWith(
        'Hata',
        'WiFi bilgileri cihaza iletilemedi. Lütfen tekrar deneyin.',
      ),
    );
    expect(screen.getByPlaceholderText('WiFi Şifresini Girin')).toBeOnTheScreen();
  });

  it('returns to network selection from the password step', async () => {
    renderSetup();
    await selectNetwork('Cafe');

    fireEvent.press(screen.getByText('Farklı Ağ Seç'));

    expect(await screen.findByText('Home (-50 dBm)')).toBeOnTheScreen();
  });

  it('calls onCancel from the discovery step', async () => {
    const { onCancel } = renderSetup();

    fireEvent.press(screen.getByText('İptal'));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
