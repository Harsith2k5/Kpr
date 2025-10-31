// --- NEW DEPENDENCY ---
// Make sure to install: npm install @google/generative-ai
import { GoogleGenerativeAI } from '@google/generative-ai';

import { useState, useEffect } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  Cpu,
  TrendingUp,
  Clock,
  RefreshCcw,
  CloudRain,
  Wind,
  AlertTriangle,
  BrainCircuit,
  Loader2,
  Droplet, // New Icon
  Thermometer, // New Icon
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
const REFRESH_INTERVAL = 600000; // 10 minutes for a forecast page

// --- LOCATION (Hardcoded for Weather/AQI APIs) ---
const NODE_LAT = 11.0168;
const NODE_LON = 76.9558;

// --- Initialize Gemini AI ---
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// --- TYPES (Copied from Dashboard) ---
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
}

interface WeatherData {
  rain_next_3h: number;
  temp: number;
  description: string;
}

interface AqiData {
  aqi: number;
  station: string;
}

// --- Helper component for the graph ---
function ForecastBar({ label, value, maxValue, unit, colorClass }: { label: string, value: number, maxValue: number, unit: string, colorClass: string }) {
  const heightPercentage = Math.min(Math.max((value / maxValue) * 100, 5), 100); // Min 5% height to be visible
  
  return (
    <div className="flex flex-col items-center h-48 justify-end w-1/2 px-2">
      <p className="text-white font-bold text-sm">{value.toFixed(1)} {unit}</p>
      <div 
        className={`w-full rounded-t-md ${colorClass} transition-all duration-500`}
        style={{ height: `${heightPercentage}%` }}
        title={`${label}: ${value} ${unit}`}
      >
      </div>
      <p className="text-gray-400 text-xs mt-2 text-center">{label}</p>
    </div>
  );
}


export function Forecast() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const [localNodeData, setLocalNodeData] = useState<Esp32Data | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [aqiData, setAqiData] = useState<AqiData | null>(null);
  const [aiForecast, setAiForecast] = useState<string>('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  /**
   * Fetches the AI forecast from Gemini
   */
  const fetchAiForecast = async (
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

      // --- MODIFIED PROMPT ---
      const prompt = `
        You are an environmental safety forecaster for "Zone 1".
        Based on the following JSON data, provide a brief (2-3 sentences) forecast for the next 3-6 hours.
        Focus on the combined risk of current water levels (distance_cm) and forecasted rain (rain_next_3h).
        Lower distance_cm means higher water.
        Also, comment on any air quality trends (local 'poor_air' vs external 'aqi').
        Give one clear actionable piece of advice.

        Data:
        ${JSON.stringify(context)}
      `;

      const result = await model.generateContent(prompt);
      const response = result.response;
      setAiForecast(response.text());
    } catch (error: any) {
      console.error('Gemini API Error:', error);
      setAiForecast('AI forecast could not be generated.');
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

    setLastUpdated(new Date());

    // 4. Finally, fetch AI forecast
    fetchAiForecast(nodeData, weather, aqi);

    if (loading) setLoading(false);
  };

  // --- Main effect to load and poll data ---
  useEffect(() => {
    setLoading(true);
    loadAllData(); // Load once immediately

    const intervalId = setInterval(loadAllData, REFRESH_INTERVAL);
    return () => clearInterval(intervalId); // Clean up
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-white animate-spin" />
        <p className="text-white text-lg ml-4">Generating Forecast...</p>
      </div>
    );
  }

  // --- Calculations for Graph ---
  // Assuming "safe" distance is 100cm. Lower is worse.
  // We graph "Water Level" (100 - distance)
  const safeDistance = 100; // 1 meter
  const currentWaterLevel = localNodeData ? Math.max(0, safeDistance - localNodeData.distance_cm) : 0;
  // Max graph height for water level (e.g., 100cm = 1m)
  const maxWaterGraphHeight = 100; 
  // Max graph height for rain (e.g., 50mm is extreme)
  const maxRainGraphHeight = 50; 


  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">3-Hour Forecast (Zone 1)</h1>
            <p className="text-gray-400">AI-Powered Risk Assessment</p>
          </div>
          {lastUpdated && (
             <Button variant="ghost" size="sm" onClick={loadAllData} disabled={isAiLoading}>
              <RefreshCcw className={`w-4 h-4 mr-2 ${isAiLoading ? 'animate-spin' : ''}`} />
              Refresh (Last: {lastUpdated.toLocaleTimeString()})
            </Button>
          )}
        </div>

        {/* --- AI Forecast Card --- */}
        <Card className="mb-8 bg-gradient-to-r from-sky-900/50 to-indigo-900/50 border-indigo-700">
          <div className="flex items-start">
            <BrainCircuit className="w-6 h-6 text-sky-300 mr-4 flex-shrink-0" />
            <div className="w-full">
              <h3 className="text-lg font-semibold text-white mb-2">AI Forecast Analysis</h3>
              {isAiLoading ? (
                <div className="flex items-center">
                  <Loader2 className="w-4 h-4 text-gray-400 animate-spin mr-2" />
                  <p className="text-gray-400">Analyzing new data...</p>
                </div>
              ) : (
                <p className="text-gray-300">{aiForecast}</p>
              )}
            </div>
          </div>
        </Card>

        {/* --- Main Forecast Grid --- */}
        <div className="grid lg:grid-cols-2 gap-6 mb-8">
          
          {/* --- Flood Forecast Card --- */}
          <Card>
            <h3 className="text-lg font-semibold text-white mb-4">Flood Risk Forecast (3-Hour)</h3>
            <p className="text-sm text-gray-400 mb-6">
              Combining current water level with predicted rainfall.
            </p>
            <div className="bg-white/5 rounded-lg p-4 h-64 flex items-end justify-center gap-4 border-b border-white/10">
              {/* This is the simple graph */}
              <ForecastBar 
                label="Current Water Level"
                value={currentWaterLevel}
                maxValue={maxWaterGraphHeight}
                unit="cm"
                colorClass={localNodeData?.flood_risk ? 'bg-red-500' : 'bg-green-500'}
              />
              <ForecastBar 
                label="Rain Forecast (3h)"
                value={weatherData?.rain_next_3h || 0}
                maxValue={maxRainGraphHeight}
                unit="mm"
                colorClass={weatherData && weatherData.rain_next_3h > 1 ? 'bg-yellow-500' : 'bg-sky-500'}
              />
            </div>
          </Card>

          {/* --- Air Quality & Weather Card --- */}
          <Card>
            <h3 className="text-lg font-semibold text-white mb-4">Atmospheric Forecast (3-Hour)</h3>
            
            <div className="space-y-4">
              {/* Air Quality */}
              <div className="bg-white/5 rounded-lg p-4">
                <p className="text-sm text-gray-400 mb-2">Air Quality</p>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-xs text-gray-500">Local Node (MQ135)</p>
                    <p className={`text-xl font-bold ${localNodeData?.poor_air ? 'text-red-400' : 'text-green-400'}`}>
                      {localNodeData?.poor_air ? 'Poor' : 'Good'}
                    </p>
                  </div>
                  <Wind className="w-6 h-6 text-gray-600" />
                   <div>
                    <p className="text-xs text-gray-500 text-right">External AQI</p>
                    <p className={`text-xl font-bold ${aqiData && aqiData.aqi > 100 ? 'text-yellow-400' : 'text-green-400'}`}>
                      {aqiData ? aqiData.aqi : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Weather */}
              <div className="bg-white/5 rounded-lg p-4">
                <p className="text-sm text-gray-400 mb-2">Weather & Temp</p>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-xs text-gray-500">Conditions</p>
                    <p className="text-xl font-bold text-white capitalize">
                      {weatherData?.description || 'N/A'}
                    </p>
                  </div>
                  <Thermometer className="w-6 h-6 text-gray-600" />
                   <div>
                    <p className="text-xs text-gray-500 text-right">Temp</p>
                    <p className="text-xl font-bold text-white">
                      {weatherData ? `${weatherData.temp.toFixed(1)}°C` : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

            </div>
          </Card>
        </div>

        {/* --- Connection Failed Card --- */}
        {!localNodeData && !loading && (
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