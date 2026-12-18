import React, { useState, useEffect } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, FlatList, StyleSheet, Alert, StatusBar, BackHandler } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import SetupScreen, { DeviceData } from './src/screens/SetupScreen';
import ControlScreen from './src/screens/ControlScreen';

type ScreenState = 'list' | 'setup' | 'control';

const App = () => {
  const [devices, setDevices] = useState<DeviceData[]>([]);
  const [currentScreen, setCurrentScreen] = useState<ScreenState>('list');
  const [selectedDevice, setSelectedDevice] = useState<DeviceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDevices();
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (currentScreen === 'control') {
        setSelectedDevice(null);
        setCurrentScreen('list');
        return true;
      }
      if (currentScreen === 'setup') {
        setCurrentScreen('list');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [currentScreen]);

  const loadDevices = async () => {
    try {
      const storedDevices = await AsyncStorage.getItem('@lovelights_devices');
      if (storedDevices) {
        setDevices(JSON.parse(storedDevices));
      }
    } catch (error) {
      console.error("Cihazlar yüklenirken hata oluştu:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const saveDevices = async (newDevices: DeviceData[]) => {
    try {
      await AsyncStorage.setItem('@lovelights_devices', JSON.stringify(newDevices));
    } catch (error) {
      console.error("Cihazlar kaydedilirken hata oluştu:", error);
    }
  };

  const handleSetupComplete = (newDevice: DeviceData) => {
    setDevices(previous => {
      const exists = previous.some(device => device.id === newDevice.id);
      const updated = exists
        ? previous.map(device => device.id === newDevice.id ? { ...device, ...newDevice } : device)
        : [...previous, newDevice];
      void saveDevices(updated);
      return updated;
    });
    setCurrentScreen('list');
  };

  const deleteDevice = (id: string) => {
    Alert.alert(
      "Cihazı Sil",
      "Bu cihazı listeden kaldırmak istediğinize emin misiniz?",
      [
        { text: "İptal", style: "cancel" },
        { 
          text: "Sil", 
          style: "destructive",
          onPress: () => {
            const updatedDevices = devices.filter(d => d.id !== id);
            setDevices(updatedDevices);
            saveDevices(updatedDevices);
          }
        }
      ]
    );
  };

  const openDeviceControl = (device: DeviceData) => {
    setSelectedDevice(device);
    setCurrentScreen('control');
  };


  if (currentScreen === 'setup') {
    return (
      <SafeAreaView style={styles.container}>
        <SetupScreen 
          onSetupComplete={handleSetupComplete} 
          onCancel={() => setCurrentScreen('list')} 
        />
      </SafeAreaView>
    );
  }

  if (currentScreen === 'control' && selectedDevice) {
    return (
      <SafeAreaView style={styles.container}>
        <ControlScreen
          device={selectedDevice}
          onIpResolved={(ip) => {
            setDevices(previous => {
              const updated = previous.map(item => item.id === selectedDevice.id ? { ...item, ip } : item);
              void saveDevices(updated);
              return updated;
            });
            setSelectedDevice(previous => previous ? { ...previous, ip } : previous);
          }} 
          onBack={() => {
            setSelectedDevice(null);
            setCurrentScreen('list');
          }} 
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Cihazlarım</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => setCurrentScreen('setup')}>
          <Text style={styles.addButtonText}>+ Yeni Ekle</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? null : devices.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Henüz eklenmiş bir cihaz yok.</Text>
          <Text style={styles.emptySubText}>Sağ üstteki butondan yeni bir cihaz ekleyebilirsiniz.</Text>
        </View>
      ) : (
        <FlatList
          data={devices}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => (
            <View style={styles.deviceCard}>
              <TouchableOpacity style={styles.deviceInfo} onPress={() => openDeviceControl(item)}>
                <Text style={styles.deviceName}>{item.name}</Text>
                <Text style={styles.deviceId}>ID: {item.id}.local</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.deleteButton} onPress={() => deleteDevice(item.id)}>
                <Text style={styles.deleteButtonText}>Sil</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#333' },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#fff' },
  addButton: { backgroundColor: '#ff0000', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20 },
  addButtonText: { color: 'white', fontWeight: 'bold', fontSize: 14 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyText: { color: '#fff', fontSize: 18, marginBottom: 10 },
  emptySubText: { color: '#888', fontSize: 14, textAlign: 'center' },
  listContainer: { padding: 15 },
  deviceCard: { flexDirection: 'row', backgroundColor: '#1e1e1e', borderRadius: 10, marginBottom: 15, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  deviceInfo: { flex: 1, padding: 20, justifyContent: 'center' },
  deviceName: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginBottom: 5 },
  deviceId: { color: '#aaa', fontSize: 12 },
  deleteButton: { backgroundColor: '#333', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  deleteButtonText: { color: '#ff4444', fontWeight: 'bold' }
});

export default App;