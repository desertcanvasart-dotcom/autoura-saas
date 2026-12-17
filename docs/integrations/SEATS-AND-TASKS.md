# Seats and tasks: plan

**Status:** stage A built 2026-12-03 (migration 489, Settings › Seats, generator by seat). Stage B built 2026-12-03 (migration 490, agent task API, `tasks:read` / `tasks:write`, task events). Stage C built 2026-12-03 (My tasks, seat and agent badge on tasks, deliverables, My Company sidebar group, seat in the generate dialog, bell for a new seat holder; no migration). Step 5 of the My Company spec. Owner decisions 2026-12-03:

1. **Extend what exists.** Departments and Tasks stay; seats are added to them. No second tasks system.
2. **A module inside Autoura.** One login, shown as "My Company", switched on per company.
3. **Travel2Egypt pilot first,** like AI agents.
4. **Agents get task permissions now** (`tasks:read`, `tasks:write`), so step 6's runtime plugs straight in.

## In one line

A **seat** is a named job inside a department ("Reservations desk", "Operations lead"). One person or one AI agent holds it. Work that belongs to the seat lands on whoever holds it, and each person's Tasks page is their **task inbox**.

## What already exists (checked 2026-12-03)

| Piece | Today |
|---|---|
| `departments` | Per company (migration 327), 4 each: Reservation, Aviation, Accounting, Operation, with `service_types`. |
| `tasks` | Title, due date, priority, status `todo` / `in_progress` / `done` / `cancelled`, `assigned_to` → `team_members`, `department_id`, `linked_type` / `linked_id`, checklist, `created_by`. Staff see their own and unassigned ones (457). |
| Task generator | `POST /api/itineraries/[id]/generate-tasks` creates one task per department and service; the person who clicks picks an assignee per department each time. Travel2Egypt has 12 tasks, all generated. |
| Reminders | `cron/task-reminders` emails due and overdue tasks. |
| `agents` | AI agent seats (479); they can propose actions (487), not do tasks. |

Missing: nobody **owns** a kind of work, so every generation asks again who does it; an agent can't be given a task; there's no "what's mine" view across tasks and approvals.

## The model

**`seats`** (new)

| Column | Meaning |
|---|---|
| `id`, `tenant_id`, `department_id` | A seat sits in one department. |
| `name`, `description` | "Reservations desk": what the job is. |
| `holder_member_id` | The person holding it (`team_members`), or |
| `holder_agent_id` | the AI agent holding it (`agents`). At most one of the two; neither = vacant. |
| `takes_trip_checks` | This seat gets one task per trip with something to chase (migration 537, docs/plans/TRIP-CHECKER.md). At most one per company. |
| `takes_enquiries` | This seat gets a task for each request to answer or follow up (migration 538, docs/plans/ENQUIRY-AGENT.md). At most one per company. |
| `takes_generated` | This seat receives the department's generated tasks. At most one per department. |
| `sort_order`, `created_at`, `updated_at` | |

A person or an agent may hold several seats. Removing an agent leaves its seats vacant.

**`tasks`** (extended)

| Column | Meaning |
|---|---|
| `seat_id` | The seat the task belongs to (optional; tasks without one work as today). |
| `assigned_agent_id` | An agent assignee. A task has a person **or** an agent, never both. |
| `deliverables` jsonb | What finishing it produced: up to 10 links `{type, id}`, where type is one of `quote`, `itinerary`, `booking`, `intent`, `draft`, `document`. Checked in code and by a constraint on size. |
| `completed_by_agent_id` | Who closed it, when an agent did (people already show in `updated_at` / activity). |

**`action_intents.task_id`**: a proposal can say which task it is for, so the approver sees "for task: Book hotels for TE-1042" and step 7 can count outcomes per seat.

## How work flows

1. **Generating tasks:** for each department, the assignee is (in order) the one picked in the dialog → the holder of the department's `takes_generated` seat → nobody. The task records its `seat_id`. A seat held by an agent gives the task to the agent.
2. **Changing a seat's holder:** the screen asks "Move its N open tasks to the new holder too?" (default yes). Done tasks keep who did them.
3. **People:** Tasks opens on **My tasks** (tasks assigned to me + tasks of seats I hold that nobody has), with the existing filters. A new task assigned to a person rings their bell once.
4. **Agents** (API, `tasks:read` / `tasks:write`):
   - `GET /api/v1/tasks`: its own tasks (assigned to it, or to seats it holds). Never other people's.
   - `GET /api/v1/tasks/{id}`
   - `PATCH /api/v1/tasks/{id}`: status `todo` → `in_progress` → `done`, a note, checklist ticks, deliverables. It may not reassign, change the due date or delete.
   - A proposal (`POST /api/v1/intents`) may carry `task_id`.
5. **Events:** `task.assigned` (to a person, agent or seat) and `task.completed`, ids only as every event. That is how an agent hears it has work.

Staff (role `member`) also see tasks of seats they hold; owners, admins and managers see everything, as today. Viewers have no Tasks page.

## Screens

- **Settings › Seats** (new, owner / admin; moves into the My Company sidebar group in stage C): each department with its seats, each seat with its holder (person, agent, or *Vacant*), its open task count, and "gets generated tasks". Add, rename, change holder (with "move the open tasks too?"), remove.
- **Tasks:** *My tasks* first; seat shown on each task; an agent-held task shows the agent's badge and its deliverables as links.
- **Generate tasks dialog:** each department's assignee pre-filled from its seat (the dry run already returns each task's `seat`; the dialog shows it in stage C). Without a pick, the seat's holder gets the task.
- Menu: Approvals, Departments, Seats and AI agents are in **Settings › Team & My Company** only. The main sidebar's My Company group was removed on 2026-12-08 (it is set up once; the main menu stays short); the Settings link shows how many proposals are waiting. Seats still work only where the company has My Company switched on (`tenants.my_company_enabled`).

## Stages (each its own PR; each migration applied only on your OK)

| Stage | What | Migration | Size |
|---|---|---|---|
| **A** ✅ | `seats`, task columns, `my_company_enabled`, row security for people (staff reach their seats' tasks; browser reads seats, never writes), removing an agent vacates its seats, `/api/settings/seats`, Settings › Seats, generator assigns by seat, holder change moves open tasks | 489 | built 2026-12-03 |
| **B** ✅ | Agent row security on tasks, agent task API and its two permissions, `action_intents.task_id`, `task.assigned` / `task.completed` events, docs (`AGENT-API.md`, the public AI agents page) | 490 | built 2026-12-03 |
| **C** ✅ | Task inbox: My tasks, seat on tasks, agent badge and deliverables, bell on assignment, sidebar My Company group, site and docs | none | built 2026-12-03 |

Done when, at Travel2Egypt: the Reservation department has a seat held by a test agent; generating tasks for an itinerary gives that agent its task; the agent reads it through the API, proposes the quote send *for that task*, a person approves in Approvals, the agent marks the task done with the quote as its deliverable, and both events appear in the event log.

## Not in this step

- Running agents (step 6), recommendations and shadow mode (step 7), the org chart and dashboard (step 8).
- A backup approver per seat (open decision in the spec; the queue simply waits for now).
- Billing for seats; agent seats stay at 2 free per company (D7).
