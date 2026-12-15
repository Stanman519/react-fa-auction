import { useMemo } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../../../redux/reducers/RootReducer";
import { PoolUser } from "../../../redux/reducers/OwnerReducer";
import { buildLineSides, PickTally, tallyPicks } from "./pickStatus";

export interface RankedOuUser {
  user: PoolUser;
  tally: PickTally;
  rank: number;
}

/** Pool standings, ranked: points, then doubles hit, then contrarian edge, then name. */
export function useOuStandings(): RankedOuUser[] {
  const { otherUsers: users, franchiseWinTotals } = useSelector(
    (state: RootState) => state.overUnders,
  );

  return useMemo(() => {
    const lines = franchiseWinTotals.map((f) => ({
      id: f.id,
      overUnder: f.overUnder,
      realWins: f.realWins,
      gamesRemaining: f.gamesRemaining,
    }));
    const sides = buildLineSides(users.flatMap((u) => u.picks ?? []));
    return users
      .map((u) => ({
        user: u,
        tally: tallyPicks(u.picks ?? [], lines, sides, users.length) as PickTally,
      }))
      .sort(
        (a, b) =>
          // wins are implied by pts − doublesHit, so they add nothing here
          b.tally.pts - a.tally.pts ||
          b.tally.doublesHit - a.tally.doublesHit ||
          b.tally.contrarian - a.tally.contrarian ||
          a.user.owner.displayName.localeCompare(b.user.owner.displayName),
      )
      .map((r, i) => ({ ...r, rank: i + 1 }));
  }, [users, franchiseWinTotals]);
}
