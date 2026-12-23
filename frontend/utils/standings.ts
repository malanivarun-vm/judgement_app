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
