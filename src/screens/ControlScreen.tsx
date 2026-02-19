import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import Zeroconf from 'react-native-zeroconf';
import { DeviceData } from './SetupScreen';

const zeroconf = new Zeroconf();
const PING_INTERVAL = 5000;

interface ControlScreenProps {
  device: DeviceData;
  onBack: () => void;
}

const ControlScreen: React.FC<ControlScreenProps> = ({ device, onBack }) => {
  const [deviceIp, setDeviceIp] = useState<string | null>(device.ip || null);
  const [isScanning, setIsScanning] = useState<boolean>(!device.ip);
  const [isDisconnected, setIsDisconnected] = useState<boolean>(false);

  const pingRef = useRef<NodeJS.Timeout | null>(null);
  const isMounted = useRef<boolean>(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      stopPing();
    };
  }, []);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    if (!device.ip) {
      startMdnsScan();
      timeoutId = setTimeout(() => {
        if (!isMounted.current) return;
        setIsScanning(false);
        try { zeroconf.stop(); } catch(e) {}
      }, 15000);
    }

    return () => {
      try { zeroconf.stop(); } catch(e) {}
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [device]);

  useEffect(() => {
    if (deviceIp) {
      startPing(deviceIp);
    }
    return () => stopPing();
  }, [deviceIp]);

  const stopPing = () => {
    if (pingRef.current) {
      clearInterval(pingRef.current);
      pingRef.current = null;
    }
  };

  const startPing = (ip: string) => {
    stopPing();
    pingRef.current = setInterval(async () => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        const response = await fetch(`http://${ip}/json/info`, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (!isMounted.current) return;
        if (response.ok) {
          setIsDisconnected(false);
        } else {
          setIsDisconnected(true);
        }
      } catch {
        if (!isMounted.current) return;
        setIsDisconnected(true);
      }
    }, PING_INTERVAL);
  };

  const startMdnsScan = (): void => {
    setIsScanning(true);
    zeroconf.stop();
    zeroconf.removeAllListeners('resolved');

    zeroconf.on('resolved', async (service) => {
      if (service.name.toLowerCase().includes(device.id.toLowerCase())) {
        if (service.addresses && service.addresses.length > 0) {
          const ipv4 = service.addresses.find(ip => ip.includes('.'));
          const foundIp = ipv4 || service.addresses[0];
          setDeviceIp(foundIp);
          setIsScanning(false);
          zeroconf.stop();
        }
      }
    });

    zeroconf.scan('http', 'tcp', 'local.');
  };

  if (isScanning) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#ff0000" />
        <Text style={styles.text}>{device.name} cihazı ağda aranıyor...</Text>
      </View>
    );
  }

  if (!deviceIp) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>{device.name} bulunamadı.</Text>
        <TouchableOpacity style={styles.button} onPress={startMdnsScan}>
          <Text style={styles.buttonText}>Tekrar Ara</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.backButton]} onPress={onBack}>
          <Text style={styles.buttonText}>Cihazlara Dön</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <WebView
        source={{ uri: `http://${deviceIp}/?sliders` }}
        style={{ flex: 1 }}
      />

      {isDisconnected && (
        <View style={styles.overlay}>
          <Text style={styles.overlayIcon}>⚠️</Text>
          <Text style={styles.overlayTitle}>Bağlantı Kesildi</Text>
          <Text style={styles.overlayText}>
            Cihazınızın ve telefonunuzun aynı ağa bağlı olduğundan emin olun.
          </Text>
          <ActivityIndicator size="small" color="#ff0000" style={{ marginTop: 16 }} />
          <Text style={styles.overlaySubText}>Yeniden bağlanmaya çalışılıyor...</Text>
        </View>
      )}

      <TouchableOpacity style={styles.floatingButton} onPress={onBack}>
        <Text style={styles.floatingText}>Geri</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: '#121212' },
  text: { fontSize: 18, marginTop: 20, textAlign: 'center', color: '#fff' },
  button: { backgroundColor: '#ff0000', padding: 15, borderRadius: 8, width: '80%', alignItems: 'center', marginTop: 20 },
  backButton: { backgroundColor: '#333' },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  floatingButton: { position: 'absolute', top: 40, left: 10, backgroundColor: '#333', padding: 10, borderRadius: 20 },
  floatingText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  overlayIcon: { fontSize: 48, marginBottom: 16 },
  overlayTitle: { fontSize: 22, fontWeight: 'bold', color: '#fff', marginBottom: 12 },
  overlayText: { fontSize: 16, color: '#ccc', textAlign: 'center', lineHeight: 24 },
  overlaySubText: { fontSize: 13, color: '#888', marginTop: 8 },
});

export default ControlScreen;