import { createContext, useContext, useMemo, useRef, useState } from 'react';
import { CheckIcon, CloseIcon } from '../components/Icons';

const ToastContext = createContext(null);

// toast('Saved.') shows a green success toast; toast.error('...') a red one.
export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null);
  const timer = useRef(null);

  const toast = useMemo(() => {
    const show = (text, tone) => {
      clearTimeout(timer.current);
      setMessage({ text, tone, id: Date.now() });
      timer.current = setTimeout(() => setMessage(null), tone === 'error' ? 4000 : 2600);
    };
    const success = (text) => show(text, 'success');
    success.error = (text) => show(text, 'error');
    return success;
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {message && (
        <div key={message.id} className={`toast toast-${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>
          <span className="toast-icon">
            {message.tone === 'error'
              ? <CloseIcon width={14} height={14} strokeWidth={2.6} />
              : <CheckIcon width={14} height={14} strokeWidth={2.6} />}
          </span>
          <span>{message.text}</span>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
