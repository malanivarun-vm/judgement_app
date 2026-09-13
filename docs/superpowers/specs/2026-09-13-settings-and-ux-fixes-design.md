# Settings, deck styles and review fixes — design

Date: 2026-09-13. Base commit: e55f040. Source review: `docs/2026-09-09-ux-review.md`.

## Goal

Ship three things in order. Fix the six usability findings from the 9 September family playtest. Add a per-device Settings sheet reachable from the home screen. Wire deck face styles through every card surface and add the two missing table animations.

Order is fixed: stage 1 before stage 2 before stage 3. No visual work lands before the review fixes.

## Decisions taken in brainstorming

| Question | Decision |
|---|---|
| Scope | Review P1/P2 fixes first, then settings, then deck and motion |
| Deck style meaning | Card faces only. Backs unchanged |
| Settings entry | Home screen gear opens the full sheet. Table and lobby get a "⋯" menu with quick toggles only |
| Toggles in v1 | Sound on/off, sound pack (moved out of the lobby), haptics on/off, deck style |
| Not in v1 | Reduce motion override, card backs, new sound assets, the flat geometric deck reference |
| Mobbin | Blocked by paid plan. Design from the two references in `Designs/Card Designs` and the review screenshots |

## Stage 1 — review fixes

Each fix has an acceptance test that runs in the existing Jest suite where the logic is pure, and a manual check on the 320/360/390/430 viewport matrix otherwise.

### 1.1 Prediction draft survives unrelated room packets (P1)

Today `BiddingModal` rebuilds a restriction Set whenever the `restrictedBids` array reference changes, and its init effect depends on that Set, so any room snapshot resets the selected bid.

Change: the init effect keys on a `turnKey` prop (round number plus the bidder's turn index) supplied by `game.tsx`. It runs once per new key. A separate effect watches `restrictedSet` and only moves the selection if the current value has become illegal.

Accept: with selection at 1, replacing the restrictions array with an equal array leaves selection at 1. Replacing it with one that now forbids 1 moves selection to the first legal value. A new `turnKey` re-initialises.

### 1.2 Tied scores show shared placement (P2)

`game.tsx` game-over and `ScoreBoard` both sort by score and crown index 0.

Change: a pure helper `rankPlayers(players)` in `utils/standings.ts` returns `{ player, rank, tied }` using competition ranking (1, 1, 3). Game over shows "X and Y share the table" when more than one player holds rank 1, and lists tied players with the same rank number. The recap leader line does the same.

Accept: unit tests for a unique winner, a two-way tie for first, and a tie below first.

### 1.3 Join Room button no longer clips (P2)

Change: in the stacked narrow layout, `actionCreate` and `actionJoin` drop `flex: 1` and size to content. The row layout is unchanged.

Accept: at 320, 360 and 390 the whole 46px button is visible after scrolling into view, with keyboard open and closed.

### 1.4 Start Game is a lobby footer (P2)

Change: the lobby body becomes a scroll view with a fixed footer. The footer holds player-count status and Start Game for the host, or the waiting line for guests. The sound pack section is deleted from the lobby. Lobby chat collapses behind a "Chat (n)" toggle that defaults closed.

Accept: with three seats at 390×844 the Start Game button is visible without scrolling.

### 1.5 Seven-seat names and trump stay readable (P2)

Change: `OpponentSeat` moves the name to its own line under the avatar, with the avatar shrunk at seven seats. Tapping a seat shows the full name and bid history in a small popover for two seconds. The trump chip uses the suit symbol plus a short label that never truncates ("♥ Hearts" at 360).

Accept: names of 8 to 12 characters are distinguishable at seven seats and 360px. The trump chip shows the full suit name at 360px.

### 1.6 Hand cards keep a minimum size (P2)

Change: `handCardScale` gains a floor. Cards never scale below 0.72 of the hand size (about 37×53px). When the two-row budget would need a smaller scale, the hand uses three rows. Row count is returned alongside scale so `HandDisplay` and `BiddingModal` share the same layout.

Accept: unit tests for 7, 13 and 17 cards at 320, 360 and 390 widths. Every result has scale ≥ 0.72 and rows ≤ 3.

### 1.7 Copy correction

"Reconnecting — moves are paused" becomes "Reconnecting. The table keeps its pace." No other copy changes in this stage.

## Stage 2 — settings

### Storage

One JSON document under the AsyncStorage key `judgement_settings_v1`:

```ts
type Settings = {
  soundOn: boolean;       // default true
  soundPack: SoundPack;   // default 'luxury'; migrated from judgement_sound_pack on first read
  hapticsOn: boolean;     // default true
  deckStyle: DeckStyle;   // default 'minimal'
};
```

A `useSettings()` hook in `utils/settings.ts` wraps a small context provider mounted in `app/_layout.tsx`. It loads once, exposes `settings` and `update(partial)`, writes through on every update, and swallows storage failures. The old `judgement_sound_pack` key is read once, copied in, then deleted.

### Wiring

- `useTableSound(pack)` gains a `muted` argument. When muted, every play is a no-op.
- The four `Haptics.*` call sites in `game.tsx` go through one `haptic(kind)` helper that checks `hapticsOn`.
- `deckStyle` is passed to `HandDisplay`, `BiddingModal` and the trick surface as `cardStyle`.

### Home screen sheet

A gear icon sits top right on the home page, 44px target. It opens a bottom sheet with four rows in this order: Sound (switch), Sound pack (four chips, disabled when Sound is off), Haptics (switch), Deck style (horizontal row of live `PlayingCard` previews, one per style, selected one gets the gold border). The sheet uses the same felt surface and gold rule as the rest of the app. A "Done" button closes it.

### Table and lobby menu (Option A, approved 2026-09-13)

The "?" header icon on the table and the lobby becomes "⋯". It opens a short sheet: Sound (switch), Haptics (switch), How to play (link), Leave table (destructive, opens the existing leave modal). The deck picker is not in this sheet. The header keeps three icons, so no layout shifts at 360px.

Accept: toggle Sound off on home, start a game, play a card, no audio. Toggle on from the table menu, play a card, audio. Reload the page, settings persist. Fresh install with the legacy key set to `chaotic` migrates to the new document.

## Stage 3 — deck faces and motion

### Deck styles

Existing `minimal`, `pips` and `foil` are wired end to end. One new style is added:

- `engraved`: white stock, black ink only, serif rank in the corners, and a single large centre suit glyph drawn as a filled shape with an inner hatched ring. This follows the ornate ace in `Designs/Card Designs`. Red suits keep their red so the game stays readable. Face cards use the rank letter inside a framed box rather than illustrated courts.

The flat geometric reference is out of scope.

`DeckStyle` replaces `CardStyle` as the exported type name, with `CardStyle` kept as an alias so no caller breaks.

### Motion

Two animations, both using the existing `Animated` API and both skipped under reduce motion:

- Play: the tapped hand card scales up slightly and translates to its trick slot over 260ms with an ease-out curve, then the real trick card mounts in place.
- Collect: when a trick resolves, the trick cards translate toward the winner's seat and fade over 320ms before the slot clears.

Accept: manual check on web and Android that a play never shows two copies of the card at once, and that collect points at the correct seat for every seat index.

## Out of scope

Reanimated migration, card backs, new sound assets, reduce motion override, analytics events from the events plan, and app-store packaging.

## Testing summary

- Jest: `standings`, `handCardScale` rows and floor, `BiddingModal` selection stability, settings migration.
- Manual matrix: 320, 360, 390, 430 widths on web, plus one real Android phone, for home, lobby with three seats, table with seven seats, and game over with a tie.
