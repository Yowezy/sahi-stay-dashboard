import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { toast as sonnerToast } from 'sonner';
import { Toaster } from '../components/ui/sonner';

type ToastTone = 'success' | 'error';

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const toast = useCallback((message: string, tone: ToastTone = 'success') => {
    if (tone === 'error') {
      sonnerToast.error(message);
    } else {
      sonnerToast.success(message);
    }
  }, []);

  // Sonner keeps its queue in a module-level store; clear it when the provider
  // unmounts so stale toasts never leak into a fresh mount (or a test run).
  useEffect(() => {
    return () => {
      sonnerToast.dismiss();
    };
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toaster position="top-center" dir="rtl" richColors closeButton />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
