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
