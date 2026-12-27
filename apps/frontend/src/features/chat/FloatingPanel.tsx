import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Dialog } from '../../components/ui/index.ts';
import { useMobile } from '../../lib/useMobile.ts';
import { Floating } from './styles.ts';

const MARGIN = 16;

interface FloatingPanelProps {
  anchor: DOMRect;
  width: number;
  label: string;
  onClose: () => void;
  children: ReactNode;
}

/** 누른 버튼 옆에 뜨는 판. 화면 밖으로 나가지 않게 자리를 잡는다. */
function Popover({
  anchor,
  width,
  label,
  onClose,
  children,
}: FloatingPanelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ top: anchor.bottom + 4, left: 0 });
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const below = anchor.bottom + 4;
    const fits = below + box.height <= window.innerHeight - MARGIN;
    setPlace({
      top: fits ? below : Math.max(MARGIN, anchor.top - box.height - 4),
      left: Math.max(
        MARGIN,
        Math.min(anchor.left, window.innerWidth - box.width - MARGIN),
      ),
    });
  }, [anchor]);

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const opener = document.activeElement;
    ref.current?.querySelector<HTMLElement>('button, input')?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close.current();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close.current();
      if (opener instanceof HTMLElement) opener.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return createPortal(
    <Floating
      ref={ref}
      $width={width}
      style={place}
      role="dialog"
      aria-label={label}
    >
      {children}
    </Floating>,
    document.body,
  );
}

/** 넓은 화면에서는 버튼 옆의 판, 모바일에서는 아래에서 올라오는 시트 */
export function FloatingPanel(props: FloatingPanelProps) {
  if (!useMobile()) return <Popover {...props} />;
  return (
    <Dialog title={props.label} hideTitle footer={null} onClose={props.onClose}>
      {props.children}
    </Dialog>
  );
}
