import type { ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import styled from 'styled-components';
import {
  Avatar,
  Icon,
  ButtonRoot,
  type AvatarProps,
  type BadgeProps,
  textButtonStyles,
  type ButtonLook,
  type KitIcon,
  type TextButtonLook,
} from '../../dimi-ui-kit/index.ts';

/** 상태 배지의 kit Badge 테마. */
export type StatusTone = NonNullable<BadgeProps['theme']>;

/**
 * 도메인 상태 → kit Badge 테마 (Figma 기준).
 * grayscale: 기다리는 상태, accent(분홍): 진행·답변, info(파랑): 끝난 상태, negative: 보류·반려.
 */
export const statusTone = {
  activity: {
    '검토 중': 'grayscale',
    '추진 중': 'accent',
    완료: 'info',
    보류: 'negative',
  },
  inquiry: {
    접수: 'grayscale',
    '답변 완료': 'accent',
    '처리 완료': 'info',
    반려: 'negative',
  },
  task: {
    예정됨: 'grayscale',
    '진행 중': 'accent',
    '검토 요청': 'info',
    완료: 'info',
  },
  survey: {
    '작성 중': 'grayscale',
    예정: 'grayscale',
    '진행 중': 'accent',
    마감: 'grayscale',
  },
} as const satisfies Record<string, Record<string, StatusTone>>;

/** 이름이 붙은 kit Avatar. 이름은 스크린 리더와 툴팁에 쓴다. */
export function PersonAvatar({
  name,
  size = 'small',
  ...rest
}: Omit<AvatarProps, 'type' | 'alt'> & { name: string }) {
  const hidden = rest['aria-hidden'] === true || rest['aria-hidden'] === 'true';
  return (
    <Avatar
      size={size}
      role={hidden ? undefined : 'img'}
      aria-label={hidden ? undefined : name}
      title={name}
      {...rest}
    />
  );
}

const lookProps = ({
  size = 'medium',
  theme = 'grayscale',
  variant = 'secondary',
  fullWidth,
}: ButtonLook) => ({
  $size: size,
  $theme: theme,
  $variant: variant,
  $fullWidth: fullWidth,
});

const iconSizes = { small: 16, medium: 20, large: 24 };

/** kit Button 모양의 라우터 링크. 예: <ButtonLink theme="accent" variant="primary" to="…"> */
export function ButtonLink({
  size,
  theme,
  variant,
  fullWidth,
  leadingIcon,
  children,
  ...rest
}: ButtonLook & LinkProps & { leadingIcon?: KitIcon; children: ReactNode }) {
  return (
    <ButtonRoot
      as={Link}
      {...lookProps({ size, theme, variant, fullWidth })}
      {...rest}
    >
      {leadingIcon && (
        <Icon icon={leadingIcon} size={iconSizes[size ?? 'medium']} />
      )}
      {children}
    </ButtonRoot>
  );
}

const TextButtonLinkRoot = styled(Link)<{
  $size: NonNullable<TextButtonLook['size']>;
  $theme: NonNullable<TextButtonLook['theme']>;
}>`
  ${({ theme: t, $size, $theme }) =>
    textButtonStyles(t, { size: $size, theme: $theme })}
`;

/** kit TextButton 모양의 라우터 링크 (폼의 "취소" 등). */
export function TextButtonLink({
  size = 'medium',
  theme = 'grayscale',
  ...rest
}: TextButtonLook & LinkProps) {
  return <TextButtonLinkRoot $size={size} $theme={theme} {...rest} />;
}
