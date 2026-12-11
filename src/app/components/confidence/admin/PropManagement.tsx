import { RootState, useAppSelector } from "../../../hooks";
import GeneralApiSvc from "../../../services/GeneralApiSvc";
import { Prop } from "../../../models/ConfidenceDTOs";
import { useAuth0 } from "@auth0/auth0-react";
import { Alert, Box, Button, FormControlLabel, Radio, RadioGroup, TextField } from "@mui/material";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { AdminPanel } from "./AdminPanel";
import { getMatchups } from "../../../redux/actions/ConfidenceActions";



interface PropEntries {
    prompt: string
    left: string
    right: string
}
interface stateRadio {
  id?: number,
  value?: string
}
export function PropManagement() {
    const [entries, setEntries] = useState<PropEntries>({prompt: "", left: '', right: ''})
    const [year, setYear] = useState<number>(new Date().getFullYear())
    const [week, setWeek] = useState<number>(1)
    const [status, setStatus] = useState<{ ok: boolean; msg: string }>()
    const dispatch = useDispatch()
    const {props} = useAppSelector((state:RootState) => state.confidence)
    const [value, setValue] = useState<stateRadio[]>([]);
    const { user } = useAuth0();

    const uploadProp = async () => {
        if (!user?.sub) {
            alert('Please log in to upload props');
            return;
        }
        const prop: Prop = {
            year, week, prompt: entries.prompt, optionA: entries.left, optionB: entries.right, pickable: true
        }
        if (!year || week < 1) {
            setStatus({ ok: false, msg: 'Set a valid year and week (1-4).' });
            return;
        }
        const body = [prop]
        try {
            await GeneralApiSvc.submitProp(body, user.sub);
            setEntries({ prompt: '', left: '', right: '' });
            setStatus({ ok: true, msg: `Prop saved for ${year} week ${week}.` });
        } catch (e: any) {
            setStatus({ ok: false, msg: e?.message || 'Failed to save prop.' });
        }
    }
    const submitWinner = async (matchupId: number) => {
      if (!user?.sub) {
          alert('Please log in to submit prop results');
          return;
      }
      const winningSide = value.find(m => m.id === matchupId)?.value ?? 'A'
      try {
          await GeneralApiSvc.setWinningProp(matchupId, winningSide, user.sub);
          setStatus({ ok: true, msg: `Prop ${matchupId} winner: ${winningSide}.` });
      } catch (e: any) {
          setStatus({ ok: false, msg: e?.message || 'Failed to save prop winner.' });
      }
  }
    const handleChange = (event: React.ChangeEvent<HTMLInputElement>, matchupId: number) => {
      var newVals = value.filter(v => v.id !== matchupId)
      setValue([...newVals, {id: matchupId, value: event.target.value}]);
    };


  return (
    <AdminPanel title="Prop Management">
        {status && (
          <Alert severity={status.ok ? 'success' : 'error'} onClose={() => setStatus(undefined)}>
            {status.msg}
          </Alert>
        )}
        <TextField id="filled-basic" label="PROMPT" variant="filled" value={entries.prompt}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
            setEntries({...entries, prompt: event.target.value});
          }}
        />
        <TextField id="filled-basic" label="OPTION A" variant="filled" value={entries.left}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                    setEntries({...entries, left: event.target.value});
                  }} />
        <TextField id="filled-basic" label="OPTION B" variant="filled" value={entries.right}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                    setEntries({...entries, right: event.target.value});
                  }}/>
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
                setYear(Number.parseInt(event.target.value))}}
            value={year}
            />
            <Button onClick={() => user && dispatch(getMatchups(user, year) as any)}>See Props from this year</Button>
        </div>
        <Button disabled={(!entries.left || !entries.right || !entries.prompt)} onClick={async () => await uploadProp()}>Upload Prop</Button>


        <AdminPanel title="Decide Props" sx={{ mx: 0 }}>
        {props?.filter((m: any) => !m.pickable && m.id !== undefined)?.map((m: any, i: number) =>
            <Box key={m.id} className="m-1" sx={{ border: 1, borderColor: "divider", borderRadius: 1 }}>
                <RadioGroup

                    aria-labelledby="demo-controlled-radio-buttons-group"
                    name="controlled-radio-buttons-group"
                    value={value.find(v => v.id === m.id)?.value ?? m.winner ?? 'A'}
                    onChange={(e) => handleChange(e, m.id!)}
                >
                    <FormControlLabel value={"A"} control={<Radio />} label={m.optionA} />
                    <FormControlLabel value={"B"} control={<Radio />} label={m.optionB} />
                </RadioGroup>
                <Button onClick={async () => await submitWinner(m.id!)}>SUBMIT</Button>
            </Box>
            )}
      </AdminPanel>
    </AdminPanel>
  );
}
