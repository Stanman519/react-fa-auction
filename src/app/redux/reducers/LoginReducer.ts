import { User } from "@auth0/auth0-react";
import { LoginAction, UPDATE_LOGIN } from "../actions/LoginActions";
import Owner, { LeagueLoginInfo } from "./OwnerReducer";

export interface LoginState {
  owner: Owner;
  currentLeagueId?: number;
  authUser?: User;
  authSynchronized: boolean;
  redirected: string;
  authError?: string;
  // Set when this NEW login's email matches an existing profile: the user must link
  // (prove the other login) or opt to create a separate profile. Value = existing provider.
  linkRequired?: string;
}

const defaultState: LoginState = {
  owner: {
    pools: [],
    ownerId: -1,
    ownername: "",
    password: "",
    confidencePaid: false,
    leagues: [],
    streamToken: "",
    premium: false,
    displayName: "",
    avatar: "",
    //tipsUsed: []
  },
  authSynchronized: false,
  redirected: "",
  currentLeagueId: undefined,
  authUser: undefined,
};

export const loginReducer = (
  state = defaultState,
  action: LoginAction,
): LoginState => {
  switch (action.type) {
    case UPDATE_LOGIN:
      return action.payload;
    default:
      return state;
  }
};
