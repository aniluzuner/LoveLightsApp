/**
 * @format
 */
import React from 'react';
import { Alert, AlertButton } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import App from '../App';

const STORAGE_KEY = '@lovelights_devices';
const savedDevices = [{ id: 'kitchen', name: 'Kitchen', ip: '192.168.1.50' }];

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  // Setup screen polls the device access point; keep it unreachable by default.
  globalThis.fetch = jest.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
});

describe('App device list', () => {
  it('shows the empty state when no devices are stored', async () => {
    render(<App />);

    expect(await screen.findByText('Henüz eklenmiş bir cihaz yok.')).toBeOnTheScreen();
    expect(screen.getByText('Cihazlarım')).toBeOnTheScreen();
  });

  it('lists devices restored from storage', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(savedDevices));

    render(<App />);

    expect(await screen.findByText('Kitchen')).toBeOnTheScreen();
    expect(screen.getByText('ID: kitchen.local')).toBeOnTheScreen();
    expect(screen.queryByText('Henüz eklenmiş bir cihaz yok.')).not.toBeOnTheScreen();
  });

  it('removes a device after the user confirms deletion', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(savedDevices));
    const alertSpy = jest.spyOn(Alert, 'alert');

    render(<App />);
    fireEvent.press(await screen.findByText('Sil'));

    const buttons = alertSpy.mock.calls[0][2] as AlertButton[];
    await act(async () => {
      buttons.find(button => button.text === 'Sil')?.onPress?.();
    });

    expect(screen.queryByText('Kitchen')).not.toBeOnTheScreen();
    expect(JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? '[]')).toEqual([]);
    alertSpy.mockRestore();
  });
});

describe('App navigation', () => {
  it('opens the control screen for a device with a known IP and returns on Geri', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(savedDevices));

    render(<App />);
    fireEvent.press(await screen.findByText('Kitchen'));

    expect(jest.mocked(WebView).mock.calls.at(-1)?.[0]).toMatchObject({
      source: { uri: 'http://192.168.1.50/?sliders' },
    });

    fireEvent.press(screen.getByText('Geri'));
    expect(await screen.findByText('Cihazlarım')).toBeOnTheScreen();
  });

  it('opens the setup screen from "+ Yeni Ekle" and leaves it on İptal', async () => {
    render(<App />);
    fireEvent.press(await screen.findByText('+ Yeni Ekle'));

    expect(await screen.findByText('Yeni Cihaz Ekle')).toBeOnTheScreen();

    fireEvent.press(screen.getByText('İptal'));
    expect(await screen.findByText('Cihazlarım')).toBeOnTheScreen();
  });
});
