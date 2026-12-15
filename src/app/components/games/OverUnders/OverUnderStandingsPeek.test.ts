import { peekRows } from "./OverUnderStandingsPeek";
import { RankedOuUser } from "./useOuStandings";

const ranked = (n: number): RankedOuUser[] =>
  Array.from({ length: n }, (_, i) => ({
    rank: i + 1,
    user: { id: 100 + i, owner: { ownerId: i + 1, displayName: `O${i + 1}` } } as any,
    tally: { w: 0, l: 0, tbd: 0, pts: 0, doublesHit: 0, contrarian: 0 },
  }));

const ranks = (r: ReturnType<typeof peekRows>) => r.rows.map((x) => x.rank);

describe("peekRows", () => {
  it("podium only when you're on it", () => {
    expect(ranks(peekRows(ranked(12), 2))).toEqual([1, 2, 3]);
  });

  it("adds you below the podium with a gap marker", () => {
    const r = peekRows(ranked(12), 9);
    expect(ranks(r)).toEqual([1, 2, 3, 9]);
    expect(r.gapBeforeLast).toBe(true);
  });

  it("no gap marker when you're 4th", () => {
    const r = peekRows(ranked(12), 4);
    expect(ranks(r)).toEqual([1, 2, 3, 4]);
    expect(r.gapBeforeLast).toBe(false);
  });

  it("not in the pool / tiny pool", () => {
    expect(ranks(peekRows(ranked(12), 999))).toEqual([1, 2, 3]);
    expect(ranks(peekRows(ranked(2), 1))).toEqual([1, 2]);
  });
});
