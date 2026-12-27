import { useRef, useState } from 'react';
import { errorMessage } from './api.ts';

/**
 * 버튼이 부르는 일 하나. 하는 동안 busy가 켜지고 다시 눌러도 겹쳐 부르지 않으며,
 * 실패하면 error에 화면에 보일 문구가 남는다. run은 성공했는지 돌려준다.
 */
export function useAction(fallback = '처리하지 못했어요. 다시 시도해 주세요.') {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);

  const run = async (action: () => Promise<unknown>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
      return true;
    } catch (caught) {
      setError(errorMessage(caught, fallback));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}
