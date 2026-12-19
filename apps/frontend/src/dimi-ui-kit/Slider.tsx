import type { InputHTMLAttributes, ReactNode } from 'react';
import styled, { css } from 'styled-components';

const SliderRoot = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[300]};
  min-height: 24px;
`;

const SliderInput = styled.input<{ $ratio: number }>`
  ${({ theme: t, $ratio }) => {
    const { accent } = t.colors.core.status;
    // The thumb's center travels from 12px to (width - 12px).
    const stop = `calc(12px + (100% - 24px) * ${$ratio})`;
    const track = css`
      height: 4px;
      border-radius: ${t.radius.circle};
      background: linear-gradient(
        to right,
        ${accent} ${stop},
        ${t.colors.components.translucent.primary} ${stop}
      );
    `;
    const thumb = css`
      box-sizing: border-box;
      width: 24px;
      height: 24px;
      border: 0;
      border-radius: ${t.radius.circle};
      background: radial-gradient(
        circle,
        ${t.colors.core.onColor.primary} 4.5px,
        ${accent} 5.5px
      );
    `;
    return css`
      flex: 1;
      min-width: 0;
      height: 24px;
      margin: 0;
      border-radius: ${t.radius.circle};
      background: none;
      appearance: none;
      cursor: pointer;

      &::-webkit-slider-runnable-track {
        ${track}
      }
      &::-moz-range-track {
        ${track}
      }
      &::-webkit-slider-thumb {
        ${thumb}
        margin-top: -10px;
        appearance: none;
      }
      &::-moz-range-thumb {
        ${thumb}
      }
      &:focus-visible {
        outline: 2px solid ${accent};
        outline-offset: 2px;
      }
      &:disabled {
        opacity: ${t.disabledOpacity};
        cursor: not-allowed;
      }
    `;
  }}
`;

const SliderValue = styled.output`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    flex: none;
    color: ${t.colors.core.glyph.primary};
    font-variant-numeric: tabular-nums;
  `}
`;

export interface SliderProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange' | 'min' | 'max'
> {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Text on the right, such as "60%". */
  valueLabel?: ReactNode;
}

/** DIMI UI KIT "Slider", over a native range input. */
export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  valueLabel,
  className,
  ...rest
}: SliderProps) {
  const ratio = max > min ? (value - min) / (max - min) : 0;
  return (
    <SliderRoot className={className}>
      <SliderInput
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        $ratio={Math.min(1, Math.max(0, ratio))}
        {...rest}
      />
      {valueLabel !== undefined && <SliderValue>{valueLabel}</SliderValue>}
    </SliderRoot>
  );
}
