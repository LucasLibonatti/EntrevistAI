import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Copy, Home, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorCode: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, errorCode: 'ENT-UI-001' };

  static getDerivedStateFromError(error: Error): State {
    const hash = Math.abs(
      Array.from(error.message || 'ui').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7),
    )
      .toString(36)
      .slice(0, 4)
      .toUpperCase();
    return { hasError: true, errorCode: `ENT-UI-${hash || '001'}` };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[EntrevistAI ${this.state.errorCode}] Render error:`, error, info.componentStack);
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
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#262930] bg-[#0f1012] px-3 py-1.5 font-mono text-xs text-[#d1d5db]">
            <span>Código: {this.state.errorCode}</span>
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(this.state.errorCode)}
              aria-label="Copiar código do erro"
              className="text-[#9ca3af] hover:text-[#f3f4f6] cursor-pointer"
            >
              <Copy size={12} />
            </button>
          </div>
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
                window.location.href = `/suporte?erro=${encodeURIComponent(this.state.errorCode)}`;
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2b2f38] bg-[#1c1f24] px-4 py-2.5 text-sm font-medium text-[#e5e7eb] transition hover:bg-[#252932] cursor-pointer"
            >
              <Home size={15} />
              Abrir suporte
            </button>
          </div>
        </div>
      </div>
    );
  }
}
