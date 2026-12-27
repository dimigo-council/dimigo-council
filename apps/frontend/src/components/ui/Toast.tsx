import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import styled from 'styled-components';
import { Toast } from '../../dimi-ui-kit/index.ts';

const Place = styled.div`
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 20;
  max-width: calc(100vw - 48px);
`;

const ToastContext = createContext<(text: string) => void>(() => undefined);

/** 방금 한 일을 짧게 알린다: 링크를 복사했어요, 저장했어요 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const show = useCallback(
    (text: string) => setToast({ id: Date.now(), text }),
    [],
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <Place>
          <Toast key={toast.id} onClose={() => setToast(null)}>
            {toast.text}
          </Toast>
        </Place>
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
