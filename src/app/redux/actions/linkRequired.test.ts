import GeneralApiSvc from "../../services/GeneralApiSvc";
import { synchronizeAuth0WithDbLogin, UPDATE_LOGIN } from "./LoginActions";
import { providerLabel } from "../../components/LinkAccountDialog";

jest.mock("../../services/GeneralApiSvc", () => ({
  __esModule: true,
  default: { synchronizeAuth: jest.fn() },
}));
jest.mock("@auth0/auth0-react", () => ({ useAuth0: jest.fn() }));
jest.mock("../../services/ChatUtils", () => ({ ChatClient: { connect: jest.fn() } }));

const state = () =>
  ({
    profile: { owner: { ownerId: -1, leagues: [] }, authSynchronized: false, redirected: "" },
    overUnders: {},
  }) as any;

const run = async (createSeparate = false) => {
  const dispatched: any[] = [];
  await synchronizeAuth0WithDbLogin({ sub: "auth0|new" }, createSeparate)(
    (a: any) => dispatched.push(a),
    state,
  );
  return dispatched.filter((a) => a.type === UPDATE_LOGIN).map((a) => a.payload);
};

describe("synchronizeAuth0WithDbLogin link handling", () => {
  beforeEach(() => jest.resetAllMocks());

  it("409 LINK_REQUIRED sets linkRequired (not authError) and stays unsynced", async () => {
    (GeneralApiSvc.synchronizeAuth as jest.Mock).mockRejectedValue(
      Object.assign(new Error("dup"), {
        status: 409,
        response: { status: 409, data: { code: "LINK_REQUIRED", existingProvider: "google-oauth2" } },
      }),
    );
    const [p] = await run();
    expect(p.linkRequired).toBe("google-oauth2");
    expect(p.authError).toBeUndefined();
    expect(p.authSynchronized).toBe(false);
  });

  it("other failures still set authError", async () => {
    (GeneralApiSvc.synchronizeAuth as jest.Mock).mockRejectedValue(new Error("Network error"));
    const [p] = await run();
    expect(p.authError).toBe("Network error");
    expect(p.linkRequired).toBeUndefined();
  });

  it("createSeparate is forwarded to the API and clears linkRequired on success", async () => {
    (GeneralApiSvc.synchronizeAuth as jest.Mock).mockResolvedValue({ ownerId: 5, leagues: [], pools: [] });
    const [p] = await run(true);
    expect(GeneralApiSvc.synchronizeAuth).toHaveBeenCalledWith({ sub: "auth0|new" }, true);
    expect(p.authSynchronized).toBe(true);
    expect(p.linkRequired).toBeUndefined();
  });
});

describe("providerLabel", () => {
  it("names common Auth0 providers", () => {
    expect(providerLabel("google-oauth2")).toBe("Google");
    expect(providerLabel("auth0")).toBe("email & password");
    expect(providerLabel(undefined)).toBe("another sign-in method");
  });
});
