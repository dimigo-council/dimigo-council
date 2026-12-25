import {
  isPublicAddress,
  LinkPreviewService,
  parsePreview,
} from './link-preview.service.ts';

describe('link previews', () => {
  it('reaches only public addresses', () => {
    for (const address of ['8.8.8.8', '1.1.1.1', '2606:4700::1111'])
      expect(isPublicAddress(address)).toBe(true);
    for (const address of [
      '127.0.0.1',
      '10.1.2.3',
      '172.20.0.1',
      '192.168.0.10',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '224.0.0.1',
      '::1',
      '::ffff:127.0.0.1',
      '64:ff9b::7f00:1',
      'fe80::1',
      'fd00::1',
      '2002:7f00:1::',
      'localhost',
    ])
      expect(isPublicAddress(address)).toBe(false);
  });

  it.each([
    'http://127.0.0.1/',
    'http://localhost/',
    'http://[::1]/',
    'http://2130706433/',
    'http://user:pass@example.com/',
    'http://example.com:8080/',
  ])('gives no preview for %s', async (url) => {
    await expect(new LinkPreviewService().preview(url)).resolves.toEqual({
      url,
      title: null,
      image: null,
    });
  });

  it('reads Open Graph tags first, then the title', () => {
    const base = new URL('https://a.kr/post/1');
    expect(
      parsePreview(
        `<title>문서</title><meta content='글 &amp; 그림' property="og:title"><meta property="og:image" content="/a.png">`,
        base,
      ),
    ).toEqual({ title: '글 & 그림', image: 'https://a.kr/a.png' });
    expect(
      parsePreview(
        '<TITLE>문서</TITLE><meta property="og:image" content="javascript:alert(1)">',
        base,
      ),
    ).toEqual({ title: '문서', image: null });
  });
});
