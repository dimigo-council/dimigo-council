[Roadmap]
- Review/Refactor all LLM-generated codes

[Backend]
- Add Swagger for API document
- Match the code to documents/기능_명세서.md
  - Permissions: add the service admin (`admin`), granted by server ENV only, used through the API, passing every access check
  - Survey: remove or block `GET /surveys/:id/responses`, which gives the council each response with grade and class
  - Survey: store the author on each response and never return it to visitors or the council
  - Survey: return vote counts by grade and class when the survey collects them
  - Survey: push new responses to the results screen
  - Inquiry: show other users only `전체 공개` inquiries that are `답변 완료` or `처리 완료`, including the answer
  - Task: add description, reviewer and attachments
  - Task: add the completion review, and stop `완료` from being set without it
  - Task: create a chat room with each task
  - Department: create a chat room with each department, and keep its participants in step with the members
  - Add chat, calendar, notifications and search
  - Members: apply a revoked council permission at once; it now waits for the next token refresh (up to 15 minutes)
  - Members: record permission and department changes
  - Records: let the server know when a new PDF is deployed, so it can notify every user

[Frontend]
- Match the code to documents/기능_명세서.md
  - Survey: update results without a refresh, and show vote counts and counts by grade and class
  - Survey: hide `결과 보기` from visitors
  - Survey: tell respondents before they start when grade and class are collected
  - Survey: add delete, early close and reopen, unpublish, `불러오기`, max selections and the required setting
  - Survey: show `예정` surveys in the council list
  - Inquiry: do not prefill the activity from an unpublished inquiry, and default its scope to `학생회`
  - Inquiry: confirm before `처리 완료` and `반려`
  - Inquiry: add screens to change the scope and unlink an activity
  - Task: add description, tag, reviewer, attachments, review and delete
  - Task: offer only `예정됨` and `진행 중` when adding a task
  - Home: remove the checkbox that completes a task directly
  - Members: allow only the roster admin into `/work/members`
  - Members: add the change history
  - Records: read the real list instead of mock data, and show the search to visitors
  - Add chat, calendar, notification and search screens

[Figma]
- Move Primitive color from groups inside "Color" collection to "Primitive Color" collection

