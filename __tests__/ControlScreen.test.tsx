/**
 * @format
 */
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import Zeroconf from 'react-native-zeroconf';
import { WebView } from 'react-native-webview';
import ControlScreen from '../src/screens/ControlScreen';
import type { DeviceData } from '../src/screens/SetupScreen';

const PING_INTERVAL = 5000;
const SCAN_TIMEOUT = 15000;

// ControlScreen creates one Zeroconf instance at module load. Capture it before any
// mock is cleared, because clearing mock results would drop this reference.
type ZeroconfDouble = { emit: (event: string, service: unknown) => boolean; scan: jest.Mock; stop: jest.Mock };
const zeroconf = jest.mocked(Zeroconf).mock.results[0].value as unknown as ZeroconfDouble;

const withIp: DeviceData = { id: 'kitchen', name: 'Kitchen', ip: '192.168.1.50' };
const withoutIp: DeviceData = { id: 'kitchen', name: 'Kitchen' };

const renderControl = (device: DeviceData) => {
  const onBack = jest.fn();
  const onIpResolved = jest.fn();
  render(<ControlScreen device={device} onBack={onBack} onIpResolved={onIpResolved} />);
  return { onBack, onIpResolved };
};

const lastWebViewUri = () =>
  (jest.mocked(WebView).mock.calls.at(-1)?.[0] as { source: { uri: string } } | undefined)?.source.uri;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  globalThis.fetch = jest.fn(async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;
});

afterEach(() => {
  jest.useRealTimers();
});

describe('ControlScreen: known device', () => {
  it('loads the device control page directly when the IP is already known', () => {
    renderControl(withIp);

    expect(lastWebViewUri()).toBe('http://192.168.1.50/?sliders');
    expect(zeroconf.scan).not.toHaveBeenCalled();
  });

  it('calls onBack from the Geri button', () => {
    const { onBack } = renderControl(withIp);

    fireEvent.press(screen.getByText('Geri'));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('ControlScreen: mDNS discovery', () => {
  it('scans for the HTTP service while the device IP is unknown', () => {
    renderControl(withoutIp);

    expect(screen.getByText('Kitchen cihazı ağda aranıyor...')).toBeOnTheScreen();
    expect(zeroconf.scan).toHaveBeenCalledWith('http', 'tcp', 'local.');
  });

  it('resolves the device by name and prefers the IPv4 address', async () => {
    const { onIpResolved } = renderControl(withoutIp);

    await act(async () => {
      zeroconf.emit('resolved', {
        name: 'Kitchen.local',
        addresses: ['fe80::1', '192.168.1.77'],
      });
    });

    expect(onIpResolved).toHaveBeenCalledWith('192.168.1.77');
    expect(lastWebViewUri()).toBe('http://192.168.1.77/?sliders');
  });

  it('ignores services that belong to other devices', async () => {
    renderControl(withoutIp);

    await act(async () => {
      zeroconf.emit('resolved', { name: 'Bedroom.local', addresses: ['192.168.1.88'] });
    });

    expect(screen.getByText('Kitchen cihazı ağda aranıyor...')).toBeOnTheScreen();
    expect(WebView).not.toHaveBeenCalled();
  });

  it('reports the device as not found when the scan times out', async () => {
    renderControl(withoutIp);

    await act(async () => {
      jest.advanceTimersByTime(SCAN_TIMEOUT);
    });

    expect(screen.getByText('Kitchen bulunamadı.')).toBeOnTheScreen();
    expect(screen.getByText('Tekrar Ara')).toBeOnTheScreen();
  });
});

describe('ControlScreen: connection monitoring', () => {
  it('shows a disconnected overlay after three failed pings', async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error('unreachable');
    }) as unknown as typeof fetch;
    renderControl(withIp);

    await act(async () => {
      for (let i = 0; i < 3; i++) {
        jest.advanceTimersByTime(PING_INTERVAL);
        await Promise.resolve();
      }
    });

    expect(screen.getByText('Bağlantı Kesildi')).toBeOnTheScreen();
    expect(globalThis.fetch).toHaveBeenCalledWith('http://192.168.1.50/json/info', expect.anything());
  });

  it('keeps the page visible when pings succeed', async () => {
    renderControl(withIp);

    await act(async () => {
      jest.advanceTimersByTime(PING_INTERVAL * 3);
    });

    expect(screen.queryByText('Bağlantı Kesildi')).not.toBeOnTheScreen();
  });
});
