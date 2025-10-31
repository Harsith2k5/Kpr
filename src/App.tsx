import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import { LandingPage } from './components/LandingPage';
import { AuthPage } from './components/AuthPage';
import { Dashboard } from './components/Dashboard';
import { Navbar } from './components/Navbar';
import { Forecast } from './components/Forecast';
import { ZonesMap } from './components/ZonesMap';
import { HybridPredict } from './components/HybridPredict';
import { ChatBot } from './components/ChatBot'; // <-- 1. IMPORT THE REAL COMPONENT

type View = 'dashboard' | 'zones' | 'dispatch' | 'alerts' | 'forecast' | 'predict';


// --- You can keep this placeholder ---
const Alerts = () => (
  <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-8">
    <h1 className="text-4xl font-bold text-white">Alerts Feed</h1>
    <p className="text-gray-400">A live feed of all critical alerts from all zones.</p>
  </div>
);

// --- 2. REMOVE THE OLD 'Dispatch' PLACEHOLDER ---
/*
const Dispatch = () => (
  <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-8">
    <h1 className="text-4xl font-bold text-white">Dispatch</h1>
    <p className="text-gray-400">A chat interface for coordinating rescue teams.</p>
  </div>
);
*/


/**
 * Renders the main application *after* a user is logged in.
 */
function MainApp() {
  const [currentView, setCurrentView] = useState<View>('zones');

  const renderView = () => {
    switch (currentView) {
      case 'zones':
        return <ZonesMap />;
      case 'dashboard':
        return <Dashboard />;
      case 'forecast':
        return <Forecast />;
      case 'predict': 
        return <HybridPredict />;
      
      case 'dispatch':
        return <ChatBot />; // <-- 3. This now renders your REAL component
      default:
        return <ZonesMap />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Navbar currentView={currentView} onNavigate={setCurrentView} />
      <main>
        {renderView()}
      </main>
    </div>
  );
}

/**
 * Handles the top-level logic: loading, logged-out, and logged-in states.
 */
function AppContent() {
  const { currentUser, loading } = useAuth();
  const [showAuth, setShowAuth] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  if (!currentUser) {
    if (showAuth) {
      return <AuthPage />;
    }
    return <LandingPage onGetStarted={() => setShowAuth(true)} />;
  }

  return <MainApp />;
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;