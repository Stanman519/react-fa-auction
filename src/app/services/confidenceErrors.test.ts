import { AxiosError, AxiosResponse } from "axios";
import { determineSuccessOrErrorMsg } from "./GeneralApiSvc";
import { confidencePoints } from "./Common";

const resp = (status: number, data: any = {}): AxiosResponse =>
  ({ status, data, statusText: "", headers: {}, config: {} }) as AxiosResponse;

// Mirrors what axiosInstance's response interceptor rejects with.
const normalized = (message: string, response?: AxiosResponse) =>
  Object.assign(new Error(message), { response, status: response?.status });

describe("determineSuccessOrErrorMsg", () => {
  it("2xx response is success", () => {
    const r = determineSuccessOrErrorMsg<string>(resp(200, "ok"));
    expect(r).toEqual({ success: true, data: "ok" });
  });

  it("4xx response is failure with API friendlyMessage (used to be reported as success)", () => {
    const r = determineSuccessOrErrorMsg(
      resp(400, { friendlyMessage: "No pickable matchups found." }),
    );
    expect(r.success).toBe(false);
    expect(r.errorMsg).toBe("No pickable matchups found.");
  });

  it("normalized interceptor Error with response → API message", () => {
    const r = determineSuccessOrErrorMsg(
      normalized("x", resp(400, { friendlyMessage: "Points must be 1, 2" })),
    );
    expect(r).toEqual({ success: false, errorMsg: "Points must be 1, 2" });
  });

  it("401 / 403 map to friendly auth messages", () => {
    expect(determineSuccessOrErrorMsg(normalized("x", resp(401))).errorMsg).toMatch(/log in/);
    expect(determineSuccessOrErrorMsg(normalized("x", resp(403))).errorMsg).toMatch(/not authorized/);
  });

  it("network error (no response) doesn't throw", () => {
    expect(determineSuccessOrErrorMsg(undefined)).toEqual({
      success: false,
      errorMsg: "Network error occurred.",
    });
    expect(determineSuccessOrErrorMsg(new Error("timeout of 45000ms exceeded")).errorMsg).toBe(
      "timeout of 45000ms exceeded",
    );
  });

  it("raw AxiosError is handled", () => {
    const e = { isAxiosError: true, response: resp(500, { friendlyMessage: "boom" }), message: "" } as unknown as AxiosError;
    expect(determineSuccessOrErrorMsg(e)).toEqual({ success: false, errorMsg: "boom" });
  });
});

describe("confidencePoints", () => {
  // Must match the API's ConfidencePoints.Expected (top = 5 + week), which now rejects anything else.
  it.each([
    [1, 6],
    [2, 4],
    [3, 2],
    [4, 1],
  ])("week %i has %i games topping out at 5 + week", (week, games) => {
    const cp = confidencePoints.find((c) => c.week === week)!;
    expect(cp.points).toHaveLength(games);
    expect(Math.max(...cp.points)).toBe(5 + week);
    expect(Math.min(...cp.points)).toBe(5 + week - games + 1);
  });
});
