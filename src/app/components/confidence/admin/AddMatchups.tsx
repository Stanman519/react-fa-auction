import React, { useEffect } from "react";
import { Alert, Button, Input, TextField, Select, MenuItem, Box } from "@mui/material";
import { NflMatchup, NflTeam } from "../../../models/ConfidenceDTOs";
import GeneralApiSvc from "../../../services/GeneralApiSvc";
import { AddMatchupTeamSelector } from "./AddMatchupTeamSelector";
import { useDispatch } from "react-redux";
import {
  adminAddNewMatchup,
  getMatchups,
  makeMatchupsUnpickable,
  setupAdminScreen,
} from "../../../redux/actions/ConfidenceActions";
import { useAppSelector } from "../../../hooks";
import { useAuth0 } from "@auth0/auth0-react";
import { AdminPanel } from "./AdminPanel";

export interface NewMatchup {
  left: number;
  right: number;
  index: number;
}

export const AddMatchups = (): JSX.Element => {
  // Pools are keyed by the calendar year of the playoff games (Jan 2027 → 2027).
  const [year, setYear] = React.useState<number>(new Date().getFullYear());
  const [week, setWeek] = React.useState<number>(1);
  const [status, setStatus] = React.useState<{ ok: boolean; msg: string }>();
  const [teams, setTeams] = React.useState<NflTeam[]>([]);
  const { owner, authSynchronized } = useAppSelector((state) => state.profile);
  const { matchups, nflTeams } = useAppSelector((state) => state.confidence);

  const [newMatchups, setNewMatchups] = React.useState<NewMatchup[]>([]);
  const dispatch = useDispatch();
  const { user, isAuthenticated, loginWithRedirect, isLoading } = useAuth0();

  useEffect(() => {
    if (!isLoading && isAuthenticated && user?.sub && authSynchronized) {
      dispatch(setupAdminScreen());
    }
  }, [isLoading, isAuthenticated, user, authSynchronized]);

  useEffect(() => {
    if (nflTeams && nflTeams?.length > 0) {
      setTeams(nflTeams);
      setNewMatchups([{ index: 0, left: 0, right: 0 }]);
    }
  }, [nflTeams]);

  const draftChanges = (index: number, id: number, side: "left" | "right") => {
    let draft = [...newMatchups];
    const editIndex = draft.findIndex((d) => d.index == index);
    if (editIndex < 0) return;
    side === "left"
      ? (draft[editIndex].left = id)
      : (draft[editIndex].right = id);
    setNewMatchups(draft);
  };

  const addMatchup = () => {
    const newMatchup: NewMatchup = {
      index: newMatchups.length,
      left: 0,
      right: 0,
    };
    setNewMatchups([...newMatchups, newMatchup]);
  };

  return (
    <AdminPanel title="Add Matchups">
      {status && (
        <Alert severity={status.ok ? "success" : "error"} onClose={() => setStatus(undefined)}>
          {status.msg}
        </Alert>
      )}
      {teams.length > 0 &&
        newMatchups.map((nm, index) => (
          <AddMatchupTeamSelector
            key={index}
            teams={teams}
            setLeft={(ind, id) => draftChanges(ind, id, "left")}
            setRight={(ind, id) => draftChanges(ind, id, "right")}
            left={nm.left}
            right={nm.right}
            index={index}
          />
        ))}
      <Button
        variant="outlined"
        onClick={() => {
          setNewMatchups([
            ...newMatchups,
            { index: newMatchups.length, left: 0, right: 0 },
          ]);
        }}
      >
        ADD MATCHUP
      </Button>
      <div className="flex flex-row content-between m-1 w-full">
        <TextField
          id="outlined-number"
          label="Set Week"
          type="number"
          InputLabelProps={{
            shrink: true,
          }}
          onChange={(event) => setWeek(Number.parseInt(event.target.value))}
          value={week}
        />
        <TextField
          id="outlined-number"
          label="Set Year"
          type="number"
          InputLabelProps={{
            shrink: true,
          }}
          onChange={(event) => {
            setYear(Number.parseInt(event.target.value));
          }}
          value={year}
        />
      </div>

      <Button
        variant="outlined"
        onClick={async () => {
          if (!user?.sub) return;
          const complete = newMatchups.filter((m) => m.left && m.right);
          if (complete.length === 0 || complete.some((m) => m.left === m.right)) {
            setStatus({ ok: false, msg: "Pick two different teams for every matchup." });
            return;
          }
          if (!year || week < 1 || week > 4) {
            setStatus({ ok: false, msg: "Year required; week must be 1-4 (WC, DIV, CONF, SB)." });
            return;
          }
          try {
            await (dispatch(adminAddNewMatchup(teams, complete, week, year, user.sub)) as any);
            setStatus({ ok: true, msg: `Saved ${complete.length} matchups for ${year} week ${week}.` });
          } catch (e: any) {
            setStatus({ ok: false, msg: e?.message || "Failed to save matchups." });
          }
        }}
        disabled={!user?.sub}
      >
        SAVE TO DB
      </Button>
      <Button onClick={() => dispatch(getMatchups(user ?? {}, year))}>
        See Matchups from selected year
      </Button>
      <div>{matchups?.map((m) => <AdminMatchup key={m.id} m={m} />)}</div>

      <Button
        color="error"
        sx={{ margin: 4 }}
        onClick={async () => {
          if (!user?.sub) return;
          if (!window.confirm(`Lock ALL ${year} matchups and props? Picks close immediately.`)) return;
          try {
            await (dispatch(makeMatchupsUnpickable(user.sub, year)) as any);
            setStatus({ ok: true, msg: `Locked all ${year} matchups.` });
            dispatch(getMatchups(user, year));
          } catch (e: any) {
            setStatus({ ok: false, msg: e?.message || "Failed to lock matchups." });
          }
        }}
        disabled={!user?.sub}
      >
        LOCK ALL MATCHUPS
      </Button>
    </AdminPanel>
  );
};

export const AdminMatchup = ({ m }: { m: NflMatchup }): JSX.Element => {
  return (
    <Box
      className="flex flex-col m-3 w-1/2"
      sx={{ border: 1, borderColor: "divider", borderRadius: 1 }}
    >
      <div>Week:{m.week}</div>
      <div className="flex flex-row justify-between">
        <div>{m.left.name}</div>

        <div>{m.right.name}</div>
      </div>
    </Box>
  );
};
