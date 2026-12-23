# First 100 users — proposed event plan

Purpose: identify failure and confusion in the family PWA experience. This is an implementation brief, not installed instrumentation or a selected vendor. Monetization is outside scope.

## Questions the events must answer

1. Can someone following an invite join the intended table?
2. Do tables get enough human players and start?
3. Do started matches finish, and why do they end early?
4. Are timers and reconnects causing involuntary moves?
5. Do people return and play again?

## Minimal event contract

| Event | Authoritative source | Useful properties |
|---|---|---|
| `app_opened` | Client | anonymous installation ID, browser session ID, release, platform, viewport bucket, standalone/browser, invite/direct entry |
| `room_create_requested` / `room_create_failed` | Client | attempt ID, duration, bounded error category |
| `room_created` | Server | attempt ID, opaque room-instance ID |
| `room_join_requested` / `room_join_failed` | Client | attempt ID, invite/manual entry, duration, not_found/full/network/session_rejected category |
| `room_joined` | Server, after seat acceptance | attempt ID, room-instance ID, human/bot counts, first_join/resume |
| `match_started` | Server | new match ID, room-instance ID, mode, pace, human count, bot count, cards/games configuration, lobby duration |
| `help_opened` | Client | home/lobby/game origin, help section, match ID when relevant |
| `action_rejected` | Server; client separately for unsent actions | match ID, action kind, phase, bounded reason, action-attempt ID |
| `turn_auto_played` | Server | match ID, phase, connected/disconnected, human/bot flag, pace |
| `connection_lost` / `connection_restored` | Client | match/room IDs, disconnect episode ID, duration, phase, retry count, visibility |
| `match_completed` | Server | match ID, duration, human/bot counts, completed games, automatic human moves, tied-winner count |
| `match_ended_early` | Server | match ID, host_end/all_left/expiry category, phase, progress |
| `play_again_clicked` | Client | previous match ID; pair with next server `match_started` |

Do not use the WebSocket open event as proof of joining: the server accepts the socket before validating the room and resume token. Do not count existing room replay events as analytics: they are in memory, capped, reset and sent to clients for a different purpose.

Use a match ID distinct from the four-letter invite code. The same room can host several matches and codes can be reused. Avoid duplicate server lifecycle events per connected player. Distinguish intentional leave, backgrounding, resume and initial joins. Exclude tests and bots from human adoption metrics, while retaining human/bot counts for comparison.

Envelope: `schema_version`, unique `event_id`, UTC timestamp, source, release, environment, anonymous installation/session IDs where applicable, opaque room-instance/match IDs, and allowlisted event properties. Production assignment of these IDs needs a design pass; do not repurpose host/resume secrets as analytics IDs.

## Reliability and data boundaries

- Gameplay never waits for analytics. Failures surface in operational monitoring, with bounded best-effort buffering and retries; no unbounded offline queue.
- Preserve event IDs across retries and deduplicate at ingestion. A refresh must not duplicate a match start/completion.
- Log safe error categories, not raw exception/request payloads.
- Exclude player names, chat content, card hands, host/resume tokens and full URLs. Current game-route queries contain session credentials; disable automatic URL capture unless they are reliably scrubbed.
- Track pseudonymous installations, not claimed unique people. Shared devices and cleared storage make those different quantities.
- Missing completion is not automatically abandonment: crashes and lost telemetry also cause missing events. Show incomplete/unknown separately; use server lifecycle evidence for explicit early endings.

## Initial dashboard

- Join success rate: accepted initial joins / join attempts, grouped by entry method, release and device bucket.
- Time to start: room creation to first match start, with human/bot counts.
- Completion: completed matches / started matches; show early-ended and unresolved separately.
- Timer friction: automatic human moves / all human turns, grouped by pace and phase. Keep the denominator as a server aggregate rather than logging every card.
- Reconnect recovery: restored episodes / lost episodes, with median and slow-tail duration.
- Return play: anonymous installations active again on a later day and explicit replay-to-next-start conversion. Report returning groups only once group identity is actually defined.

## Database decision

One hundred users alone does not establish a need for game-state persistence. Durable analytics requires a durable destination, which could be an analytics service or a database-backed collector. Recovering active games after a backend restart is a separate persistence requirement. Choose storage after deciding which of these promises the beta needs; avoid adding a broad account/profile system just to count events.

## Verification before enabling production collection

Run one traced create → invite → join → start → help → disconnect/resume → complete → replay sequence. Verify recorded events from a separate query/session, match IDs and deduplication, and confirm sensitive fields are absent. Disable the event destination and prove the same game remains playable. Compare client attempts against authoritative server outcomes before trusting the dashboard.
