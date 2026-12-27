import { useLoaderData } from 'react-router';
import { ActionBar, ButtonLink } from '../components/ui/index.ts';
import { ActivityStatusCard } from '../features/activities/ActivityStatusCard.tsx';
import { listLandingActivities } from '../features/activities/api.ts';
import { BrandSymbol } from '../app/BrandMark.tsx';
import { useOptionalSession } from '../app/session.ts';
import { useMobile } from '../lib/useMobile.ts';
import * as S from './homeStyles.ts';

export const landingLoader = listLandingActivities;

/** 랜딩 (LND-01, LND-02) */
export function LandingPage() {
  const activities = useLoaderData<typeof landingLoader>();
  const isMobile = useMobile();
  const signedIn = useOptionalSession() !== null;
  return (
    <S.Landing>
      <title>디미고 학생회</title>
      <S.Hero>
        <div>
          {isMobile && <BrandSymbol label="학생자치회" />}
          <h1>{'디미고 학생회는\n여러분을 위해\n일합니다.'}</h1>
          <p>학생회가 일하는 과정을 실시간으로 확인하세요.</p>
        </div>
        <div>
          <ButtonLink
            size="large"
            theme="accent"
            variant="primary"
            to="/inquiries/new"
          >
            질의하기
          </ButtonLink>
          <ButtonLink size="large" to="/surveys">
            진행 중인 설문
          </ButtonLink>
        </div>
      </S.Hero>
      <ActivityStatusCard landing activities={activities} base="/activities" />
      {isMobile && !signedIn && (
        <ActionBar $column>
          <ButtonLink
            size="large"
            theme="accent"
            variant="primary"
            to="/signup"
          >
            회원가입
          </ButtonLink>
          <ButtonLink size="large" to="/login">
            로그인
          </ButtonLink>
        </ActionBar>
      )}
    </S.Landing>
  );
}
