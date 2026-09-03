import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppStoreProvider, useAppStore } from './store/AppStore';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import AssistantPanel from './components/AssistantPanel';
import Dashboard from './pages/Dashboard';
import InfrastructureMapPage from './pages/InfrastructureMapPage';
import ExcavationRequest from './pages/ExcavationRequest';
import ConflictCenter from './pages/ConflictCenter';
import Projects from './pages/Projects';
import RoadHistory from './pages/RoadHistory';
import UndergroundView from './pages/UndergroundView';
import Simulator from './pages/Simulator';
import Analytics from './pages/Analytics';
import Emergency from './pages/Emergency';
import RoadDetail from './pages/RoadDetail';

function CitySwitchOverlay() {
  const { isSwitchingCity, city } = useAppStore();
  if (!isSwitchingCity) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(18, 21, 26, 0.55)', backdropFilter: 'blur(1px)' }}
    >
      <div className="px-5 py-3 rounded-[4px] text-[13px] flex items-center gap-2.5" style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}>
        <span className="w-3.5 h-3.5 rounded-full animate-spin" style={{ border: '2px solid var(--border)', borderTopColor: 'var(--accent)' }} />
        Loading {city.name} infrastructure data…
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <BrowserRouter>
        <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
          <Sidebar />
          <div className="flex-1 flex flex-col min-w-0">
            <Topbar />
            <main className="flex-1 p-5 overflow-x-hidden">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/map" element={<InfrastructureMapPage />} />
                <Route path="/requests" element={<ExcavationRequest />} />
                <Route path="/conflicts" element={<ConflictCenter />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/history" element={<RoadHistory />} />
                <Route path="/underground" element={<UndergroundView />} />
                <Route path="/simulator" element={<Simulator />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/emergency" element={<Emergency />} />
                <Route path="/road/:id" element={<RoadDetail />} />
              </Routes>
            </main>
          </div>
        </div>
        <AssistantPanel />
        <CitySwitchOverlay />
      </BrowserRouter>
    </AppStoreProvider>
  );
}
