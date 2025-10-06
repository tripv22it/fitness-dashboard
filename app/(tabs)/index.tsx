import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions, Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Battery from 'expo-battery';
import { Pedometer } from 'expo-sensors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LineChart } from 'react-native-chart-kit';

export default function Index() {
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isPedometerAvailable, setIsPedometerAvailable] = useState<string>('checking');
  const [stepCount, setStepCount] = useState<number>(0);
  const [history, setHistory] = useState<{ time: string; steps: number }[]>([]);

  // 🔋 Lấy mức pin (fake nếu chạy web)
  const fetchBattery = async () => {
    if (Platform.OS === 'web') {
      // Web không có Battery API trong Expo
      const fake = Math.random() * 0.5 + 0.5; // Giả lập 50–100%
      setBatteryLevel(fake);
    } else {
      const level = await Battery.getBatteryLevelAsync();
      setBatteryLevel(level);
    }
  };

  // 🦶 Theo dõi bước chân (real hoặc fake)
  useEffect(() => {
    fetchBattery();

    let subscribe: any;

    const initPedometer = async () => {
      if (Platform.OS === 'web') {
        // 💻 Web → không có cảm biến thật
        console.log('Pedometer not available on web — using mock data.');
        setIsPedometerAvailable('Mock');
        let fakeSteps = 0;
        const interval = setInterval(() => {
          fakeSteps += Math.floor(Math.random() * 5);
          setStepCount(fakeSteps);
        }, 2000);
        subscribe = { remove: () => clearInterval(interval) };
      } else {
        // 📱 Android / iOS thật
        const available = await Pedometer.isAvailableAsync();
        setIsPedometerAvailable(available ? 'Yes' : 'No');

        if (available) {
          subscribe = Pedometer.watchStepCount(result => {
            setStepCount(result.steps);
          });
        }
      }
    };

    initPedometer();

    return () => subscribe && subscribe.remove();
  }, []);

  // 💾 Lưu dữ liệu bước vào AsyncStorage mỗi 10s
  useEffect(() => {
    const interval = setInterval(async () => {
      const now = new Date();
      const time = `${now.getHours()}:${now.getMinutes()}:${now.getSeconds()}`;
      const newData = { time, steps: stepCount };
      const updatedHistory = [...history.slice(-9), newData]; // Giữ 10 bản ghi gần nhất

      setHistory(updatedHistory);
      await AsyncStorage.setItem('stepHistory', JSON.stringify(updatedHistory));
    }, 10000);

    return () => clearInterval(interval);
  }, [stepCount, history]);

  // 🔄 Tải dữ liệu cũ khi mở app
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem('stepHistory');
      if (saved) setHistory(JSON.parse(saved));
    })();
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.header}>🏋️‍♂️ Fitness Sensors Dashboard</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Thiết bị:</Text>
        <Text style={styles.value}>{Device.modelName ?? 'Unknown Device'}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Mức pin:</Text>
        <Text style={styles.value}>
          {batteryLevel !== null ? `${(batteryLevel * 100).toFixed(0)}%` : 'Đang đo...'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Cảm biến bước chân:</Text>
        <Text style={styles.value}>{isPedometerAvailable}</Text>
        {Platform.OS === 'web' && (
          <Text style={{ color: '#888', fontStyle: 'italic' }}>
            (Dữ liệu giả lập trên web)
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Số bước hiện tại:</Text>
        <Text style={styles.value}>{stepCount}</Text>
      </View>

      {/* 📈 Biểu đồ tiến độ bước */}
      {history.length > 1 && (
        <View style={styles.chartContainer}>
          <Text style={[styles.label, { textAlign: 'center', marginBottom: 5 }]}>
            Biểu đồ bước chân (10 lần gần nhất)
          </Text>
          <LineChart
            data={{
              labels: history.map(h => h.time.split(':')[1]), // phút
              datasets: [{ data: history.map(h => h.steps) }],
            }}
            width={Dimensions.get('window').width * 0.9}
            height={220}
            yAxisLabel=""
            chartConfig={{
              backgroundColor: '#fff',
              backgroundGradientFrom: '#fff',
              backgroundGradientTo: '#fff',
              decimalPlaces: 0,
              color: (opacity = 1) => `rgba(0, 122, 255, ${opacity})`,
              labelColor: () => '#333',
            }}
            bezier
            style={{ borderRadius: 10 }}
          />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f8f9fa',
  },
  header: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    width: '90%',
    marginVertical: 10,
    elevation: 3,
  },
  label: {
    fontSize: 16,
    color: '#555',
  },
  value: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginTop: 5,
  },
  chartContainer: {
    marginVertical: 20,
    alignItems: 'center',
  },
});
