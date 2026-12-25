import { isEmoji, linksIn, roomTitle } from './chat.policy.ts';

describe('chat policy', () => {
  it('takes exactly one emoji as a 공감', () => {
    for (const emoji of ['👍', '❤️', '👩‍💻', '🇰🇷', '👍🏽'])
      expect(isEmoji(emoji)).toBe(true);
    for (const text of ['', 'a', '1', '👍👍', '👍 ', '<b>'])
      expect(isEmoji(text)).toBe(false);
  });

  it('finds links without the punctuation after them', () => {
    expect(
      linksIn('여기(https://a.kr/x?y=1)와 http://b.kr/, https://a.kr/x?y=1.'),
    ).toEqual(['https://a.kr/x?y=1', 'http://b.kr/']);
    expect(linksIn('https://a.kr/x에서 봐요')).toEqual(['https://a.kr/x']);
    expect(linksIn('javascript:alert(1) a.kr')).toEqual([]);
  });

  it('shows the other participants for a room without a name', () => {
    expect(roomTitle('회의', ['안지호'])).toBe('회의');
    expect(roomTitle(null, ['안지호'])).toBe('안지호');
    expect(roomTitle(null, [])).toBe('대화 상대 없음');
  });
});
