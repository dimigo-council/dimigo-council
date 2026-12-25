import {
  useEffect,
  useId,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import styled, { css, keyframes } from 'styled-components';
import { IconButton, TextButton } from './Button';
import { Icon, IconSvg, type KitIcon } from './Icon';
import {
  iconCheckCircle,
  iconClose,
  iconInfo,
  iconReport,
  iconWarning,
} from './icons.generated';
import { ButtonGroup, type ButtonGroupProps } from './Molecules';

/* ---------- Toast ---------- */

const runOut = keyframes`
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
`;

const ToastRoot = styled.div<{ $closable: boolean }>`
  ${({ theme: t, $closable }) => css`
    ${t.text.calloutRegular}
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: ${t.spacing[200]};
    box-sizing: border-box;
    min-width: 280px;
    max-width: 100%;
    padding: ${t.spacing[300]} ${t.spacing[400]};
    border-radius: ${t.radius.m};
    background: ${t.colors.components.fill.primary};
    box-shadow:
      inset 0 0 0 1px ${t.colors.core.outline},
      ${t.shadow.toast};
    color: ${t.colors.core.glyph.primary};
    ${
      $closable &&
      css`
        justify-content: flex-start;
        gap: ${t.spacing[300]};
        width: 300px;
        /* The 2px timer bar runs along the bottom edge, so it has no round corners. */
        padding-bottom: calc(${t.spacing[300]} + 2px);
        border-radius: ${t.radius.m} ${t.radius.m} 0 0;
      `
    }

    > ${IconSvg} {
      color: ${t.colors.core.status.accent};
    }
    > span {
      ${$closable && 'flex: 1;'}
      min-width: 0;
    }
    > button {
      color: ${t.colors.core.glyph.secondary};
    }
  `}
`;

const ToastTimer = styled.i<{ $duration: number }>`
  position: absolute;
  inset: auto 0 0;
  height: 2px;
  background: ${({ theme }) => theme.colors.core.status.accent};
  transform-origin: left;
  animation: ${runOut} ${({ $duration }) => $duration}ms linear forwards;
`;

export interface ToastProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** Draws the wide-screen toast: a close button and a bar that shows the time left. */
  onClose?: () => void;
  /** Time until `onClose` is called, in ms. */
  duration?: number;
}

/** DIMI UI KIT "Toast": a short notice of what just happened. Placing it is up to the caller. */
export function Toast({
  children,
  onClose,
  duration = 5000,
  ...rest
}: ToastProps) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  const closable = onClose !== undefined;
  useEffect(() => {
    if (!closable) return;
    const timer = window.setTimeout(() => close.current?.(), duration);
    return () => window.clearTimeout(timer);
  }, [closable, duration]);

  return (
    <ToastRoot role="status" $closable={closable} {...rest}>
      <Icon icon={iconInfo} size={20} />
      <span>{children}</span>
      {closable && (
        <>
          <IconButton
            theme="plain"
            size="medium"
            icon={iconClose}
            label="닫기"
            onClick={onClose}
          />
          <ToastTimer $duration={duration} aria-hidden />
        </>
      )}
    </ToastRoot>
  );
}

/* ---------- Banner ---------- */

type BannerTheme = 'info' | 'positive' | 'negative' | 'warning';

const bannerIcons: Record<BannerTheme, KitIcon> = {
  info: iconInfo,
  positive: iconCheckCircle,
  negative: iconReport,
  warning: iconWarning,
};

const BannerRoot = styled.div<{ $theme: BannerTheme }>`
  ${({ theme: t, $theme }) => css`
    container-type: inline-size;
    display: flex;
    align-items: flex-start;
    gap: ${t.spacing[300]};
    box-sizing: border-box;
    width: 100%;
    padding: ${t.spacing[300]} ${t.spacing[400]};
    border-radius: ${t.radius.m};
    background: ${t.colors.core.status.translucent[$theme]};
    color: ${t.colors.core.glyph.primary};

    > ${IconSvg} {
      flex: none;
      color: ${t.colors.core.onTranslucent[$theme]};
    }
  `}
`;

/** The text, with the action beside it, or under it where the banner is narrow. */
const BannerContent = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex: 1;
    gap: ${t.spacing[300]};
    min-width: 0;

    > button {
      flex: none;
      align-self: flex-start;
    }
    @container (max-width: 480px) {
      flex-direction: column;
      gap: ${t.spacing[200]};

      > button {
        gap: ${t.spacing[150]};
        font-size: ${t.font.size.callout};
        line-height: ${t.font.lineHeight.callout};
        letter-spacing: ${t.font.letterSpacing.callout};
      }
    }
  `}
`;

const BannerText = styled.div`
  ${({ theme: t }) => css`
    display: grid;
    flex: 1;
    gap: ${t.spacing[50]};
    min-width: 0;
  `}
`;

const BannerTitle = styled.strong`
  ${({ theme: t }) => t.text.bodyStrong}
`;

const BannerDescription = styled.div<{ $alone: boolean }>`
  ${({ theme: t, $alone }) => css`
    ${t.text.calloutRegular}
    color: ${t.colors.core.glyph.secondary};
    /* Without a title the first line sits level with the 24px icon. */
    ${$alone && `padding-block: ${t.spacing[50]};`}
  `}
`;

export interface BannerProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'title'
> {
  theme?: BannerTheme;
  title?: ReactNode;
  /** The description under the title. */
  children?: ReactNode;
  action?: { label: ReactNode; onClick: () => void };
  onClose?: () => void;
}

/** DIMI UI KIT "Banner": a notice that stays in the page. */
export function Banner({
  theme = 'info',
  title,
  children,
  action,
  onClose,
  ...rest
}: BannerProps) {
  return (
    <BannerRoot $theme={theme} {...rest}>
      <Icon icon={bannerIcons[theme]} size={24} />
      <BannerContent>
        <BannerText>
          {title && <BannerTitle>{title}</BannerTitle>}
          {children && (
            <BannerDescription $alone={!title}>{children}</BannerDescription>
          )}
        </BannerText>
        {action && (
          <TextButton size="large" onClick={action.onClick}>
            {action.label}
          </TextButton>
        )}
      </BannerContent>
      {onClose && (
        <IconButton
          theme="plain"
          size="medium"
          icon={iconClose}
          label="닫기"
          onClick={onClose}
        />
      )}
    </BannerRoot>
  );
}

/* ---------- Modal ---------- */

const ModalRoot = styled.dialog<{ $type: 'alert' | 'content' }>`
  ${({ theme: t, $type }) => css`
    box-sizing: border-box;
    width: min(${$type === 'alert' ? '400px' : '560px'}, 100vw - 32px);
    max-height: calc(100dvh - 32px);
    margin: auto;
    border: 0;
    padding: ${t.spacing[550]};
    overflow: auto;
    border-radius: ${t.radius['2xl']};
    background: ${t.colors.background.primary};
    box-shadow: ${t.shadow.floating};
    color: ${t.colors.core.glyph.primary};
    font-family: ${t.font.family};

    &[open] {
      display: grid;
      gap: ${t.spacing[550]};
    }
    &::backdrop {
      background: rgb(0 0 0 / 0.5);
    }
  `}
`;

const ModalText = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[200]};
`;

const ModalHeader = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[300]};
`;

const ModalTitle = styled.h2`
  ${({ theme: t }) => css`
    ${t.text.headlineStrong}
    flex: 1;
    min-width: 0;
    margin: 0;
  `}
`;

const ModalBody = styled.div`
  ${({ theme: t }) => css`
    ${t.text.bodyRegular}
    color: ${t.colors.core.glyph.secondary};
  `}
`;

export interface ModalProps {
  open: boolean;
  /** Called by Esc, the close button and (Content only) a click on the backdrop. */
  onClose: () => void;
  /** Alert asks one question; Content holds a form or any other content. */
  type?: 'alert' | 'content';
  title: ReactNode;
  children?: ReactNode;
  actions?: ButtonGroupProps['buttons'];
}

/** DIMI UI KIT "Modal", over a native <dialog> (focus stays inside while it is open). */
export function Modal({
  open,
  onClose,
  type = 'alert',
  title,
  children,
  actions,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const heading = <ModalTitle id={titleId}>{title}</ModalTitle>;
  return (
    <ModalRoot
      ref={ref}
      $type={type}
      role={type === 'alert' ? 'alertdialog' : undefined}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (type !== 'content' || event.target !== event.currentTarget) return;
        // The dialog's own padding is also "the dialog", so compare positions.
        const box = event.currentTarget.getBoundingClientRect();
        const inside =
          event.clientX >= box.left &&
          event.clientX <= box.right &&
          event.clientY >= box.top &&
          event.clientY <= box.bottom;
        if (!inside) onClose();
      }}
    >
      {type === 'alert' ? (
        <ModalText>
          {heading}
          {children && <ModalBody>{children}</ModalBody>}
        </ModalText>
      ) : (
        <>
          <ModalHeader>
            {heading}
            <IconButton
              theme="plain"
              size="medium"
              icon={iconClose}
              label="닫기"
              onClick={onClose}
            />
          </ModalHeader>
          {children}
        </>
      )}
      {actions && <ButtonGroup type="action" buttons={actions} />}
    </ModalRoot>
  );
}
