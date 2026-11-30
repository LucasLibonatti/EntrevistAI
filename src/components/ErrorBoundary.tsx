import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[EntrevistAI] Render error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen grid place-items-center bg-[#0f1012] p-5 text-[#f3f4f6]">
        <div className="w-full max-w-md rounded-xl border border-[#262930] bg-[#16181c] p-7 text-center space-y-4">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-300">
            <AlertTriangle size={22} />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Algo deu errado</h1>
          <p className="text-sm text-[#9ca3af]">
            Sua sessão continua salva. Recarregue a página ou volte para o início.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#f3f4f6] px-4 py-2.5 text-sm font-semibold text-[#0f1012] transition hover:bg-white cursor-pointer"
            >
              <RotateCcw size={15} />
              Recarregar página
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.href = '/';
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-4 py-2.5 text-sm font-medium text-[#e5e7eb] transition hover:bg-[#252932] cursor-pointer"
            >
              <Home size={15} />
              Ir para o início
            </button>
          </div>
        </div>
      </div>
    );
  }
}
