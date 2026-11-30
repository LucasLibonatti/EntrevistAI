import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConsentGate } from './components/ConsentGate';
import { ToastProvider } from './components/ToastHost';
import { AuthProvider } from './context/AuthProvider';
import { PreferencesProvider } from './context/PreferencesProvider';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const LobbyPage = lazy(() => import('./pages/LobbyPage'));
const InterviewRoomPage = lazy(() => import('./pages/InterviewRoomPage'));
const ReportPage = lazy(() => import('./pages/ReportPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));

function PageFallback() {
  return (
    <div className="min-h-screen grid place-items-center bg-[#0f1012] text-sm text-[#9ca3af]">
      Carregando...
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <PreferencesProvider>
        <ToastProvider>
          <AuthProvider>
            <ConsentGate />
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/preparacao" element={<LobbyPage />} />
                <Route path="/lobby" element={<Navigate to="/preparacao" replace />} />
                <Route path="/entrevista/:id" element={<InterviewRoomPage />} />
                <Route path="/relatorio/:id" element={<ReportPage />} />
                <Route path="/historico" element={<HistoryPage />} />
                <Route path="/configuracoes" element={<SettingsPage />} />
                <Route path="/suporte" element={<SupportPage />} />
                <Route path="/termos" element={<LegalPage />} />
                <Route path="/privacidade" element={<LegalPage />} />
                <Route path="/diretrizes" element={<LegalPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </ToastProvider>
      </PreferencesProvider>
    </BrowserRouter>
  );
}

export default App;
