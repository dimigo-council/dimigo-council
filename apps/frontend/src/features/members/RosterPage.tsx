import { useEffect, useState } from 'react';
import {
  useLoaderData,
  useRevalidator,
  type LoaderFunctionArgs,
} from 'react-router';
import styled, { css } from 'styled-components';
import { PageHeader, TabTitle } from '../../app/PageHeader.tsx';
import {
  Badge,
  Banner,
  Button,
  Control,
  Icon,
  IconButton,
  Input,
  SegmentedControl,
  TextButton,
} from '../../dimi-ui-kit/index.ts';
import {
  iconAdd,
  iconArrowForwardIos,
  iconDelete,
  iconMore,
  iconSearch,
  iconStylusNote,
} from '../../dimi-ui-kit/icons';
import {
  ActionBar,
  Buttons,
  Card,
  CardHead,
  ConfirmDialog,
  Dialog,
  EmptyState,
  FilterChips,
  FloatingButton,
  InfoList,
  ItemRow,
  List,
  NavPage,
  Note,
  PersonAvatar,
  RowButton,
  Select,
  SheetMenu,
  Stack,
  TextField,
} from '../../components/ui/index.ts';
import { formatDateTime } from '../../lib/date.ts';
import { nameOf, type DepartmentRef } from '../../lib/types.ts';
import { useAction } from '../../lib/useAction.ts';
import { mobile, useMobile } from '../../lib/useMobile.ts';
import { useQueryParams } from '../../lib/useParams.ts';
import {
  assignDepartment,
  createDepartment,
  deleteDepartment,
  listChanges,
  listCouncilUsers,
  listDepartments,
  listUsers,
  positionOf,
  removeFromDepartment,
  renameDepartment,
  setCouncil,
  type Member,
  type MemberChange,
} from './api.ts';

/* 유저 목록 관리 (HED-07, 기능 명세서 5.12). 목록 관리자만 들어온다. */

const views = ['users', 'departments', 'changes'] as const;
type View = (typeof views)[number];

const PAGE = 50;

const viewOf = (params: URLSearchParams): View =>
  views.find((view) => view === params.get('view')) ?? 'users';

export async function rosterLoader({ request }: LoaderFunctionArgs) {
  const params = new URL(request.url).searchParams;
  const view = viewOf(params);
  const size = Math.min(100, Number(params.get('size')) || PAGE);
  const departments = await listDepartments();
  if (view === 'departments')
    return { view, departments, council: await listCouncilUsers() };
  if (view === 'changes')
    return { view, departments, changes: await listChanges(1, size) };
  return {
    view,
    departments,
    users: await listUsers({
      // 학생회 구성원이 기본이다.
      council: params.has('all') ? undefined : true,
      search: params.get('q') || undefined,
      page: Math.max(1, Number(params.get('page')) || 1),
      pageSize: PAGE,
    }),
  };
}

export function RosterPage() {
  const data = useLoaderData<typeof rosterLoader>();
  const [, setParams] = useQueryParams();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const isMobile = useMobile();
  const editor = editing && (
    <UserEditor
      user={editing}
      departments={data.departments}
      onClose={() => setEditing(null)}
    />
  );
  // 모바일에서는 유저 정보가 한 화면이다.
  if (isMobile && editor) return editor;
  return (
    <>
      <PageHeader title="유저 목록 관리" />
      <CardHead>
        <Tabs>
          <SegmentedControl<View>
            label="관리할 항목"
            value={data.view}
            onChange={(view) =>
              setParams({
                view: view === 'users' ? null : view,
                q: null,
                all: null,
                page: null,
                size: null,
              })
            }
            items={[
              { value: 'users', label: '유저' },
              { value: 'departments', label: '부서' },
              { value: 'changes', label: '변경 이력' },
            ]}
          />
        </Tabs>
        {data.view === 'departments' && !isMobile && (
          <Button
            theme="accent"
            variant="primary"
            leadingIcon={iconAdd}
            onClick={() => setCreating(true)}
          >
            부서 만들기
          </Button>
        )}
      </CardHead>
      {data.view === 'departments' && (
        <FloatingButton label="부서 만들기" onClick={() => setCreating(true)} />
      )}
      {data.users && <UsersCard users={data.users} onEdit={setEditing} />}
      {data.council && (
        <DepartmentsCard
          departments={data.departments}
          council={data.council}
        />
      )}
      {data.changes && <ChangesCard changes={data.changes} />}
      {editor}
      {creating && <DepartmentDialog onClose={() => setCreating(false)} />}
    </>
  );
}

const Tabs = styled.div`
  width: min(100%, 360px);

  ${mobile} {
    width: 100%;
  }
`;

/* ---------- 유저 ---------- */

const Scroll = styled.div`
  overflow-x: auto;
`;

const Table = styled.table`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    width: 100%;
    min-width: 960px;
    border-collapse: collapse;
    color: ${t.colors.core.glyph.primary};

    th,
    td {
      padding: ${t.spacing[300]} ${t.spacing[400]} ${t.spacing[300]} 0;
      border-bottom: 1px solid ${t.colors.core.line};
      text-align: left;
    }
    th:last-child,
    td:last-child {
      padding-right: 0;
      text-align: right;
    }
    tbody tr:last-child > * {
      border-bottom: 0;
    }
    thead th {
      ${t.text.footnoteRegular}
      color: ${t.colors.core.glyph.secondary};
    }
    tbody th {
      ${t.text.bodyStrong}
    }
    tbody th > span {
      display: flex;
      align-items: center;
      gap: ${t.spacing[300]};
    }
  `}
`;

const Search = styled.div`
  width: min(100%, 320px);

  ${mobile} {
    width: 100%;
  }
`;

/** 유저 목록 (ORG-R1) */
function UsersCard({
  users,
  onEdit,
}: {
  users: Awaited<ReturnType<typeof listUsers>>;
  onEdit: (user: Member) => void;
}) {
  const isMobile = useMobile();
  const [params, setParams] = useQueryParams();
  const all = params.has('all');
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  useEffect(() => {
    const next = text.trim();
    if (next === q) return;
    const timer = setTimeout(
      () => setParams({ q: next || null, page: null }),
      300,
    );
    return () => clearTimeout(timer);
    // setParams는 렌더마다 새로 만들어진다.
  }, [text, q]);
  const pages = Math.ceil(users.total / users.pageSize);

  const chips = (
    <FilterChips
      aria-label="보기"
      value={all ? 'all' : 'council'}
      onChange={(value) =>
        setParams({ all: value === 'all' ? '' : null, page: null })
      }
      items={[
        { value: 'council', label: '학생회 구성원' },
        { value: 'all', label: '전체 유저' },
      ]}
    />
  );
  const search = (
    <Search>
      <Input
        type="search"
        leadingIcon={iconSearch}
        aria-label="유저 찾기"
        placeholder="이름이나 이메일로 찾기"
        maxLength={80}
        value={text}
        onClear={() => setText('')}
        onChange={(event) => setText(event.target.value)}
      />
    </Search>
  );
  const empty = (
    <EmptyState>
      {q
        ? '찾는 유저가 없어요.'
        : all
          ? '아직 가입한 유저가 없어요.'
          : '아직 학생회 구성원이 없어요. 전체 유저에서 찾아 학생회 권한을 주세요.'}
    </EmptyState>
  );
  const pager = pages > 1 && (
    <CardHead>
      <Note as="span">
        {users.total}명 중 {users.page} / {pages}쪽
      </Note>
      <Buttons>
        <Button
          size="small"
          disabled={users.page <= 1}
          onClick={() => setParams({ page: String(users.page - 1) })}
        >
          이전
        </Button>
        <Button
          size="small"
          disabled={users.page >= pages}
          onClick={() => setParams({ page: String(users.page + 1) })}
        >
          다음
        </Button>
      </Buttons>
    </CardHead>
  );

  if (isMobile)
    return (
      <>
        {search}
        {chips}
        <Card>
          {users.items.length > 0 ? (
            <List aria-label="유저 목록">
              {users.items.map((user) => (
                <ItemRow
                  key={user.id}
                  lead={
                    <PersonAvatar
                      size="medium"
                      name={nameOf(user)}
                      src={user.pictureUrl ?? undefined}
                      aria-hidden="true"
                    />
                  }
                  title={
                    <NameLine>
                      <RowButton onClick={() => onEdit(user)}>
                        {nameOf(user)}
                      </RowButton>
                      <PermissionBadges user={user} />
                    </NameLine>
                  }
                  text={
                    [
                      classOf(user),
                      [user.department?.name, positionOf(user)]
                        .filter(Boolean)
                        .join(' '),
                    ]
                      .filter(Boolean)
                      .join(' · ') || user.email
                  }
                  aside={<Icon icon={iconArrowForwardIos} size={16} />}
                />
              ))}
            </List>
          ) : (
            empty
          )}
        </Card>
        {pager}
      </>
    );
  return (
    <Card>
      <Stack $gap={400}>
        <CardHead>
          {chips}
          {search}
        </CardHead>
        {users.items.length > 0 ? (
          <Scroll tabIndex={0} role="region" aria-label="유저 목록">
            <Table>
              <thead>
                <tr>
                  <th scope="col">이름</th>
                  <th scope="col">이메일</th>
                  <th scope="col">학년</th>
                  <th scope="col">반</th>
                  <th scope="col">부서</th>
                  <th scope="col">직책</th>
                  <th scope="col">권한</th>
                  <th scope="col" aria-label="수정" />
                </tr>
              </thead>
              <tbody>
                {users.items.map((user) => (
                  <tr key={user.id}>
                    <th scope="row">
                      <span>
                        <PersonAvatar
                          name={nameOf(user)}
                          src={user.pictureUrl ?? undefined}
                          aria-hidden="true"
                        />
                        {nameOf(user)}
                      </span>
                    </th>
                    <td>{user.email}</td>
                    <td>{user.grade ?? '-'}</td>
                    <td>{user.class ?? '-'}</td>
                    <td>{user.department?.name ?? '-'}</td>
                    <td>{positionOf(user) || '-'}</td>
                    <td>
                      <PermissionBadges user={user} />
                    </td>
                    <td>
                      <TextButton
                        size="small"
                        aria-label={`${nameOf(user)} 수정`}
                        onClick={() => onEdit(user)}
                      >
                        수정
                      </TextButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Scroll>
        ) : (
          empty
        )}
        {pager}
      </Stack>
    </Card>
  );
}

const NameLine = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[100]};
`;

/** 2학년 3반 */
const classOf = (user: Member) =>
  user.grade ? `${user.grade}학년${user.class ? ` ${user.class}반` : ''}` : '';

function PermissionBadges({ user }: { user: Member }) {
  return (
    <Buttons as="span">
      {user.isStudentCouncil ? (
        <Badge theme="accent">학생회</Badge>
      ) : (
        <Badge>방문자</Badge>
      )}
      {user.isAdmin ? (
        <Badge theme="info">서비스 관리자</Badge>
      ) : (
        user.isRosterAdmin && <Badge theme="info">목록 관리자</Badge>
      )}
    </Buttons>
  );
}

const Form = styled.form`
  display: contents;
`;

const Person = styled.div`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    display: flex;
    align-items: center;
    gap: ${t.spacing[300]};
    color: ${t.colors.core.glyph.secondary};
    overflow-wrap: anywhere;

    strong {
      ${t.text.bodyStrong}
      display: block;
      color: ${t.colors.core.glyph.primary};
    }
    h1 {
      ${t.text.titleStrong}
      margin: 0;
      color: ${t.colors.core.glyph.primary};
    }
  `}
`;

const SwitchRow = styled.div`
  ${({ theme: t }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${t.spacing[300]};

    strong {
      ${t.text.bodyStrong}
      color: ${t.colors.core.glyph.primary};
    }
  `}
`;

/** 유저 정보: 학생회 권한(ORG-U1)과 부서·직책·부서장(ORG-U2) */
function UserEditor({
  user,
  departments,
  onClose,
}: {
  user: Member;
  departments: DepartmentRef[];
  onClose: () => void;
}) {
  const revalidator = useRevalidator();
  const { busy, error, run } = useAction('유저 정보를 저장하지 못했어요.');
  const [council, setCouncilOn] = useState(user.isStudentCouncil);
  const [departmentId, setDepartmentId] = useState(user.department?.id ?? 0);
  const [position, setPosition] = useState(user.position ?? '');
  const [head, setHead] = useState(user.role === 'head');
  const [revoking, setRevoking] = useState(false);
  const isMobile = useMobile();

  const save = async () => {
    const ok = await run(async () => {
      if (council !== user.isStudentCouncil) await setCouncil(user.id, council);
      // 권한을 회수하면 서버가 부서에서도 뺀다.
      if (council && departmentId)
        await assignDepartment(user.id, {
          departmentId,
          role: head ? 'head' : 'member',
          position: position.trim() || null,
        });
      else if (council && user.department) await removeFromDepartment(user.id);
      await revalidator.revalidate();
    });
    if (ok) onClose();
  };

  const confirm = (
    <ConfirmDialog
      danger
      title="학생회 권한을 회수할까요?"
      confirmLabel="회수하기"
      busy={busy}
      error={error}
      onConfirm={() => void save()}
      onClose={() => setRevoking(false)}
    >
      {nameOf(user)}님이 부서에서 빠지고 모든 채팅방에서 나가게 돼요. 학생회
      기능은 바로 사용할 수 없어요. 남긴 기록과 메시지는 그대로 남아요.
    </ConfirmDialog>
  );
  const onSubmit = () => {
    if (user.isStudentCouncil && !council) setRevoking(true);
    else void save();
  };

  const permission = (
    <SwitchRow>
      <div>
        <strong>학생회 권한</strong>
        <Note>학생회 모드를 사용하고 부서를 배정받을 수 있어요.</Note>
      </div>
      <Control
        type="toggle"
        label="학생회 권한"
        checked={council}
        onChange={setCouncilOn}
      />
    </SwitchRow>
  );
  const fields = council && (
    <>
      <Select
        label="부서"
        value={departmentId}
        onChange={(event) => setDepartmentId(Number(event.target.value))}
      >
        <option value={0}>부서 없음</option>
        {departments.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </Select>
      {departmentId > 0 && (
        <>
          <TextField
            label="직책"
            maxLength={40}
            placeholder={head ? '부장' : '부원'}
            value={position}
            onChange={(event) => setPosition(event.target.value)}
          />
          <SwitchRow>
            <strong>부서장</strong>
            <Control
              type="toggle"
              label="부서장"
              checked={head}
              onChange={setHead}
            />
          </SwitchRow>
        </>
      )}
    </>
  );
  const locked = (user.isAdmin || user.isRosterAdmin) && (
    <Note>목록 관리자와 서비스 관리자 권한은 여기에서 바꿀 수 없어요.</Note>
  );

  if (isMobile)
    return (
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) onSubmit();
        }}
      >
        <NavPage onBack={onClose} />
        <TabTitle>{nameOf(user)}</TabTitle>
        <Card>
          <Stack $gap={300}>
            <Person>
              <PersonAvatar
                size="large"
                name={nameOf(user)}
                src={user.pictureUrl ?? undefined}
                aria-hidden="true"
              />
              <div>
                <h1>{nameOf(user)}</h1>
                {user.email}
              </div>
            </Person>
            {classOf(user) && <InfoList items={[['학년·반', classOf(user)]]} />}
          </Stack>
        </Card>
        <Card>{permission}</Card>
        {fields && (
          <Card>
            <Stack $gap={400}>{fields}</Stack>
          </Card>
        )}
        {locked}
        {error && !revoking && (
          <Banner theme="negative" role="alert">
            {error}
          </Banner>
        )}
        <ActionBar>
          <Button
            type="submit"
            theme="accent"
            variant="primary"
            disabled={busy}
          >
            저장하기
          </Button>
        </ActionBar>
        {revoking && confirm}
      </Form>
    );
  if (revoking) return confirm;
  return (
    <Dialog
      title="유저 정보"
      submitLabel="저장하기"
      submitProps={{ disabled: busy }}
      error={error}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <Person>
        <PersonAvatar
          size="large"
          name={nameOf(user)}
          src={user.pictureUrl ?? undefined}
          aria-hidden="true"
        />
        <div>
          <strong>{nameOf(user)}</strong>
          {[user.email, classOf(user)].filter(Boolean).join(' · ')}
        </div>
      </Person>
      {permission}
      {fields}
      {locked}
    </Dialog>
  );
}

/* ---------- 부서 ---------- */

const Row = styled.li`
  ${({ theme: t }) => css`
    ${t.text.calloutRegular}
    display: grid;
    grid-template-columns: minmax(0, 1fr) 200px 64px auto;
    align-items: center;
    gap: ${t.spacing[100]} ${t.spacing[400]};
    padding: ${t.spacing[300]} 0;
    border-bottom: 1px solid ${t.colors.core.line};
    color: ${t.colors.core.glyph.primary};

    &:last-child {
      border-bottom: 0;
    }
    > strong,
    > div > strong {
      ${t.text.bodyStrong}
    }
    > div {
      min-width: 0;
    }
    > :last-child {
      justify-self: end;
    }
    @media (max-width: 720px) {
      grid-template-columns: minmax(0, 1fr) auto;
    }
  `}
`;

const ChangeRow = styled(Row)`
  grid-template-columns: minmax(0, 1fr) 160px 140px;
`;

const RowsCard = styled(Card)`
  padding-block: ${({ theme }) => theme.spacing[200]};

  ${mobile} {
    padding-block: ${({ theme }) => theme.spacing[400]};
  }
`;

type DepartmentAction = {
  type: 'rename' | 'delete';
  department: DepartmentRef;
};

function DepartmentsCard({
  departments,
  council,
}: {
  departments: DepartmentRef[];
  council: Member[];
}) {
  const revalidator = useRevalidator();
  const [action, setAction] = useState<DepartmentAction | null>(null);
  const remove = useAction('부서를 지우지 못했어요.');
  const isMobile = useMobile();
  const [menu, setMenu] = useState<DepartmentRef | null>(null);
  const openDelete = (department: DepartmentRef) => {
    remove.setError('');
    setAction({ type: 'delete', department });
  };
  const membersOf = ({ id }: DepartmentRef) =>
    council.filter((member) => member.department?.id === id);
  if (departments.length === 0)
    return (
      <Card>
        <EmptyState>아직 부서가 없어요.</EmptyState>
      </Card>
    );
  const deleting = action?.type === 'delete' ? action.department : null;
  return (
    <RowsCard>
      <List aria-label="부서 목록">
        {departments.map((department) => {
          const members = membersOf(department);
          const heads = members.filter((member) => member.role === 'head');
          const headText =
            heads.length > 0
              ? `부서장 ${heads.map((member) => nameOf(member)).join(', ')}`
              : '부서장 없음';
          if (isMobile)
            return (
              <ItemRow
                key={department.id}
                title={department.name}
                text={`${headText} · ${members.length}명`}
                asideAction
                aside={
                  <IconButton
                    theme="plain"
                    icon={iconMore}
                    label={`${department.name} 메뉴`}
                    onClick={() => setMenu(department)}
                  />
                }
              />
            );
          return (
            <Row key={department.id}>
              <strong>{department.name}</strong>
              <span>{headText}</span>
              <Note as="span">{members.length}명</Note>
              <Buttons>
                <TextButton
                  size="small"
                  aria-label={`${department.name} 이름 변경`}
                  onClick={() => setAction({ type: 'rename', department })}
                >
                  이름 변경
                </TextButton>
                <TextButton
                  size="small"
                  aria-label={`${department.name} 삭제`}
                  onClick={() => openDelete(department)}
                >
                  삭제
                </TextButton>
              </Buttons>
            </Row>
          );
        })}
      </List>
      {menu && (
        <SheetMenu
          title={menu.name}
          items={[
            {
              icon: iconStylusNote,
              label: '이름 변경',
              onClick: () => setAction({ type: 'rename', department: menu }),
            },
            {
              icon: iconDelete,
              label: '삭제',
              danger: true,
              onClick: () => openDelete(menu),
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}
      {action?.type === 'rename' && (
        <DepartmentDialog
          department={action.department}
          onClose={() => setAction(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          danger
          title={`${deleting.name}를 삭제할까요?`}
          confirmLabel="삭제하기"
          busy={remove.busy}
          error={remove.error}
          onConfirm={() =>
            void remove
              .run(async () => {
                await deleteDepartment(deleting.id);
                await revalidator.revalidate();
              })
              .then((ok) => ok && setAction(null))
          }
          onClose={() => setAction(null)}
        >
          구성원 {membersOf(deleting).length}명은 부서가 없는 상태가 되고, 부서
          채팅방은 메시지와 함께 삭제돼요. 담당하던 활동과 업무는 담당 부서 없이
          남아요.
        </ConfirmDialog>
      )}
    </RowsCard>
  );
}

/** 부서 만들기(ORG-C1)와 이름 변경(ORG-U3) */
function DepartmentDialog({
  department,
  onClose,
}: {
  department?: DepartmentRef;
  onClose: () => void;
}) {
  const revalidator = useRevalidator();
  const { busy, error, run } = useAction('부서를 저장하지 못했어요.');
  const [name, setName] = useState(department?.name ?? '');
  const [tried, setTried] = useState(false);
  const onSubmit = async () => {
    setTried(true);
    if (!name.trim()) return;
    const ok = await run(async () => {
      if (department) await renameDepartment(department.id, name.trim());
      else await createDepartment(name.trim());
      await revalidator.revalidate();
    });
    if (ok) onClose();
  };
  return (
    <Dialog
      title={department ? '부서 이름 변경' : '부서 만들기'}
      submitLabel={department ? '변경하기' : '만들기'}
      submitProps={{ disabled: busy }}
      error={error}
      onSubmit={() => void onSubmit()}
      onClose={onClose}
    >
      <TextField
        label="이름"
        required
        autoFocus
        maxLength={40}
        hint={
          department
            ? '부서 채팅방의 이름도 함께 바뀌어요.'
            : '부서 채팅방도 자동으로 만들어져요.'
        }
        value={name}
        error={tried && !name.trim() ? '이름을 적어 주세요.' : ''}
        onChange={(event) => setName(event.target.value)}
      />
    </Dialog>
  );
}

/* ---------- 변경 이력 (ORG-R3) ---------- */

/** 달라진 것만 "부서: 총무부 → 바른생활부"로 적는다. */
function describe({ before, after }: MemberChange) {
  const yes = (value: boolean) => (value ? '있음' : '없음');
  const rows: [string, string, string][] = [
    ['학생회 권한', yes(before.isStudentCouncil), yes(after.isStudentCouncil)],
    ['부서', before.department ?? '없음', after.department ?? '없음'],
    [
      '부서장',
      before.role === 'head' ? '예' : '아니요',
      after.role === 'head' ? '예' : '아니요',
    ],
    ['직책', before.position ?? '없음', after.position ?? '없음'],
  ];
  return rows
    .filter(([, from, to]) => from !== to)
    .map(([name, from, to]) => `${name}: ${from} → ${to}`)
    .join(', ');
}

function ChangesCard({
  changes,
}: {
  changes: Awaited<ReturnType<typeof listChanges>>;
}) {
  const [, setParams] = useQueryParams();
  const isMobile = useMobile();
  if (changes.items.length === 0)
    return (
      <Card>
        <EmptyState>아직 변경 이력이 없어요.</EmptyState>
      </Card>
    );
  const { items, total } = changes;
  return (
    <>
      <RowsCard>
        <List aria-label="변경 이력">
          {items.map((change) =>
            isMobile ? (
              <ItemRow
                key={change.id}
                title={nameOf(change.user)}
                text={
                  <>
                    {describe(change)}
                    <br />
                    {nameOf(change.actor, '삭제된 계정')} ·{' '}
                    {formatDateTime(change.at)}
                  </>
                }
              />
            ) : (
              <ChangeRow key={change.id}>
                <div>
                  <strong>{nameOf(change.user)}</strong>
                  <Note>{describe(change)}</Note>
                </div>
                <span>{nameOf(change.actor, '삭제된 계정')}</span>
                <Note as="time" dateTime={change.at}>
                  {formatDateTime(change.at)}
                </Note>
              </ChangeRow>
            ),
          )}
        </List>
      </RowsCard>
      {total > items.length &&
        (items.length < 100 ? (
          <Buttons>
            <Button onClick={() => setParams({ size: '100' })}>더보기</Button>
          </Buttons>
        ) : (
          <Banner>최근 100건만 보여 줘요.</Banner>
        ))}
    </>
  );
}
