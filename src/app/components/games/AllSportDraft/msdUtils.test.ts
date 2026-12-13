import {
  compareByValue,
  finishLabel,
  formatOdds,
  parseOdds,
  formatClockMinutes,
  formatCountdown,
  formatPoints,
  leagueColor,
  ordinal,
  pickLabel,
  placeLabel,
  seasonProgress,
  shortDate,
  snakeSlot,
} from "./msdUtils";

describe("snakeSlot", () => {
  it("ascends in odd rounds and descends in even rounds", () => {
    expect(snakeSlot(1, 4)).toEqual({ round: 1, slot: 1, pickInRound: 1 });
    expect(snakeSlot(4, 4)).toEqual({ round: 1, slot: 4, pickInRound: 4 });
    expect(snakeSlot(5, 4)).toEqual({ round: 2, slot: 4, pickInRound: 1 });
    expect(snakeSlot(8, 4)).toEqual({ round: 2, slot: 1, pickInRound: 4 });
    expect(snakeSlot(9, 4).slot).toBe(1);
  });
  it("labels picks round.pick", () => {
    expect(pickLabel(14, 12)).toBe("2.02");
    expect(pickLabel(3, 0)).toBe("#3");
  });
});

describe("labels", () => {
  it("ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st",
    ]);
  });
  it("placement ranges", () => {
    expect(placeLabel(1, 1)).toBe("Champion");
    expect(placeLabel(2, 2)).toBe("Runner-up");
    expect(placeLabel(3, 4)).toBe("3rd–4th");
    expect(placeLabel(5, 5)).toBe("5th");
    expect(placeLabel(null, null)).toBe("");
  });
  it("golf finishes", () => {
    expect(finishLabel(5, true)).toBe("T5");
    expect(finishLabel(1, false)).toBe("1");
    expect(finishLabel(null, false)).toBe("MC");
  });
  it("points drop trailing zeros", () => {
    expect(formatPoints(80)).toBe("80");
    expect(formatPoints(3.67)).toBe("3.67");
    expect(formatPoints(10.5)).toBe("10.5");
  });
});

describe("time formatting", () => {
  it("countdown", () => {
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(65_000)).toBe("1:05");
    expect(formatCountdown(12 * 3600_000 - 1000)).toBe("11:59:59");
    expect(formatCountdown(30 * 3600_000)).toBe("1d 6h");
  });
  it("clock minutes", () => {
    expect(formatClockMinutes(720)).toBe("12h");
    expect(formatClockMinutes(1440)).toBe("1d");
    expect(formatClockMinutes(90)).toBe("1h 30m");
    expect(formatClockMinutes(45)).toBe("45m");
  });
  it("short dates are timezone-safe", () => {
    expect(shortDate("2027-04-08")).toBe("Apr 8");
    expect(shortDate(undefined)).toBe("");
  });
  it("season progress clamps", () => {
    const now = new Date("2027-03-01T00:00:00Z");
    expect(seasonProgress("2027-04-01", "2027-05-01", now)).toBe(0);
    expect(seasonProgress("2027-01-01", "2027-02-01", now)).toBe(1);
    expect(seasonProgress(undefined, "2027-02-01", now)).toBe(0);
  });
});

describe("leagueColor", () => {
  it("is stable and has fallbacks", () => {
    expect(leagueColor("NFL")).toBe("#4f8cff");
    expect(leagueColor("XYZ")).toBe(leagueColor("XYZ"));
  });
});

describe("odds", () => {
  it("formats and parses American odds", () => {
    expect(formatOdds(450)).toBe("+450");
    expect(formatOdds(-120)).toBe("-120");
    expect(formatOdds(null)).toBe("");
    expect(parseOdds("+450")).toBe(450);
    expect(parseOdds(" 1,200 ")).toBe(1200);
    expect(parseOdds("-120")).toBe(-120);
    expect(parseOdds("0")).toBe(0);
    expect(parseOdds("45")).toBeNull();
    expect(parseOdds("4.5")).toBeNull();
  });

  it("sorts by title probability, unpriced last, then rank", () => {
    const rows = [
      { name: "CBB #1", defaultRank: 1, titleProb: 0.08 },
      { name: "Unpriced #1", defaultRank: 1 },
      { name: "NFL #3", defaultRank: 3, titleProb: 0.12 },
      { name: "Unpriced #2", defaultRank: 2, titleProb: null },
    ];
    expect([...rows].sort(compareByValue).map((r) => r.name)).toEqual(["NFL #3", "CBB #1", "Unpriced #1", "Unpriced #2"]);
  });
});
