/* 활동의 상세·작성·수정 화면이 함께 쓰는 조각 */
import { useNavigate } from 'react-router';
import {
  ConfirmDialog,
  FieldGroup,
  OptionCard,
  Stack,
} from '../../components/ui/index.ts';
import { useAction } from '../../lib/useAction.ts';
import { activityScopes, deleteActivity, type ActivityScope } from './api.ts';

/** 활동 삭제 (AGD-D2) */
export function DeleteActivityDialog({
  id,
  onClose,
}: {
  id: number;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { busy, error, run } = useAction('활동을 지우지 못했어요.');
  return (
    <ConfirmDialog
      danger
      title="활동을 삭제할까요?"
      confirmLabel="삭제하기"
      busy={busy}
      error={error}
      onConfirm={() =>
        void run(async () => {
          await deleteActivity(id);
          await navigate('/work/activities', { replace: true });
        })
      }
      onClose={onClose}
    >
      추진 이력도 함께 지워지고 되돌릴 수 없어요. 연결된 업무와 질의는 연결만
      풀리고 남아요.
    </ConfirmDialog>
  );
}

export function ScopeField({
  value,
  disabled,
  onChange,
}: {
  value: ActivityScope;
  disabled?: boolean;
  onChange: (scope: ActivityScope) => void;
}) {
  return (
    <FieldGroup
      label="공개 범위"
      required
      hint={
        disabled
          ? '담당자만 바꿀 수 있어요.'
          : '전체 공개는 모든 유저가, 학생회는 학생회만 볼 수 있어요.'
      }
    >
      {(labelId) => (
        <Stack $gap={300} role="radiogroup" aria-labelledby={labelId}>
          {activityScopes.map((scope) => (
            <OptionCard
              key={scope}
              name="activity-scope-field"
              title={scope}
              checked={value === scope}
              disabled={disabled}
              onChange={() => onChange(scope)}
            />
          ))}
        </Stack>
      )}
    </FieldGroup>
  );
}
