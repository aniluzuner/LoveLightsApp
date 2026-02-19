import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import Zeroconf from 'react-native-zeroconf';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceData } from './SetupScreen';

const zeroconf = new Zeroconf();

interface ControlScreenProps {
  device: DeviceData;
  onBack: () => void;
}

const ControlScreen: React.FC<ControlScreenProps> = ({ device, onBack }) => {
  const [deviceIp, setDeviceIp] = useState<string | null>(device.ip || null);
  const [isScanning, setIsScanning] = useState<boolean>(!device.ip);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    if (!device.ip) {
      startMdnsScan();
      timeoutId = setTimeout(() => {
        setIsScanning(false);
        try { zeroconf.stop(); } catch(e) {}
      }, 15000);
    }
    
    return () => {
      try { zeroconf.stop(); } catch(e) {}
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [device]);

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
  floatingText: { color: 'white', fontSize: 12, fontWeight: 'bold' }
});

export default ControlScreen;