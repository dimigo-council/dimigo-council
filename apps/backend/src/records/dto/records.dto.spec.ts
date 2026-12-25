import { recordManifestSchema } from './records.dto.ts';

describe('record manifest', () => {
  const record = {
    id: 'r1',
    title: '11월 활동 보고',
    publishedAt: '2026-11-30',
    file: '/records/r1.pdf',
  };

  it('starts a date without a time at midnight in Seoul', () => {
    expect(recordManifestSchema.parse([record])[0].publishedAt).toBe(
      '2026-11-30T00:00:00+09:00',
    );
  });

  it('rejects repeated ids and unsafe files', () => {
    expect(recordManifestSchema.safeParse([record, record]).success).toBe(
      false,
    );
    for (const file of ['javascript:alert(1)', '//evil.kr/a.pdf', ''])
      expect(
        recordManifestSchema.safeParse([{ ...record, file }]).success,
      ).toBe(false);
  });
});
