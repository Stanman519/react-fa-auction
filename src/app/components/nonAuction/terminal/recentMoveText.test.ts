import { recentMoveText } from "./recentMoveText";

const m = (o: Partial<Parameters<typeof recentMoveText>[0]>) =>
  recentMoveText({ action: "ADD", playerName: "Puka Nacua", ...o });

describe("recentMoveText", () => {
  it("IR moves are not cuts or signings", () => {
    expect(m({ action: "DROP", kind: "IR_ON" })).toBe("moved Puka Nacua to IR");
    expect(m({ kind: "IR_OFF", salary: 15, years: 2 })).toBe("activated Puka Nacua from IR");
  });

  it("taxi and trades", () => {
    expect(m({ action: "DROP", kind: "TAXI_ON" })).toBe("moved Puka Nacua to taxi");
    expect(m({ kind: "TAXI_OFF" })).toBe("promoted Puka Nacua from taxi");
    expect(m({ kind: "TRADE_IN", salary: 15, years: 2 })).toBe("traded for Puka Nacua · $15M × 2YR");
    expect(m({ action: "DROP", kind: "TRADE_OUT" })).toBe("traded away Puka Nacua");
  });

  it("signings show contract, omitting unknown years", () => {
    expect(m({ kind: "SIGN", salary: 4, years: 1 })).toBe("signed Puka Nacua · $4M × 1YR");
    expect(m({ kind: "SIGN", salary: 1 })).toBe("signed Puka Nacua · $1M");
    expect(m({ kind: "SIGN" })).toBe("signed Puka Nacua");
    expect(m({ action: "DROP", kind: "CUT" })).toBe("cut Puka Nacua");
  });

  it("old API without kind doesn't claim cut/signed", () => {
    expect(m({ action: "DROP" })).toBe("removed Puka Nacua");
    expect(m({})).toBe("added Puka Nacua");
  });
});
