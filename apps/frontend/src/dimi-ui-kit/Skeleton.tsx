import styled from 'styled-components';

/**
 * One gray bar of a loading placeholder. With `$line` it takes the height of the
 * text line it stands for and sits in its middle, so loading does not move the page.
 */
export const SkeletonBar = styled.span<{
  $width: number;
  $height: number;
  $line?: number;
}>`
  display: block;
  width: ${({ $width }) => $width}px;
  max-width: 100%;
  height: ${({ $height }) => $height}px;
  margin-block: ${({ $height, $line = $height }) => ($line - $height) / 2}px;
  border-radius: ${({ theme }) => theme.radius.xs};
  background: ${({ theme }) => theme.colors.components.translucent.secondary};
`;
