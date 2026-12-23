"use client";

import { AlertTriangle, CheckCircle2, CircleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type ToastType = "success" | "error" | "warning";

type Toast = {
  id: number;
  message: string;
  type: ToastType;
  leaving?: boolean;
};

type ToastContextValue = {
  addToast: (message: string, type: ToastType) => void;
};

const ToastContext = createContext<ToastContextValue>({ addToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

const ICONS = {
  success: CheckCircle2,
  error: CircleAlert,
  // Avviso non bloccante: l'azione è andata a buon fine ma c'è qualcosa da sapere.
  warning: AlertTriangle
} as const;

const DURATION: Record<ToastType, number> = { success: 4000, error: 6000, warning: 8000 };
const LEAVE_MS = 160;
const MAX_VISIBLE = 4;

/**
 * Messaggi brevi in basso a destra (da telefono sopra la barra). Restano
 * finché il mouse è sopra; gli errori vengono annunciati subito ai lettori di
 * schermo.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const paused = useRef(false);

  const remove = useCallback((id: number) => {
    setToasts((list) => list.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)));
    setTimeout(() => setToasts((list) => list.filter((toast) => toast.id !== id)), LEAVE_MS);
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const schedule = useCallback(
    (toast: Toast) => {
      const tick = () => {
        if (paused.current) {
          timers.current.set(toast.id, setTimeout(tick, 600));
          return;
        }
        remove(toast.id);
      };
      timers.current.set(toast.id, setTimeout(tick, DURATION[toast.type]));
    },
    [remove]
  );

  const addToast = useCallback(
    (message: string, type: ToastType) => {
      const toast: Toast = { id: nextId.current++, message, type };
      setToasts((list) => [...list.slice(-(MAX_VISIBLE - 1)), toast]);
      schedule(toast);
    },
    [schedule]
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div
        className="ui-toasts"
        onMouseEnter={() => (paused.current = true)}
        onMouseLeave={() => (paused.current = false)}
      >
        {toasts.map((toast) => {
          const Icon = ICONS[toast.type];
          return (
            <div
              key={toast.id}
              className="ui-toast"
              data-type={toast.type}
              data-leaving={toast.leaving ? "true" : undefined}
              role={toast.type === "error" ? "alert" : "status"}
            >
              <Icon aria-hidden="true" />
              <p className="ui-toast-text">{toast.message}</p>
              <button type="button" className="ui-input-action" aria-label="Chiudi" onClick={() => remove(toast.id)}>
                <X aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
