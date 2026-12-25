import { snippetOf } from './snippet.ts';

describe('snippetOf', () => {
  it('cuts the text around the word', () => {
    const text = `${'가'.repeat(100)} Wi-Fi가\n끊겨요 ${'나'.repeat(200)}`;
    const snippet = snippetOf(['다른 글', text], 'wi-fi');
    expect(snippet).toMatch(/^…가+ Wi-Fi가 끊겨요 나+…$/);
    expect(snippet!.length).toBeLessThanOrEqual(122);
    expect(snippetOf(['짧은 글'], '짧은')).toBe('짧은 글');
    expect(snippetOf(['없음'], '찾는 말')).toBeNull();
  });
});
