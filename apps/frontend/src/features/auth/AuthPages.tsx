import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router';
import { TabTitle } from '../../app/PageHeader.tsx';
import { useNext, withNext } from '../../app/next.ts';
import { pathAfterLogin } from '../../app/session.ts';
import { errorMessage } from '../../lib/api.ts';
import { useMobile } from '../../lib/useMobile.ts';
import {
  Button,
  InputField,
  InputFieldDouble,
} from '../../dimi-ui-kit/index.ts';
import {
  ActionBar,
  Breadcrumbs,
  Checkbox,
  ChoiceGroup,
  TextButtonLink,
} from '../../components/ui/index.ts';
import { finishGoogle, signup, type SignupInput } from './api.ts';
import { CodeStep, EmailStep, type AuthFlow } from './AuthSteps.tsx';
import * as S from './styles.ts';

/** 앞 단계에서 넘긴 이메일. 없으면(주소로 바로 들어오면) 첫 단계로 돌려보낸다. */
function usePassedEmail() {
  const state: unknown = useLocation().state;
  if (state && typeof state === 'object' && 'email' in state) {
    const { email } = state;
    if (typeof email === 'string') return email;
  }
  return null;
}

/** 공통 / 로그인 */
export function LoginPage() {
  return (
    <>
      <TabTitle>로그인</TabTitle>
      <EmailStep flow="login" />
    </>
  );
}

/** 공통 / 회원가입 */
export function SignupPage() {
  return (
    <>
      <TabTitle>회원가입</TabTitle>
      <EmailStep flow="signup" />
    </>
  );
}

/** Google에서 돌아오는 주소 (/google/signup/callback, /google/login/callback) */
export function GoogleCallbackPage({ flow }: { flow: AuthFlow }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = useNext();
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    // StrictMode에서 두 번 불려도 code는 한 번만 쓴다.
    if (started.current) return;
    started.current = true;
    const code = params.get('code');
    const state = params.get('state');
    const iss = params.get('iss') ?? undefined;
    if (!code || !state) {
      setError(
        params.get('error') === 'access_denied'
          ? 'Google 로그인을 취소했어요.'
          : 'Google 로그인 정보를 받지 못했어요. 처음부터 다시 시도해 주세요.',
      );
      return;
    }
    finishGoogle(flow, { code, state, iss })
      .then(() => navigate(pathAfterLogin(next), { replace: true }))
      .catch((caught: unknown) =>
        setError(
          errorMessage(
            caught,
            'Google 로그인을 마치지 못했어요. 잠시 후 다시 시도해 주세요.',
          ),
        ),
      );
  }, [flow, navigate, next, params]);

  return (
    <>
      <TabTitle>{flowLabel[flow]}</TabTitle>
      <S.AuthCard aria-labelledby="auth-title" aria-busy={!error}>
        <S.AuthHeading>
          <h1 id="auth-title">{flowLabel[flow]}</h1>
          <p>{error ? '' : 'Google 계정을 확인하고 있어요.'}</p>
        </S.AuthHeading>
        {error && (
          <>
            <S.AuthError role="alert">{error}</S.AuthError>
            <S.Inset>
              <TextButtonLink theme="accent" to={withNext(`/${flow}`, next)}>
                {flowLabel[flow]} 화면으로
              </TextButtonLink>
            </S.Inset>
          </>
        )}
      </S.AuthCard>
    </>
  );
}

const flowLabel: Record<AuthFlow, string> = {
  login: '로그인',
  signup: '회원가입',
};

/** 로그인 / 인증 코드, 회원가입 / 인증 코드 */
export function CodePage({ flow }: { flow: AuthFlow }) {
  const email = usePassedEmail();
  const navigate = useNavigate();
  const next = useNext();
  if (!email) return <Navigate to={withNext(`/${flow}`, next)} replace />;
  return (
    <>
      <TabTitle>{`${flowLabel[flow]} 인증 코드`}</TabTitle>
      <Breadcrumbs
        items={[
          { label: flowLabel[flow], to: withNext(`/${flow}`, next) },
          { label: '인증 코드' },
        ]}
      />
      <CodeStep
        flow={flow}
        email={email}
        onVerified={() =>
          void navigate(pathAfterLogin(next), { replace: true })
        }
      />
    </>
  );
}

const NICKNAME_MAX = 80;

/** 회원가입 / 정보 입력 */
export function SignupInfoPage() {
  const navigate = useNavigate();
  const next = useNext();
  const isMobile = useMobile();
  const Submit = isMobile ? ActionBar : S.Inset;
  const [nickname, setNickname] = useState('');
  const [withProfile, setWithProfile] = useState(true);
  const [grade, setGrade] = useState('');
  const [classNumber, setClassNumber] = useState('');
  const [gender, setGender] =
    useState<NonNullable<SignupInput['gender']>>('남성');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const gradeValue = Number(grade);
  const classValue = Number(classNumber);
  const gradeOk = grade === '' || (gradeValue >= 1 && gradeValue <= 3);
  const classOk =
    classNumber === '' || (grade !== '' && classValue >= 1 && classValue <= 6);
  const nicknameOk = nickname.trim() !== '' && nickname.length <= NICKNAME_MAX;
  const valid =
    nicknameOk &&
    agreeTerms &&
    agreePrivacy &&
    (!withProfile || (gradeOk && classOk));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      await signup({
        nickname: nickname.trim(),
        ...(withProfile && {
          grade: grade ? gradeValue : undefined,
          classNumber: classNumber ? classValue : undefined,
          gender,
        }),
      });
      await navigate(pathAfterLogin(next), { replace: true });
    } catch (caught) {
      setError(
        errorMessage(caught, '가입하지 못했어요. 잠시 후 다시 시도해 주세요.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TabTitle>회원가입 정보 입력</TabTitle>
      <Breadcrumbs
        items={[
          { label: '회원가입', to: withNext('/signup', next) },
          { label: '정보 입력' },
        ]}
      />
      <S.AuthCard aria-labelledby="auth-title">
        <S.AuthHeading>
          <h1 id="auth-title">
            {isMobile ? '정보를 입력해 주세요' : '회원가입'}
          </h1>
          {!isMobile && <p>정보를 입력해 주세요.</p>}
        </S.AuthHeading>
        <S.AuthForm onSubmit={onSubmit} noValidate>
          <InputField
            title="닉네임"
            autoComplete="nickname"
            maxLength={NICKNAME_MAX}
            placeholder="서비스에서 사용할 이름을 입력해 주세요"
            value={nickname}
            error={tried && !nicknameOk}
            subLabel={
              tried && !nicknameOk
                ? '닉네임을 입력해 주세요.'
                : `${NICKNAME_MAX}자까지 입력할 수 있어요.`
            }
            onChange={(event) => setNickname(event.target.value)}
          />
          <S.CheckRow>
            <Checkbox
              label="학년, 반, 성별 정보도 입력할게요"
              checked={withProfile}
              onChange={(event) => setWithProfile(event.target.checked)}
            />
          </S.CheckRow>
          {withProfile && (
            <>
              <InputFieldDouble
                title="학년과 반"
                subLabel={
                  gradeOk && classOk
                    ? '반을 입력하려면 학년도 입력해 주세요.'
                    : '학년(1~3)과 반(1~6)을 확인해 주세요.'
                }
                first={{
                  'aria-label': '학년',
                  inputMode: 'numeric',
                  maxLength: 1,
                  placeholder: '학년 (1~3)',
                  value: grade,
                  error: !gradeOk,
                  onChange: (event) =>
                    setGrade(event.target.value.replace(/\D/g, '')),
                }}
                second={{
                  'aria-label': '반',
                  inputMode: 'numeric',
                  maxLength: 1,
                  placeholder: '반 (1~6)',
                  value: classNumber,
                  error: !classOk,
                  onChange: (event) =>
                    setClassNumber(event.target.value.replace(/\D/g, '')),
                }}
              />
              <S.SegmentField>
                <span id="gender-label">성별</span>
                <ChoiceGroup
                  aria-labelledby="gender-label"
                  items={[
                    { value: '남성', label: '남성' },
                    { value: '여성', label: '여성' },
                  ]}
                  value={gender}
                  onChange={setGender}
                />
              </S.SegmentField>
            </>
          )}
          <S.CheckRows>
            <S.CheckRow>
              <Checkbox
                label="이용약관에 동의합니다. (필수)"
                checked={agreeTerms}
                aria-invalid={tried && !agreeTerms}
                onChange={(event) => setAgreeTerms(event.target.checked)}
              />
              <TextButtonLink size="small" to="/terms" target="_blank">
                보기
              </TextButtonLink>
            </S.CheckRow>
            <S.CheckRow>
              <Checkbox
                label="개인정보처리방침에 동의합니다. (필수)"
                checked={agreePrivacy}
                aria-invalid={tried && !agreePrivacy}
                onChange={(event) => setAgreePrivacy(event.target.checked)}
              />
              <TextButtonLink size="small" to="/privacy" target="_blank">
                보기
              </TextButtonLink>
            </S.CheckRow>
            {tried && !(agreeTerms && agreePrivacy) && (
              <S.AuthError role="alert">
                필수 약관에 모두 동의해 주세요.
              </S.AuthError>
            )}
          </S.CheckRows>
          {error && <S.AuthError role="alert">{error}</S.AuthError>}
          <Submit>
            <Button
              type="submit"
              size="large"
              theme="accent"
              variant="primary"
              fullWidth
              disabled={busy}
            >
              가입 완료
            </Button>
          </Submit>
        </S.AuthForm>
      </S.AuthCard>
    </>
  );
}
