import type { ActivityPlan } from './api.ts';

/** 계획서의 진행 방법과 담당 인원은 글로 적고, 저장할 때 나눈다. */

/** 기간: 2026.11.10 – 2026.11.27 */
export const periodText = (range: string) =>
  range.replaceAll('-', '.').replace('/', ' – ');

/** 저장된 기간 → 날짜 입력값. 직접 적은 글이면 빈 값이다. */
export function periodRange(period: string) {
  const found = /^(\d{4}\.\d\d\.\d\d) – (\d{4}\.\d\d\.\d\d)$/.exec(period);
  return found ? `${found[1]}/${found[2]}`.replaceAll('.', '-') : '';
}

const numbered = /^\s*\d+[.)]\s*/;

/** 번호로 시작하는 줄이 새 단계이고, 번호 없는 줄은 앞 단계의 설명이다. 번호가 없으면 한 줄이 한 단계다. */
export function parseSteps(text: string): ActivityPlan['steps'] {
  const lines = text.split('\n').filter((line) => line.trim());
  const anyNumber = lines.some((line) => numbered.test(line));
  const steps: ActivityPlan['steps'] = [];
  for (const line of lines) {
    const last = steps.at(-1);
    if (last && anyNumber && !numbered.test(line))
      last.body = [last.body, line.trim()].filter(Boolean).join('\n');
    else steps.push({ title: line.replace(numbered, '').trim(), body: '' });
  }
  return steps;
}

export const stepsText = (steps: ActivityPlan['steps']) =>
  steps
    .map(({ title, body }, index) =>
      [`${index + 1}. ${title}`, body].filter(Boolean).join('\n'),
    )
    .join('\n');

/** "책임 박성현, 설문 제작 조원": 마지막 말이 이름이고 앞이 맡은 일이다. */
export function parseStaff(text: string): ActivityPlan['staff'] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const words = item.split(/\s+/);
      const name = words.pop() ?? '';
      return { role: words.join(' '), name };
    });
}

export const staffText = (staff: ActivityPlan['staff']) =>
  staff.map(({ role, name }) => `${role} ${name}`.trim()).join(', ');
