# Backend

NestJS API for the Dimigo Council app.

## Setup

Run `npm install` from the repository root. Copy `.env.template` to `.env` in this directory and fill in the values before starting the API.

- `DATABASE_URL`: PostgreSQL connection string.
- `ACCESS_TOKEN_SECRET`: random secret of at least 32 bytes for signing access JWTs.
- `EMAIL_CODE_SECRET`: a different random secret of at least 32 bytes for hashing email codes.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: the Google OAuth web client for school sign-in.
- Google sign-in uses the frontend's current `/google/signup/callback` or `/google/login/callback` URL. Register both exact callback URLs for each frontend origin as authorized redirect URIs in the Google OAuth web client. No backend redirect URL setting is needed.
- `GMAIL_SMTP_USER` and `GMAIL_APP_PASSWORD`: the sending Google account address and its app password. The server connects to `smtp.gmail.com` on port 465 using TLS.
- `FRONTEND_ORIGIN`: the frontend's public origin (for example, `https://app.example.com`) when it calls the API on a different origin. This enables credentialed CORS for that exact origin. Leave it empty when using a same-origin reverse proxy.
- `SERVICE_ADMIN_EMAILS` and `ROSTER_ADMIN_EMAILS`: comma-separated school emails of the 서비스 관리자 and 목록 관리자. These two permissions come only from here.
- `UPLOAD_DIR`: where uploaded files are kept, `uploads` under the working directory by default. Keep it on a persistent disk that every server process shares. The production image uses `/data/uploads`.
- `ACTIVITY_RECORDS_URL`: address of the 활동 기록 list deployed with the PDFs (see Records). Leave it empty to have no records.

Run `sh apps/backend/scripts/generate-secrets.sh` from the repository root to generate independent values for `ACCESS_TOKEN_SECRET` and `EMAIL_CODE_SECRET`, then paste them into `apps/backend/.env`.

The sender uses [Gmail SMTP](https://support.google.com/mail/answer/7104828?hl=en-GB) with [Google's app password](https://support.google.com/accounts/answer/185833?hl=en). Keep the app password and both application secrets out of Git.

Start the API with `npm --workspace @dimigo-council/backend run dev`. The API applies pending migrations before it starts serving requests or running scheduled jobs. The production image includes the migration files and does the same on startup. The database user needs permission to create the `drizzle` schema and application tables. You can also apply migrations manually with `npm --workspace @dimigo-council/backend run db:migrate`.

The API writes Dimion-style request logs to the console and a `requests` database table. Each completed request records the client address, user agent, method, path, HTTP version, response status, authenticated user, and duration. Query strings, request bodies, cookies, and authorization headers are not logged. A database logging failure is reported without changing the HTTP response.

## Rate limits

Each signed-in user can make 300 requests a minute, counting refused ones. Further requests return 429 with a `Retry-After` header in seconds. Nothing is limited by IP address, because the whole school shares one. The counts are kept in memory, so they reset on restart and are not shared between instances.

## Authentication API

All routes are under `/auth`. Email sign-up and login use a school email address and a six-digit code sent through Gmail. Codes expire after 10 minutes, allow five attempts, and have a one-minute resend cooldown and a limit of five codes an hour per address and purpose. Code requests always return 202 right away and the code is sent afterwards, so the response does not show whether the address has an account; failures to send appear only in the server log.

| Route | Purpose |
| --- | --- |
| `GET /signup/google?redirectUri=...` and `GET /login/google?redirectUri=...` | Return `{ url }` for the client to open and set an OAuth state cookie. |
| `POST /signup/google/callback` and `POST /login/google/callback` | Exchange Google's `code`, `state`, and optional `iss` response parameters from the frontend for app tokens. |
| `POST /signup/email` and `POST /login/email` | Request an email code with `{ "email": "..." }`; return 202. |
| `POST /signup/email/callback` and `POST /login/email/callback` | Exchange `{ "email": "...", "code": "123456" }` for tokens. |
| `GET /signup/onboarding` | Read the current user data. |
| `POST /signup/onboarding` | Complete onboarding and return `{ user, accessToken, tokenType, expiresIn }`. |
| `GET /profile` | Read the current user from the database, with the same fields as the access token. |
| `GET /ping` | Check that the bearer token is recognized. |
| `POST /refresh` | Rotate the refresh token and return a new access token. |
| `POST /logout` | Revoke the current session. |

Google redirects the browser to `/google/signup/callback` or `/google/login/callback` on the frontend origin sent when the flow began. The frontend POSTs the returned code and state to the matching API callback. The API verifies the OAuth state cookie, retrieves the stored redirect URI, and exchanges the code with Google. To return to a page after sign-in, send its path as the optional `next` query parameter when starting: the returned `state` is then `<random>.<base64url of next>`, which the frontend reads from the callback URL. The Google client secret and PKCE verifier stay on the backend.

Successful token exchanges return `{ accessToken, tokenType: "Bearer", expiresIn }` as JSON and set a `refresh_token` HTTP-only, Secure cookie scoped to `/auth/refresh`. Send the access token as `Authorization: Bearer <accessToken>` on protected requests. Access tokens expire after 15 minutes; refresh tokens expire after seven days. A replaced refresh token keeps working for one minute and always yields the same new token, so tabs that refresh at the same time and reloads that lose a response stay signed in. The guard trusts the user in a valid token and does not read the database, so a permission change applies from the next token: when the client calls `POST /auth/refresh`, or at the latest when the current token expires. `GET /auth/profile` returns the current permissions, so a client can check it to notice a change earlier. Logging out deletes the database session and prevents refresh, while an already issued access token remains valid until it expires.

Logging in with a school account that has no user yet creates one, by Google or by email code, so the client continues with onboarding as after sign-up. New users must complete onboarding before using other protected routes. Permissions are a bitmask: `isAdmin = 1` (서비스 관리자), `isSchoolLeadership = 2`, `isStudentCouncil = 4` and `isRosterAdmin = 8` (목록 관리자). The database stores only 2 and 4. The server adds 1 and 8 from `SERVICE_ADMIN_EMAILS` and `ROSTER_ADMIN_EMAILS`. Protected routes check the bits in the access token.

After onboarding, use the `accessToken` in the response for subsequent requests. The original access token still contains the pending user snapshot.

The API enables credentialed CORS only for `FRONTEND_ORIGIN` when it is set. The refresh cookie is Secure and requires HTTPS outside localhost. Its SameSite=Lax setting supports HTTPS subdomains of the same site; a frontend on a different site needs a different cookie policy.

## Feature APIs

Every route below needs a bearer access token from a user who finished onboarding, unless it says otherwise. "Council" means the `isStudentCouncil` bit, "Roster admin" the `isRosterAdmin` bit, and "Admin" the `isAdmin` bit. An admin passes every access check.

`mode=visitor` on the activity, survey, inquiry and search lists shows a council member what 방문자 mode shows (HED-06). It never gives more access.

List routes take `page` (from 1) and `pageSize` (1 to 100, default 20) and return `{ items, total, page, pageSize }`. Status and scope values use the Korean labels from `documents/기능_명세서.md`, such as `추진 중` or `전체 공개`. Dates without a time (`startAt`, `dueAt`) are `YYYY-MM-DD` in Seoul time. Integer ids in paths, queries and bodies must be from 1 to 2147483647; other values return 400.

### Departments and members

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /departments` | Signed in | List departments as `{ id, name }`. |
| `POST /departments`, `PATCH /departments/:id` | Roster admin | Create or rename a department with `{ name }`. Names are unique. Creating one also creates its 부서 채팅방. |
| `DELETE /departments/:id` | Roster admin | Delete a department, its memberships and its 부서 채팅방 with the messages. Activities, tasks, inquiries and surveys keep no department. |
| `GET /members` | Council | List council members with their department, `role` (`member` or `head`), `position`, and the frontend `permission` label (`관리자`, `부서 관리`, `일반`). Filter with `departmentId` and `search` (name). |
| `GET /admin/users` | Roster admin | List onboarded users, with an optional `search` on name or email and `council=true` (or `false`) for council members only (or everyone else). |
| `PUT /members/:userId/council` | Roster admin | Grant or revoke the council bit with `{ isStudentCouncil }`. Revoking also removes the user from their department and every chat room. |
| `PUT /members/:userId/department` | Roster admin | Put a council member in a department with `{ departmentId, role, position }`. Each person belongs to one department. |
| `DELETE /members/:userId/department` | Roster admin | Remove a member from their department. |
| `GET /admin/member-changes` | Roster admin | Who changed whose council permission and department, when, `before` and `after`. Filter with `userId`. |

### Activities (5.3)

Visitors see only `전체 공개` activities; `학생회` activities return 404 for them. Linked inquiries, surveys and tasks follow their own visibility rules.

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /activities/landing` | Public | Landing list (LND-02): `전체 공개` activities except `보류`, without 담당자 names. Filter with `status`. |
| `GET /activities` | Signed in | List activities. Filter with `status`, `scope`, `departmentId`, `search`, and `hideOnHold=true` for home lists (HOM-02). |
| `GET /activities/:id` | Signed in | Detail with 활동 계획서 (`plan`), 추진 이력 (`history`), linked inquiries, surveys and tasks, and `canChangeScope`. |
| `POST /activities` | Council | Create a `검토 중` activity with `{ title, description, scope, departmentId, ownerId, firstRecord, inquiryIds }`. The scope defaults to `전체 공개`, and the 담당자 and department to the creator's. Clears the creator's draft. |
| `PATCH /activities/:id` | Council | Change the title, description, status, department, 담당자 or plan. `scope` follows the rule below. |
| `GET /activities/:id/internal` | Council | For the 담당자 and 담당 부서: task chat rooms and attachments (AGD-R4). |
| `PATCH /activities/:id/scope` | 담당자 | Change `{ scope }` (AGD-U1). Any council member may when there is no 담당자. |
| `DELETE /activities/:id` | Council | Delete an activity. Returns 409 while a published survey links to it. |
| `POST /activities/:id/history` | Council | Add an entry `{ kind, title, body, at, link: { label, url } }`. Leave out `at` for a planned entry. |
| `DELETE /activities/:id/history/:historyId` | Council | Delete an entry. |
| `GET`, `PUT`, `DELETE /activities/draft` | Council | Read, save or discard the caller's 임시 저장 (AGD-C2). |

### Tasks (5.4)

All task routes are council only.

| Route | Purpose |
| --- | --- |
| `GET /tasks` | Board list ordered by due date. Filter with `status`, `activityId`, `departmentId`, `mine=true` for 나의 업무, and `open=true` to leave out `완료`. |
| `GET /tasks/:id` | Detail with 진행 기록 (`logs`), `chatRoomId`, the activity's other tasks and surveys, and `attachments`, which is null for anyone but 업무 참여자. |
| `POST /tasks` | Create with `{ title, description, tag, activityId, departmentId, assigneeId, reviewerId, startAt, dueAt, status }`. The status is `예정됨` or `진행 중`. The dates default to today and seven days later, the people to the caller, and the department to the caller's. Also creates the 업무 채팅방. |
| `PATCH /tasks/:id` | Edit any of these but the status. Records a 수정 entry that lists the changes. |
| `POST /tasks/:id/logs` | Add a one-line record `{ text, status }`. The 담당자 and 배정자 may set `예정됨` or `진행 중`. |
| `POST /tasks/:id/review-request` | 담당자: ask for the completion review with `{ summary, fileIds }`. |
| `POST /tasks/:id/review` | 검토자: `{ decision: "완료" }` or `{ decision: "보완 요청", reason }`, which returns the task to `진행 중`. |
| `POST /tasks/:id/files`, `DELETE /tasks/:id/files/:fileId` | 업무 참여자: attach `{ fileIds }` or remove a file. |
| `DELETE /tasks/:id` | Delete a task and its 업무 채팅방. |

Each 진행 기록 of a task linked to an activity is also added to that activity's 추진 이력.

### Surveys (5.5)

Visitors see published surveys from their start time on. Questions are `single`, `multiple`, `short` and `long`.

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /surveys` | Signed in | List with `status` (`진행 중`, `마감`; council also `작성 중`, `예정`). Drafts are listed only with `작성 중`. Closed surveys come last; `sort` is `closing` or `participation`. Each item has `responses`, `target`, `participationRate`, `myStatus`, `canRespond` and `blockedReason`. |
| `GET /surveys/:id` | Signed in | Survey with its questions. |
| `POST /surveys/:id/responses` | Signed in | Respond once with `{ answers }`. Returns 409 on a second response and 403 when the user's grade or class does not fit. |
| `GET /surveys/drafts/latest` | Council | The caller's latest draft (불러오기). |
| `POST /surveys`, `PATCH /surveys/:id` | Council | Create or autosave a draft: `{ title, intro, activityId, departmentId, grades, collectsClass, opensAt, closesAt, questions }`. Published surveys cannot be edited. |
| `DELETE /surveys/:id` | Council | Delete a draft. |
| `POST /surveys/:id/publish` | Council | Publish a draft. Needs a title, a linked activity, a start date, a future deadline and complete questions. A future `opensAt` schedules it. |
| `POST /surveys/:id/unpublish` | Council | Return a scheduled survey to draft before it opens. |
| `PATCH /surveys/:id/accepting` | Council | Close early or reopen before the deadline with `{ accepting }`. |
| `GET /surveys/:id/results` | Council | Respondents, `target`, `participationRate`, `daysLeft`, choice counts and ratios, and text answers sorted by text. Counts come with `byClass` when the survey collects grade and class. |

The 작성자 is stored with each response, but no route returns it or a single person's set of answers. Grade and class are stored only when the survey collects them.

### Inquiries (5.6)

Visitors see their own inquiries and disclosed ones: `전체 공개` inquiries that are `답변 완료` or `처리 완료`, with the answer. Anonymous inquiries never show the author's name, grade or class to anyone but the author and an admin.

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /inquiries` | Signed in | List with `status`, `departmentId`, and `mine=true` for 내 질의만 보기. |
| `GET /inquiries/:id` | Signed in | Detail with `statusDates`, `answer`, `rejectReason`, `likes`, `liked` and the linked activity. |
| `POST /inquiries` | Signed in | Submit `{ title, body, scope, anonymous }`. The body is at most 1000 characters; The scope defaults to `학생회만`, and `anonymous` needs `전체 공개`. |
| `PATCH /inquiries/:id/scope` | Author | Change `{ scope, anonymous }`. Moving to `학생회만` turns 익명 off. |
| `POST /inquiries/:id/like` | Signed in | Toggle 공감 on a disclosed inquiry. Returns `{ liked, likes }`. |
| `PATCH /inquiries/:id/department` | Council | Set the 담당 부서 with `{ departmentId }`. |
| `POST /inquiries/:id/answer` | Council | Process with `{ status, body, departmentId }`: `답변 완료` needs an answer, `처리 완료` needs an answer sent now or earlier, and `반려` needs a reason. `처리 완료` and `반려` are final. The department defaults to the caller's. |
| `PUT /inquiries/:id/activity` | Council | Link an existing activity with `{ activityId }` and add a 질의 entry to its history. |
| `POST /inquiries/:id/activity` | Council | Create an activity from the inquiry. Only a disclosed inquiry fills in the title and the first record and makes the activity `전체 공개` by default. Otherwise give a `title`, and the scope defaults to `학생회`. |
| `DELETE /inquiries/:id/activity` | Council | Unlink the activity. |

### Home (5.2)

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /home/student` | Signed in | `openSurveyCount` (open surveys the caller can still answer) and `answeredInquiryCount` (HOM-01). |
| `GET /home/council` | Council | 오늘 확인할 업무, new inquiries in the last 7 days, the four HOM-06 metrics with their change notes, and `collaboration`: unread mentions, today's calendar and tasks to review (HOM-08). |

The home lists use the list routes, for example `GET /activities?hideOnHold=true&pageSize=5`, `GET /surveys?status=진행 중&pageSize=3`, `GET /inquiries?mine=true`, and `GET /tasks?mine=true&open=true&pageSize=3`.

### Files

Council only. Upload first, then send the file's id with a task or message.

| Route | Purpose |
| --- | --- |
| `POST /files` | Upload one file (up to 100 MB) in the multipart field `file`. Returns `{ id, name, mimeType, size }`. Files not attached within a day are deleted. |
| `GET /files/:id` | Download, for whoever can see the task or message it is attached to. |

### Chat (5.8)

Council only. Messages are readable only by a room's participants. Others get 404, or 403 for a 업무 채팅방 they have not joined.

| Route | Purpose |
| --- | --- |
| `GET /chat/rooms` | The caller's rooms, pinned first, then latest, with the last message, `unreadCount` and `unreadMention`. |
| `POST /chat/rooms` | Create with `{ name, memberIds }`. The name may be left out for one other member. |
| `GET`, `PATCH /chat/rooms/:id` | Read the header, or rename with `{ name }`. |
| `GET`, `POST /chat/rooms/:id/members` | List participants, or invite with `{ userIds }`. |
| `PUT`, `DELETE /chat/rooms/:id/members/me` | Join a 업무 채팅방, or leave a room. |
| `PUT`, `DELETE /chat/rooms/:id/pin` | Pin or unpin the room in the caller's list. |
| `GET /chat/rooms/:id/messages` | Messages, oldest first, around the last read position, or with `before`, `after` or `around` a message id. Returns `{ items, hasBefore, hasAfter, firstUnreadId }`. |
| `POST /chat/rooms/:id/messages` | Send `{ text, replyToId, mentionIds, fileIds }`. |
| `PUT /chat/rooms/:id/read` | Move the read position to `{ messageId }`. |
| `GET /chat/rooms/:id/pinned-messages` | Pinned messages. |
| `GET /chat/rooms/:id/search` | Search with `q`, `authorId`, `from` and `to`. |
| `GET /chat/rooms/:id/attachments?kind=` | 모아보기 of `media`, `file` or `link`. |
| `GET /chat/messages/:id` | One message, for example after a `chat.message` event. A deleted one is returned with `deleted: true`. |
| `PATCH`, `DELETE /chat/messages/:id` | Author: edit with `{ text, mentionIds }`, or delete. |
| `POST /chat/messages/:id/forward` | Send a copy to `{ roomId }`, or only its `fileIds`. |
| `PUT`, `DELETE /chat/messages/:id/reactions/:emoji` | Add or remove a 공감. |
| `PUT`, `DELETE /chat/messages/:id/pin` | Pin or unpin a message for the room. |
| `GET /chat/link-preview?url=` | `{ url, title, image }` of a public web page. |

### Live updates

`GET /realtime` is a server-sent event stream for signed-in users. Because it needs the `Authorization` header, read it with `fetch`, not `EventSource`. Events carry ids only, so load the content again after `chat.message`, `chat.room` or `survey.results`. The stream sends `ping` every 25 seconds and ends when the access token expires; reconnect with a new token. A reverse proxy must not buffer it. Events reach only the streams of the server process that made the change, so run one process.

### Calendar (5.9)

| Route | Who | Purpose |
| --- | --- | --- |
| `GET /calendar?from=&to=` | Council | Tasks, surveys and events of up to 62 days. Shows the caller's own; add `department=true` or `council=true` for more. |
| `GET /calendar/events/:id` | Participants | Detail with participants and the linked activity. |
| `POST /calendar/events`, `PATCH`, `DELETE /calendar/events/:id` | Admin | Manage events: `{ title, time: { allDay, start, end }, departmentIds, memberIds, location, description, activityId }`. All-day events take dates. Without participants, the whole council sees the event. |

### Notifications (5.10)

| Route | Purpose |
| --- | --- |
| `GET /notifications` | The caller's inbox, newest first, with `unreadCount`. Filter with `unread=true`. `summary` and `target` are null once the caller can no longer see the item. |
| `PUT /notifications/:id/read` | Mark as read. |
| `GET`, `PATCH /notifications/preferences` | Read the features the caller gets notifications for, or change one with `{ feature, enabled }`. |

### Records (5.7)

`GET /records` lists the 활동 기록 (`search` by title) and `GET /records/:id` returns one. The PDFs are static files. Deploy a JSON list with them and set `ACTIVITY_RECORDS_URL` to it:

```json
[{ "id": "2026-11", "title": "11월 활동 보고", "publishedAt": "2026-11-30", "file": "/records/2026-11.pdf" }]
```

The server reads the list every minute, and notifies every user of a new `id`. On the first import, only records published within the last day are notified. When the list cannot be read or is invalid, the records stay as they were.

### Search (5.11)

`GET /search?q=` searches everything the caller can see, newest first. Filter with `type`, `departmentId`, `from`, `to` and `mode`. Each item has `type`, `id`, `title`, `snippet`, `at` and `roomId`, and `types` lists what the mode can find.

## Checks

Run `npm --workspace @dimigo-council/backend run build`, `lint`, `test`, and `test:e2e` from the repository root, and check formatting with `npx prettier --check "apps/backend/src/**/*.ts" "apps/backend/test/**/*.ts"`.
