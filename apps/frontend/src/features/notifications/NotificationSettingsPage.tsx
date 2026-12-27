import { useState } from 'react';
import { useLoaderData } from 'react-router';
import styled, { css } from 'styled-components';
import { PageHeader } from '../../app/PageHeader.tsx';
import { Banner, Control, type KitIcon } from '../../dimi-ui-kit/index.ts';
import {
  iconArticle,
  iconAssignment,
  iconBook,
  iconCalendarMonth,
  iconCampaign,
  iconChatBubble,
  iconForum,
} from '../../dimi-ui-kit/icons';
import { Card, ItemRow, List } from '../../components/ui/index.ts';
import { useAction } from '../../lib/useAction.ts';
import { mobile } from '../../lib/useMobile.ts';
import {
  getPreferences,
  setPreference,
  type NotificationFeature,
} from './api.ts';

export const settingsLoader = getPreferences;

/** 가운데 800 */
const Column = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    flex-direction: column;
    gap: ${t.spacing[550]};
    align-self: center;
    width: min(100%, 800px);

    ${mobile} {
      gap: ${t.spacing[400]};
    }
  `}
`;

const Settings = styled(Card)`
  padding-block: ${({ theme }) => theme.spacing[200]};

  ${mobile} {
    padding-block: ${({ theme }) => theme.spacing[400]};
  }
`;

/** 화면에 보이는 순서와 설명 (5.10 알림을 보내는 때) */
export const features: [NotificationFeature, KitIcon, string][] = [
  ['업무', iconAssignment, '검토 요청, 검토 결과, 마감 하루 전'],
  ['활동', iconCampaign, '활동 담당자 지정'],
  ['질문과 건의', iconForum, '새 질의, 담당 부서 지정, 내 질의의 답변'],
  ['설문', iconArticle, '설문 시작, 마감 하루 전, 내가 만든 설문의 마감'],
  ['채팅', iconChatBubble, '나를 멘션한 메시지'],
  ['일정', iconCalendarMonth, '일정 추가, 변경, 취소'],
  ['활동 기록', iconBook, '새 활동 기록'],
];

const visitorText: Partial<Record<NotificationFeature, string>> = {
  '질문과 건의': '내 질의의 답변',
  설문: '설문 시작, 마감 하루 전',
};

/** NTF-U1. 서버는 받을 수 있는 기능만 돌려준다. */
export function NotificationSettingsPage() {
  const [preferences, setPreferences] =
    useState(useLoaderData<typeof settingsLoader>());
  const { busy, error, run } = useAction('설정을 바꾸지 못했어요.');
  const council = preferences.some((item) => item.feature === '업무');

  return (
    <Column>
      <PageHeader
        title="알림 설정"
        description="받을 알림을 기능별로 켜고 끌 수 있어요."
      />
      {error && (
        <Banner theme="negative" role="alert">
          {error}
        </Banner>
      )}
      <Settings>
        <List>
          {council && (
            <ItemRow
              icon={iconAssignment}
              title="업무"
              text="업무 담당자 지정"
              aside="항상 받음"
            />
          )}
          {features.map(([feature, icon, text]) => {
            const item = preferences.find((entry) => entry.feature === feature);
            if (!item) return null;
            return (
              <ItemRow
                key={feature}
                icon={icon}
                title={feature}
                text={(!council && visitorText[feature]) || text}
                aside={
                  <Control
                    type="toggle"
                    label={`${feature} 알림`}
                    checked={item.enabled}
                    aria-disabled={busy || undefined}
                    onChange={(enabled) =>
                      void run(async () =>
                        setPreferences(
                          await setPreference({ feature, enabled }),
                        ),
                      )
                    }
                  />
                }
              />
            );
          })}
        </List>
      </Settings>
    </Column>
  );
}
