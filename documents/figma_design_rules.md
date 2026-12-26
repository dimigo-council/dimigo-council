# Figma Design Rules (Dimigo Council)

Rules for keeping every screen in the Dimigo Council file consistent with DIMI UI KIT.
If a rule and the kit disagree, the kit wins. Fix the rule, or add what's missing to the kit. Don't override locally.

---

## 1. Tokens only

- Every spacing, radius, color and text value is bound to a kit variable or style. **No typed numbers** inside a screen.
- If no token fits, don't pick a value "close enough". Add a token to the kit, or change the design to use one that exists.
- Exception: canvas positions (x/y of screens and sections) can't be bound. Use the fixed numbers in §3.
- Exception: stroke weight stays a typed number (1 or 2, see §2). The kit has no stroke-weight token.

**Spacing scale** (kit `Spacing/*`; 4 = `Spacing/100`): `2 · 4 · 6 · 8 · 12 · 16 · 20 · 24 · 28 · 32 · 36 · 40 · 48 · 64 · 72 · 80`
**Radius scale** (kit `Radius/*`): `0 · 2 · 4 · 6 · 8 · 10 · 12 · 14 · 1000` (None, XS, S, M, L, XL, 2XL, 3XL, Circle; default `Radius/M` = 6)

---

## 2. Strokes (borders)

### Alignment: which one to use

| Alignment | Use for | Why |
|---|---|---|
| **Inside** (default) | Every frame, card, input, button, table, row, panel, anything with auto layout, including focus and selection borders (2px) | The box stays exactly its layout size, so a 1px border never changes width or alignment or gets clipped by a parent with *Clip content* |
| **Center** | Vector paths only: icons, open lines, arrows, chart lines | Open paths can only take center strokes, and icon strokes stay symmetric on the pixel grid |
| **Outside** | Things *around* an element that must not shrink it: the separator ring on overlapping avatars | The element's content keeps its size. The ring sits around it |

- If you're not sure, use **Inside**.
- Never use an outside stroke on an element inside a frame that clips content. The stroke gets cut off.
- Never use a center stroke on a frame. It puts half a pixel outside the box, so edges land on half pixels and look blurry.
- Keep **"Include strokes in layout" off.** Strokes never change spacing.

### Weight

- Default **1px**. Use **2px** only for state (focus, selected, error emphasis).
- No 0.5px or 1.5px.

### Color

- `Core/Line` = dividers, table rows and section lines.
- `Core/Outline` = borders of components and cards (inputs, chips, cards, menus, avatars). It is lighter than `Core/Line`.
- `Core/Glyph/Tertiary` = the 1px outline of an unchecked Radio or Checkbox, and the unchecked mark of a Checkbox with `Type = Check`. Both must reach 3:1.
- State colors (`Core/Status/Negative`, `Core/Status/Accent`, …) only when the border communicates a state.

### Dividers

- To separate rows, put a **single-side Inside stroke** on the row (bottom only, using per-side weights) or use the kit Divider (`XSmall`, 1px). `Small`, `Medium` and `Large` (2, 4, 8px) separate bigger areas. Don't draw separate rectangles or lines.
  - Exception: timeline rails and stepper connectors may be rectangles. They connect items, they don't separate them.
- Never stack two borders: two bordered cards with gap 0 produce a 2px seam. Use one container border plus internal dividers instead.
- The last row in a bordered container has no bottom divider. The container border already closes it.

---

## 3. Canvas and screen layout

### Organization

- Page `Screens` holds all PC and mobile screens.
- One **Section per feature**, placed **left to right** in the order of the spec: `랜딩`, `헤더와 푸터`, `홈`, `활동`, `업무`, `설문`, `질문과 건의`, `활동 기록`, `채팅`, `일정`, `알림`, `통합 검색`, `구성원 관리`.
- A feature section holds its PC and mobile screens together, top to bottom: council PC screens directly in the section, then the sub-sections `방문자` (PC), `모바일 / 학생회` and `모바일 / 방문자`. Leave out the ones the feature doesn't have. `랜딩` has one sub-section per page instead, plus `모바일`.
- Inside a section, each **screen is one row**, stacked top to bottom (e.g. 활동 → 활동 상세 → 활동 등록). What happens on that screen (dialog open, editing, empty, next step) goes to its **right** in the same row, in the order it happens:

  ```text
  활동
  | 학생회 / 활동
  | 학생회 / 활동 상세    학생회 / 활동 상세 / 이력 추가    학생회 / 활동 상세 / 이력 삭제 확인
  | 학생회 / 활동 등록    학생회 / 활동 등록 / 직접 제안
  ```

- A state's frame name starts with its main screen's name, so the row is clear from the name.
- Never mix council and visitor screens in one row.
- Never put loose text (labels, notes) directly in a section or sub-section. The sub-section name is the label.

### Spacing between things on the canvas

| Between | Distance |
|---|---|
| Rows, one per screen (vertical, measured from the tallest frame in the row) | **120** |
| A screen and its states (horizontal: empty, error, loading, modal open) | **80** |
| Section or sub-section edge and its screens | **160** |
| Screens and sub-sections inside a feature section (vertical) | **240** |
| Feature section edge and its sub-sections | **160** |
| Feature sections (horizontal, all at y 0) | **400** |

- Align screens in a row by **top edge**. Align sub-sections by **left edge**.
- Every sub-section in a feature section has the **same width**.
- Every x/y and section size on the canvas is a whole number on the 8 grid. When placing, round screen widths and heights up to a multiple of 8.

### Screen frames

- PC screen width **1440**. Height **hugs content** with a min height of **900** (one viewport).
- Every PC screen is `TopNav` + `Body` + `Footer`. Use `TopNav` and `Footer` from this file's `Local Components` page; on mobile the top bar is `NavigationBar`, also from there. Every `Body` has the same settings:

  | Property | Value |
  |---|---|
  | Auto layout | Vertical, top / center, no wrap |
  | Padding | Top **40** (`Spacing/800`), bottom **80** (`Spacing/1000`), left/right 0 |
  | Gap | **24** (`Spacing/550`) |
  | Sizing | Fill width, hug height, min height **828** (900 − 72 TopNav) |
  | Appearance | No fill, stroke or effect. Radius 0. Clip content off |

- Body children are fixed **1200** wide frames, centered by the Body's auto layout, so the side margins come from centering and don't need a padding token.
  - Exception: auth screens (로그인, 회원가입) use a centered **440** wide card as the Body child instead of a 1200 frame.
  - Exception: 약관 pages (이용약관, 개인정보처리방침) use a centered **800** wide reading column as the Body child.
- Name frames `Area / Page / State`, e.g. `방문자 / 알림 / 없음`. Mobile frames start with `모바일`, e.g. `모바일 / 학생회 / 업무 상세 / 검토 요청`.

### Mobile app screens

Mobile is a Flutter app, not a mobile website, so it has no `TopNav`, `Footer` or `Breadcrumb`.

- Frame width **360**, min height **800**. Longer screens show the whole scroll height.
- Top to bottom: `StatusBar`, `NavigationBar`, `Body` (padding 16, gap 16), then `BottomTabBar` or `HomeIndicator`. All of them are on `Local Components`.
- `NavigationBar` always shows the council logo, never a page title. The title goes at the top of `Body`, as on PC. If the first card already opens with a `Title` (activity detail, survey results), don't add another.
- In a chat room the name must stay visible while messages scroll, so it sits in a fixed white `Room Header` right under `NavigationBar`.
- Tabs: council `홈 · 활동 · 업무 · 채팅 · 전체`, visitor `홈 · 활동 · 설문 · 질의 · 전체`. Everything else opens from `전체`. Only top-level screens show the tab bar.
- Put the main action of a screen in a bar fixed at the bottom. Use `FloatingButton` to add an item from a list.
- PC dialogs become bottom sheets.

**Text sizes**

| Use | Style |
|---|---|
| Page title at the top of `Body` | `Title` 24 |
| Chat room name in `Room Header` | `Headline` 20 |
| Section heading in a card | `Headline` 20 |
| Title of a list row, chat message | `Body` 16 |
| Description, label and value | `Callout` 14 |
| Date, department, file size, helper text | `Footnote` 12 |
| Tab bar label, time and read count next to a chat message | `Caption` 11 |

- Don't use `Caption` 11 for anything else on mobile. Use `Badge` in `Large`, not `Small`.
- Don't fix the height of text rows in Flutter. They must grow when the user makes the phone's text larger.

**Touch areas**

- Everything that can be pressed has a touch area of at least **48 × 48**, even when it looks smaller (`IconButton` 24, `TextButton` 20, `Chip` 32, `Switch` and `Checkbox` 24). Keep the look and widen the invisible area around it.
- Touch areas must not overlap. Two icon buttons next to each other are **24** apart, so their centers are 48 apart.
- A screen with a `FloatingButton` has **80** (`Spacing/1000`) of bottom padding in `Body`, so the last item can scroll clear of it.

---

## 4. Spacing inside a screen

Pick the gap by **what it separates**, not by what looks right. Closer relationship = smaller gap.

| Relationship | Gap |
|---|---|
| Inside a component (icon ↔ label, label ↔ helper text) | 2–8 |
| Related items in a group (form fields, list items, buttons in a bar) | 8–16 |
| Groups inside a section (field groups, card grids) | 20–32 |
| Sections of a page (header ↔ content ↔ footer areas) | 40–48 |
| Page-level (TopNav ↔ page title, page edges) | Fixed by `Body` (§3): 40 top, 80 bottom, 24 between Body children |

- One flat gap across related **and** unrelated items is wrong. Nest related items in their own frame with a smaller gap.
  - Exception: the Body's direct children (breadcrumb, page heading, content) all use the Body's 24 gap. Don't change the Body to separate them. Change spacing inside the children instead.
- Padding ≥ the gap between its children. A card whose children are 16 apart has at least 16 padding.
  - Exception: rows inside a list may have padding smaller than the list's gap.
- Card/panel padding is symmetric: same left/right, same top/bottom.

---

## 5. Auto layout

- **Everything is auto layout.** No free-positioned children except deliberate overlaps (badges on avatars, floating elements), which use *absolute position* inside an auto layout parent.
- Sizing:
  - **Hug** for components and text-driven things (buttons, chips, badges).
  - **Fill** for anything that should stretch with its container (rows, inputs, content columns).
  - **Fixed** only for the screen width, the content column, table column widths, and icon sizes.
- Rows with a label + control (checkbox, toggle, heading + action) are vertically **centered**.
- Table-like rows use **fixed column widths** (or fixed-width slot frames) so columns line up regardless of content.
- `Space between` frames keep their gap **unbound**. A bound gap reflows to MIN in the desktop app.
- Text layers are *Auto height* with *Fill* width inside layouts. Never fixed height.

---

## 6. Radius

- Nested corners: **inner radius = outer radius − padding** (min 2). If the padding is larger than the outer radius, the inner element takes its own size-based radius.
  - The same works outward: a layer that sticks out of its parent, such as `_Interaction` around a filled icon button or checkbox, gets **parent radius + how far it sticks out** (4 + 2 = 6).
- By element size:
  - Badge, and parts nested inside a 4 or 6 corner (switch knob, segment): **2** (`Radius/XS`)
  - Small controls, 24 to 36 high (checkbox, switch, chip, small button, icon button): **4** (`Radius/S`)
  - Everything else by default (medium and large button, inputs, `SegmentedControl`, `OptionPicker`, `ValueItem`, `Toast`, `Banner`): **6** (`Radius/M`)
  - Panels that open over the content (`Menu`, `Calendar`, `TimePicker`) and cards that hold other components: **10** (`Radius/XL`)
  - Modal, large surface: **12** (`Radius/2XL`)
  - Avatar: people are round; classrooms are **4 / 6 / 8** at 24 / 36 / 48
- Don't go above `Radius/M` for a component just because it is wide. Use a larger step only for the panels, cards and modals above.
- Full pill shapes only where the kit component already uses one.
- Screens, sections and full-width bars have radius **0**.

---

## 7. Typography

- Only kit text styles (`Display`, `Title`, `Headline`, `Body`, `Callout`, `Footnote`, `Caption`, `Paragraph`). Never set font size or weight by hand.
- Pick the style by the text's role, not by how much room there is. The same role uses the same style on PC and mobile.

  | Style | Role |
  |---|---|
  | `Display` | The landing headline and the numbers in the time picker |
  | `Title` | The page title. One per screen |
  | `Headline` | Titles of cards, dialogs, panels and sections, and key figures |
  | `Body` | Item names in lists, main text, input values, chat messages, and the description right under a `Title` |
  | `Callout` | Field labels, supporting descriptions, table cells and values |
  | `Footnote` | Meta (dates, authors, counts) and helper text |
  | `Caption` | Very tight places only: tab bar, unread count, calendar events, chat times |
  | `Paragraph` | Text read at length, such as the terms |

- Weights: **Strong** for titles, names and the selected item, **Regular** by default, **Weak** only for placeholders and days that can't be picked.
- Buttons, badges and other kit components set their own style by `Size`. Don't override it.
- Emoji used as a reaction are treated as icons, so their `Title/Regular` size doesn't count as a page title.
- Hierarchy comes from the role and weight, not from extra sizes or colors.
- Text color: `Core/Glyph/Primary` for main text, `Core/Glyph/Secondary` for supporting text, placeholders and helper text. `Core/Glyph/Tertiary` and `Core/Glyph/Quaternary` are too faint for text in light mode. Keep them for icons. Don't use the accent color for plain text.
  - Exception: the newest date on 활동/업무 timelines may use `Core/Glyph/Accent`.
  - Required-field asterisks (`*`) and error text under inputs use `Core/Glyph/Negative`.
- Long text uses `Paragraph/*`, not `Body/*`.

---

## 8. Color

- Surfaces: `Background/Primary` for the page, `Background/Secondary` and `Background/Tertiary` for raised or grouped areas. Use `Components/Fill/Primary`, `Secondary` and `Tertiary` for subtle component fills, not new grays.
- One accent action per view. Everything else is neutral.
- State colors (`Core/Status/Positive`, `Warning`, `Negative`, `Info`) only for state, never as decoration. Tinted backgrounds use `Core/Status/Translucent/*`, and text and icons on them use the matching `Core/OnTranslucent/*`.
- Pick accent and negative text colors by what is behind them:
  - Directly on a page or card background: `Core/Glyph/Accent`, `Core/Glyph/Negative` (e.g. `TextButton`, the current page in `TopNav`).
  - On a `Core/Status/Translucent/*` tint: `Core/OnTranslucent/*` (e.g. `Badge`, `Chip`). These are one step darker in light mode because the tint lowers contrast, so they look too dark on white.
- The checked star in `IconToggle` uses `Core/Status/Warning`, which is faint on white. That is allowed because the filled shape also shows the state.
- Text needs a contrast of at least **4.5:1** in both modes. Disabled text is exempt. This comes from WCAG 2.2 level AA (1.4.3). WCAG allows 3:1 for large text (24px, or about 18.7px bold), but we use 4.5:1 for all sizes.
- Icons and control outlines that carry meaning need at least **3:1** (WCAG 1.4.11).
  - Exception: white text on `Core/Status/Accent` (large and medium primary accent button, selected date, month, year or clock number) is 3.9:1, to keep the brand color. Keep that text at **14 or larger**. Smaller white text uses the darker `Components/Fill/Accent` (small primary accent button, selected accent chip).

---

## 9. Components and icons

- Use a kit component before making a local one. If you need a variant the kit doesn't have, add it to the kit.
- The kit holds only parts that any service can use as they are. A component with one service's logo, menu or wording belongs in that service's own file, on its `Local Components` page, built from kit parts. `NavigationBar`, `TopNav` and `Footer` carry the council logo, so they live in the Dimigo Council file (section `Navigation`), not in the kit. That page groups components by purpose, like the kit: `Navigation`, `Display` and `Feedback`.
- Set variants explicitly when inserting (`Disabled = false`, or `State = Default` on input components) and turn off unused `Leading Area`/`Trailing Area` slots.
- Show a chosen item with `Checked = true` (Checkbox, Radio, Switch, IconToggle) or `Selected = true` (Chip), never by changing its `Theme`.
  - Exception: the current page in `TopNav` is a TextButton with `Theme = Accent`.
- Kit components that are only used inside other components start with `_` (e.g. `_Interaction`, `_MenuItem`, `_CalendarDay`, `_ClockDial`, `_Header`). They are not published. Don't place them in screens; use the parent component. On the kit page, their boards stack below the parent's board, so the top row shows only published components, and their board header uses `_Header` with `Type = Internal` (smaller logo and grey title).
- Kit pages group components into sections by purpose. Put a new component in the section that fits:
  - `Action` (Button, TextButton, IconButton, ButtonGroup), `Input` (text, dropdown, date, time and slider inputs, plus the `Menu`, `Calendar` and `TimePicker` they open, and InputField), `Selection` (Checkbox, Radio, Switch, IconToggle, Chip, SegmentedControl, OptionPicker, ChoiceItem), `Display` (Badge, Avatar, Divider, list rows and headers, ProgressBar, Timeline, Stepper), `Feedback` (Toast, Banner, Modal), `Navigation` (Breadcrumb).
- `SegmentedControl`: pick one of 2 to 4 short, related choices, or one of 7 very short ones such as weekdays. Set `Selected = true` on exactly one segment. It is **328 × 48** by default, the same as an input inside `InputField`. A long label is cut with `…`, except when `Leading Area` is on, so use the icon only with 2 or 3 segments and short labels.
- `OptionPicker`: pick one of 2, 3, 4 or 6 choices that need more room or a short explanation (`Sub-Label`). Set `Selected = true` on exactly one option. For short, related choices use `SegmentedControl`; for long lists use `Dropdown`.
- `ChoiceItem`: one boxed choice, **328** wide, stacked in a list with a gap of 8. Use `Type = Radio` when only one can be picked and `Checkbox` when several can. Use it for survey and vote answers, or when choices are long; for 2 to 6 short choices side by side use `OptionPicker`.
- `ButtonGroup`: 1 or 2 buttons as one block (up to 3 for `Neutral`), **328** wide by default. `Type = Action` is the screen's main action (large accent buttons, primary first); `Neutral` is for actions of similar weight. Use `Vertical` when two labels don't fit side by side.
- Notifications: pick by how much the user has to react, from strongest to weakest.

  | Component | Use it when | Goes away |
  |---|---|---|
  | `Modal` | The user must read or answer before going on | When they answer |
  | `Banner` | The user should know about a state, warning or error, but can keep working | When it is solved or closed |
  | `Toast` | Short information that needs no reaction | By itself |
  | `Badge` | Something is new or has a count or state, shown on the item itself | When it is seen or the state changes |

- Unread marks (the dot or number on `IconButton`) use `Components/Fill/Negative` with `Core/OnColor/Primary` text. A row in the notification inbox is `NotificationItem` (in the Dimigo Council file), which shows the `circle_small_fill` icon in the same red while `Unread` is on. These are the only uses of red that don't mean an error. Show the number when the count is known, write `9+` from 10, `49+` from 50 and `99+` from 100, and hide the mark at 0.
- `Skeleton = true` on `ListItem`, `ValueItem`, `PageHeader` and `ProgressBar` shows grey placeholders while content loads. It exists only for the basic variants, so turn it on before setting `Trailing`, `Badge`, `Selected`, `Disabled` or `Progress`. Hide the same areas you hide in the loaded version so the height doesn't jump.
- `EmptyState` (in the Dimigo Council file): takes the place of a list or area that has nothing to show. It is **328** wide by default and fills the content width. Write one line in `Label`, and turn on `Action` only when there is something the user can do right away. Don't use it while content is loading.
- `Spinner` (in the Dimigo Council file): waiting when the shape of the coming content isn't known. `Size` is `Large` (**32**) for a page or large area, `Medium` (**24**) for a card, `Small` (**16**) next to text. It turns clockwise, once per second. When the shape is known, use `Skeleton = true` instead.
- `Toast`: short information that goes away by itself. It is for information only and has one look: a grey panel with the icon and timer bar in the brand color (`Accent`). Never use it for errors or warnings. `Device = PC` adds a close button and a timer bar. Its bottom corners are square so the timer bar runs edge to edge. The bar starts full and shrinks from right to left (the left end stays fixed); the toast closes when the bar is gone. Show errors the user must fix on the field. It floats, so it is narrower than other components: **280** on mobile, **300** on PC.
- `ListItem`: one row of a list, **360** wide with 16 side padding so its content lines up with 328-wide components. Pick what sits at each end with `Leading` (`Icon`, `Avatar`, `Checkbox`) and `Trailing` (`Icon`, `Switch`), and turn off the areas you don't need. Show an arrow only when the row opens something. `Badge = true` puts up to two badges right after the title; keep that title to one line. Put a date in `Trailing Text`, not in the content line, when people compare rows by date.
- `ProgressBar`: how much of a whole is filled, such as vote results or a budget. `Layout = Horizontal` (**560**) lines up several bars in a column; `Vertical` (**328**) fits mobile and cards. Write the exact number in `Value` and pick the nearest `Progress` step, but use 0 and 100 only for exactly 0% and 100%. To let people pick a value use `Slider`.
- `Timeline`: events in date order, **560** wide, 2 to 6 items. Use it when each item needs a description or a button. Mark finished items `Done`, exactly one `Current`, and the rest `Upcoming`; when everything is finished, all are `Done`.
- `Stepper`: where something is in a fixed set of 3 to 5 steps, **720** wide. Labels are a word or two; for longer text use `Timeline`. `State` works the same way as in `Timeline`.
- `ValueItem`: a name and its value in a card. Use `Layout = Vertical` when the value is longer than a few words.
- `NavigationBar`: the bar at the top of a mobile screen, **360 × 66**, edge to edge. It always shows the council logo. Use `Type = Index` on a top-level screen and `Page` (back button, then the logo) inside it. It has up to two actions on the right, `Primary Area` and `Secondary Area`. It has no title: put the page title in `Body` (§3).
- `TopNav`: the bar at the top of every PC screen, **1440 × 72**. Use `Type = Guest` before login and `Type = Member` after. Set the `Label` of each menu item and hide the ones you don't need with `Menu 3` to `Menu 6`. Exactly one item, the current page, uses `Theme = Accent`; the rest are `Grayscale`. If the page isn't in the menu, all are `Grayscale`.
- `Footer`: the bottom of every PC screen, **1440** wide with 1200 wide content. Hide links you don't need with `Link 2` and `Link 3`. The text in the component is an example, so fill in the real contact details on the screen.
- `Breadcrumb`: the path to the current page, 2 to 4 levels, above the page title on PC. Parent pages are links; the last one is the current page and is not a link. On mobile use the back button in `NavigationBar` instead.
- `Banner`: a message at the top of the page content that stays until it is solved or closed. Pick `Theme` by meaning (`Info`, `Positive`, `Negative`, `Warning`); the icon and colors follow. It fills the content width. `Device = Mobile` puts the action under the text, `Device = PC` on the right. If the problem must be solved, turn `Close Button` off and offer the fix in `Action`. Show one banner at a time, the most serious first.
- `Modal`: a window over the screen for something the user must read or answer first. `Type = Alert` (**400** wide) is for a short notice or confirmation, `Type = Content` (**560** wide) for input or longer content. For a result that needs no answer use `Toast`.
  - To fill `Type = Content`, make the content a component and choose it in the `Content` property. Don't leave the `_Slot` placeholder in a screen.
  - Put a dimmed backdrop behind it. The backdrop is not part of the component.
- `PageHeader`: the page title with an optional description. One per screen.
- `SectionHeader`: the title of one part of a screen, with at most one thing on the right (`Trailing = Text`, `Button` or `Icon`). Use `Medium` by default, and `Small` for the label above a list. There is no size as big as the page title.
- Panels that float over the content (`Menu`, `Calendar`, `TimePicker`, `Modal`) use the `Shadow/Floating` effect style. `Toast` has its own even shadow.
- Detaching an instance is not allowed. If you have to, the component is missing something. Fix the kit.
- Icons: **12** in small badges, **16** inline with small text (large badge, chip, small button), **20** in medium buttons and rows, **24** in large buttons, large list rows, inputs, standalone and nav. Icons take their label's color.
  - Avatars set their own icon size: **16** in small, **24** in medium, **32** in large.
  - Exceptions: the search icon in TextInput and the arrow at the end of a `ListItem` use `Core/Glyph/Secondary`, like the icons in other inputs. The clear (`close`) icon in TextInput and unselected neutral Chips uses `Core/Glyph/Tertiary`.
  - Change an icon from the component's `Icon`, `↳ Leading Icon` or `↳ Trailing Icon` property. The color and size stay as they are, so don't recolor or resize the icon by hand.
  - In the kit, every icon is a `Type=<name>` variant and its drawing layer is named `Vector`. Keep both when adding an icon, or the color is lost when it is swapped.
  - New icons come from Google Material Symbols, **Rounded**, weight **300**, 24px, so they match the ones already there.
  - Status icons: `info` (Info), `check_circle` (Positive), `report` (Negative), `warning` (Warning). Use the plain `check` only for a chosen item.
- Build labeled fields with `InputField`, not a title and an input placed by hand. Pick the input with `Type`, use `Required = true` for the `*`, and use `State = Error` with the reason in the `Sub-Label`.
  - `TextInput` for one line, `TextArea` for long answers, `Dropdown` for one of a fixed list, `DateTimeInput` for dates and times (`Type = Date`, `Time`, `DateTime`, or `DateRange` for a start and end date such as a survey period), `Slider` for a rough value in a range.
  - Show an open list or calendar with `State = Open` on `Dropdown` or `DateTimeInput`. The `Menu`, `Calendar` or `TimePicker` floats over the content below, so never push content down for it. Turn off the `MenuItem 1`–`5` properties you don't need, and turn on `Week 6` for months that span six weeks.
  - `Calendar`: `Type = Day` for one date, `Range` for a start and end, `Month` and `Year` for jumping from the title. Turn on `Headline` and `Actions` when it opens as a dialog instead of under an input.
    - Exception: `DateTimeInput` with `Type = DateTime` keeps `Actions` on under the input, because the user confirms after picking both a date and a time.
    - When a range runs into another month, its days outside the current month use `State = Outside` with the matching `Range`.
  - `TimePicker`: `Type = Dial` to pick on the clock, `Input` to type. Write times in 24 hours (`Format = 24h`) to match `14:00`.
  - For two inputs in a row, place two `InputField`s side by side so each has its own title and error.
- Disabled components are the normal component at `Components/Disabled/Opacity` (30%). Don't pick separate disabled colors.
- If a shared element changes, edit the **master**, never the instances one by one.

---

## 10. Style

- No decorative subtitles, icon tiles, gradients or loud accents ("AI template look").
- Empty states: one line of text + at most one action.
- Prefer whitespace and dividers over boxes in boxes. Maximum **two levels** of bordered containers.

---

## Review checklist

Before calling a screen done:

- [ ] Every value bound to a token. No raw numbers in the inspector.
- [ ] All frame strokes **Inside**, 1px, `Core/Line` or `Core/Outline`.
- [ ] No double borders. Last row has no divider.
- [ ] Screen is in the right Section, row-aligned, 120 from its neighbors.
- [ ] Gaps follow the relationship table. Related items are nested.
- [ ] Inner radius ≤ outer radius − padding.
- [ ] Only kit text styles. One `Title` per screen.
- [ ] No detached instances. No placeholder slots left on.
- [ ] Checked in the desktop app, not just the server screenshot.
