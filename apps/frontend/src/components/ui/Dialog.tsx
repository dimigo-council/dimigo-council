import {
  useEffect,
  useId,
  useRef,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import styled, { css } from 'styled-components';
import { Banner, Button, type ButtonProps } from '../../dimi-ui-kit/index.ts';
import { mobile } from '../../lib/useMobile.ts';
import { VisuallyHidden } from './VisuallyHidden.ts';

/*
 * Figma Dialog: 너비 560(확인은 400), 안쪽 24, 묶음 사이 24. 열려 있는 동안만 그린다.
 * 모바일에서는 아래에서 올라오는 시트다 (Figma Bottom Sheet): 안쪽 16, 묶음 사이 16.
 */

const Root = styled.dialog<{ $width: number }>`
  ${({ theme: t, $width }) => css`
    box-sizing: border-box;
    width: min(${$width}px, 100vw - 32px);
    max-width: none;
    max-height: calc(100dvh - 32px);
    margin: auto;
    padding: ${t.spacing[550]};
    border: 0;
    border-radius: ${t.radius['2xl']};
    overflow: auto;
    background: ${t.colors.background.primary};
    box-shadow: ${t.shadow.floating};
    color: ${t.colors.core.glyph.primary};
    font-family: ${t.font.family};
    word-break: keep-all;
    overflow-wrap: break-word;

    &::backdrop {
      background: rgb(0 0 0 / 0.5);
    }

    ${mobile} {
      width: 100%;
      max-height: calc(100dvh - 48px);
      margin: auto 0 0;
      padding: ${t.spacing[300]} ${t.spacing[400]}
        max(${t.spacing[400]}, env(safe-area-inset-bottom));
      border-radius: ${t.radius['3xl']} ${t.radius['3xl']} 0 0;

      &::before {
        content: '';
        display: block;
        width: 36px;
        height: 4px;
        margin: 0 auto ${t.spacing[400]};
        border-radius: ${t.radius.circle};
        background: ${t.colors.components.translucent.primary};
      }
    }
  `}
`;

const Body = styled.form`
  display: grid;
  gap: ${({ theme }) => theme.spacing[550]};

  ${mobile} {
    gap: ${({ theme }) => theme.spacing[400]};
  }
`;

const Heading = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    gap: ${t.spacing[100]};

    > h2 {
      ${t.text.headlineStrong}
      margin: 0;
    }
    > p {
      ${t.text.bodyRegular}
      margin: 0;
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

const Fields = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[400]};
  min-width: 0;
`;

const Footer = styled.div<{ $fill: boolean }>`
  ${({ theme: t, $fill }) => css`
    display: flex;
    justify-content: flex-end;
    gap: ${t.spacing[200]};

    > button {
      ${$fill && 'flex: 1 1 0;'}
    }
    ${mobile} {
      > button,
      > a {
        flex: 1 1 0;
        min-width: 0;
        padding: ${t.spacing[400]} ${t.spacing[300]};
        font-size: ${t.font.size.body};
        line-height: ${t.font.lineHeight.body};
        letter-spacing: ${t.font.letterSpacing.body};
      }
      /* 시트는 밖을 눌러 닫으므로, 되돌릴 수 없는 일이 아니면 취소 버튼을 두지 않는다. */
      > [data-cancel] {
        display: none;
      }
    }
  `}
`;

interface BaseProps {
  title: ReactNode;
  /** 제목을 스크린 리더에만 알린다 */
  hideTitle?: boolean;
  description?: ReactNode;
  children?: ReactNode;
  /** Esc, 바깥 누르기, 취소 버튼 */
  onClose: () => void;
  onSubmit?: () => void;
  /** 아래 버튼 줄 */
  footer?: ReactNode;
  error?: string;
  confirm?: boolean;
}

function DialogBase({
  title,
  hideTitle = false,
  description,
  children,
  onClose,
  onSubmit,
  footer,
  error,
  confirm = false,
}: BaseProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const onMouseDown = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return;
    // 안쪽 여백도 dialog 자신이라 위치로 바깥을 가린다.
    const box = event.currentTarget.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < box.left || x > box.right || y < box.top || y > box.bottom)
      onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // 창 안의 폼이 바깥 폼까지 제출하지 않게 한다.
    event.stopPropagation();
    onSubmit?.();
  };

  return (
    <Root
      ref={ref}
      $width={confirm ? 400 : 560}
      role={confirm ? 'alertdialog' : undefined}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // 창 안의 파일 고르기를 취소한 것도 여기까지 올라온다.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        // 브라우저가 onCancel 없이 바로 닫을 때가 있다. 다시 열린 뒤에 온 이벤트는 넘긴다.
        if (event.target === event.currentTarget && !event.currentTarget.open)
          onClose();
      }}
      onMouseDown={onMouseDown}
    >
      <Body as={onSubmit ? 'form' : 'div'} onSubmit={submit} noValidate>
        <Heading as={hideTitle ? VisuallyHidden : undefined}>
          <h2 id={titleId}>{title}</h2>
          {description && <p>{description}</p>}
        </Heading>
        {children && <Fields>{children}</Fields>}
        {error && (
          <Banner theme="negative" role="alert">
            {error}
          </Banner>
        )}
        {footer && <Footer $fill={confirm}>{footer}</Footer>}
      </Body>
    </Root>
  );
}

export interface DialogProps extends Omit<BaseProps, 'confirm' | 'footer'> {
  /** 취소 옆 버튼. 없으면 닫기 버튼만 있다. */
  submitLabel?: string;
  submitProps?: Pick<ButtonProps, 'disabled' | 'theme'>;
  /** 버튼 줄을 직접 채운다 */
  footer?: ReactNode;
}

/** 입력하거나 고르는 창 */
export function Dialog({
  submitLabel,
  submitProps,
  footer,
  ...rest
}: DialogProps) {
  return (
    <DialogBase
      {...rest}
      footer={
        footer === undefined ? (
          <>
            <Button
              onClick={rest.onClose}
              data-cancel={
                (submitLabel && submitProps?.theme !== 'negative') || undefined
              }
            >
              {submitLabel ? '취소' : '닫기'}
            </Button>
            {submitLabel && (
              <Button
                type="submit"
                theme="accent"
                variant="primary"
                {...submitProps}
              >
                {submitLabel}
              </Button>
            )}
          </>
        ) : (
          footer
        )
      }
    />
  );
}

/** 되돌릴 수 없거나 여러 곳에 영향을 주는 일을 하기 전에 한 번 더 묻는다. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  danger = false,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  title: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  /** 지우기처럼 되돌릴 수 없는 일 */
  danger?: boolean;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <DialogBase
      confirm
      title={title}
      description={children}
      error={error}
      onClose={onClose}
      footer={
        <>
          <Button size="large" autoFocus onClick={onClose}>
            취소
          </Button>
          <Button
            size="large"
            theme={danger ? 'negative' : 'accent'}
            variant="primary"
            disabled={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
