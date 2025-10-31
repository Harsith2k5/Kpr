// --- NEW DEPENDENCY ---
// Make sure to install: npm install @google/generative-ai
import { GoogleGenerativeAI } from '@google/generative-ai';

import { useState, useEffect } from 'react';
import {
  Cpu,
  RefreshCcw,
  CloudRain,
  Wind,
  BrainCircuit,
  Loader2,
  Scale, // <-- New Icon
  Droplet,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Combine,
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
const REFRESH_INTERVAL = 60000; // 1 minute

// --- LOCATION (Hardcoded for Weather/AQI APIs) ---
const NODE_LAT = 11.0168;
const NODE_LON = 76.9558;

// --- Initialize Gemini AI ---
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// --- TYPES (Copied from Dashboard) ---
interface Esp32Data {
  distance_cm: number;
  air_quality_pct: number;
  flood_risk: boolean;
  poor_air: boolean;
}

interface WeatherData {
  rain_next_3h: number; // Using this as a proxy for current rain
}

interface AqiData {
  aqi: number;
}

// --- NEW TYPES for this component ---
type RiskLevel = 'Low' | 'Medium' | 'High' | 'Unknown';

interface RiskModel {
  level: RiskLevel;
  confidence: number; // 0-100%
  source: string;
}

interface HybridAssessment {
  finalRisk: RiskLevel;
  agreement: number; // 0-100%
  agreementLevel: 'High' | 'Medium' | 'Low' | 'Conflicting';
}


export function HybridPredict() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // --- Model States ---
  const [iotModel, setIotModel] = useState<RiskModel | null>(null);
  const [apiModel, setApiModel] = useState<RiskModel | null>(null);
  const [hybridModel, setHybridModel] = useState<HybridAssessment | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<string>('');

  /**
   * Runs the core logic of comparing the two models
   */
  const runHybridAnalysis = (
    node: Esp32Data | null,
    weather: WeatherData | null,
    aqi: AqiData | null,
  ) => {
    // --- 1. IoT Model Analysis ---
    let iotLevel: RiskLevel = 'Low';
    let iotConfidence = 0;
    if (node) {
      if (node.flood_risk) {
        iotLevel = 'High';
        // Confidence based on how low the distance is (assuming 5cm is threshold)
        iotConfidence = Math.min(100, (5 / node.distance_cm) * 100);
      } else if (node.poor_air) {
        iotLevel = 'Medium';
        // Confidence based on how high the air quality % is (assuming 55% is threshold)
        iotConfidence = Math.min(100, (node.air_quality_pct / 55) * 100 - 100);
      }
      iotConfidence = Math.max(20, iotConfidence); // Base confidence of 20% if online
    } else {
      iotLevel = 'Unknown';
    }
    const iotResult: RiskModel = { level: iotLevel, confidence: Math.round(iotConfidence), source: 'Local IoT Node' };
    setIotModel(iotResult);

    // --- 2. API Model Analysis ---
    let apiLevel: RiskLevel = 'Low';
    let apiConfidence = 0;
    if (weather && aqi) {
      if (weather.rain_next_3h > 5) { // 5mm+ rain is high risk
        apiLevel = 'High';
        apiConfidence = Math.min(100, (weather.rain_next_3h / 10) * 100); // 10mm = 100%
      } else if (aqi.aqi > 100) { // AQI 100+ is medium risk
        apiLevel = 'Medium';
        apiConfidence = Math.min(100, (aqi.aqi / 150) * 100); // 150 AQI = 100%
      }
      apiConfidence = Math.max(20, apiConfidence); // Base confidence
    } else {
      apiLevel = 'Unknown';
    }
    const apiResult: RiskModel = { level: apiLevel, confidence: Math.round(apiConfidence), source: 'Regional APIs' };
    setApiModel(apiResult);

    // --- 3. Hybrid Model (Combined) ---
    const finalRisk = (iotResult.level === 'High' || apiResult.level === 'High') ? 'High'
      : (iotResult.level === 'Medium' || apiResult.level === 'Medium') ? 'Medium'
      : (iotResult.level === 'Low' && apiResult.level === 'Low') ? 'Low'
      : 'Unknown';
    
    // "Combined Accuracy" = Model Agreement
    const agreement = 100 - Math.abs(iotResult.confidence - apiResult.confidence);
    let agreementLevel: HybridAssessment['agreementLevel'] = 'High';
    if (iotResult.level !== apiResult.level) {
      agreementLevel = 'Conflicting';
    } else if (agreement < 50) {
      agreementLevel = 'Low';
    } else if (agreement < 80) {
      agreementLevel = 'Medium';
    }
    
    const hybridResult: HybridAssessment = { finalRisk, agreement, agreementLevel };
    setHybridModel(hybridResult);

    // --- 4. Fetch AI Analysis ---
    fetchAiAnalysis(iotResult, apiResult, hybridResult);
  };

  /**
   * Fetches AI analysis from Gemini
   */
  const fetchAiAnalysis = async (
    iot: RiskModel,
    api: RiskModel,
    hybrid: HybridAssessment,
  ) => {
    setIsAiLoading(true);
    try {
      const prompt = `
        You are a risk analyst for a rescue coordinator. You have two data models for "Zone 1".
        1.  **Local IoT Model:** Predicts ${iot.level} risk (Confidence: ${iot.confidence}%)
        2.  **Regional API Model:** Predicts ${api.level} risk (Confidence: ${api.confidence}%)

        The final **Hybrid Assessment** is:
        -   **Final Risk:** ${hybrid.finalRisk}
        -   **Model Agreement:** ${hybrid.agreement}% (${hybrid.agreementLevel})

        Please provide a 2-3 sentence analysis. If the models are 'Conflicting',
        explain the most likely cause (e.g., "Local flood detected but no regional rain suggests a burst pipe").
        If they agree, confirm the risk.
      `;
      const result = await model.generateContent(prompt);
      setAiAnalysis(result.response.text());
    } catch (error: any) {
      console.error('Gemini API Error:', error);
      setAiAnalysis('AI analysis failed to generate.');
    } finally {
      setIsAiLoading(false);
    }
  };

  /**
   * Fetches all data from all sources
   */
  const loadAllData = async () => {
    let nodeData: Esp32Data | null = null;
    let weather: WeatherData | null = null;
    let aqi: AqiData | null = null;

    try {
      const response = await fetch(`http://${NODE_IP}/data`);
      if (response.ok) nodeData = await response.json();
      else throw new Error('Node offline');
    } catch (error: any) {
      console.error('ESP32 Fetch Error:', error);
      if (loading) showToast('Failed to connect to local node.', 'error');
    }

    try {
      const weatherUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${NODE_LAT}&lon=${NODE_LON}&appid=${OPENWEATHER_API_KEY}&units=metric`;
      const response = await fetch(weatherUrl);
      if (response.ok) {
        const data = await response.json();
        weather = { rain_next_3h: data.list[0]?.rain?.['3h'] || 0 };
      } else {
        throw new Error('Weather API failed');
      }
    } catch (error: any) {
      console.error('Weather API Error:', error);
      if (loading) showToast('Failed to fetch weather data.', 'error');
    }

    try {
      const aqiUrl = `https://api.waqi.info/feed/geo:${NODE_LAT};${NODE_LON}/?token=${WAQI_API_KEY}`;
      const response = await fetch(aqiUrl);
      if (response.ok) {
        const data = await response.json();
        if (data.status === 'ok') aqi = { aqi: data.data.aqi };
        else throw new Error('AQI API status not ok');
      } else {
        throw new Error('AQI API failed');
      }
    } catch (error: any) {
      console.error('AQI API Error:', error);
      if (loading) showToast('Failed to fetch AQI data.', 'error');
    }

    setLastUpdated(new Date());
    if (loading) setLoading(false);
    
    // Run the main logic
    runHybridAnalysis(nodeData, weather, aqi);
  };

  useEffect(() => {
    setLoading(true);
    loadAllData();
    const intervalId = setInterval(loadAllData, REFRESH_INTERVAL);
    return () => clearInterval(intervalId);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-white animate-spin" />
        <p className="text-white text-lg ml-4">Running Hybrid Analysis...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">Hybrid Risk Prediction</h1>
            <p className="text-gray-400">Comparing local IoT data vs. regional APIs for Zone 1.</p>
          </div>
          {lastUpdated && (
            <Button variant="ghost" size="sm" onClick={loadAllData} disabled={isAiLoading}>
              <RefreshCcw className={`w-4 h-4 mr-2 ${isAiLoading ? 'animate-spin' : ''}`} />
              Refresh (Last: {lastUpdated.toLocaleTimeString()})
            </Button>
          )}
        </div>

        {/* --- Model Grid --- */}
        <div className="grid lg:grid-cols-3 gap-6 mb-8">
          {/* --- IoT Model --- */}
          <ModelCard
            icon={Cpu}
            title="Local IoT Model"
            risk={iotModel?.level || 'Unknown'}
            confidence={iotModel?.confidence || 0}
            source={iotModel?.source || 'Offline'}
          />

          {/* --- API Model --- */}
          <ModelCard
            icon={CloudRain}
            title="Regional API Model"
            risk={apiModel?.level || 'Unknown'}
            confidence={apiModel?.confidence || 0}
            source={apiModel?.source || 'Offline'}
          />
          
          {/* --- Hybrid Model --- */}
          <HybridCard
            assessment={hybridModel}
          />
        </div>

        {/* --- AI Analysis Card --- */}
        <Card>
          <div className="flex items-start">
            <BrainCircuit className="w-6 h-6 text-cyan-400 mr-4 flex-shrink-0" />
            <div className="w-full">
              <h3 className="text-lg font-semibold text-white mb-2">AI Analyst</h3>
              {isAiLoading ? (
                <div className="flex items-center">
                  <Loader2 className="w-4 h-4 text-gray-400 animate-spin mr-2" />
                  <p className="text-gray-400">Generating analysis...</p>
                </div>
              ) : (
                <p className="text-gray-300">{aiAnalysis}</p>
              )}
            </div>
          </div>
        </Card>

      </div>
    </div>
  );
}

// --- Helper Components for this page ---

function getRiskColor(level: RiskLevel) {
  switch (level) {
    case 'High': return 'text-red-400';
    case 'Medium': return 'text-yellow-400';
    case 'Low': return 'text-green-400';
    default: return 'text-gray-500';
  }
}

function ModelCard({ icon: Icon, title, risk, confidence, source }: {
  icon: React.ElementType,
  title: string,
  risk: RiskLevel,
  confidence: number,
  source: string
}) {
  const riskColor = getRiskColor(risk);
  return (
    <Card>
      <div className="flex items-center gap-3 mb-4">
        <Icon className="w-6 h-6 text-gray-400" />
        <h3 className="text-lg font-semibold text-white">{title}</h3>
      </div>
      <p className="text-sm text-gray-400 mb-1">Predicted Risk</p>
      <p className={`text-4xl font-bold mb-4 ${riskColor}`}>{risk}</p>
      
      <p className="text-sm text-gray-400 mb-1">Model Confidence</p>
      <p className="text-2xl font-bold text-white mb-4">{confidence}%</p>
      
      <p className="text-xs text-gray-500">Source: {source}</p>
    </Card>
  );
}

function HybridCard({ assessment }: { assessment: HybridAssessment | null }) {
  if (!assessment) {
    return (
      <Card className="flex items-center justify-center bg-white/5 border-dashed border-white/20">
        <p className="text-gray-500">Waiting for data...</p>
      </Card>
    );
  }
  
  const { finalRisk, agreement, agreementLevel } = assessment;
  const riskColor = getRiskColor(finalRisk);
  
  let agreementColor = 'text-green-400';
  if (agreementLevel === 'Conflicting') agreementColor = 'text-red-400';
  else if (agreementLevel === 'Low') agreementColor = 'text-yellow-400';
  else if (agreementLevel === 'Medium') agreementColor = 'text-blue-400';

  return (
    <Card className="bg-gradient-to-br from-cyan-900/50 to-blue-900/50 border-cyan-700">
      <div className="flex items-center gap-3 mb-4">
        <Combine className="w-6 h-6 text-cyan-300" />
        <h3 className="text-lg font-semibold text-white">Hybrid Assessment</h3>
      </div>
      <p className="text-sm text-gray-300 mb-1">Final Assessed Risk</p>
      <p className={`text-4xl font-bold mb-4 ${riskColor}`}>{finalRisk}</p>
      
      <p className="text-sm text-gray-300 mb-1">Model Agreement</p>
      <p className={`text-2xl font-bold ${agreementColor}`}>{agreement}%</p>
      
      {agreementLevel === 'Conflicting' && (
        <p className="text-xs text-red-300 mt-2">Models are conflicting. Manual review required.</p>
      )}
    </Card>
  );
}