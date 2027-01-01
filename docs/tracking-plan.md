# Tracking plan

Events are recorded only after the visitor accepts tracking. The types are defined in [`src/tracking/events.ts`](../src/tracking/events.ts), so an event that doesn't match this plan doesn't compile.

## Events

| Event | Trigger | Question it helps answer |
| --- | --- | --- |
| `quiz_started` | The visitor presses **Start quiz** or **Try again** | How many attempts are there, and how often do people retry? |
| `question_viewed` | A question appears on screen | Where in the quiz do people stop? |
| `hint_used` | The visitor presses **Show hint**. At most once per question | Which questions do people need help with? |
| `question_answered` | The visitor presses **Check answer** | Which questions are too hard, slow or misleading, and which wrong option is most tempting? |
| `quiz_completed` | The results screen appears | How many attempts are finished, and with what score? |
| `quiz_shared` | The result has been shared or copied. Cancelled and failed attempts aren't recorded | Do people share, and does that depend on their score? |

## Properties

| Event | Property | Type | Description |
| --- | --- | --- | --- |
| `quiz_started` | `question_count` | integer | Questions in the attempt |
| | `is_retry` | boolean | True when started from the results screen |
| `question_viewed` | `question_id` | string | Stable id from [`questions.ts`](../src/quiz/questions.ts) |
| | `position` | integer | Place in this attempt, from 1. The order is shuffled every time |
| | `topic` | string | `joins`, `group_by_having`, `null_handling`, `ctes` or `window_functions` |
| | `difficulty` | string | `easy`, `medium` or `hard` |
| `hint_used` | `question_id` | string | As above |
| | `position` | integer | As above |
| `question_answered` | `question_id` | string | As above |
| | `position` | integer | As above |
| | `topic` | string | As above |
| | `difficulty` | string | As above |
| | `selected_option_id` | string | `a`, `b`, `c` or `d` |
| | `is_correct` | boolean | Whether the chosen option is correct |
| | `time_to_answer_ms` | integer | Time from the question appearing to the answer |
| | `used_hint` | boolean | Whether the hint was shown before answering |
| `quiz_completed` | `score` | integer | Correct answers |
| | `question_count` | integer | Questions in the attempt |
| | `duration_ms` | integer | Time from starting to the results screen |
| `quiz_shared` | `method` | string | `web_share` (the device's share menu) or `clipboard` |
| | `score` | integer | The score that was shared |

## Example properties

| Event | Example |
| --- | --- |
| `quiz_started` | `{"question_count": 15, "is_retry": false}` |
| `question_viewed` | `{"question_id": "joins_fan_out_sum", "position": 3, "topic": "joins", "difficulty": "hard"}` |
| `hint_used` | `{"question_id": "joins_fan_out_sum", "position": 3}` |
| `question_answered` | `{"question_id": "joins_fan_out_sum", "position": 3, "topic": "joins", "difficulty": "hard", "selected_option_id": "c", "is_correct": true, "time_to_answer_ms": 21450, "used_hint": true}` |
| `quiz_completed` | `{"score": 11, "question_count": 15, "duration_ms": 412300}` |
| `quiz_shared` | `{"method": "clipboard", "score": 11}` |

## Fields on every event

| Field | Type | Description |
| --- | --- | --- |
| `event_id` | UUID | Created in the browser. Primary key |
| `event_name` | string | One of the six names above |
| `schema_version` | integer | Currently 1 |
| `occurred_at` | UTC timestamp | From the visitor's clock, which can be wrong |
| `received_at` | UTC timestamp | Set by the database. Not in JSONL downloads |
| `visitor_id` | UUID | Random, one per browser. Created at the first quiz start after accepting, and deleted when consent is withdrawn or expires after 12 months |
| `session_id` | UUID | Changes after 30 minutes without an event |
| `attempt_id` | UUID or null | New at each quiz start. All six current events belong to an attempt, so it is never null today |
| `app_version` | string | Version and commit, such as `0.1.0+1a2b3c4`. Local builds have only the version |
| `device_type` | string | `mobile`, `tablet` or `desktop`, from the touch screen and its size |
| `referrer_domain` | string or null | Domain of the page that linked here. Null for direct visits and links within the site |
| `utm_source` | string or null | From the page address, in lowercase. Null unless it is up to 50 letters, numbers, dots, hyphens or underscores. `share` means the visitor opened a link shared from the results screen |
| `is_test` | boolean | True in development or with `?test=1` |
| `properties` | JSON object | Specific to the event, up to 2 KB |

## Using the data

- **Filter out tests** with `WHERE NOT is_test`.
- **Sort by `occurred_at`** within an attempt. When two events fall in the same millisecond, the second is moved on by 1 ms so the order is always clear.
- **Abandoned attempts aren't an event.** Look for a `quiz_started` with no `quiz_completed` for the same `attempt_id`, after allowing time for late events.
- **Some attempts only look abandoned.** Reloading the page ends an attempt, and withdrawing consent stops recording partway through.
- **Times include time away**, such as switching tabs or reading the privacy page. Use medians or cap long values.
- **One attempt can span two sessions** if the visitor pauses for 30 minutes. Group by `attempt_id` for quiz analysis.
- **Accepting partway through a quiz** starts recording at the next attempt, so every attempt begins with `quiz_started`.
- **A visitor is a browser, not a person.** Someone using two devices, or who withdraws and accepts again, counts as two visitors. So does someone who accepts again when asked after 12 months, or after the notice changes.
- **Events can arrive late or not at all.** Unsent events wait in the browser, which keeps at most 1,000 and drops the oldest first.

## Changing the plan

1. Update the types in `src/tracking/events.ts`, and raise `SCHEMA_VERSION` if an event's meaning or shape changes.
2. For a new event name, add a migration that updates the check on `event_name`, and apply it before deploying the app.
3. Update this page and the privacy page.
4. Never rename or reuse a question or option id. If a question changes enough to affect its difficulty, give it a new id.
