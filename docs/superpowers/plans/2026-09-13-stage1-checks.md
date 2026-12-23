# Stage 1 check record

Date: 2026-11-16. Branch `ux-overhaul`. Method: headless Chromium with mobile viewport and touch, against the local Expo web build and local backend. No real Android phone was used.

| Check | 320 | 360 | 390 | 430 |
|---|---|---|---|---|
| Join Room button fully visible (0px clipped, 46px tall) | pass | pass | pass | pass |
| Start button visible without scrolling, 3 and 7 seats (780 tall) | pass | pass | pass | not run |
| 17-card hand: 3 rows, cards at least 37x53 (hand and bidding preview) | pass (37x53) | not run | pass (49x70) | not run |
| Trump pill shows full suit name | pass (pills stack) | pass | not run | not run |
| Seven-seat names readable | not run | pass | not run | not run |

## Open findings

- Seven seats on a 360x740 screen: opponent seats cover the played cards. The table area is about 190px tall there. It fits at 844 tall. Needs a layout decision (for example a shorter tension strip on short screens).
- At 320 wide the Trump and Game pills stack in two rows, which costs about 58px of table height.
- Not checked: the prediction draft with a second player disconnecting, tied game-over screen, seat tap popover, real Android phone, keyboard-open Join button.
- Console shows "Unexpected text node: . A text node cannot be a child of a <View>" on the table screen. Source not yet traced.

## Stage 2

Date: 2026-11-16. Same method (headless Chromium, 360x740).

| Check | Result |
|---|---|
| Legacy `judgement_sound_pack = chaotic` migrates into `judgement_settings_v1` and the old key is removed | pass |
| Sound off and deck style chosen on home persist after reload | pass |
| Chosen deck style shows in the bidding preview, the hand and the trick pile | pass (pips) |
| Table and lobby "⋯" menu opens with Sound, Haptics, How to play, Leave table | pass |
| Sound off on home gives a silent table; sound on from the table menu gives audio | not checked (headless browser has no audio) |
| Haptics off gives no vibration | not checked (needs a phone) |

## Stage 3

Date: 2026-11-16. Same method (headless Chromium, 390x844 unless stated).

| Check | Result |
|---|---|
| Four deck previews in Settings; Engraved selectable | pass |
| Engraved faces in a 17-card bidding preview (ringed centre glyph, framed face cards) | pass |
| Tapped card flies to the trick slot; one visible copy in every captured frame | pass |
| Hand cards no longer re-deal after each play | pass |
| Collected trick shrinks toward the winning opponent's seat | pass (one seat observed; all seat vectors covered by unit test) |
| Console free of "Unexpected text node" on the connecting screen | pass |
| Each deck style on the table at 320/360/430 | not run |
| Local player wins a trick (pile moves down) | not observed |
| Rejected play makes the hidden card reappear | not exercised |
| Reduce motion skips both animations | not exercised |
| Real Android phone, sound, haptics, stacked modals | not run |

Final gate: `tsc --noEmit` exit 0, `expo lint` clean, `npm test` 80/80.
