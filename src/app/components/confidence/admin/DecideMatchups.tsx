import { Draggable } from "@hello-pangea/dnd";
import React, { useEffect, useRef } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  SelectChangeEvent,
} from "@mui/material";
import { ArrowDownward, ArrowUpward } from "@mui/icons-material";
import { NflTeam } from "../../../models/ConfidenceDTOs";
import { useAppSelector } from "../../../hooks";
import GeneralApiSvc from "../../../services/GeneralApiSvc";
import { useAuth0 } from "@auth0/auth0-react";
import { AdminPanel } from "./AdminPanel";
import { useDispatch } from "react-redux";
import { getMatchups } from "../../../redux/actions/ConfidenceActions";

interface stateRadio {
  id?: number;
  value?: string;
}

export const DecideMatchups = (): JSX.Element => {
  const { matchups } = useAppSelector((state) => state.confidence);
  const [value, setValue] = React.useState<stateRadio[]>([]);
  const { user } = useAuth0();
  const dispatch = useDispatch();
  const [status, setStatus] = React.useState<{ ok: boolean; msg: string }>();

  // Load the current week on open; previously this was empty until
  // "See Matchups" was clicked in Add Matchups.
  useEffect(() => {
    if (user) dispatch(getMatchups(user) as any);
  }, [user]);

  // Radio values are team ids (strings) — the route expects an int team id.
  useEffect(() => {
    setValue(
      matchups.map((m) => {
        return { id: m.id, value: String(m.winner?.id ?? m.left.id) };
      }),
    );
  }, [matchups]);

  const submitWinner = async (matchupId: number) => {
    if (!user?.sub) {
      alert("Please log in to submit results");
      return;
    }
    const winningTeamId = value.find((m) => m.id === matchupId)?.value;
    if (!winningTeamId) return;
    try {
      await GeneralApiSvc.setWinnerForMatchup(matchupId, winningTeamId, user.sub);
      setStatus({ ok: true, msg: `Winner saved for matchup ${matchupId}.` });
    } catch (e: any) {
      setStatus({ ok: false, msg: e?.message || "Failed to save winner." });
    }
  };
  const setCurrentMatchup = async (matchupId: number) => {
    if (!user?.sub) {
      alert("Please log in to set current matchup");
      return;
    }
    try {
      await GeneralApiSvc.setCurrentMatchup(matchupId, user.sub);
      setStatus({ ok: true, msg: `Matchup ${matchupId} set as current game.` });
    } catch (e: any) {
      setStatus({ ok: false, msg: e?.message || "Failed to set current game." });
    }
  };
  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement>,
    matchupId: number,
  ) => {
    var newVals = value.filter((v) => v.id !== matchupId);
    setValue([...newVals, { id: matchupId, value: event.target.value }]);
  };
  return (
    <AdminPanel title="Decide Matchups">
      {status && (
        <Alert severity={status.ok ? "success" : "error"} onClose={() => setStatus(undefined)}>
          {status.msg}
        </Alert>
      )}
      {!matchups?.some((m) => !m.pickable) && (
        <Box className="m-1">No locked matchups this week. Lock picks first.</Box>
      )}
      {matchups
        ?.filter((m) => !m.pickable)
        ?.map((m, i) => (
          <Box
            key={m.id}
            className="m-1"
            sx={{ border: 1, borderColor: "divider", borderRadius: 1 }}
          >
            <RadioGroup
              aria-labelledby="demo-controlled-radio-buttons-group"
              name="controlled-radio-buttons-group"
              value={value.find((v) => v.id === m.id)?.value ?? String(m.left.id)}
              onChange={(e) => handleChange(e, m.id)}
            >
              <FormControlLabel
                value={String(m.left.id)}
                control={<Radio />}
                label={m.left.name}
              />
              <FormControlLabel
                value={String(m.right.id)}
                control={<Radio />}
                label={m.right.name}
              />
            </RadioGroup>
            <Button onClick={async () => await submitWinner(m.id)}>
              SUBMIT
            </Button>
            <Button onClick={async () => await setCurrentMatchup(m.id)}>
              SET CURRENT
            </Button>
          </Box>
        ))}
    </AdminPanel>
  );
};
