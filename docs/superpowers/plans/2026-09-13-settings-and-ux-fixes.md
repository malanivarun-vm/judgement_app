# Settings, Deck Styles and Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. If those skills are unavailable, execute inline one task at a time and keep every task's test and commit gate. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the six 9 September playtest findings, add a per-device Settings sheet with a table/lobby quick menu, then wire deck face styles through every card surface and add the play and collect animations.

**Architecture:** All pure logic moves into `frontend/utils/*.ts` files that import nothing from `react-native`, so the existing `node --test` suite covers them. React components in `frontend/components/` and screens in `frontend/app/` consume those helpers. Settings live in one AsyncStorage JSON document behind a React context mounted in `app/_layout.tsx`.

**Tech Stack:** Expo 54, React Native 0.81, react-native-web, expo-router, old `Animated` API only (Reanimated is installed but must stay unused), AsyncStorage 2.2, expo-haptics, expo-audio. Tests: `node --import tsx --test` with `node:test` and `node:assert/strict`. There is no Jest; the spec's "Jest" means this suite.

**Spec:** `docs/superpowers/specs/2026-09-13-settings-and-ux-fixes-design.md` (commit 5679759). Source review: `docs/2026-09-09-ux-review.md`, screenshots in `docs/ux-review-2026-09-09/`.

## Global Constraints

- Stage order is fixed: Stage 1 (Tasks 1–8) → Stage 2 (Tasks 9–12) → Stage 3 (Tasks 13–16). Do not start a task from a later stage before every task in the earlier stage is committed.
- Old `Animated` API only. No Reanimated imports.
- Pure helpers must not import `react-native` (see `utils/colorTokens.ts` comment). `utils/theme.ts` imports `Platform`, so tests cannot import it. Move constants into pure files and re-export from `theme.ts`.
- All test files go in `frontend/utils/__tests__/<name>.test.ts`. Run the whole suite with `cd frontend && npm test`. It must stay green after every task.
- Lint gates require exit code 0 and no new warnings. The baseline has one source warning in `utils/theme.ts` plus one generated `.expo/types/router.d.ts` warning; Task 5 removes the source warning. Never edit generated `.expo` files to silence a warning.
- Manual layout checks run on the width matrix **320, 360, 390, 430** on web (`cd frontend && npx expo start --web`, Chrome device toolbar) plus one real Android phone where the task says so.
- Deck style means card faces only. Card backs are unchanged.
- No em-dashes in any new user-facing copy.
- Copy change in Stage 1 is limited to the single reconnect banner string.
- Reduce-motion: every new animation checks the existing `reduceMotion` state and skips.
- Do not call the Mobbin MCP.
- Storage key `judgement_settings_v1`. Legacy key `judgement_sound_pack` is read once, copied, then deleted.
- Commit after every task with a conventional message (`fix:`, `feat:`, `refactor:`, `test:`).

## File Map

| File | Responsibility | Stage |
|---|---|---|
| `frontend/utils/bidSelection.ts` (new) | Pure: first legal bid, reconcile a draft bid against new restrictions | 1 |
| `frontend/utils/standings.ts` (new) | Pure: competition ranking, tie detection, winner line | 1 |
| `frontend/utils/suits.ts` (new) | Pure: `SUIT_SYMBOLS`, `trumpLabel()` (moved out of `theme.ts`) | 1 |
| `frontend/utils/cardSizes.ts` (new) | Pure: `CARD_SIZES` (moved out of `theme.ts`) | 1 |
| `frontend/utils/handLayout.ts` (new) | Pure: `handLayout()` replaces `handCardScale`, returns scale + rows | 1 |
| `frontend/utils/tableLayout.ts` | `seatSize` gains avatar size and taller seat | 1 |
| `frontend/components/BiddingModal.tsx` | `turnKey` prop; draft survives packets; shared hand layout; persisted haptic gate | 1, 2 |
| `frontend/components/OpponentSeat.tsx` | Name on its own line, compact avatar, tap popover | 1 |
| `frontend/components/HandDisplay.tsx` | Uses `handLayout`, up to 3 rows | 1, 3 |
| `frontend/components/ScoreBoard.tsx` | Leader line uses `rankPlayers` | 1 |
| `frontend/app/index.tsx` | Join button fix; gear icon | 1, 2 |
| `frontend/app/game.tsx` | Lobby footer, tie display, trump chip, copy, settings wiring, ⋯ menu, motion | 1, 2, 3 |
| `frontend/utils/soundPacks.ts` (new) | Pure: `SoundPack` type and `SOUND_PACKS` metadata | 2 |
| `frontend/utils/deckStyles.ts` (new) | Pure: `DeckStyle`, `DECK_STYLES`, `isDeckStyle` | 2, 3 |
| `frontend/utils/settingsStorage.ts` (new) | Pure: defaults, parse, load with migration, save | 2 |
| `frontend/utils/settings.tsx` (new) | React context: `SettingsProvider`, `useSettings` | 2 |
| `frontend/utils/useCardSound.ts` | `muted` argument | 2 |
| `frontend/components/SettingsSheet.tsx` (new) | Home full settings bottom sheet | 2 |
| `frontend/components/TableMenuSheet.tsx` (new) | ⋯ quick-toggle sheet for table and lobby | 2 |
| `frontend/app/_layout.tsx` | Mounts `SettingsProvider` | 2 |
| `frontend/components/PlayingCard.tsx` | Global deck-style fallback; `engraved` style | 2, 3 |
| `frontend/utils/theme.ts` | `DeckStyle` export, `CardStyle` alias | 3 |
| `frontend/utils/collectTarget.ts` (new) | Pure: collect vector toward winner seat | 3 |
| `frontend/utils/playedCards.ts` (new) | Pure: hidden-card bookkeeping and measured play-flight vector | 3 |

---

# Stage 1 — Review fixes

### Task 1: Prediction draft survives unrelated room packets (spec 1.1, review P1)

**Files:**
- Create: `frontend/utils/bidSelection.ts`
- Test: `frontend/utils/__tests__/bidSelection.test.ts`
- Modify: `frontend/components/BiddingModal.tsx:14-27` (props), `:36-70` (state and init effect)
- Modify: `frontend/app/game.tsx:1754-1769` (pass `turnKey`)

**Interfaces:**
- Produces: `firstLegalBid(cardsThisRound: number, restricted: readonly number[]): number` and `reconcileBid(current: number, cardsThisRound: number, restricted: readonly number[]): number`.
- Produces: `BiddingModal` prop `turnKey: string`.

- [ ] **Step 1: Write the failing tests**

```ts
// frontend/utils/__tests__/bidSelection.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstLegalBid, reconcileBid } from '../bidSelection';

test('firstLegalBid returns 0 when nothing is restricted', () => {
  assert.equal(firstLegalBid(5, []), 0);
});

test('firstLegalBid skips restricted values from the bottom', () => {
  assert.equal(firstLegalBid(5, [0]), 1);
  assert.equal(firstLegalBid(5, [0, 1]), 2);
});

test('firstLegalBid falls back to 0 when every value is restricted', () => {
  assert.equal(firstLegalBid(1, [0, 1]), 0);
});

test('reconcileBid keeps a legal draft when restrictions are replaced with an equal array', () => {
  assert.equal(reconcileBid(1, 5, [3]), 1);
  assert.equal(reconcileBid(1, 5, [3]), 1);
});

test('reconcileBid moves the draft to the first legal value when it becomes illegal', () => {
  assert.equal(reconcileBid(1, 5, [1]), 0);
  assert.equal(reconcileBid(0, 5, [0, 1]), 2);
});

test('reconcileBid clamps a draft above the card count', () => {
  assert.equal(reconcileBid(7, 5, []), 0);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd frontend && npm test`
Expected: FAIL, "Cannot find module '../bidSelection'".

- [ ] **Step 3: Write the helper**

```ts
// frontend/utils/bidSelection.ts
// Pure helpers for the prediction picker. No React Native imports so the
// node:test suite can load this file.

export function firstLegalBid(cardsThisRound: number, restricted: readonly number[]): number {
  const blocked = new Set(restricted);
  for (let b = 0; b <= cardsThisRound; b++) {
    if (!blocked.has(b)) return b;
  }
  return 0;
}

/** Keep `current` if it is still legal, otherwise move to the first legal value. */
export function reconcileBid(
  current: number,
  cardsThisRound: number,
  restricted: readonly number[],
): number {
  const inRange = current >= 0 && current <= cardsThisRound;
  if (inRange && !restricted.includes(current)) return current;
  return firstLegalBid(cardsThisRound, restricted);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd frontend && npm test`
Expected: all tests pass, including 6 new `bidSelection` tests.

- [ ] **Step 5: Rewire `BiddingModal`**

In `frontend/components/BiddingModal.tsx`:

Add the import and prop:

```ts
import { firstLegalBid, reconcileBid } from '../utils/bidSelection';
// in BiddingModalProps, after restrictedBids:
  /** Changes once per prediction turn (round + bidder index). Re-initialises the draft. */
  turnKey: string;
```

Add `turnKey` to the destructured props. Replace the single init effect whose dependency array is `[visible, bidOptions, entrance, reduceMotion, restrictedSet]` with these two effects:

```ts
  // Init once per prediction turn. `restrictedBids` is deliberately NOT a
  // dependency: room snapshots replace that array on every packet.
  useEffect(() => {
    if (!visible) return;
    setSelectedBid(firstLegalBid(cardsThisRound, restrictedBids));
    if (reduceMotion) {
      entrance.setValue(1);
      return;
    }
    entrance.setValue(0);
    Animated.spring(entrance, {
      toValue: 1,
      speed: 15,
      bounciness: 7,
      useNativeDriver: true,
    }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, turnKey, cardsThisRound, entrance, reduceMotion]);

  // Only move the draft when it has become illegal.
  useEffect(() => {
    setSelectedBid((current) => reconcileBid(current, cardsThisRound, restrictedBids));
  }, [restrictedSet, cardsThisRound, restrictedBids]);
```

Keep `restrictedSet` and `isRestricted` as they are; they still drive the dot styling.

- [ ] **Step 6: Pass `turnKey` from `game.tsx`**

In `frontend/app/game.tsx` inside the `<BiddingModal` JSX (around line 1754), add:

```tsx
            turnKey={`${gameState.current_round}-${gameState.current_player_index}`}
```

- [ ] **Step 7: Type-check**

Run: `cd frontend && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 8: Manual check (P1 reproduction)**

Start backend and `npx expo start --web`. Open three browser contexts, create a room, join with the other two, start Classic on Chill pace. On the active prediction screen press + once (Lock in 1). Close one of the other contexts.
Expected: the button still says "Lock in 1 →". Confirm; the server accepts 1. Next round the picker re-initialises to the first legal value.

- [ ] **Step 9: Commit**

```bash
git add frontend/utils/bidSelection.ts frontend/utils/__tests__/bidSelection.test.ts frontend/components/BiddingModal.tsx frontend/app/game.tsx
git commit -m "fix: keep unsubmitted prediction across unrelated room packets"
```

---

### Task 2: Tied scores show shared placement (spec 1.2, review P2)

**Files:**
- Create: `frontend/utils/standings.ts`
- Test: `frontend/utils/__tests__/standings.test.ts`
- Modify: `frontend/app/game.tsx:1254-1277` (game over)
- Modify: `frontend/components/ScoreBoard.tsx:30-32, 50, 73`

**Interfaces:**
- Produces: `rankPlayers<T extends { total_score: number }>(players: T[]): { player: T; rank: number; tied: boolean }[]` sorted by score descending, competition ranking (1, 1, 3).
- Produces: `winnerLine(players: { name: string; total_score: number }[]): string`.

- [ ] **Step 1: Write the failing tests**

```ts
// frontend/utils/__tests__/standings.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankPlayers, winnerLine } from '../standings';

const p = (name: string, total_score: number) => ({ name, total_score });

test('unique winner gets rank 1 alone', () => {
  const r = rankPlayers([p('A', 10), p('B', 30), p('C', 20)]);
  assert.deepEqual(r.map((x) => [x.player.name, x.rank, x.tied]), [
    ['B', 1, false], ['C', 2, false], ['A', 3, false],
  ]);
});

test('two-way tie for first shares rank 1 and the next rank is 3', () => {
  const r = rankPlayers([p('A', 25), p('B', 25), p('C', 5)]);
  assert.deepEqual(r.map((x) => [x.player.name, x.rank, x.tied]), [
    ['A', 1, true], ['B', 1, true], ['C', 3, false],
  ]);
});

test('tie below first keeps a single winner', () => {
  const r = rankPlayers([p('A', 40), p('B', 25), p('C', 25), p('D', 1)]);
  assert.deepEqual(r.map((x) => [x.player.name, x.rank, x.tied]), [
    ['A', 1, false], ['B', 2, true], ['C', 2, true], ['D', 4, false],
  ]);
});

test('sort is stable for equal scores', () => {
  const r = rankPlayers([p('Z', 5), p('Y', 5), p('X', 5)]);
  assert.deepEqual(r.map((x) => x.player.name), ['Z', 'Y', 'X']);
});

test('winnerLine names one champion', () => {
  assert.equal(winnerLine([p('Priya', 30), p('Nikhil', 20)]), 'Priya runs the table');
});

test('winnerLine lists shared winners', () => {
  assert.equal(winnerLine([p('Priya', 30), p('Nikhil', 30), p('Amma', 4)]), 'Priya and Nikhil share the table');
  assert.equal(
    winnerLine([p('A', 9), p('B', 9), p('C', 9)]),
    'A, B and C share the table',
  );
});

test('winnerLine handles an empty list', () => {
  assert.equal(winnerLine([]), '');
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd frontend && npm test`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the helper**

```ts
// frontend/utils/standings.ts
// Competition ranking (1, 1, 3). Pure: no React Native imports.

export interface Ranked<T> {
  player: T;
  rank: number;
  tied: boolean;
}

export function rankPlayers<T extends { total_score: number }>(players: T[]): Ranked<T>[] {
  const sorted = [...players].sort((a, b) => b.total_score - a.total_score);
  const out: Ranked<T>[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const score = sorted[i].total_score;
    const rank = i > 0 && sorted[i - 1].total_score === score ? out[i - 1].rank : i + 1;
    out.push({ player: sorted[i], rank, tied: false });
  }
  for (let i = 0; i < out.length; i++) {
    const sameRank = out.filter((x) => x.rank === out[i].rank).length;
    out[i].tied = sameRank > 1;
  }
  return out;
}

export function winnerLine(players: { name: string; total_score: number }[]): string {
  const ranked = rankPlayers(players);
  const winners = ranked.filter((x) => x.rank === 1).map((x) => x.player.name);
  if (winners.length === 0) return '';
  if (winners.length === 1) return `${winners[0]} runs the table`;
  const head = winners.slice(0, -1).join(', ');
  return `${head} and ${winners[winners.length - 1]} share the table`;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd frontend && npm test`
Expected: pass.

- [ ] **Step 5: Use it on the game-over screen**

In `frontend/app/game.tsx` add `import { rankPlayers, winnerLine } from '../utils/standings';`.

Replace the game-over block that starts `const sorted = [...players].sort(...)`:

```tsx
  if (phase === 'game_over') {
    const ranked = rankPlayers(players);
    const tiedTop = ranked.filter((r) => r.rank === 1).length > 1;
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.gameOverWrap}>
          <Text style={styles.gameOverTitle}>Game Over!</Text>
          {ranked[0] && (
            <Text style={styles.championLabel}>👑 {winnerLine(players)}</Text>
          )}
```

Replace the podium map:

```tsx
          <View style={styles.podium}>
            {ranked.map(({ player: p, rank, tied }) => (
              <View key={p.id} style={styles.standingItem}>
                <Text style={styles.standingRank}>{tied ? `=${rank}` : `#${rank}`}</Text>
                <View style={[styles.avatar, rank === 1 && styles.avatarWinner]}>
                  <Text style={styles.avatarText}>{p.name[0]?.toUpperCase()}</Text>
                </View>
                <Text style={styles.standingName}>{p.name}</Text>
                <Text style={[styles.standingScore, rank === 1 && { color: COLORS.gold }]}>
                  {p.total_score} pts
                </Text>
              </View>
            ))}
          </View>
```

`tiedTop` is used only if a `GoldRain`/confetti gate references `sorted[0]` further down; search `sorted` in that block and replace each with `ranked[0].player`. If nothing else uses it, delete `tiedTop`.

- [ ] **Step 6: Use it in `ScoreBoard`**

In `frontend/components/ScoreBoard.tsx` add `import { rankPlayers } from '../utils/standings';` and replace lines 31–32:

```ts
  const ranked = rankPlayers(players);
  const leaders = ranked.filter((r) => r.rank === 1).map((r) => r.player);
  const leaderIds = new Set(leaders.map((l) => l.id));
  const leaderValue = leaders.length === 0
    ? '—'
    : leaders.length === 1
      ? `${leaders[0].name} • ${leaders[0].total_score}`
      : `${leaders.map((l) => l.name).join(' & ')} • ${leaders[0].total_score}`;
```

Replace the Leader chip: `<SummaryChip label={leaders.length > 1 ? 'Shared lead' : 'Leader'} value={leaderValue} />`.
Replace `p.id === leader?.id && styles.rowFirst` with `leaderIds.has(p.id) && styles.rowFirst`.

- [ ] **Step 7: Type-check and run the suite**

Run: `cd frontend && npx tsc --noEmit && npm test`
Expected: both commands exit 0.

- [ ] **Step 8: Manual check**

One-card Fixed Sessions game with six bots (as in the review) at 390 wide. Expected: when several players finish on the same score the label reads "X and Y share the table" and their rows show `=1`. Compare against `docs/ux-review-2026-09-09/live-seven-game-over.png`.

- [ ] **Step 9: Commit**

```bash
git add frontend/utils/standings.ts frontend/utils/__tests__/standings.test.ts frontend/app/game.tsx frontend/components/ScoreBoard.tsx
git commit -m "fix: show shared placement when scores tie"
```

---

### Task 3: Join Room button no longer clips (spec 1.3, review P2)

**Files:**
- Modify: `frontend/app/index.tsx:460-505` (JSX), `:640-664` (styles)

**Interfaces:** none.

- [ ] **Step 1: Add narrow variants of the two action sections**

In the styles block after `actionJoin`, add:

```ts
  actionSectionNarrow: {
    flex: 0,
    width: '100%',
  },
```

- [ ] **Step 2: Apply them in the stacked layout**

Change the opening tag `<View style={styles.actionCreate}>` to `<View style={[styles.actionCreate, isNarrow && styles.actionSectionNarrow]}>`. Change `<View style={styles.actionJoin}>` to `<View style={[styles.actionJoin, isNarrow && styles.actionSectionNarrow]}>`.

Leave `formPanel.overflow: 'hidden'` in place; it clips the rounded corners and is no longer the problem once the sections size to content.

- [ ] **Step 3: Manual check (matrix)**

Web at 320, 360, 390 (all stacked, `isNarrow` is `width < 400`) and 430 (row layout). Scroll the Join Room button into view. Expected: full 46px button with its bottom padding visible; no cut edge. Compare against `docs/ux-review-2026-09-09/home-390.png`. On the Android phone, focus the code input so the keyboard opens, scroll, confirm the same. Row layout at 430 unchanged.

- [ ] **Step 4: Commit**

```bash
git add frontend/app/index.tsx
git commit -m "fix: size stacked home actions to content so Join Room is not clipped"
```

---

### Task 4: Start Game is a lobby footer (spec 1.4, review P2)

**Files:**
- Modify: `frontend/app/game.tsx:969-1250` (lobby JSX), styles near `:2109` and `:2740`

**Interfaces:**
- Consumes: `feed: FeedItem[]` (kind `'chat' | 'event' | 'timeout'`), `sendChat`, `isHost`, `players`, `sendAction`.

- [ ] **Step 1: Add lobby chat state**

Next to `const [chatOpen, setChatOpen] = useState(false);` add:

```ts
  const [lobbyChatOpen, setLobbyChatOpen] = useState(false);
```

- [ ] **Step 2: Delete the sound pack section from the lobby**

Remove the complete `variationSection` whose label is `YOUR SOUND PACK` (current lines ~1179–1203). Keep the `soundPack` state, the `SOUND_PACKS` constant and the AsyncStorage read effect; Task 10 migrates them. Delete `soundPackRow`, `soundPackChip`, `soundPackChipSelected`, `soundPackIcon`, `soundPackLabel` and `soundPackLabelSelected` after the JSX is removed; no later task uses those lobby-only styles.

- [ ] **Step 3: Collapse lobby chat behind a toggle**

Replace `<View style={styles.lobbyChatWrap}><ChatDrawer inline items={feed} onSend={sendChat} /></View>` in the **main lobby** (not the `waiting_for_lobby` screen) with:

```tsx
          <View style={styles.lobbyChatWrap}>
            <TouchableOpacity
              testID="lobby-chat-toggle"
              style={styles.lobbyChatToggle}
              onPress={() => setLobbyChatOpen((open) => !open)}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityState={{ expanded: lobbyChatOpen }}
            >
              <Text style={styles.lobbyChatToggleText}>
                Chat ({feed.filter((item) => item.kind === 'chat').length})
              </Text>
              <Text style={styles.lobbyChatToggleChevron}>{lobbyChatOpen ? '▴' : '▾'}</Text>
            </TouchableOpacity>
            {lobbyChatOpen && <ChatDrawer inline items={feed} onSend={sendChat} />}
          </View>
```

- [ ] **Step 4: Move Start Game and the waiting line into a footer**

Cut the block from `{isHost && players.length >= 3 && (` through `{!isHost && (<Text style={styles.waitText}>Waiting for host to start...</Text>)}` out of the ScrollView. Change the ScrollView to `<ScrollView style={styles.lobbyScroll} contentContainerStyle={styles.lobbyWrap}>`. After the closing `</ScrollView>`, replace the floating `lobbyReactionWrap` block with this footer. The reaction trigger is part of the footer's normal layout; do not leave an absolutely positioned copy behind.

```tsx
        <View style={styles.lobbyFooter}>
          <View style={styles.lobbyFooterTopRow}>
            <Text style={styles.lobbyFooterStatus}>
              {players.length >= 3
                ? `${players.length}/7 players ready`
                : `Need ${3 - players.length} more to start`}
            </Text>
            <ReactionTray
              onSend={(id) => void sendAction({ action: 'reaction', reaction_id: id }, 'light')}
            />
          </View>
          {isHost && players.length >= 3 && (
            <TouchableOpacity
              testID="start-game-btn"
              style={styles.goldButton}
              onPress={() => void sendAction({ action: 'start_game' }, 'medium')}
              activeOpacity={0.8}
            >
              <Text style={styles.goldButtonText}>Start Game</Text>
            </TouchableOpacity>
          )}
          {!isHost && (
            <Text style={styles.waitText}>Waiting for host to start...</Text>
          )}
        </View>
```

- [ ] **Step 5: Styles**

Change `lobbyWrap` to remove `justifyContent: 'center'` and set `paddingBottom: 24`. Add:

```ts
  lobbyScroll: { flex: 1 },
  lobbyFooter: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(212,175,55,0.22)',
    backgroundColor: COLORS.surfaceSolid,
    gap: 8,
  },
  lobbyFooterTopRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  lobbyFooterStatus: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  lobbyChatToggle: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderGlass,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  lobbyChatToggleText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  lobbyChatToggleChevron: { color: COLORS.textSecondary, fontSize: 14 },
```

If `COLORS.surfaceSolid` does not exist in `utils/colorTokens.ts`, use `'#0C2218'` (the sheet colour in `BiddingModal`). Delete the now-unused `lobbyReactionWrap` style.

- [ ] **Step 6: Manual check**

Web 390×844, host with two other seats (bots are fine). Expected: Start Game visible without scrolling; chat closed by default showing "Chat (0)"; opening chat expands inline; footer stays pinned while the body scrolls; the 44px reaction trigger sits beside the status and never overlaps Start Game. Repeat at 320 and 360 and 430. Guest view shows "Waiting for host to start..." in the footer. Compare against `docs/ux-review-2026-09-09/three-lobby.png`.

- [ ] **Step 7: Type-check, lint, suite**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`

- [ ] **Step 8: Commit**

```bash
git add frontend/app/game.tsx
git commit -m "fix: pin Start Game in a lobby footer and collapse chat"
```

---

### Task 5: Seven-seat names and trump stay readable (spec 1.5, review P2)

**Files:**
- Create: `frontend/utils/suits.ts`
- Test: `frontend/utils/__tests__/suits.test.ts`
- Test: `frontend/utils/__tests__/tableLayout.test.ts` (add cases)
- Modify: `frontend/utils/theme.ts:5-12` (re-export), `frontend/utils/tableLayout.ts:14-18`
- Modify: `frontend/components/OpponentSeat.tsx`
- Modify: `frontend/app/game.tsx:1364-1367, 1470-1478, 1511-1512, 1633-1641` and `statusPillPrimary` style

**Interfaces:**
- Produces: `SUIT_SYMBOLS` (moved), `trumpLabel(suit: string | null): string` → `"♥︎ Hearts"` or `"—"`.
- Produces: `seatSize(count, stageW): { width; height; avatar }` with `avatar` 18 when `count >= 6`, else 24; height 76.
- Produces: `OpponentSeat` props `compact?: boolean`, `bidHistory?: { round: number; bid: number; tricks_won: number }[]`.

- [ ] **Step 1: Write the failing tests**

```ts
// frontend/utils/__tests__/suits.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUIT_SYMBOLS, trumpLabel } from '../suits';

test('trumpLabel joins the symbol and a capitalised name', () => {
  assert.equal(trumpLabel('hearts'), `${SUIT_SYMBOLS.hearts} Hearts`);
  assert.equal(trumpLabel('spades'), `${SUIT_SYMBOLS.spades} Spades`);
});

test('trumpLabel returns a dash for no trump', () => {
  assert.equal(trumpLabel(null), '—');
  assert.equal(trumpLabel(''), '—');
});

test('trumpLabel never exceeds 12 UTF-16 units (symbol + selector + space + "Diamonds")', () => {
  for (const s of ['hearts', 'diamonds', 'spades', 'clubs']) {
    assert.ok(trumpLabel(s).length <= 12, trumpLabel(s));
  }
});
```

Append to `frontend/utils/__tests__/tableLayout.test.ts`:

```ts
test('seat avatar shrinks at six or more opponents', () => {
  assert.equal(seatSize(5, 360).avatar, 24);
  assert.equal(seatSize(6, 360).avatar, 18);
});

test('seat height leaves room for a name line', () => {
  assert.equal(seatSize(6, 360).height, 76);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd frontend && npm test`
Expected: suits module not found; avatar test fails (undefined).

- [ ] **Step 3: Create `utils/suits.ts` and re-export from theme**

```ts
// frontend/utils/suits.ts
// Pure suit tokens. ︎ = VARIATION SELECTOR-15: forces text presentation so
// OEM emoji fonts don't substitute coloured glyphs.
export const SUIT_SYMBOLS: Record<string, string> = {
  hearts: '♥︎',
  diamonds: '♦︎',
  spades: '♠︎',
  clubs: '♣︎',
};

const SUIT_NAMES: Record<string, string> = {
  hearts: 'Hearts',
  diamonds: 'Diamonds',
  spades: 'Spades',
  clubs: 'Clubs',
};

export function trumpLabel(suit: string | null): string {
  if (!suit || !SUIT_SYMBOLS[suit]) return '—';
  return `${SUIT_SYMBOLS[suit]} ${SUIT_NAMES[suit]}`;
}
```

In `frontend/utils/theme.ts` delete the `SUIT_SYMBOLS` object (lines 5–12), move the existing `import { Platform } from 'react-native';` beside the imports at the top, and add `export { SUIT_SYMBOLS } from './suits';` after the imports. Delete the old mid-file `Platform` import. Every existing `import { SUIT_SYMBOLS } from '../utils/theme'` keeps working, and the existing `import/first` lint warning is removed.

- [ ] **Step 4: Update `seatSize`**

```ts
export function seatSize(count: number, stageW: number): { width: number; height: number; avatar: number } {
  // Narrower seats when the top arc gets crowded (5-6 opponents).
  const width = count >= 5 ? Math.min(104, Math.max(88, Math.floor(stageW / 3.6))) : Math.min(120, Math.max(96, Math.floor(stageW / 3.2)));
  return { width, height: 76, avatar: count >= 6 ? 18 : 24 };
}
```

Run `npm test`. The existing "no overlap" and "inside the stage" tests re-validate the taller seat.

- [ ] **Step 5: Restructure `OpponentSeat`**

Add props and imports:

```ts
import { Pressable } from 'react-native';   // add to the existing react-native import list

export interface BidHistoryEntry { round: number; bid: number; tricks_won: number }

interface Props {
  player: SeatPlayer;
  isTurn: boolean;
  isDealer: boolean;
  phase: string;
  style?: ViewStyle;
  /** Seven-seat tables: smaller avatar. */
  compact?: boolean;
  avatarSize?: number;
  bidHistory?: BidHistoryEntry[];
}
```

Inside the component add popover state:

```ts
  const [detailOpen, setDetailOpen] = useState(false);
  const detailTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showDetail = () => {
    setDetailOpen(true);
    if (detailTimer.current) clearTimeout(detailTimer.current);
    detailTimer.current = setTimeout(() => setDetailOpen(false), 2000);
  };
  useEffect(() => () => { if (detailTimer.current) clearTimeout(detailTimer.current); }, []);
```

Replace the `topRow` block with an avatar row plus a name line:

```tsx
      <Pressable onPress={showDetail} accessibilityLabel={`${player.name}, tap for details`} style={{ gap: 3 }}>
        <View style={styles.topRow}>
          <View style={[styles.avatar, { width: avatarSize ?? 24, height: avatarSize ?? 24, borderRadius: (avatarSize ?? 24) / 2 }, isTurn && styles.avatarActive]}>
            <Text style={[styles.avatarText, compact && { fontSize: 9 }]}>
              {player.is_bot ? '♟' : player.name[0]?.toUpperCase()}
            </Text>
          </View>
          {(player.streak ?? 0) >= 2 && (
            <Text style={styles.streakBadge}>🔥{player.streak}</Text>
          )}
          {isDealer && <Text style={styles.dealerBadge}>D</Text>}
        </View>
        <Text style={[styles.name, compact && styles.nameCompact]} numberOfLines={1} ellipsizeMode="tail">
          {player.name}
        </Text>
      </Pressable>
```

Keep `bottomRow`, `offline` and `reaction` as they are. Add the popover just before the closing `</Animated.View>`:

```tsx
      {detailOpen && (
        <View style={styles.detail} pointerEvents="none">
          <Text style={styles.detailName}>{player.name}</Text>
          <Text style={styles.detailLine}>
            {bidHistory && bidHistory.length > 0
              ? bidHistory.map((h) => `R${h.round} ${h.bid}/${h.tricks_won}`).join(' · ')
              : 'No games finished yet'}
          </Text>
        </View>
      )}
```

Styles: change `name` to `{ color: COLORS.text, fontSize: 12, fontWeight: '800' }` (drop `flex: 1`), add:

```ts
  nameCompact: { fontSize: 11, letterSpacing: -0.2 },
  detail: {
    position: 'absolute',
    bottom: '100%',
    left: -8,
    right: -8,
    marginBottom: 6,
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#0F2418',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.45)',
    zIndex: 20,
    elevation: 12,
  },
  detailName: { color: COLORS.goldLight, fontSize: 12, fontWeight: '800' },
  detailLine: { color: COLORS.textSecondary, fontSize: 10, marginTop: 2 },
```

- [ ] **Step 6: Pass the new props from `game.tsx`**

At line ~1511 `seatSize` now returns `avatar`; destructure it: `const { width: seatW, height: seatH, avatar: seatAvatar } = seatSize(opponents.length, stageSize.w);`.

In the `opponents.map` add:

```tsx
                        compact={opponents.length >= 6}
                        avatarSize={seatAvatar}
                        bidHistory={(gameState.round_history || [])
                          .filter((rh: any) => rh.scores?.[opp.id])
                          .map((rh: any) => ({ round: rh.round, bid: rh.scores[opp.id].bid, tricks_won: rh.scores[opp.id].tricks_won }))}
```

- [ ] **Step 7: Trump chip**

Add `import { trumpLabel } from '../utils/suits';`. Replace the Trump `StatusPill` value expression with `value={trumpLabel(gameState.trump_suit)}`. Delete the now-unused `trumpSymbol` const if nothing else reads it (grep `trumpSymbol` in game.tsx first; the trump cinematic may use it).

Change `statusPillPrimary` to:

```ts
  statusPillPrimary: {
    borderColor: COLORS.borderAccent,
    backgroundColor: 'rgba(212,175,55,0.08)',
    flexBasis: 'auto',
    flexShrink: 0,
    minWidth: 108,
  },
```

- [ ] **Step 8: Type-check and suite**

Run: `cd frontend && npx tsc --noEmit && npm test`

- [ ] **Step 9: Manual check**

Seven-seat table at 360 (one human plus six bots; rename bots via the lobby if possible, otherwise join with browser contexts named "Priyanka", "Nikhil Jetha", "Amruta"). Expected: each seat shows avatar row then a full-width name line; 8–12 character names are readable or end in an ellipsis; tapping a seat shows the popover with the full name and "R1 2/2 · R2 0/1"-style history for two seconds; trump chip reads "♥︎ Hearts" with no ellipsis. Repeat at 320, 390, 430. Compare against `docs/ux-review-2026-09-09/seven-table-360.png`.

- [ ] **Step 10: Commit**

```bash
git add frontend/utils/suits.ts frontend/utils/theme.ts frontend/utils/tableLayout.ts frontend/utils/__tests__/suits.test.ts frontend/utils/__tests__/tableLayout.test.ts frontend/components/OpponentSeat.tsx frontend/app/game.tsx
git commit -m "fix: readable seat names and full trump label at seven seats"
```

---

### Task 6: Hand cards keep a minimum size (spec 1.6, review P2)

**Files:**
- Create: `frontend/utils/cardSizes.ts`, `frontend/utils/handLayout.ts`
- Test: `frontend/utils/__tests__/handLayout.test.ts`
- Modify: `frontend/utils/theme.ts:28-35`, `frontend/components/HandDisplay.tsx:29-42, 223-232, 289-297`, `frontend/components/BiddingModal.tsx:50, 154-166`

**Interfaces:**
- Produces: `CARD_SIZES`, `CardSizeKey` (moved to `utils/cardSizes.ts`, re-exported from `theme.ts`).
- Produces: `handLayout(count: number, availableWidth: number): { scale: number; rows: number; perRow: number }`. `HAND_GAP = 6`, `MIN_HAND_SCALE = 0.72`.
- Removes: `handCardScale` (only caller is `HandDisplay`).

- [ ] **Step 1: Write the failing tests**

```ts
// frontend/utils/__tests__/handLayout.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handLayout, HAND_GAP, MIN_HAND_SCALE, HAND_CHROME } from '../handLayout';
import { CARD_SIZES } from '../cardSizes';

const widths = [320, 360, 390];
const counts = [7, 13, 17];

test('scale never drops below the floor and rows never exceed 3', () => {
  for (const w of widths) {
    for (const n of counts) {
      const r = handLayout(n, w - HAND_CHROME);
      assert.ok(r.scale >= MIN_HAND_SCALE, `${n} cards at ${w}: scale ${r.scale}`);
      assert.ok(r.rows <= 3, `${n} cards at ${w}: rows ${r.rows}`);
      assert.ok(r.scale <= 1);
    }
  }
});

test('every row fits inside the available width', () => {
  for (const w of widths) {
    for (const n of counts) {
      const r = handLayout(n, w - HAND_CHROME);
      const rowWidth = r.perRow * CARD_SIZES.hand.width * r.scale + (r.perRow - 1) * HAND_GAP;
      assert.ok(rowWidth <= w - HAND_CHROME + 0.5, `${n} at ${w}: row ${rowWidth}`);
    }
  }
});

test('six or fewer cards stay on one row', () => {
  assert.equal(handLayout(6, 360 - HAND_CHROME).rows, 1);
  assert.equal(handLayout(7, 360 - HAND_CHROME).rows, 2);
});

test('rows grow only when the floor demands it', () => {
  assert.equal(handLayout(17, 320 - HAND_CHROME).rows, 3);
  assert.equal(handLayout(17, 390 - HAND_CHROME).rows, 3);
  assert.equal(handLayout(13, 320 - HAND_CHROME).rows, 3);
  assert.equal(handLayout(13, 390 - HAND_CHROME).rows, 2);
  assert.equal(handLayout(7, 320 - HAND_CHROME).rows, 2);
});

test('an empty hand returns a neutral layout', () => {
  assert.deepEqual(handLayout(0, 300), { scale: 1, rows: 1, perRow: 0 });
});

test('the bidding preview fits 17 cards at the supported phone widths without breaking the floor', () => {
  for (const w of widths) {
    // Modal overlay is 16px per side; the sheet is 16px per side.
    const available = Math.min(w - 32, 380) - 32;
    const r = handLayout(17, available);
    const rowWidth = r.perRow * CARD_SIZES.hand.width * r.scale + (r.perRow - 1) * HAND_GAP;
    assert.ok(r.scale >= MIN_HAND_SCALE, `${w}: scale ${r.scale}`);
    assert.ok(r.rows <= 3, `${w}: rows ${r.rows}`);
    assert.ok(rowWidth <= available + 0.5, `${w}: row ${rowWidth}, available ${available}`);
  }
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd frontend && npm test`
Expected: module not found.

- [ ] **Step 3: Move `CARD_SIZES` to a pure file**

```ts
// frontend/utils/cardSizes.ts
// Pure card dimensions. No React Native imports so layout helpers are testable.
export const CARD_SIZES = {
  hand:  { width: 52, height: 74  },
  trick: { width: 44, height: 62  },
  small: { width: 32, height: 46  },
  bid:   { width: 44, height: 62  },
} as const;

export type CardSizeKey = keyof typeof CARD_SIZES;
```

In `theme.ts` delete lines 28–35 and add `export { CARD_SIZES } from './cardSizes'; export type { CardSizeKey } from './cardSizes';`.

- [ ] **Step 4: Write `handLayout`**

```ts
// frontend/utils/handLayout.ts
import { CARD_SIZES } from './cardSizes';

export const HAND_GAP = 6;
export const MIN_HAND_SCALE = 0.72;
// Horizontal chrome around the hand grid in game.tsx: tableShell 12+12,
// handDock 8+8, container 12+12. Keep in sync with those paddings.
export const HAND_CHROME = 64;
const MAX_ROWS = 3;

export interface HandLayout { scale: number; rows: number; perRow: number }

/** Smallest row count (1..3) whose cards stay at or above MIN_HAND_SCALE. */
export function handLayout(count: number, availableWidth: number): HandLayout {
  if (count <= 0) return { scale: 1, rows: 1, perRow: 0 };
  const avail = Math.max(160, availableWidth);
  const startRows = count <= 6 ? 1 : 2;
  let last: HandLayout = { scale: MIN_HAND_SCALE, rows: MAX_ROWS, perRow: Math.ceil(count / MAX_ROWS) };
  for (let rows = startRows; rows <= MAX_ROWS; rows++) {
    const perRow = Math.ceil(count / rows);
    const fit = (avail - (perRow - 1) * HAND_GAP) / perRow;
    const scale = Math.min(1, fit / CARD_SIZES.hand.width);
    last = { scale, rows, perRow };
    if (scale >= MIN_HAND_SCALE) return last;
  }
  return { ...last, scale: MIN_HAND_SCALE };
}
```

The final fallback can exceed widths below the supported 320px viewport. On the required 320/360/390 matrix, both the playable hand and bidding-preview tests must prove that three rows fit at or above the floor. Do not compensate by scaling a caller below `MIN_HAND_SCALE`.

- [ ] **Step 5: Run the tests**

Run: `cd frontend && npm test`
Expected: pass. If the "every row fits" test fails at 320×17, re-check `HAND_CHROME` against the current paddings in `game.tsx` (`tableShell`, `handDock`) and `HandDisplay.container`.

- [ ] **Step 6: Use it in `HandDisplay`**

Delete `GAP`, `H_CHROME` and `handCardScale` (lines 29–42). Import `{ handLayout, HAND_GAP, HAND_CHROME } from '../utils/handLayout'` and `{ CARD_SIZES } from '../utils/cardSizes'`. In the component replace `const scale = handCardScale(hand.length, width);` with:

```ts
  const layout = handLayout(hand.length, width - HAND_CHROME);
  const scale = layout.scale;
  const rowHeight = Math.round(CARD_SIZES.hand.height * scale);
  const gridMaxHeight = layout.rows * rowHeight + (layout.rows - 1) * HAND_GAP + 20;
```

Change the ScrollView to `style={[styles.scroll, { maxHeight: Math.min(gridMaxHeight, 260) }]}` and in styles set `grid.gap: HAND_GAP` and delete `scroll.maxHeight`.

- [ ] **Step 7: Use the same layout in `BiddingModal`**

Import `{ useWindowDimensions }` from react-native and `{ handLayout, HAND_GAP }` from `../utils/handLayout`. Replace `const cardSize = yourHand.length > 8 ? 'small' : 'bid';` with:

```ts
  const { width } = useWindowDimensions();
  // overlay padding 16+16, sheet maxWidth 380, sheet padding 16+16
  const previewWidth = Math.min(width - 32, 380) - 32;
  const preview = handLayout(yourHand.length, previewWidth);
```

Change the preview `PlayingCard` to `size="hand" scale={preview.scale}`. Set `sheet.paddingHorizontal: 16` and `handGrid.gap: HAND_GAP`. The modal and playable hand now use the same dimensions and neither caller can bypass the floor.

- [ ] **Step 8: Type-check and suite**

Run: `cd frontend && npx tsc --noEmit && npm test`

- [ ] **Step 9: Manual check**

Three-player Classic opening (17 cards) at 320, 360, 390, 430. Check both the bidding preview and playable hand. Expected: at most three rows, cards no smaller than about 37×53 in both surfaces, rank text readable, and the hand dock scrolls only if it must. Also check 4-player (13 cards) and 7-player (7 cards). On the Android phone tap the leftmost and rightmost cards in row 3 and confirm the correct card is highlighted. Compare with `docs/ux-review-2026-09-09/bid-17.png`.

- [ ] **Step 10: Commit**

```bash
git add frontend/utils/cardSizes.ts frontend/utils/handLayout.ts frontend/utils/theme.ts frontend/utils/__tests__/handLayout.test.ts frontend/components/HandDisplay.tsx frontend/components/BiddingModal.tsx
git commit -m "fix: floor hand card scale at 0.72 and allow three rows"
```

---

### Task 7: Reconnect copy correction (spec 1.7)

**Files:**
- Modify: `frontend/app/game.tsx:1426`

- [ ] **Step 1: Change the string**

`Reconnecting — moves are paused` → `Reconnecting. The table keeps its pace.`

- [ ] **Step 2: Verify no other copy changed**

Run: `git diff --stat` shows one file, one line.

- [ ] **Step 3: Commit**

```bash
git add frontend/app/game.tsx
git commit -m "fix: reconnect banner no longer promises paused moves"
```

---

### Task 8: Stage 1 gate

- [ ] **Step 1: Full verification**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`
Expected: all commands exit 0 with no new lint warnings.

- [ ] **Step 2: Matrix pass**

Run the four manual checks from Tasks 3, 4, 5, 6 once more at 320/360/390/430 on web and on the Android phone. Record results (pass/fail per width) in `docs/superpowers/plans/2026-09-13-stage1-checks.md` as a table.

- [ ] **Step 3: Commit the record**

```bash
git add docs/superpowers/plans/2026-09-13-stage1-checks.md
git commit -m "docs: stage 1 manual check record"
```

Stage 2 tasks may start only after this commit exists.

---

# Stage 2 — Settings

### Task 9: Settings storage with migration (pure)

**Files:**
- Create: `frontend/utils/soundPacks.ts`, `frontend/utils/deckStyles.ts`, `frontend/utils/settingsStorage.ts`
- Test: `frontend/utils/__tests__/settingsStorage.test.ts`
- Modify: `frontend/utils/useCardSound.ts:9` (import `SoundPack` from `soundPacks`, re-export)

**Interfaces:**
- Produces: `SoundPack`, `SOUND_PACK_KEYS`, `SOUND_PACKS: { key; label; icon }[]`.
- Produces: `DeckStyle = 'minimal' | 'pips' | 'foil'`, `DECK_STYLES`, `isDeckStyle(x): x is DeckStyle`. (Task 13 adds `'engraved'`.)
- Produces: `Settings`, `DEFAULT_SETTINGS`, `SETTINGS_KEY`, `LEGACY_SOUND_PACK_KEY`, `KeyValueStorage`, `parseSettings(raw)`, `loadSettings(storage)`, `saveSettings(storage, settings)`.

- [ ] **Step 1: Write the failing tests**

```ts
// frontend/utils/__tests__/settingsStorage.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS, SETTINGS_KEY, LEGACY_SOUND_PACK_KEY,
  parseSettings, loadSettings, saveSettings, KeyValueStorage,
} from '../settingsStorage';

function memoryStorage(seed: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...seed };
  return {
    data,
    getItem: async (k) => (k in data ? data[k] : null),
    setItem: async (k, v) => { data[k] = v; },
    removeItem: async (k) => { delete data[k]; },
  };
}

test('defaults', () => {
  assert.deepEqual(DEFAULT_SETTINGS, { soundOn: true, soundPack: 'luxury', hapticsOn: true, deckStyle: 'minimal' });
});

test('parseSettings returns defaults for null, garbage and non-objects', () => {
  assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings('{not json'), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings('42'), DEFAULT_SETTINGS);
});

test('parseSettings keeps valid fields and replaces invalid ones per field', () => {
  const s = parseSettings(JSON.stringify({ soundOn: false, soundPack: 'bogus', hapticsOn: 'yes', deckStyle: 'foil', extra: 1 }));
  assert.deepEqual(s, { soundOn: false, soundPack: 'luxury', hapticsOn: true, deckStyle: 'foil' });
});

test('loadSettings on a fresh install writes defaults and returns them', async () => {
  const st = memoryStorage();
  const s = await loadSettings(st);
  assert.deepEqual(s, DEFAULT_SETTINGS);
  assert.deepEqual(JSON.parse(st.data[SETTINGS_KEY]), DEFAULT_SETTINGS);
});

test('loadSettings migrates the legacy sound pack key and deletes it', async () => {
  const st = memoryStorage({ [LEGACY_SOUND_PACK_KEY]: 'chaotic' });
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'chaotic');
  assert.equal(LEGACY_SOUND_PACK_KEY in st.data, false);
  assert.equal(JSON.parse(st.data[SETTINGS_KEY]).soundPack, 'chaotic');
});

test('loadSettings prefers the new document over a lingering legacy key', async () => {
  const st = memoryStorage({
    [SETTINGS_KEY]: JSON.stringify({ ...DEFAULT_SETTINGS, soundPack: 'indian' }),
    [LEGACY_SOUND_PACK_KEY]: 'chaotic',
  });
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'indian');
  assert.equal(LEGACY_SOUND_PACK_KEY in st.data, false);
});

test('loadSettings ignores an invalid legacy value', async () => {
  const st = memoryStorage({ [LEGACY_SOUND_PACK_KEY]: 'nope' });
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'luxury');
});

test('migration keeps the legacy key when writing the new document fails', async () => {
  const st = memoryStorage({ [LEGACY_SOUND_PACK_KEY]: 'chaotic' });
  st.setItem = async () => { throw new Error('disk full'); };
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'chaotic');
  assert.equal(st.data[LEGACY_SOUND_PACK_KEY], 'chaotic');
});

test('migration returns the migrated value when legacy cleanup fails', async () => {
  const st = memoryStorage({ [LEGACY_SOUND_PACK_KEY]: 'chaotic' });
  st.removeItem = async () => { throw new Error('cleanup failed'); };
  const s = await loadSettings(st);
  assert.equal(s.soundPack, 'chaotic');
  assert.equal(JSON.parse(st.data[SETTINGS_KEY]).soundPack, 'chaotic');
  assert.equal(st.data[LEGACY_SOUND_PACK_KEY], 'chaotic');
});

test('loadSettings swallows storage failures and returns defaults', async () => {
  const broken: KeyValueStorage = {
    getItem: async () => { throw new Error('boom'); },
    setItem: async () => { throw new Error('boom'); },
    removeItem: async () => { throw new Error('boom'); },
  };
  assert.deepEqual(await loadSettings(broken), DEFAULT_SETTINGS);
});

test('saveSettings writes the document and swallows failures', async () => {
  const st = memoryStorage();
  await saveSettings(st, { ...DEFAULT_SETTINGS, hapticsOn: false });
  assert.equal(JSON.parse(st.data[SETTINGS_KEY]).hapticsOn, false);
  const broken: KeyValueStorage = { ...st, setItem: async () => { throw new Error('boom'); } };
  await saveSettings(broken, DEFAULT_SETTINGS); // must not throw
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd frontend && npm test`
Expected: module not found.

- [ ] **Step 3: Create the pure token files**

```ts
// frontend/utils/soundPacks.ts
export type SoundPack = 'luxury' | 'indian' | 'minimal' | 'chaotic';
export const SOUND_PACK_KEYS: readonly SoundPack[] = ['luxury', 'indian', 'minimal', 'chaotic'];
export const SOUND_PACKS: { key: SoundPack; label: string; icon: string }[] = [
  { key: 'luxury', label: 'Luxury', icon: '♛' },
  { key: 'indian', label: 'Game Night', icon: '🪘' },
  { key: 'minimal', label: 'Minimal', icon: '◌' },
  { key: 'chaotic', label: 'Chaotic', icon: '⚡' },
];
export function isSoundPack(x: unknown): x is SoundPack {
  return typeof x === 'string' && (SOUND_PACK_KEYS as readonly string[]).includes(x);
}
```

```ts
// frontend/utils/deckStyles.ts
// Card FACE styles. Backs are unchanged.
export type DeckStyle = 'minimal' | 'pips' | 'foil';
export const DECK_STYLES: readonly DeckStyle[] = ['minimal', 'pips', 'foil'];
export const DECK_STYLE_LABELS: Record<DeckStyle, string> = {
  minimal: 'Minimal',
  pips: 'Classic pips',
  foil: 'Gold foil',
};
export function isDeckStyle(x: unknown): x is DeckStyle {
  return typeof x === 'string' && (DECK_STYLES as readonly string[]).includes(x);
}
```

In `frontend/utils/useCardSound.ts` replace `export type SoundPack = 'luxury' | 'indian' | 'minimal' | 'chaotic';` with `import { SoundPack } from './soundPacks'; export type { SoundPack };`.

- [ ] **Step 4: Write `settingsStorage.ts`**

```ts
// frontend/utils/settingsStorage.ts
// Pure settings document logic. AsyncStorage is injected so node:test can
// run this with an in-memory fake.
import { SoundPack, isSoundPack } from './soundPacks';
import { DeckStyle, isDeckStyle } from './deckStyles';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export type Settings = {
  soundOn: boolean;
  soundPack: SoundPack;
  hapticsOn: boolean;
  deckStyle: DeckStyle;
};

export const SETTINGS_KEY = 'judgement_settings_v1';
export const LEGACY_SOUND_PACK_KEY = 'judgement_sound_pack';

export const DEFAULT_SETTINGS: Settings = {
  soundOn: true,
  soundPack: 'luxury',
  hapticsOn: true,
  deckStyle: 'minimal',
};

export function parseSettings(raw: string | null): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  let obj: unknown;
  try { obj = JSON.parse(raw); } catch { return { ...DEFAULT_SETTINGS }; }
  if (!obj || typeof obj !== 'object') return { ...DEFAULT_SETTINGS };
  const o = obj as Record<string, unknown>;
  return {
    soundOn: typeof o.soundOn === 'boolean' ? o.soundOn : DEFAULT_SETTINGS.soundOn,
    soundPack: isSoundPack(o.soundPack) ? o.soundPack : DEFAULT_SETTINGS.soundPack,
    hapticsOn: typeof o.hapticsOn === 'boolean' ? o.hapticsOn : DEFAULT_SETTINGS.hapticsOn,
    deckStyle: isDeckStyle(o.deckStyle) ? o.deckStyle : DEFAULT_SETTINGS.deckStyle,
  };
}

export async function loadSettings(storage: KeyValueStorage): Promise<Settings> {
  let raw: string | null;
  try {
    raw = await storage.getItem(SETTINGS_KEY);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }

  let legacy: string | null = null;
  try { legacy = await storage.getItem(LEGACY_SOUND_PACK_KEY); } catch { /* non-fatal */ }

  let settings = parseSettings(raw);
  if (raw === null && isSoundPack(legacy)) {
    settings = { ...settings, soundPack: legacy };
  }

  try {
    await storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Keep the legacy key so migration can retry; the in-memory value is valid.
    return settings;
  }

  if (legacy !== null) {
    try { await storage.removeItem(LEGACY_SOUND_PACK_KEY); } catch { /* retry next load */ }
  }
  return settings;
}

export async function saveSettings(storage: KeyValueStorage, settings: Settings): Promise<void> {
  try {
    await storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage failures are non-fatal; the in-memory value still applies this session.
  }
}
```

- [ ] **Step 5: Run the tests**

Run: `cd frontend && npm test`
Expected: pass, 11 new tests.

- [ ] **Step 6: Commit**

```bash
git add frontend/utils/soundPacks.ts frontend/utils/deckStyles.ts frontend/utils/settingsStorage.ts frontend/utils/useCardSound.ts frontend/utils/__tests__/settingsStorage.test.ts
git commit -m "feat: settings document with legacy sound pack migration"
```

---

### Task 10: Settings context and wiring into sound, haptics and cards

**Files:**
- Create: `frontend/utils/settings.tsx`
- Modify: `frontend/app/_layout.tsx:48-59`
- Modify: `frontend/utils/useCardSound.ts:22-66`
- Modify: `frontend/components/BiddingModal.tsx` (gate its direct haptic calls)
- Modify: `frontend/components/PlayingCard.tsx` (global deck-style fallback)
- Modify: `frontend/app/game.tsx:126-131, 173-178, 217-224, 259-275, 1590-1596, 1735-1748, 1754-1769`

**Interfaces:**
- Produces: `useSettings(): { settings: Settings; update(partial: Partial<Settings>): void; loaded: boolean }`, `SettingsProvider`.
- Produces: `useTableSound(pack: SoundPack, muted: boolean)`.
- Produces: `BiddingModal` prop `hapticsEnabled?: boolean` and a `PlayingCard` fallback to the persisted deck style when no explicit `cardStyle` is supplied.
- Consumes: `loadSettings`, `saveSettings`, `DEFAULT_SETTINGS` from Task 9.

- [ ] **Step 1: Write the context**

```tsx
// frontend/utils/settings.tsx
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS, Settings, loadSettings, saveSettings } from './settingsStorage';

interface SettingsContextValue {
  settings: Settings;
  loaded: boolean;
  update: (partial: Partial<Settings>) => void;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  update: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(settings);
  const loadedRef = useRef(false);
  const pendingBeforeLoad = useRef<Partial<Settings>>({});
  latest.current = settings;

  useEffect(() => {
    let cancelled = false;
    loadSettings(AsyncStorage).then((s) => {
      if (cancelled) return;
      const pending = pendingBeforeLoad.current;
      const next = { ...s, ...pending };
      latest.current = next;
      loadedRef.current = true;
      setSettings(next);
      setLoaded(true);
      if (Object.keys(pending).length > 0) void saveSettings(AsyncStorage, next);
    });
    return () => { cancelled = true; };
  }, []);

  const update = useCallback((partial: Partial<Settings>) => {
    const next = { ...latest.current, ...partial };
    latest.current = next;
    setSettings(next);
    if (!loadedRef.current) {
      pendingBeforeLoad.current = { ...pendingBeforeLoad.current, ...partial };
      return;
    }
    void saveSettings(AsyncStorage, next);
  }, []);

  const value = useMemo(() => ({ settings, loaded, update }), [settings, loaded, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  return useContext(SettingsContext);
}
```

- [ ] **Step 2: Mount it in `_layout.tsx`**

Wrap the existing fragment contents:

```tsx
import { SettingsProvider } from '../utils/settings';
  return (
    <SettingsProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="game" options={{ gestureEnabled: false }} />
        <Stack.Screen name="how-to-play" />
        <Stack.Screen name="game-modes" />
        <Stack.Screen name="game-modes/[modeKey]" />
      </Stack>
      <InstallBanner />
    </SettingsProvider>
  );
```

- [ ] **Step 3: Add `muted` to `useTableSound`**

```ts
export function useTableSound(pack: SoundPack = 'luxury', muted = false) {
```

In each existing `card`, `deal`, `trick` and `trump` callback, add `if (muted) return;` as its first statement and add `muted` to that callback's dependency array. Update `useCardSound()` to `return useTableSound('luxury', false).card;`.

- [ ] **Step 4: Wire `game.tsx`**

1. Delete the local `SOUND_PACKS` constant (lines 126–131) and import `{ SOUND_PACKS } from '../utils/soundPacks'` only if something in the file still uses it after Task 4 (grep). Otherwise no import.
2. Add `import { useSettings } from '../utils/settings';`.
3. Replace `const [soundPack, setSoundPack] = useState<SoundPack>('luxury'); const tableSound = useTableSound(soundPack);` with:

```ts
  const { settings } = useSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const tableSound = useTableSound(settings.soundPack, !settings.soundOn);
```

4. Delete the `AsyncStorage.getItem('judgement_sound_pack')` effect (lines 217–224). Keep the `AsyncStorage` import; the resume token still uses it.
5. In `fireHaptic`, add as the first line inside the callback: `if (!settingsRef.current.hapticsOn) return;`. The dependency array stays `[]` because it reads a ref.
6. Pass `cardStyle={settings.deckStyle}` to `<HandDisplay`, `<BiddingModal` and the trick-surface `<PlayingCard card={tc.card} size="trick" highlighted={isWinner} />`.
7. Pass `hapticsEnabled={settings.hapticsOn}` to `<BiddingModal>` so its picker and confirmation obey the same toggle.
8. `useCardSound` import of `SoundPack` in game.tsx: remove if unused.

In `frontend/components/BiddingModal.tsx`, add `hapticsEnabled?: boolean` to `BiddingModalProps`, destructure it with a default of `true`, and gate the existing local helper before it calls Expo Haptics:

```ts
  const haptic = async (kind: 'selection' | 'medium') => {
    if (!hapticsEnabled) return;
    try {
      if (kind === 'selection') {
        await Haptics.selectionAsync();
      } else {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch { /* ignore unsupported platforms */ }
  };
```

In `frontend/components/PlayingCard.tsx`, remove the `cardStyle = 'minimal'` parameter default, import `useSettings`, and resolve the effective face style inside the component:

```ts
  const { settings } = useSettings();
  const effectiveStyle = cardStyle ?? settings.deckStyle;
```

Replace every render-time comparison against `cardStyle` in that file with `effectiveStyle`. Explicit preview props still win, while the trump-selection hand, tutorials and mode guides now inherit the per-device style automatically. `DealDeck` draws backs and `TrumpCinematic` draws only suit glyphs, so neither consumes `deckStyle`.

- [ ] **Step 5: Type-check and suite**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`

- [ ] **Step 6: Manual check (migration and mute)**

In Chrome DevTools → Application → Local Storage set `judgement_sound_pack` = `chaotic`, remove `judgement_settings_v1`, reload. Expected: `judgement_settings_v1` now exists with `"soundPack":"chaotic"` and the legacy key is gone. Then set `judgement_settings_v1` to `{"soundOn":false,"soundPack":"chaotic","hapticsOn":true,"deckStyle":"minimal"}` and play a card: no audio. Set `soundOn` true, reload, play a card: audio. Set `hapticsOn` false on the Android phone: no vibration on prediction adjustment, prediction confirmation or card play. Task 11 adds and verifies the home-action gate. Before Task 11 provides UI, change `deckStyle` directly in the JSON document and verify the hand, prediction preview, trick pile, trump-selection hand and one How to Play card all use it.

- [ ] **Step 7: Commit**

```bash
git add frontend/utils/settings.tsx frontend/app/_layout.tsx frontend/utils/useCardSound.ts frontend/components/BiddingModal.tsx frontend/components/PlayingCard.tsx frontend/app/game.tsx
git commit -m "feat: settings context drives sound, haptics and deck style"
```

---

### Task 11: Home screen gear and full Settings sheet

**Files:**
- Create: `frontend/components/SettingsSheet.tsx`
- Modify: `frontend/app/index.tsx` (imports at `:1-25`, JSX near `:372`, styles)

**Interfaces:**
- Produces: `SettingsSheet({ visible, onClose })`.
- Consumes: `useSettings`, `SOUND_PACKS`, `DECK_STYLES`, `DECK_STYLE_LABELS`, `PlayingCard`.

- [ ] **Step 1: Build the sheet**

```tsx
// frontend/components/SettingsSheet.tsx
// Full per-device settings, opened from the home screen gear.
import React from 'react';
import { Modal, View, Text, Switch, TouchableOpacity, Pressable, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../utils/theme';
import { useSettings } from '../utils/settings';
import { SOUND_PACKS } from '../utils/soundPacks';
import { DECK_STYLES, DECK_STYLE_LABELS } from '../utils/deckStyles';
import PlayingCard from './PlayingCard';

const PREVIEW_CARD = { rank: 'Q', suit: 'hearts' };

export default function SettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, update } = useSettings();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close settings" />
      <View style={styles.sheet}>
        <View style={styles.grab} />
        <Text style={styles.heading}>Settings</Text>
        <ScrollView bounces={false}>
          <Row label="Sound">
            <Switch
              testID="settings-sound"
              value={settings.soundOn}
              onValueChange={(v) => update({ soundOn: v })}
              trackColor={{ true: COLORS.gold, false: 'rgba(255,255,255,0.14)' }}
              thumbColor="#1a1408"
            />
          </Row>
          <View style={[styles.row, styles.rowColumn]}>
            <Text style={[styles.label, !settings.soundOn && styles.labelDisabled]}>Sound pack</Text>
            <View style={styles.chips}>
              {SOUND_PACKS.map((pack) => {
                const selected = settings.soundPack === pack.key;
                return (
                  <TouchableOpacity
                    key={pack.key}
                    testID={`sound-pack-${pack.key}`}
                    disabled={!settings.soundOn}
                    onPress={() => update({ soundPack: pack.key })}
                    style={[styles.chip, selected && styles.chipSelected, !settings.soundOn && styles.chipDisabled]}
                  >
                    <Text style={styles.chipIcon}>{pack.icon}</Text>
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{pack.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <Row label="Haptics">
            <Switch
              testID="settings-haptics"
              value={settings.hapticsOn}
              onValueChange={(v) => update({ hapticsOn: v })}
              trackColor={{ true: COLORS.gold, false: 'rgba(255,255,255,0.14)' }}
              thumbColor="#1a1408"
            />
          </Row>
          <View style={[styles.row, styles.rowColumn, { borderBottomWidth: 0 }]}>
            <Text style={styles.label}>Deck style</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.deckRow}>
              {DECK_STYLES.map((style) => {
                const selected = settings.deckStyle === style;
                return (
                  <TouchableOpacity
                    key={style}
                    testID={`deck-style-${style}`}
                    onPress={() => update({ deckStyle: style })}
                    style={styles.deckOption}
                    accessibilityState={{ selected }}
                  >
                    <PlayingCard card={PREVIEW_CARD} size="trick" cardStyle={style} highlighted={selected} disabled />
                    <Text style={[styles.deckLabel, selected && styles.deckLabelSelected]}>{DECK_STYLE_LABELS[style]}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </ScrollView>
        <TouchableOpacity testID="settings-done" style={styles.done} onPress={onClose} activeOpacity={0.85}>
          <Text style={styles.doneText}>Done</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(4,12,8,0.62)' },
  sheet: {
    backgroundColor: '#0F2418',
    borderTopWidth: 1,
    borderTopColor: 'rgba(212,175,55,0.35)',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 22,
    maxHeight: '85%',
  },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', alignSelf: 'center', marginBottom: 14 },
  heading: { color: COLORS.goldLight, fontSize: 13, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 6 },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.10)',
    paddingVertical: 10,
  },
  rowColumn: { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  label: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  labelDisabled: { color: COLORS.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, borderRadius: 999,
    borderWidth: 1, borderColor: COLORS.borderGlass, backgroundColor: 'rgba(255,255,255,0.05)',
  },
  chipSelected: { borderColor: COLORS.gold, backgroundColor: 'rgba(212,175,55,0.14)' },
  chipDisabled: { opacity: 0.4 },
  chipIcon: { fontSize: 14, color: COLORS.text },
  chipText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  chipTextSelected: { color: COLORS.goldLight },
  deckRow: { gap: 14, paddingVertical: 6, paddingRight: 8 },
  deckOption: { alignItems: 'center', gap: 6, minWidth: 64 },
  deckLabel: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '700' },
  deckLabelSelected: { color: COLORS.goldLight },
  done: {
    marginTop: 14, minHeight: 46, borderRadius: 999,
    backgroundColor: COLORS.gold, alignItems: 'center', justifyContent: 'center',
  },
  doneText: { color: '#000', fontSize: 15, fontWeight: '900', letterSpacing: 0.4 },
});
```

- [ ] **Step 2: Add the gear on the home screen**

In `frontend/app/index.tsx` add imports `import { Ionicons } from '@expo/vector-icons';` and `import SettingsSheet from '../components/SettingsSheet';`, plus state `const [settingsOpen, setSettingsOpen] = useState(false);` in the main screen component (the one with `isNarrow`).

Directly inside the top-level `SafeAreaView` (before `KeyboardAvoidingView`), add:

```tsx
      <TouchableOpacity
        testID="settings-gear"
        accessibilityLabel="Settings"
        onPress={() => { setSettingsOpen(true); void fireHaptic('selection'); }}
        style={styles.gearBtn}
        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      >
        <Ionicons name="settings-outline" size={22} color={COLORS.goldLight} />
      </TouchableOpacity>
      <SettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
```

Style:

```ts
  gearBtn: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1,
    borderColor: COLORS.borderGlass,
    zIndex: 30,
  },
```

Note the home `fireHaptic` in `index.tsx` calls `expo-haptics` directly; add `const { settings } = useSettings();` and make that helper return early when `!settings.hapticsOn`.

- [ ] **Step 3: Type-check, lint, suite**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`

- [ ] **Step 4: Manual check (matrix)**

Home at 320, 360, 390, 430. Expected: gear top-right does not overlap the suit scatter or the title; sheet opens from the bottom; rows in order Sound, Sound pack, Haptics, Deck style; pack chips grey out when Sound is off; deck previews show three different faces with the selected one gold-bordered; Done closes; reload the page and the choices persist. Toggle Sound off, create a room with bots, start, play a card: silence.

- [ ] **Step 5: Commit**

```bash
git add frontend/components/SettingsSheet.tsx frontend/app/index.tsx
git commit -m "feat: home settings sheet with sound, pack, haptics and deck style"
```

---

### Task 12: Table and lobby "⋯" quick menu (Option A)

**Files:**
- Create: `frontend/components/TableMenuSheet.tsx`
- Modify: `frontend/app/game.tsx:969-973` (lobby header), `:1441-1447` (table "?" button), plus the `<TableMenuSheet` mounts

**Interfaces:**
- Produces: `TableMenuSheet({ visible, onClose, onHowToPlay, onLeave })`.
- Consumes: `useSettings`, `SOUND_PACKS` (for the "Luxury pack" subtitle).

- [ ] **Step 1: Build the sheet**

```tsx
// frontend/components/TableMenuSheet.tsx
// Quick toggles for the table and lobby. Deck picker deliberately absent;
// it lives on the home screen gear.
import React from 'react';
import { Modal, View, Text, Switch, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import { COLORS } from '../utils/theme';
import { useSettings } from '../utils/settings';
import { SOUND_PACKS } from '../utils/soundPacks';

interface Props {
  visible: boolean;
  onClose: () => void;
  onHowToPlay: () => void;
  onLeave: () => void;
}

export default function TableMenuSheet({ visible, onClose, onHowToPlay, onLeave }: Props) {
  const { settings, update } = useSettings();
  const packLabel = SOUND_PACKS.find((p) => p.key === settings.soundPack)?.label ?? 'Luxury';
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close menu" />
      <View style={styles.sheet}>
        <View style={styles.grab} />
        <Text style={styles.heading}>Table</Text>
        <View style={styles.item}>
          <View>
            <Text style={styles.label}>Sound</Text>
            <Text style={styles.sub}>{packLabel} pack</Text>
          </View>
          <Switch
            testID="menu-sound"
            value={settings.soundOn}
            onValueChange={(v) => update({ soundOn: v })}
            trackColor={{ true: COLORS.gold, false: 'rgba(255,255,255,0.14)' }}
            thumbColor="#1a1408"
          />
        </View>
        <View style={styles.item}>
          <Text style={styles.label}>Haptics</Text>
          <Switch
            testID="menu-haptics"
            value={settings.hapticsOn}
            onValueChange={(v) => update({ hapticsOn: v })}
            trackColor={{ true: COLORS.gold, false: 'rgba(255,255,255,0.14)' }}
            thumbColor="#1a1408"
          />
        </View>
        <TouchableOpacity testID="menu-how-to-play" style={styles.item} onPress={() => { onClose(); onHowToPlay(); }}>
          <Text style={styles.label}>How to play</Text>
          <Text style={styles.chev}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="menu-leave" style={[styles.item, styles.itemLast]} onPress={() => { onClose(); onLeave(); }}>
          <Text style={[styles.label, styles.danger]}>Leave table</Text>
          <Text style={[styles.chev, styles.danger]}>›</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(4,12,8,0.62)' },
  sheet: {
    backgroundColor: '#0F2418',
    borderTopWidth: 1, borderTopColor: 'rgba(212,175,55,0.35)',
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
    paddingHorizontal: 18, paddingTop: 10, paddingBottom: 22,
  },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', alignSelf: 'center', marginBottom: 14 },
  heading: { color: COLORS.goldLight, fontSize: 13, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 8 },
  item: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.10)',
  },
  itemLast: { borderBottomWidth: 0 },
  label: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  sub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  chev: { color: COLORS.textSecondary, fontSize: 20 },
  danger: { color: COLORS.danger },
});
```

- [ ] **Step 2: Table header**

In `game.tsx` add `import TableMenuSheet from '../components/TableMenuSheet';` and state `const [menuOpen, setMenuOpen] = useState(false);` next to `leaveMenuOpen`.

Replace the "?" button (the `TouchableOpacity` whose child is `<Text style={styles.helpBtnText}>?</Text>`, around line 1441) with:

```tsx
            <TouchableOpacity
              testID="table-menu-btn"
              accessibilityLabel="Table menu"
              onPress={() => setMenuOpen(true)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={styles.helpBtn}
            >
              <Text style={[styles.helpBtnText, styles.menuDots]}>⋯</Text>
            </TouchableOpacity>
```

Add style `menuDots: { fontSize: 16, letterSpacing: 1, fontWeight: '800' }`.

Next to `{leaveModal}` on the table screen (line ~1923) add:

```tsx
        <TableMenuSheet
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          onHowToPlay={() => router.push({ pathname: '/how-to-play', params: { lockDone: 'false' } } as any)}
          onLeave={handleLeave}
        />
```

- [ ] **Step 3: Lobby header**

The lobby currently has only "← Back" at line ~971. Wrap it in a row and add the same button:

```tsx
        <View style={styles.lobbyHeaderRow}>
          <TouchableOpacity testID="leave-btn" style={styles.backBtn} onPress={handleLeave}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="lobby-menu-btn"
            accessibilityLabel="Table menu"
            onPress={() => setMenuOpen(true)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={[styles.helpBtn, styles.lobbyMenuBtn]}
          >
            <Text style={[styles.helpBtnText, styles.menuDots]}>⋯</Text>
          </TouchableOpacity>
        </View>
```

Because `backBtn` is absolutely positioned, add `lobbyHeaderRow: { minHeight: 44 }` and add `position: 'absolute', right: 16, top: 10` to the lobby ⋯ button through a new `lobbyMenuBtn` style. Mount this block next to `{leaveModal}` in the lobby return:

```tsx
        <TableMenuSheet
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          onHowToPlay={() => router.push({ pathname: '/how-to-play', params: { lockDone: 'false' } } as any)}
          onLeave={handleLeave}
        />
```

- [ ] **Step 4: Type-check, lint, suite**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`

- [ ] **Step 5: Manual check (spec acceptance)**

At 360, the table header still shows exactly three icons and the Trump/Game chips do not move compared with before (screenshot before and after, overlay in DevTools). The lobby, which previously had only Back, now shows Back plus ⋯ without covering its title. Open ⋯ on the table: rows Sound (with "Luxury pack" subtitle), Haptics, How to play, Leave table in red. Toggle Sound off on home, start a game, play a card, silence; open ⋯, toggle Sound on, play a card, audio. Leave table opens the existing leave modal. Repeat the table and lobby layout checks at 320, 390 and 430.

- [ ] **Step 6: Commit**

```bash
git add frontend/components/TableMenuSheet.tsx frontend/app/game.tsx
git commit -m "feat: table and lobby quick menu replaces help icon"
```

Stage 2 gate: run the four Stage 2 acceptance checks from the spec (mute on home → silent table; unmute from table → audio; reload persists; legacy `chaotic` migrates) and append the results to `docs/superpowers/plans/2026-09-13-stage1-checks.md` under a "Stage 2" heading. Commit as `docs: stage 2 check record`.

---

# Stage 3 — Deck faces and motion

### Task 13: `DeckStyle` type rename and the `engraved` face

**Files:**
- Modify: `frontend/utils/deckStyles.ts`, `frontend/utils/theme.ts:37-40`
- Test: `frontend/utils/__tests__/deckStyles.test.ts` (new)
- Modify: `frontend/components/PlayingCard.tsx`

**Interfaces:**
- Produces: `DeckStyle = 'minimal' | 'pips' | 'foil' | 'engraved'`; `theme.ts` exports `DeckStyle` and `export type CardStyle = DeckStyle`.

- [ ] **Step 1: Write the failing test**

```ts
// frontend/utils/__tests__/deckStyles.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_STYLES, DECK_STYLE_LABELS, isDeckStyle } from '../deckStyles';
import { parseSettings } from '../settingsStorage';

test('four deck styles, engraved last', () => {
  assert.deepEqual([...DECK_STYLES], ['minimal', 'pips', 'foil', 'engraved']);
  for (const s of DECK_STYLES) assert.ok(DECK_STYLE_LABELS[s]);
});

test('isDeckStyle accepts engraved and rejects unknown', () => {
  assert.equal(isDeckStyle('engraved'), true);
  assert.equal(isDeckStyle('wood'), false);
});

test('settings document accepts engraved', () => {
  assert.equal(parseSettings(JSON.stringify({ deckStyle: 'engraved' })).deckStyle, 'engraved');
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd frontend && npm test`
Expected: FAIL on the array comparison.

- [ ] **Step 3: Extend the tokens and rename the type**

`utils/deckStyles.ts`:

```ts
export type DeckStyle = 'minimal' | 'pips' | 'foil' | 'engraved';
export const DECK_STYLES: readonly DeckStyle[] = ['minimal', 'pips', 'foil', 'engraved'];
export const DECK_STYLE_LABELS: Record<DeckStyle, string> = {
  minimal: 'Minimal',
  pips: 'Classic pips',
  foil: 'Gold foil',
  engraved: 'Engraved',
};
```

`utils/theme.ts` lines 37–40 become:

```ts
export type { DeckStyle } from './deckStyles';
import type { DeckStyle as _DeckStyle } from './deckStyles';
/** @deprecated Use DeckStyle. Kept so existing callers compile. */
export type CardStyle = _DeckStyle;
```

- [ ] **Step 4: Run the tests**

Run: `cd frontend && npm test` → pass. Run `npx tsc --noEmit` → `PlayingCard` compiles because `engraved` falls into the minimal branch through `effectiveStyle` for now.

- [ ] **Step 5: Draw the engraved face in `PlayingCard`**

Design source: the ornate ace in `Designs/Card Designs/*.webp` (open both files and look before coding). Rules from the spec: white stock, black ink only except red suits stay red, serif rank in the corners, one large centre suit glyph as a filled shape with an inner hatched ring, face cards use the rank letter inside a framed box.

Add `SERIF` to the existing import from `../utils/theme`. In the face-layout ternary, replace the single `) : (` delimiter between the current pips branch and the current minimal/foil branch with this complete engraved branch and a new final delimiter:

```tsx
        ) : effectiveStyle === 'engraved' ? (
          <View style={styles.minimalInner}>
            <View>
              <Text style={[styles.engravedRank, { fontSize: fonts.rank + 1, color }]}>{card.rank}</Text>
              <Text style={{ fontSize: fonts.suit - 1, color, lineHeight: fonts.suit + 1 }}>{symbol}</Text>
            </View>
            <View style={styles.centerPip}>
              {isFace ? (
                <View style={[styles.engravedFrame, { borderColor: color, width: dims.width * 0.5, height: dims.height * 0.36 }]}>
                  <Text style={[styles.engravedRank, { fontSize: fonts.center * 0.7, color }]}>{card.rank}</Text>
                </View>
              ) : (
                <View style={[styles.engravedRing, { borderColor: color, width: fonts.center * 1.35, height: fonts.center * 1.35, borderRadius: fonts.center * 0.675 }]}>
                  <View style={[styles.engravedHatch, { borderColor: color, borderRadius: fonts.center * 0.6 }]} />
                  <Text style={{ fontSize: fonts.center * 0.85, color, lineHeight: fonts.center * 1.0 }}>{symbol}</Text>
                </View>
              )}
            </View>
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <Text style={[styles.engravedRank, { fontSize: fonts.rank + 1, color }]}>{card.rank}</Text>
              <Text style={{ fontSize: fonts.suit - 1, color, lineHeight: fonts.suit + 1 }}>{symbol}</Text>
            </View>
          </View>
        ) : (
```

Styles:

```ts
  engravedRank: { fontFamily: SERIF, fontWeight: '700', lineHeight: 18 },
  engravedRing: {
    borderWidth: 1.2, alignItems: 'center', justifyContent: 'center',
  },
  engravedHatch: {
    position: 'absolute', top: 3, left: 3, right: 3, bottom: 3,
    borderWidth: 1, borderStyle: 'dashed', opacity: 0.55,
  },
  engravedFrame: {
    borderWidth: 1.2, borderRadius: 3, alignItems: 'center', justifyContent: 'center',
  },
```

The dashed inner border stands in for the hatched ring; `borderStyle: 'dashed'` renders on web and Android for `View`. Update the file header comment to list the four styles.

- [ ] **Step 6: Type-check, lint, suite**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`

- [ ] **Step 7: Manual check**

Home gear → Deck style now shows four previews; pick Engraved; start a 3-player game. Expected at 320/360/390/430: hand, prediction preview, trick cards and trump-selection hand all render engraved faces; one How to Play card inherits the same style; A♠ shows the ringed centre glyph; K♥ shows a red framed K; `minimal`, `pips`, `foil` each render correctly when picked. Take one screenshot per style at 390 and store under `docs/ux-review-2026-09-09/deck-<style>.png` for the session note.

- [ ] **Step 8: Commit**

```bash
git add frontend/utils/deckStyles.ts frontend/utils/theme.ts frontend/utils/__tests__/deckStyles.test.ts frontend/components/PlayingCard.tsx \
  docs/ux-review-2026-09-09/deck-minimal.png \
  docs/ux-review-2026-09-09/deck-pips.png \
  docs/ux-review-2026-09-09/deck-foil.png \
  docs/ux-review-2026-09-09/deck-engraved.png
git commit -m "feat: engraved deck face and DeckStyle type"
```

---

### Task 14: Play animation without a doubled card

**Files:**
- Create: `frontend/utils/playedCards.ts`
- Test: `frontend/utils/__tests__/playedCards.test.ts`
- Modify: `frontend/components/HandDisplay.tsx` (GestureCard, HandDisplay body)
- Modify: `frontend/app/game.tsx` (measure the trick slot and pass its screen-space centre)

**Interfaces:**
- Produces: `ScreenPoint`, `CardRect`, `cardKey(card)`, `pruneHidden(hidden, hand)` and `playVector(cardRect, target): { dx; dy }`.
- Produces: `HandDisplay` props `playTarget?: ScreenPoint | null` in window coordinates and `playResolutionKey?: number` advanced when the server resolves a local play.
- Produces: `HandDisplay` internal state `hiddenKeys: string[]`; a hidden card renders with `opacity: 0` and `pointerEvents: 'none'` until the server removes it from `hand`.

Why: today the tapped card stays in the hand at full opacity until the room snapshot arrives, while `TrickCardEntry` mounts the same card in the trick. That is the "two copies" bug the spec's acceptance forbids.

- [ ] **Step 1: Write the failing tests**

```ts
// frontend/utils/__tests__/playedCards.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardKey, playVector, pruneHidden } from '../playedCards';

test('cardKey is rank-suit', () => {
  assert.equal(cardKey({ rank: '10', suit: 'hearts' }), '10-hearts');
});

test('pruneHidden drops keys no longer in the hand', () => {
  const hand = [{ rank: 'A', suit: 'spades' }, { rank: '3', suit: 'clubs' }];
  assert.deepEqual(pruneHidden(['A-spades', 'K-hearts'], hand), ['A-spades']);
});

test('pruneHidden returns the same array when nothing changes', () => {
  const hidden = ['A-spades'];
  const hand = [{ rank: 'A', suit: 'spades' }];
  assert.equal(pruneHidden(hidden, hand), hidden);
});

test('playVector moves the card centre to the measured trick target', () => {
  assert.deepEqual(
    playVector({ x: 20, y: 600, width: 52, height: 74 }, { x: 180, y: 280 }),
    { dx: 134, dy: -357 },
  );
});

test('playVector includes horizontal travel for cards away from the trick slot', () => {
  const left = playVector({ x: 10, y: 600, width: 52, height: 74 }, { x: 180, y: 280 });
  const right = playVector({ x: 300, y: 600, width: 52, height: 74 }, { x: 180, y: 280 });
  assert.ok(left.dx > 0);
  assert.ok(right.dx < 0);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd frontend && npm test`
Expected: FAIL because `../playedCards` does not exist.

- [ ] **Step 3: Write the helper**

```ts
// frontend/utils/playedCards.ts
// Bookkeeping for cards the local player has thrown but the server has not
// yet removed from the hand. Keeps exactly one visible copy on screen.
export interface ScreenPoint { x: number; y: number }
export interface CardRect extends ScreenPoint { width: number; height: number }

export function cardKey(card: { rank: string; suit: string }): string {
  return `${card.rank}-${card.suit}`;
}

/** Remove hidden keys whose card has left the hand. Returns the same array if unchanged. */
export function pruneHidden(
  hidden: readonly string[],
  hand: readonly { rank: string; suit: string }[],
): string[] {
  const present = new Set(hand.map(cardKey));
  const next = hidden.filter((k) => present.has(k));
  return next.length === hidden.length ? (hidden as string[]) : next;
}

/** Screen-space translation that puts the card centre on the trick target. */
export function playVector(card: CardRect, target: ScreenPoint): { dx: number; dy: number } {
  return {
    dx: target.x - (card.x + card.width / 2),
    dy: target.y - (card.y + card.height / 2),
  };
}
```

- [ ] **Step 4: Run the tests** → pass.

- [ ] **Step 5: Measure the trick slot in `game.tsx`**

Import `ScreenPoint` from `../utils/playedCards`. Next to `stageSize`, add:

```ts
  const trickTargetRef = useRef<View>(null);
  const [playTarget, setPlayTarget] = useState<ScreenPoint | null>(null);
  const measurePlayTarget = useCallback(() => {
    requestAnimationFrame(() => {
      trickTargetRef.current?.measureInWindow((x, y, width, height) => {
        const next = { x: x + width / 2, y: y + height / 2 };
        setPlayTarget((prev) => (
          prev && Math.abs(prev.x - next.x) < 0.5 && Math.abs(prev.y - next.y) < 0.5
            ? prev
            : next
        ));
      });
    });
  }, []);
```

Directly inside `ovalStage`, before `<DealDeck>`, add a one-pixel target anchored at the stage-centred trick slot. Keeping it outside `tableSurface` makes the play target identical to Task 15's stage-space trick pile:

```tsx
                    <View
                      ref={trickTargetRef}
                      pointerEvents="none"
                      onLayout={measurePlayTarget}
                      style={styles.trickTarget}
                    />
```

Add `trickTarget: { position: 'absolute', left: '50%', top: '50%', width: 1, height: 1 }` to the styles. `onLayout` remeasures after viewport or stage-size changes.

Add `const [playResolutionKey, setPlayResolutionKey] = useState(0);` near the other game state. In the WebSocket `state` branch, before clearing `pendingActionRef.current`, increment it when the pending action was a play:

```ts
          if (pendingActionRef.current === 'play_card') {
            setPlayResolutionKey((value) => value + 1);
          }
          pendingActionRef.current = null;
```

Do the same at the start of the WebSocket `error` branch, before clearing the pending action. This makes both a successful snapshot and an explicit rejection resolve the hidden hand copy. Pass `playTarget={playTarget}` and `playResolutionKey={playResolutionKey}` to `<HandDisplay>`.

The server-rendered local card must mount at the target instead of replaying `TrickCardEntry`'s inbound animation. Change its `animate` prop to:

```tsx
animate={
  !trickResult
  && i === displayTrickCards.length - 1
  && tc.player_index !== your_index
}
```

Remote cards keep the existing inbound animation; local tap and swipe flights hand off to a stationary trick card.

- [ ] **Step 6: Add the measured tap flight in `HandDisplay`**

Add `playTarget?: ScreenPoint | null` and `playResolutionKey?: number` to `HandDisplayProps`; default the key to `0`, and pass `playTarget` into each `GestureCard`. Import `Easing` and `View` from React Native, plus `{ cardKey, playVector, pruneHidden, ScreenPoint }` from `../utils/playedCards`.

Change `GestureCard.children` to `(tapFly: () => void) => React.ReactNode`, add `playTarget?: ScreenPoint | null`, and attach `cardRef` to its existing `Animated.View`:

```ts
  const cardRef = useRef<View>(null);

  const finishCommit = () => {
    commitRef.current?.();
    drag.setValue({ x: 0, y: 0 });
    committing.current = false;
  };

  const tapFly = () => {
    if (committing.current || !canPlayRef.current || !commitRef.current) return;
    committing.current = true;
    if (reduceMotion || !playTarget || !cardRef.current) {
      finishCommit();
      return;
    }
    cardRef.current.measureInWindow((x, y, width, height) => {
      const vector = playVector({ x, y, width, height }, playTarget);
      Animated.timing(drag, {
        toValue: { x: vector.dx, y: vector.dy },
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(finishCommit);
    });
  };
```

Set `ref={cardRef}` on the existing `Animated.View` and render `{children(tapFly)}`. Do not edit `onPanResponderRelease`; it continues to commit swipe-to-throw plays through `commitRef`.

In `HandDisplay` add state and pruning:

```ts
  const [hiddenKeys, setHiddenKeys] = useState<string[]>([]);
  useEffect(() => {
    setHiddenKeys((prev) => pruneHidden(prev, hand));
  }, [hand]);
```

In the map, build the commit so it hides the card at the moment the play is sent:

```tsx
          const key = cardKey(card);
          const hidden = hiddenKeys.includes(key);
          const commit = canPlay && onPlayCard
            ? () => { setHiddenKeys((prev) => (prev.includes(key) ? prev : [...prev, key])); onPlayCard(card, i); }
            : undefined;
          return (
            <DealtCard key={key} index={i} reduceMotion={reduceMotion}>
              <GestureCard
                canPlay={canPlay}
                playPhase={isPlayPhase}
                reduceMotion={reduceMotion}
                playTarget={playTarget}
                onCommit={commit}
              >
                {(tapFly) => (
                  <View style={hidden ? styles.hiddenCard : undefined} pointerEvents={hidden ? 'none' : 'auto'}>
                    <PlayingCard
                      card={card}
                      size="hand"
                      scale={scale}
                      cardStyle={cardStyle}
                      highlighted={canPlay}
                      dimmed={isDimmed}
                      onPress={commit ? tapFly : undefined}
                      disabled={!canPlay}
                    />
                  </View>
                )}
              </GestureCard>
            </DealtCard>
          );
```

Add style `hiddenCard: { opacity: 0 }`. Because `commit` fires at the end of the 260ms flight, the card is hidden exactly when `onPlayCard` sends the action; the trick card mounts when the snapshot arrives, so at no time are two copies visible. Clear optimistic hidden state whenever `game.tsx` advances `playResolutionKey`:

```ts
  useEffect(() => {
    setHiddenKeys((prev) => (prev.length === 0 ? prev : []));
  }, [playResolutionKey]);
```

The explicit resolution key is required: `playableIndices` may remain non-null across a rejected play, so using it as the recovery signal can leave a card hidden forever. The functional equality guard avoids a redundant child render when no card is hidden.

- [ ] **Step 7: Type-check, lint, suite**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`

- [ ] **Step 8: Manual check**

Web at 320/390 and Android: tap the leftmost, centre and rightmost playable cards. Expected: all three converge horizontally and vertically on the same measured trick slot over about a quarter second, disappear, then the server-rendered trick card mounts there. Record at 0.25× and confirm no frame shows two copies. Swipe-to-throw still works. With reduce motion enabled, tap plays instantly with no flight. Provoke a rejected play from a stale tab and confirm the hidden card reappears when the server rejects it.

- [ ] **Step 9: Commit**

```bash
git add frontend/utils/playedCards.ts frontend/utils/__tests__/playedCards.test.ts frontend/components/HandDisplay.tsx frontend/app/game.tsx
git commit -m "feat: tapped card flies to the trick without a doubled copy"
```

---

### Task 15: Collect animation points at the winner's seat

**Files:**
- Create: `frontend/utils/collectTarget.ts`
- Test: `frontend/utils/__tests__/collectTarget.test.ts`
- Modify: `frontend/app/game.tsx:456-483` (timing), `:1376-1385` (target), `:1552-1582` (transform)

**Interfaces:**
- Produces: `collectTarget(args: { winnerRelative: number; opponentSeat: { left: number; top: number } | null; seatW: number; seatH: number; stageW: number; stageH: number }): { dx: number; dy: number }` — offset from the stage centre to the winner's seat centre; for the local player (`winnerRelative === 0`) returns `{ dx: 0, dy: stageH / 2 + 60 }`.

- [ ] **Step 1: Write the failing tests**

```ts
// frontend/utils/__tests__/collectTarget.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectTarget } from '../collectTarget';
import { seatPositions, seatSize } from '../tableLayout';

test('local winner collects downward to the hand', () => {
  const t = collectTarget({ winnerRelative: 0, opponentSeat: null, seatW: 96, seatH: 76, stageW: 360, stageH: 400 });
  assert.equal(t.dx, 0);
  assert.ok(t.dy > 200);
});

test('every opponent seat gets a vector that points at that seat', () => {
  const stageW = 360, stageH = 400;
  const { width, height } = seatSize(6, stageW);
  const pos = seatPositions(6, stageW, stageH, width, height);
  pos.forEach((p, i) => {
    const t = collectTarget({ winnerRelative: i + 1, opponentSeat: p, seatW: width, seatH: height, stageW, stageH });
    const seatCx = p.left + width / 2 - stageW / 2;
    const seatCy = p.top + height / 2 - stageH / 2;
    assert.ok(Math.abs(t.dx - seatCx) < 1, `seat ${i} dx`);
    assert.ok(Math.abs(t.dy - seatCy) < 1, `seat ${i} dy`);
  });
});

test('missing seat data falls back to a left or right sweep', () => {
  const left = collectTarget({ winnerRelative: 1, opponentSeat: null, seatW: 96, seatH: 76, stageW: 360, stageH: 400 });
  const right = collectTarget({ winnerRelative: 5, opponentSeat: null, seatW: 96, seatH: 76, stageW: 360, stageH: 400 });
  assert.ok(left.dx < 0 && left.dy < 0);
  assert.ok(right.dx > 0 && right.dy < 0);
});
```

- [ ] **Step 2: Run to verify failure** → module not found.

- [ ] **Step 3: Write the helper**

```ts
// frontend/utils/collectTarget.ts
// Where a finished trick flies when it is collected: the winner's seat.
export interface CollectArgs {
  winnerRelative: number;   // 0 = local player, 1..n-1 = opponents clockwise
  opponentSeat: { left: number; top: number } | null;
  seatW: number;
  seatH: number;
  stageW: number;
  stageH: number;
}

export function collectTarget(a: CollectArgs): { dx: number; dy: number } {
  if (a.winnerRelative === 0) return { dx: 0, dy: a.stageH / 2 + 60 };
  if (a.opponentSeat) {
    return {
      dx: a.opponentSeat.left + a.seatW / 2 - a.stageW / 2,
      dy: a.opponentSeat.top + a.seatH / 2 - a.stageH / 2,
    };
  }
  // Fallback before the stage has measured: sweep left or right and up.
  const leftSide = a.winnerRelative <= 3;
  return { dx: leftSide ? -145 : 145, dy: -115 };
}
```

- [ ] **Step 4: Run the tests** → pass.

- [ ] **Step 5: Use it in `game.tsx`**

Replace lines ~1379–1385 (`winnerRelative`, `collectToX`, `collectToY`). The seat positions are computed inside the stage render closure at line ~1511, so hoist these exact statements to just after `const opponents = ...` (line ~822), then delete their duplicate inside the closure:

```ts
  const { width: seatW, height: seatH, avatar: seatAvatar } = seatSize(opponents.length, stageSize.w);
  const positions = seatPositions(opponents.length, stageSize.w, stageSize.h, seatW, seatH);
```

Then add:

```ts
  const winnerRelative = trickResult
    ? (trickResult.winner_index - your_index + players.length) % players.length
    : 0;
  const winnerOpponent = trickResult
    ? opponents.findIndex((p) => p.id === players[trickResult.winner_index]?.id)
    : -1;
  const collect = collectTarget({
    winnerRelative,
    opponentSeat: winnerOpponent >= 0 ? positions[winnerOpponent] : null,
    seatW, seatH, stageW: stageSize.w, stageH: stageSize.h,
  });
```

Import `{ collectTarget } from '../utils/collectTarget'`.

The vectors above use the oval-stage centre as their origin. The current trick pile is a child of `tableSurface`, whose vertical centre is offset and whose `overflow: 'hidden'` clips outbound cards. Move the pile out of `tableSurface` before applying the vector:

1. Inside `tableSurface`, remove the current ternary that renders the animated trick pile when `displayTrickCards.length > 0` and the centre label otherwise. Put back only this explicit empty-state label:

```tsx
                    {(!displayTrickCards || displayTrickCards.length === 0) && (
                      <Text style={styles.tableCenterLabel}>
                        {phase === 'bidding'
                          ? isMyTurn
                            ? 'Your turn — predict'
                            : `Waiting for ${currentPlayerName} to predict`
                          : isMyTurn
                            ? 'Your turn — play a card'
                            : `Waiting for ${currentPlayerName} to ${gameState.current_trick.length === 0 ? 'lead' : 'play'}`}
                      </Text>
                    )}
```

2. Immediately after the closing `</View>` for `tableSurface`, before `opponents.map`, render the trick pile in a stage-centred, unclipped sibling layer:

```tsx
                  {displayTrickCards && displayTrickCards.length > 0 && (
                    <View pointerEvents="none" style={styles.trickFlightLayer}>
                      <Animated.View
                        style={[
                          styles.trickCards,
                          trickResult && {
                            opacity: trickCollect.interpolate({
                              inputRange: [0, 0.72, 1],
                              outputRange: [1, 1, 0],
                            }),
                            transform: [
                              {
                                translateX: trickCollect.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0, collect.dx],
                                }),
                              },
                              {
                                translateY: trickCollect.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0, collect.dy],
                                }),
                              },
                              {
                                scale: trickCollect.interpolate({
                                  inputRange: [0, 0.6, 1],
                                  outputRange: [1, 1.08, 0.38],
                                }),
                              },
                            ],
                          },
                        ]}
                      >
                        {displayTrickCards.map((tc: any, i: number) => {
                          const isWinner = trickResult && tc.player_index === trickResult.winner_index;
                          return (
                            <View key={i} style={styles.trickCardWrap}>
                              <TrickCardEntry
                                animate={
                                  !trickResult
                                  && i === displayTrickCards.length - 1
                                  && tc.player_index !== your_index
                                }
                                playerIndex={tc.player_index}
                                yourIndex={your_index}
                                playerCount={players.length}
                              >
                                <View style={isWinner ? styles.winnerHighlight : undefined}>
                                  <PlayingCard
                                    card={tc.card}
                                    size="trick"
                                    cardStyle={settings.deckStyle}
                                    highlighted={isWinner}
                                  />
                                </View>
                              </TrickCardEntry>
                              <Text style={styles.trickCardName}>
                                {players[tc.player_index]?.name || '?'}
                              </Text>
                            </View>
                          );
                        })}
                      </Animated.View>
                    </View>
                  )}
```

3. Add the stage-space layer style. Do not change `tableSurface.overflow`; the moving cards are no longer its children.

```ts
  trickFlightLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    overflow: 'visible',
  },
```

Change the collect timing at line ~472: `duration: 560` → `duration: 320`, and `Animated.delay(760)` stays (the winner label needs its beat). Keep the existing opacity fade (`[1, 1, 0]`) so the cards fade during the flight as the spec asks.

- [ ] **Step 6: Type-check, lint, suite**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`

- [ ] **Step 7: Manual check**

Seven-seat game on web (360, 390) and Android. Let each of the six bots win at least one trick (play low cards). Expected: the collected trick slides toward the winning seat every time, including the two lower-left / lower-right seats; when you win it slides down into your hand; under reduce motion the trick simply clears.

- [ ] **Step 8: Commit**

```bash
git add frontend/utils/collectTarget.ts frontend/utils/__tests__/collectTarget.test.ts frontend/app/game.tsx
git commit -m "feat: collected trick flies to the winner's seat"
```

---

### Task 16: Stage 3 gate and wrap

- [ ] **Step 1: Full verification**

Run: `cd frontend && npx tsc --noEmit && npx expo lint && npm test`
Expected: type-check and lint exit 0 with no new warnings; test count is 26 (baseline) + 6 bidSelection + 7 standings + 3 suits + 2 tableLayout + 6 handLayout + 11 settingsStorage + 3 deckStyles + 5 playedCards + 3 collectTarget = 72 or more.

- [ ] **Step 2: Matrix pass**

Home, lobby with three seats, table with seven seats, game over with a tie, at 320/360/390/430 on web and on the Android phone, for each of the four deck styles on the table. Append results under "Stage 3" in `docs/superpowers/plans/2026-09-13-stage1-checks.md`.

- [ ] **Step 3: Adversarial pass**

Check each of these and fix before closing:
- Settings load is async: a card played in the first 100ms after launch uses `DEFAULT_SETTINGS`. Confirm no crash, and confirm a setting changed before load completes is merged into the loaded document rather than overwritten.
- `fireHaptic` is in the WebSocket effect dependency list; confirm its identity is still stable (`[]` deps) so the socket does not reconnect when settings change.
- `useTableSound` creates three `useAudioPlayer` instances; confirm toggling `muted` does not remount them (it is a boolean argument, not a source change).
- `SettingsSheet` and `TableMenuSheet` both use `Modal`; confirm opening the table menu while `BiddingModal` is visible layers correctly on Android (RN Modals stack in mount order).

- [ ] **Step 4: Commit and wrap**

```bash
git add docs/superpowers/plans/2026-09-13-stage1-checks.md
git commit -m "docs: stage 3 check record"
```

Write the end-of-session records directly; do not depend on a `wrap-session` skill. Create the dated note under `~/Desktop/My Obsidian Vault/Venom Vault/Projects/Judgement App/Sessions/`, update `Learnings.md`, and create or update `Decisions.md` with: settings context over prop drilling; measured tap flight hides the hand card when the play is sent; `handLayout` replaces `handCardScale`; trick collection animates in oval-stage coordinates. Update `Simply Explained.md` only if implementation introduced a concept not already covered.

---

## Self-review

**Spec coverage:** 1.1 → Task 1. 1.2 → Task 2. 1.3 → Task 3. 1.4 → Task 4, including a non-overlapping reaction trigger in the fixed footer. 1.5 → Task 5. 1.6 → Task 6, including the bidding-preview floor. 1.7 → Task 7. Stage 2 storage + failure-safe migration → Task 9. `useSettings` in `_layout` → Task 10. `useTableSound(muted)`, game and bidding haptic gates, and global card-face fallback → Task 10. Home haptic gate, gear and sheet → Task 11. ⋯ menu → Task 12. `engraved` + `DeckStyle`/`CardStyle` alias → Task 13. Measured play-to-slot animation and single-copy handoff → Task 14. Stage-coordinate collect animation outside the clipped table surface → Task 15. Testing summary (standings, hand layout, bid stability, settings migration) → Tasks 2, 6, 1, 9. Manual matrix → Tasks 8, 12 gate, 16.

**Deviations from the spec, stated:** the suite is `node:test`, not Jest. `handCardScale` is replaced by `handLayout(count, availableWidth)` because the return type changes anyway. The lobby has no "?" icon today, so Task 12 adds the ⋯ button beside Back rather than replacing one. `BiddingModal` selection-stability test covers the pure `reconcileBid` logic; the React effect wiring is a manual check because no DOM test renderer is installed.

**Type consistency:** `seatSize` returns `{ width, height, avatar }` (Task 5) and Task 15 destructures the same. `handLayout` returns `{ scale, rows, perRow }` and both Stage 1 callers use its scale without a second multiplier. `Settings` is identical in Tasks 9–12. `BiddingModal.hapticsEnabled` is optional and receives the persisted boolean in Task 10. `ScreenPoint` is produced by Task 14 and shared by `game.tsx` and `HandDisplay`. `DeckStyle` is three values through Stage 2 and four from Task 13; `parseSettings` picks up the fourth automatically via `isDeckStyle`.
