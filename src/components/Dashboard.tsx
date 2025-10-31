// --- NEW DEPENDENCY ---
// Make sure to install: npm install @google/generative-ai
import { GoogleGenerativeAI } from '@google/generative-ai';

import { useState, useEffect } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  Cpu,
  Activity,
  TrendingUp,
  Power, // <-- Keep this icon for Relay
  MapPin,
  Clock,
  RefreshCcw,
  CloudRain,
  Wind,
  AlertTriangle,
  BrainCircuit,
  Loader2,
  Map,
} from 'lucide-react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './ui/Toast';

// --- API KEYS (Hardcoded as requested) ---
const GEMINI_API_KEY = 'AIzaSyDZ5D8HxWapV3dYQmn_4mvOwMIlRJUxwrI';
const WAQI_API_KEY = 'bfbe96543798d68735072c7b7ecce86c5190dff9';
const OPENWEATHER_API_KEY = '3df936a54898ee6b5298b19443c413b0';

// --- NODE CONFIG ---
const NODE_IP = '172.20.10.2'; // Your ESP32 IP
const REFRESH_INTERVAL = 30000; // 30 seconds

// --- LOCATION (Hardcoded for Weather/AQI APIs) ---
const NODE_LAT = 11.0168;
const NODE_LON = 76.9558;

// --- Initialize Gemini AI ---
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// --- TYPES ---
export interface Device {
  id: string;
  user_id: string;
  name: string;
  type: string;
  location: string;
  status: 'online' | 'offline';
  createdAt: Timestamp;
}

export interface SensorData {
  id: string;
  device_id: string;
  value: number;
  unit: string;
  timestamp: Timestamp;
}

// Data from ESP32 Node
interface Esp32Data {
  distance_cm: number;
  dht_temp_c: number;
  dht_humidity: number;
  bme_temp_c: number;
  bme_humidity: number;
  pressure_hpa: number;
  gas_kohms: number;
  air_quality_pct: number;
  flood_risk: boolean;
  poor_air: boolean;
  relay_status: string; // <-- NEW: Added relay status
}

// Data from OpenWeatherMap
interface WeatherData {
  rain_next_3h: number; // Total mm of rain in next 3 hours
  temp: number;
  description: string;
}

// Data from World Air Quality Index (WAQI)
interface AqiData {
  aqi: number; // This is the EXTERNAL AQI
  station: string;
}

export function Dashboard() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const [devices, setDevices] = useState<Device[]>([]);
  const [sensorData, setSensorData] = useState<Record<string, SensorData[]>>({});
  const [loading, setLoading] = useState(true);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const [localNodeData, setLocalNodeData] = useState<Esp32Data | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [aqiData, setAqiData] = useState<AqiData | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<string>('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  /**
   * Fetches the AI suggestion from Gemini
   */
  const fetchAiSuggestion = async (
    node: Esp32Data,
    weather: WeatherData | null,
    aqi: AqiData | null,
  ) => {
    setIsAiLoading(true);
    try {
      const context = {
        zone: 1,
        local_sensors: node,
        external_weather: weather,
        external_air_quality: aqi,
      };

      const prompt = `
        You are an environmental safety assistant for "Zone 1".
        Based on the following JSON data, provide a single, brief, actionable insight (max 2 sentences).
        Focus on the most immediate risk (e.g., flood, poor air, power status).
        If no risk, give a simple status update.
        
        Data:
        ${JSON.stringify(context)}
      `;

      const result = await model.generateContent(prompt);
      const response = result.response;
      setAiSuggestion(response.text());
    } catch (error: any) {
      console.error('Gemini API Error:', error);
      setAiSuggestion('AI suggestion could not be generated.');
    } finally {
      setIsAiLoading(false);
    }
  };

  /**
   * Fetches all data from ESP32, Weather, and AQI APIs
   */
  const loadAllData = async () => {
    let nodeData: Esp32Data;
    try {
      const response = await fetch(`http://${NODE_IP}/data`);
      if (!response.ok) throw new Error(`Node ${response.statusText}`);
      nodeData = await response.json();
      setLocalNodeData(nodeData);
    } catch (error: any) {
      console.error('ESP32 Fetch Error:', error);
      if (loading) showToast(`Failed to connect to node: ${error.message}`, 'error');
      setDevices([]);
      setSensorData({});
      setLocalNodeData(null); // Clear local data on error
      if (loading) setLoading(false);
      return;
    }

    let weather: WeatherData | null = null;
    try {
      const weatherUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${NODE_LAT}&lon=${NODE_LON}&appid=${OPENWEATHER_API_KEY}&units=metric`;
      const response = await fetch(weatherUrl);
      if (!response.ok) throw new Error(`Weather API ${response.statusText}`);
      const data = await response.json();
      const rain = data.list[0]?.rain?.['3h'] || 0;
      weather = {
        rain_next_3h: rain,
        temp: data.list[0].main.temp,
        description: data.list[0].weather[0].description,
      };
      setWeatherData(weather);
    } catch (error: any) {
      console.error('Weather API Error:', error);
      setWeatherData(null);
    }

    let aqi: AqiData | null = null;
    try {
      const aqiUrl = `https://api.waqi.info/feed/geo:${NODE_LAT};${NODE_LON}/?token=${WAQI_API_KEY}`;
      const response = await fetch(aqiUrl);
      if (!response.ok) throw new Error(`AQI API ${response.statusText}`);
      const data = await response.json();
      if (data.status !== 'ok') throw new Error(data.data);
      aqi = {
        aqi: data.data.aqi,
        station: data.data.city.name.split(',')[0],
      };
      setAqiData(aqi);
    } catch (error: any) {
      console.error('AQI API Error:', error);
      setAqiData(null);
    }

    const now = Timestamp.now();
    const userId = currentUser?.uid || 'local-user';
    const location = 'Zone 1 Node';

    const virtualDevices: Device[] = [
      { id: 'dht_temp', user_id: userId, name: 'DHT11 Temperature', type: 'temperature', location, status: 'online', createdAt: now },
      { id: 'dht_hum', user_id: userId, name: 'DHT11 Humidity', type: 'humidity', location, status: 'online', createdAt: now },
      { id: 'bme_temp', user_id: userId, name: 'BME680 Temperature', type: 'temperature', location, status: 'online', createdAt: now },
      { id: 'bme_hum', user_id: userId, name: 'BME680 Humidity', type: 'humidity', location, status: 'online', createdAt: now },
      { id: 'bme_press', user_id: userId, name: 'BME680 Pressure', type: 'pressure', location, status: 'online', createdAt: now },
      { id: 'bme_gas', user_id: userId, name: 'BME680 Gas (VOC)', type: 'gas', location, status: 'online', createdAt: now },
      { id: 'mq135_aq', user_id: userId, name: 'MQ135 Air Quality (Local)', type: 'air-quality', location, status: 'online', createdAt: now },
      { id: 'ultrasonic_dist', user_id: userId, name: 'Flood Sensor (Distance)', type: 'distance', location, status: 'online', createdAt: now },
    ];

    // --- (UI Transformation Logic) ---
    // --- ✅ CRASH FIX: Added fallback (|| 0) to all nodeData properties ---
    const virtualSensorData: Record<string, SensorData[]> = {
      'dht_temp': [{ id: '1', device_id: 'dht_temp', value: nodeData?.dht_temp_c || 0, unit: '°C', timestamp: now }],
      'dht_hum': [{ id: '1', device_id: 'dht_hum', value: nodeData?.dht_humidity || 0, unit: '%', timestamp: now }],
      'bme_temp': [{ id: '1', device_id: 'bme_temp', value: nodeData?.bme_temp_c || 0, unit: '°C', timestamp: now }],
      'bme_hum': [{ id: '1', device_id: 'bme_hum', value: nodeData?.bme_humidity || 0, unit: '%', timestamp: now }],
      'bme_press': [{ id: '1', device_id: 'bme_press', value: nodeData?.pressure_hpa || 0, unit: 'hPa', timestamp: now }],
      'bme_gas': [{ id: '1', device_id: 'bme_gas', value: nodeData?.gas_kohms || 0, unit: 'kΩ', timestamp: now }],
      'mq135_aq': [{ id: '1', device_id: 'mq135_aq', value: nodeData?.air_quality_pct || 0, unit: '%', timestamp: now }],
      'ultrasonic_dist': [{ id: '1', device_id: 'ultrasonic_dist', value: nodeData?.distance_cm || 0, unit: 'cm', timestamp: now }],
    };

    setDevices(virtualDevices);
    setSensorData(virtualSensorData);
    setLastUpdated(new Date());

    fetchAiSuggestion(nodeData, weather, aqi);

    if (loading) setLoading(false);
  };

  useEffect(() => {
    setLoading(true);
    loadAllData();

    const intervalId = setInterval(loadAllData, REFRESH_INTERVAL);
    return () => clearInterval(intervalId);
  }, [currentUser]);

  // --- STATS (Calculations) ---
  // --- ✅ NEW: Added Relay Status Card ---
  const stats = [
    {
      label: 'Zone Power Status',
      value: localNodeData?.relay_status || 'N/A',
      icon: Power,
      color: localNodeData?.relay_status === 'ON' ? 'from-green-500 to-emerald-500' : 'from-red-500 to-pink-500',
    },
    {
      label: 'Total Sensors',
      value: devices.length,
      icon: Cpu,
      color: 'from-cyan-500 to-blue-500',
    },
    {
      label: 'External AQI',
      value: aqiData ? aqiData.aqi : 'N/A',
      icon: Wind,
      color: 'from-sky-500 to-indigo-500',
    },
    {
      label: 'Rain Forecast (3h)',
      value: weatherData ? `${weatherData.rain_next_3h} mm` : 'N/A',
      icon: CloudRain,
      color: 'from-purple-500 to-pink-500',
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-white animate-spin" />
        <p className="text-white text-lg ml-4">Connecting to Node...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Zone 1 Dashboard</h1>
            <p className="text-gray-400">Live Multi-Sensor Node Monitor</p>
          </div>
          {lastUpdated && (
            <p className="text-sm text-gray-500">
              <Clock className="w-3 h-3 inline mr-1" />
              Last updated: {lastUpdated.toLocaleTimeString()}
            </p>
          )}
        </div>

        {/* --- AI Suggestion Card --- */}
        <Card className="mb-8 bg-gradient-to-r from-sky-900/50 to-indigo-900/50 border-indigo-700">
          <div className="flex items-start">
            <BrainCircuit className="w-6 h-6 text-sky-300 mr-4 flex-shrink-0" />
            <div className="w-full">
              <h3 className="text-lg font-semibold text-white mb-2">AI Insight</h3>
              {isAiLoading ? (
                <div className="flex items-center">
                  <Loader2 className="w-4 h-4 text-gray-400 animate-spin mr-2" />
                  <p className="text-gray-400">Analyzing data...</p>
                </div>
              ) : (
                <p className="text-gray-300">{aiSuggestion}</p>
              )}
            </div>
          </div>
        </Card>

        {/* --- Stats Grid --- */}
        <div className="grid md:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, i) => (
            <Card key={i} hover>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">{stat.label}</p>
                  <p className="text-3xl font-bold text-white">{stat.value}</p>
                </div>
                <div className={`w-12 h-12 bg-gradient-to-br ${stat.color} rounded-lg flex items-center justify-center`}>
                  <stat.icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* --- "Calculations" Section --- */}
        <h2 className="text-2xl font-bold text-white mb-6">Zone 1 Overview</h2>
        <div className="grid lg:grid-cols-2 gap-6 mb-8">
          {/* --- Flood Prediction Card --- */}
          <Card>
            <h3 className="text-lg font-semibold text-white mb-4">Flood Prediction</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 rounded-lg p-4">
                <p className="text-sm text-gray-400 mb-1">Local Water Level (Risk)</p>
                <p className={`text-2xl font-bold ${localNodeData?.flood_risk ? 'text-red-400' : 'text-green-400'}`}>
                  {localNodeData?.flood_risk ? 'High Risk' : (localNodeData ? 'Normal' : 'N/A')}
                </p>
                {/* --- ✅ CRASH FIX: Added optional chaining --- */}
                <p className="text-xs text-gray-500">{localNodeData?.distance_cm?.toFixed(1)} cm distance</p>
              </div>
              <div className="bg-white/5 rounded-lg p-4">
                <p className="text-sm text-gray-400 mb-1">Rain Forecast (Next 3h)</p>
                <p className={`text-2xl font-bold ${weatherData && weatherData.rain_next_3h > 1 ? 'text-yellow-400' : 'text-green-400'}`}>
                  {weatherData ? `${weatherData.rain_next_3h} mm` : 'N/A'}
                </p>
                <p className="text-xs text-gray-500">{weatherData?.description || 'No data'}</p>
              </div>
            </div>
          </Card>

          {/* --- Air Quality Card --- */}
          <Card>
            <h3 className="text-lg font-semibold text-white mb-4">Air Quality Comparison</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 rounded-lg p-4">
                <p className="text-sm text-gray-400 mb-1">Local Node (MQ135)</p>
                <p className={`text-2xl font-bold ${localNodeData?.poor_air ? 'text-red-400' : 'text-green-400'}`}>
                  {localNodeData?.poor_air ? 'Poor' : (localNodeData ? 'Good' : 'N/A')}
                </p>
                {/* --- ✅ CRASH FIX: Added optional chaining --- */}
                <p className="text-xs text-gray-500">{localNodeData?.air_quality_pct?.toFixed(1)} % reading</p>
              </div>
              <div className="bg-white/5 rounded-lg p-4">
                <p className="text-sm text-gray-400 mb-1">External AQI (Official)</p>
                <p className={`text-2xl font-bold ${aqiData && aqiData.aqi > 100 ? 'text-yellow-400' : 'text-green-400'}`}>
                  {aqiData ? aqiData.aqi : 'N/A'}
                </p>
                <p className="text-xs text-gray-500">{aqiData?.station || 'No station data'}</p>
              </div>
            </div>
          </Card>
        </div>


        {/* --- Individual Sensor Grid --- */}
        <h2 className="text-2xl font-bold text-white mb-6">All Sensor Readings (Zone 1)</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {devices.map((device) => {
            const data = sensorData[device.id] || [];
            const latestReading = data[0];

            return (
              <Card key={device.id} hover>
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-white mb-1">{device.name}</h3>
                  <p className="text-sm text-gray-400 capitalize">{device.type}</p>
                </div>

                {latestReading ? (
                  <div className="bg-white/5 rounded-lg p-4 mb-3">
                    <p className="text-sm text-gray-400 mb-1">Current Reading</p>
                    <p className="text-2xl font-bold text-white">
                      {/* --- ✅ CRASH FIX: Added check for 'value' --- */}
                      {latestReading.value !== undefined ? `${latestReading.value} ${latestReading.unit}` : 'N/A'}
                    </p>
                  </div>
                ) : (
                   <div className="bg-white/5 rounded-lg p-4 mb-3">
                    <p className="text-sm text-gray-400 mb-1">Current Reading</p>
                    <p className="text-2xl font-bold text-gray-600">N/A</p>
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <MapPin className="w-3 h-3" />
                  {device.location}
                </div>
              </Card>
            );
          })}
        </div>

        {/* --- Connection Failed Card --- */}
        {devices.length === 0 && !loading && (
          <Card className="text-center py-12">
            <Cpu className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">Connection Failed</h3>
            <p className="text-gray-400 mb-6">
              Could not retrieve data from the ESP32 node.
              <br />
              Ensure it's online at {NODE_IP}
            </p>
            <Button onClick={() => {
              setLoading(true);
              loadAllData();
            }}>
              <RefreshCcw className="w-4 h-4 mr-2" />
              Retry Connection
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}