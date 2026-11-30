import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastContext, type ToastKind } from '../context/toastContext';
import { cn } from '../lib/cn';

interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

const TOAST_STYLES: Record<ToastKind, string> = {
  success: 'border-emerald-500/30 bg-[#16181c]/95 text-emerald-200',
  error: 'border-rose-500/30 bg-[#16181c]/95 text-rose-200',
  info: 'border-[#343842] bg-[#16181c]/95 text-[#e5e7eb]',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const t = timersRef.current.get(id);
    if (t !== undefined) {
      window.clearTimeout(t);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, kind: ToastKind = 'info') => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
      const timer = window.setTimeout(() => {
        dismiss(id);
      }, 4200);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  const success = useCallback((msg: string) => showToast(msg, 'success'), [showToast]);
  const error = useCallback((msg: string) => showToast(msg, 'error'), [showToast]);
  const info = useCallback((msg: string) => showToast(msg, 'info'), [showToast]);

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      for (const timer of map.values()) {
        window.clearTimeout(timer);
      }
      map.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, success, error, info }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 print:hidden"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs shadow-xl backdrop-blur',
              TOAST_STYLES[item.kind],
            )}
          >
            {item.kind === 'success' && (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" />
            )}
            {item.kind === 'error' && (
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-400" />
            )}
            {item.kind === 'info' && (
              <Info size={16} className="mt-0.5 shrink-0 text-[#9ca3af]" />
            )}
            <span className="flex-1 leading-relaxed">{item.message}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Fechar notificação"
              className="rounded-md p-0.5 text-[#9ca3af] hover:bg-[#22252b] hover:text-[#f3f4f6] cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
