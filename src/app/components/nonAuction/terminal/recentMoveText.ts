import { RecentMove } from "../../../services/GeneralApiSvc";

type MoveLike = Pick<RecentMove, "action" | "kind" | "playerName" | "salary" | "years">;

const contract = (m: MoveLike) => {
  if (m.salary == null) return "";
  return m.years != null ? ` · $${m.salary}M × ${m.years}YR` : ` · $${m.salary}M`;
};

/** Dashboard wording for one recent move. IR/taxi moves are not signings or cuts. */
export const recentMoveText = (m: MoveLike): string => {
  const p = m.playerName;
  switch (m.kind) {
    case "SIGN":
      return `signed ${p}${contract(m)}`;
    case "CUT":
      return `cut ${p}`;
    case "IR_ON":
      return `moved ${p} to IR`;
    case "IR_OFF":
      return `activated ${p} from IR`;
    case "TAXI_ON":
      return `moved ${p} to taxi`;
    case "TAXI_OFF":
      return `promoted ${p} from taxi`;
    case "TRADE_IN":
      return `traded for ${p}${contract(m)}`;
    case "TRADE_OUT":
      return `traded away ${p}`;
    default:
      // older API without kind: direction only, no claim it was a signing/cut
      return m.action === "DROP" ? `removed ${p}` : `added ${p}`;
  }
};
