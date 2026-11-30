import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ToastHost';
import { AuthProvider } from './context/AuthProvider';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const LobbyPage = lazy(() => import('./pages/LobbyPage'));
const InterviewRoomPage = lazy(() => import('./pages/InterviewRoomPage'));
const ReportPage = lazy(() => import('./pages/ReportPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));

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
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/preparacao" element={<LobbyPage />} />
              <Route path="/lobby" element={<Navigate to="/preparacao" replace />} />
              <Route path="/entrevista/:id" element={<InterviewRoomPage />} />
              <Route path="/relatorio/:id" element={<ReportPage />} />
              <Route path="/historico" element={<HistoryPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
