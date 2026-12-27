import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Badge, Icon, type KitIcon } from '../../dimi-ui-kit/index.ts';
import {
  iconCalendarMonth,
  iconCalendarToday,
  iconCheckCircle,
  iconGroups,
  iconPerson,
  iconPersonAdd,
} from '../../dimi-ui-kit/icons';
import { InfoList, statusTone } from '../../components/ui/index.ts';
import { formatFullDate, formatShortDate } from '../../lib/date.ts';
import { nameOf, numberOf } from '../../lib/types.ts';
import { useMobile } from '../../lib/useMobile.ts';
import * as S from '../activities/styles.ts';
import type { TaskData } from './TaskParts.tsx';

/** 업무의 상태, 제목, 기본 정보 */
export function TaskHead({ data: { task } }: { data: TaskData }) {
  const isMobile = useMobile();
  const meta: [KitIcon, ReactNode][] = [
    [iconGroups, `담당 부서 ${task.department?.name ?? '없음'}`],
    [iconPerson, `담당자 ${nameOf(task.assignee)}`],
    [iconPersonAdd, `배정자 ${nameOf(task.assigner)}`],
    [iconCheckCircle, `검토자 ${nameOf(task.reviewer)}`],
    [iconCalendarMonth, `시작 ${formatFullDate(task.startAt)}`],
    [iconCalendarToday, `마감 ${formatFullDate(task.dueAt)}`],
  ];
  return (
    <S.HeadMain>
      <S.Badges>
        <Badge theme={statusTone.task[task.status]}>{task.status}</Badge>
        {task.activity && (
          <Link to={`/work/activities/${task.activity.id}`}>
            활동 {numberOf(task.activity.id)}
            {!isMobile && ` ${task.activity.title}`}
          </Link>
        )}
        {task.tag}
      </S.Badges>
      <h1>{task.title}</h1>
      {task.description && <p>{task.description}</p>}
      {isMobile ? (
        <InfoList
          items={[
            ['담당 부서', task.department?.name ?? '없음'],
            ['담당자', nameOf(task.assignee)],
            ['배정자', nameOf(task.assigner)],
            ['검토자', nameOf(task.reviewer)],
            [
              '기간',
              `${formatFullDate(task.startAt)} – ${
                task.startAt.slice(0, 4) === task.dueAt.slice(0, 4)
                  ? formatShortDate(task.dueAt)
                  : formatFullDate(task.dueAt)
              }`,
            ],
          ]}
        />
      ) : (
        <S.Meta>
          {meta.map(([icon, text], index) => (
            <li key={index}>
              <Icon icon={icon} size={16} />
              {text}
            </li>
          ))}
        </S.Meta>
      )}
    </S.HeadMain>
  );
}
