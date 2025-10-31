// --- NEW DEPENDENCY ---
// Make sure to install: npm install @google/generative-ai
import { GoogleGenerativeAI } from '@google/generative-ai';

import { useState, useEffect } from 'react';
import {
  Map,
  Users,
  Wind,
  Droplet,
  Power,
  Signal,
  Loader2,
  BrainCircuit,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { useToast } from './ui/Toast';

// --- API KEYS & CONFIG (Hardcoded as requested) ---
const GEMINI_API_KEY = 'AIzaSyDZ5D8HxWapV3dYQmn_4mvOwMIlRJUxwrI';
const NODE_IP = '172.20.10.2'; // Your ESP32 IP for Zone 1

// --- Initialize Gemini AI ---
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// --- TYPES (Subset of Dashboard's) ---
interface Esp32Data {
  distance_cm: number;
  flood_risk: boolean;
  poor_air: boolean;
  relay_status: string;
}

interface ZoneCardProps {
  zoneId: number;
  title: string;
  isDemo?: boolean;
}

/**
 * Main component for displaying all zones
 */
export function ZonesMap() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Zone Overview</h1>
          <p className="text-gray-400">Live status and crew estimation for all active zones.</p>
        </div>

        {/* --- Zone Grid --- */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* --- Zone 1 (Live) --- */}
          <ZoneCard zoneId={1} title="Zone 1 (Riverbend)" />
          
          {/* --- Zone 2 (Demo) --- */}
          <ZoneCard zoneId={2} title="Zone 2 (Uptown)" isDemo={true} />

          {/* --- Zone 3 (Demo) --- */}
          <ZoneCard zoneId={3} title="Zone 3 (Suburbs)" isDemo={true} />

        </div>
      </div>
    </div>
  );
}


/**
 * Reusable card component for each zone
 */
function ZoneCard({ zoneId, title, isDemo = false }: ZoneCardProps) {
  const { showToast } = useToast();
  
  // --- Live Data State (for Zone 1) ---
  const [liveData, setLiveData] = useState<Esp32Data | null>(null);
  const [isLoading, setIsLoading] = useState(!isDemo); // Only load if not a demo
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [crewEstimation, setCrewEstimation] = useState<string>('');

  // --- Demo Data (for Zones 2 & 3) ---
  const getDemoData = () => {
    if (zoneId === 2) {
      // Zone 2: Needs Attention
      return {
        status: 'Needs Attention',
        statusColor: 'text-yellow-400',
        data: { flood_risk: false, poor_air: true, relay_status: 'ON' },
        estimation: 'Estimate: 2 crew (Air quality check).',
      };
    }
    if (zoneId === 3) {
      // Zone 3: At Risk
      return {
        status: 'At Risk',
        statusColor: 'text-red-400',
        data: { flood_risk: true, poor_air: false, relay_status: 'CUT' },
        estimation: 'Estimate: 4-5 crew (Flood response team).',
      };
    }
    // Default (shouldn't be hit for demos)
    return { status: 'Offline', statusColor: 'text-gray-500', data: null, estimation: '' };
  };
  
  const demo = getDemoData();

  // --- Data displayed on the card ---
  const data = isDemo ? demo.data : liveData;
  const status = isDemo ? demo.status : (liveData ? 'Online' : 'Offline');
  const statusColor = isDemo ? demo.statusColor : (liveData ? 'text-green-400' : 'text-gray-500');

  /**
   * Fetches LIVE data from ESP32 for Zone 1
   */
  const fetchLiveStatus = async () => {
    if (isDemo) return;
    setIsLoading(true);
    try {
      const response = await fetch(`http://${NODE_IP}/data`);
      if (!response.ok) throw new Error(`Node ${response.statusText}`);
      const nodeData: Esp32Data = await response.json();
      setLiveData(nodeData);
    } catch (error: any) {
      console.error('ESP32 Fetch Error:', error);
      showToast(`Failed to connect to Zone 1: ${error.message}`, 'error');
      setLiveData(null);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Fetches LIVE crew estimation from Gemini for Zone 1
   */
  const fetchCrewEstimation = async () => {
    if (!liveData) {
      showToast('No live data to analyze.', 'error');
      return;
    }
    setIsAiLoading(true);
    setCrewEstimation('');
    try {
      const prompt = `
        You are a rescue dispatch coordinator. Based on the following sensor data from an IoT node,
        provide a brief estimation of the crew and unit types needed.
        (e.g., "2 crew (Air quality check)", "4 crew (Flood response)", "No crew needed").
        
        Sensor Data:
        - Flood Risk: ${liveData.flood_risk}
        - Poor Air Quality: ${liveData.poor_air}
        - Zone Power Status: ${liveData.relay_status}
      `;
      const result = await model.generateContent(prompt);
      setCrewEstimation(result.response.text());
    } catch (error) {
      console.error('Gemini API Error:', error);
      setCrewEstimation('AI estimation failed.');
    } finally {
      setIsAiLoading(false);
    }
  };

  // --- Load live data on component mount (for Zone 1) ---
  useEffect(() => {
    if (!isDemo) {
      fetchLiveStatus();
    }
  }, [isDemo]);
  
  // --- Determine overall card border color ---
  let cardBorderColor = 'border-white/10 hover:border-cyan-500/50';
  if (isDemo) {
    if (zoneId === 2) cardBorderColor = 'border-yellow-500/50 hover:border-yellow-400';
    if (zoneId === 3) cardBorderColor = 'border-red-500/50 hover:border-red-400';
  } else if (liveData?.flood_risk || liveData?.poor_air) {
    cardBorderColor = 'border-red-500/50 hover:border-red-400';
  }

  return (
    <Card className={`flex flex-col justify-between ${cardBorderColor}`}>
      <div>
        {/* --- Card Header --- */}
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-semibold text-white">{title}</h3>
            <p className="text-sm text-gray-400">Zone ID: {zoneId}</p>
          </div>
          {isDemo ? (
            <span className="px-2 py-1 bg-yellow-500/10 text-yellow-400 text-xs font-medium rounded">
              DEMO
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <p className={`text-sm font-medium ${statusColor}`}>{status}</p>
              <div className={`w-2 h-2 rounded-full ${status === 'Online' ? 'bg-green-400' : 'bg-gray-500'}`} />
            </div>
          )}
        </div>

        {/* --- Status Details --- */}
        <div className="space-y-3 mb-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-24">
              <Loader2 className="w-6 h-6 text-gray-400 animate-spin" />
            </div>
          ) : data ? (
            <>
              <StatusItem
                icon={Droplet}
                label="Flood Risk"
                value={data.flood_risk ? 'High' : 'Normal'}
                isAlert={data.flood_risk}
              />
              <StatusItem
                icon={Wind}
                label="Air Quality"
                value={data.poor_air ? 'Poor' : 'Good'}
                isAlert={data.poor_air}
              />
              <StatusItem
                icon={Power}
                label="Zone Power"
                value={data.relay_status}
                isAlert={data.relay_status === 'CUT'}
              />
            </>
          ) : (
             <StatusItem
                icon={Signal}
                label="Node Status"
                value="Offline"
                isAlert={true}
              />
          )}
        </div>
      </div>

      {/* --- AI Crew Estimation --- */}
      <div className="bg-white/5 rounded-lg p-4">
        <h4 className="text-sm font-medium text-gray-300 mb-2 flex items-center">
          <BrainCircuit className="w-4 h-4 mr-2 text-cyan-400" />
          Crew Deployment
        </h4>
        
        {/* --- Logic for Demo vs Live --- */}
        {isDemo ? (
          <p className="text-gray-400 text-sm">{demo.estimation}</p>
        ) : (
          <>
            {crewEstimation && (
              <p className="text-gray-400 text-sm mb-3">{crewEstimation}</p>
            )}
            <Button
              size="sm"
              className="w-full"
              onClick={fetchCrewEstimation}
              disabled={isAiLoading || !liveData || isLoading}
            >
              {isAiLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {crewEstimation ? 'Re-Estimate Crew' : 'Estimate Crew'}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

/**
 * Small helper component for displaying status items
 */
function StatusItem({ icon: Icon, label, value, isAlert = false }: {
  icon: React.ElementType,
  label: string,
  value: string,
  isAlert?: boolean
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <div className="flex items-center gap-2 text-gray-400">
        <Icon className="w-4 h-4" />
        <span>{label}</span>
      </div>
      <span className={`font-medium ${isAlert ? 'text-red-400' : 'text-gray-200'}`}>
        {value}
      </span>
    </div>
  );
}