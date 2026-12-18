import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, FlatList, TextInput, ActivityIndicator, StyleSheet, Alert, Linking, Platform } from 'react-native';

interface Network {
  ssid: string;
  rssi: number;
  bssid: string;
}

interface LoveLightsNetworkResponse {
  networks: Network[];
}

export interface DeviceData {
  id: string;
  name: string;
  ip?: string;
}

interface SetupScreenProps {
  onSetupComplete: (newDevice: DeviceData) => void;
  onCancel: () => void;
}

const SetupScreen: React.FC<SetupScreenProps> = ({ onSetupComplete, onCancel }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [networks, setNetworks] = useState<Network[]>([]);
  const [selectedNetwork, setSelectedNetwork] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [apName, setApName] = useState<string>('');
  const [mdnsId, setMdnsId] = useState<string>('');
  
  const pollingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopPolling();
      scanTimersRef.current.forEach(clearTimeout);
      scanTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (step === 1) {
      startPollingDevice();
    }
    return () => stopPolling();
  }, [step]);

  const stopPolling = () => {
    if (pollingRef.current) { clearTimeout(pollingRef.current); pollingRef.current = null; }
  };

  const openWiFiSettings = () => {
    if (Platform.OS === 'ios') {
      Linking.openURL('App-Prefs:WIFI').catch(() => {
        Linking.openSettings();
      });
    } else {
      Linking.sendIntent('android.settings.WIFI_SETTINGS').catch(() => {
        Linking.openSettings();
      });
    }
  };

  const startPollingDevice = async () => {
    try {
      const response = await fetch('http://4.3.2.1/json/info');
      
      if (response.ok) {
        const data = await response.json();
        stopPolling();
        
        const deviceName = data.name || "LoveLights";
        
        setApName(deviceName);
        setStep(2);
        void scanNetworks(10);
        return;
      }
      if (mountedRef.current) pollingRef.current = setTimeout(startPollingDevice, 3000);
    } catch (error) {
      if (!mountedRef.current) return;
      pollingRef.current = setTimeout(startPollingDevice, 3000);
    }
  };

  const scanNetworks = async (retries: number): Promise<void> => {
    setIsProcessing(true);
    try {
      const response = await fetch('http://4.3.2.1/json/net');
      if (!response.ok) throw new Error(`Network scan failed: ${response.status}`);
      const data = (await response.json()) as LoveLightsNetworkResponse;

      if (data.networks && data.networks.length > 0) {
        const processedNetworks = data.networks
          .sort((a, b) => b.rssi - a.rssi)
          .reduce((acc: Network[], current: Network) => {
            if (!acc.find(item => item.ssid === current.ssid)) acc.push(current);
            return acc;
          }, []);
        
        if (!mountedRef.current) return;
        setNetworks(processedNetworks);
        setIsProcessing(false);
      } else if (retries > 0) {
        scanTimersRef.current.push(setTimeout(() => { if (mountedRef.current) void scanNetworks(retries - 1); }, 1000));
      } else {
        if (!mountedRef.current) return;
        setIsProcessing(false);
        Alert.alert("Uyarı", "Çevrede WiFi ağı bulunamadı.");
      }
    } catch (error) {
      if (retries > 0) {
        scanTimersRef.current.push(setTimeout(() => { if (mountedRef.current) void scanNetworks(retries - 1); }, 1000));
      } else {
        if (!mountedRef.current) return;
        setIsProcessing(false);
        Alert.alert("Hata", "Ağlar taranamadı. Lütfen cihaz bağlantınızı kontrol edin.");
      }
    }
  };

  const sendCredentials = async (): Promise<void> => {
    if (!selectedNetwork) return Alert.alert("Hata", "Lütfen bir ağ seçin.");
    if (!password) return Alert.alert("Hata", "Lütfen WiFi şifrenizi girin.");
    
    setIsProcessing(true);

    const id = apName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'lovelights';
    setMdnsId(id);

    const details: Record<string, string> = {
      'CS0': selectedNetwork,
      'PW0': password,
      'BS0': '',
      'IP00': '0','IP01': '0','IP02': '0','IP03': '0',
      'GW00': '0','GW01': '0','GW02': '0','GW03': '0',
      'SN00': '255','SN01': '255','SN02': '255','SN03': '0',
      'D0': '0','D1': '0','D2': '0','D3': '0',
      'CM': id,
      'AC': '1',
      'AB': '0'
    };

    const formBody = Object.keys(details)
      .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(details[key]))
      .join('&');

    try {
      const response = await fetch('http://4.3.2.1/settings/wifi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: formBody
      });
      if (!response.ok) throw new Error(`WiFi settings rejected: ${response.status}`);
      if (!mountedRef.current) return;
      setStep(4);
      setIsProcessing(false);
    } catch (error) {
      if (!mountedRef.current) return;
      Alert.alert("Hata", "WiFi bilgileri cihaza iletilemedi. Lütfen tekrar deneyin.");
      setIsProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Yeni Cihaz Ekle</Text>
      
      {step === 1 && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#ff0000" style={{ marginTop: 20 }} />

          <Text style={styles.info}>Lütfen eklemek istediğiniz LoveLights cihazının WiFi ağına bağlanın.</Text>
          <Text style={styles.subInfo}>Uygulama bağlantıyı otomatik olarak algılayacaktır...</Text>
          
          <TouchableOpacity style={[styles.button, styles.wifiButton]} onPress={openWiFiSettings}>
            <Text style={styles.buttonText}>WiFi Ayarlarını Aç</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.button, styles.backButton]} onPress={onCancel}>
            <Text style={styles.buttonText}>İptal</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 2 && (
        <View style={{ flex: 1 }}>
          <Text style={styles.info}>Cihaz Bulundu: {apName}</Text>
          <Text style={styles.subInfo}>Cihazın bağlanacağı lokal WiFi ağını seçin:</Text>
          {isProcessing ? (
            <ActivityIndicator size="large" color="#ff0000" style={{ marginTop: 20 }} />
          ) : (
            <FlatList
              data={networks}
              keyExtractor={(item) => item.bssid}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.networkItem} 
                  onPress={() => { setSelectedNetwork(item.ssid); setStep(3); }}
                >
                  <Text style={styles.networkText}>{item.ssid} ({item.rssi} dBm)</Text>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      )}

      {step === 3 && (
        <View style={styles.center}>
          <Text style={styles.info}>Seçilen Ağ: {selectedNetwork}</Text>
          <TextInput 
            style={styles.input} 
            placeholder="WiFi Şifresini Girin" 
            placeholderTextColor="#aaa"
            secureTextEntry 
            value={password} 
            onChangeText={setPassword} 
          />
          <TouchableOpacity style={styles.button} onPress={sendCredentials} disabled={isProcessing}>
            <Text style={styles.buttonText}>{isProcessing ? "Gönderiliyor..." : "Ağa Bağlan"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.backButton]} onPress={() => setStep(2)}>
            <Text style={styles.buttonText}>Farklı Ağ Seç</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 4 && (
        <View style={styles.center}>
          <Text style={styles.info}>✅ WiFi bilgileri gönderildi</Text>
          <Text style={styles.subInfo}>
            Cihaz yeniden başlayabilir. Telefonunuzu seçtiğiniz WiFi ağına bağlayıp cihazın erişilebilir olduğunu kontrol edin. Şifre doğrulaması henüz yapılmadı.
          </Text>
          <TouchableOpacity style={[styles.button, styles.wifiButton]} onPress={openWiFiSettings}>
            <Text style={styles.buttonText}>WiFi Ayarlarını Aç</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={() => onSetupComplete({ id: mdnsId, name: apName })}>
            <Text style={styles.buttonText}>Tamam</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#121212' },
  center: { alignItems: 'center', marginTop: 50 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center', color: '#fff' },
  info: { fontSize: 18, marginBottom: 10, textAlign: 'center', color: '#fff' },
  subInfo: { fontSize: 14, marginBottom: 30, textAlign: 'center', color: '#aaa' },
  button: { backgroundColor: '#ff0000', padding: 15, borderRadius: 8, width: '100%', alignItems: 'center', marginBottom: 10 },
  backButton: { backgroundColor: '#333' },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  networkItem: { padding: 15, backgroundColor: '#1e1e1e', borderBottomWidth: 1, borderColor: '#333', borderRadius: 5, marginBottom: 5 },
  networkText: { fontSize: 16, color: '#fff' },
  wifiButton: { backgroundColor: '#ff0000', marginBottom: 15 },
  input: { borderWidth: 1, borderColor: '#333', padding: 15, borderRadius: 8, width: '100%', marginBottom: 20, backgroundColor: '#1e1e1e', color: '#fff' }
});

export default SetupScreen;