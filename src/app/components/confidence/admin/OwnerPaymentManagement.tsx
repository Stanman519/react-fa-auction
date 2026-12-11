import React, { useEffect, useState } from "react";
import { Alert, Button, Checkbox, FormControl, FormControlLabel } from "@mui/material";
import GeneralApiSvc from "../../../services/GeneralApiSvc";
import Owner from "../../../redux/reducers/OwnerReducer";
import { useAuth0 } from "@auth0/auth0-react";
import { AdminPanel } from "./AdminPanel";

export const OwnerPaymentManagement = (): JSX.Element => {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [checked, setChecked] = useState<number[]>([]);
  const [error, setError] = useState<string>();
  const { user } = useAuth0();

  useEffect(() => {
    if (!user?.sub) return;
    const onLoad = async () => {
      const unpaid = await GeneralApiSvc.getUnpaidOwners(user.sub!);
      setOwners(unpaid ?? []);
    };
    onLoad();
  }, [user?.sub]);
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.checked) {
      setChecked([...checked, Number(event.target.value)]);
    } else {
      setChecked(checked.filter((c) => c !== Number(event.target.value)));
    }
  };
  return (
    <AdminPanel title="Confidence Pool — Mark Owners Paid">
      {error && <Alert severity="error" onClose={() => setError(undefined)}>{error}</Alert>}
      {owners.length === 0 && <div className="m-1">No unpaid entrants this year.</div>}
      <FormControl>
        {owners.map((o) => (
          <FormControlLabel
            key={o.ownerId}
            control={<Checkbox checked={checked.includes(o.ownerId)} onChange={handleChange} />}
            value={o.ownerId}
            label={`${o.ownername} - ${o.ownerId} - ${o.displayName}`}
          />
        ))}
      </FormControl>
      <Button
        variant="contained"
        onClick={async () => {
          if (!user?.sub) {
            alert("Please log in to mark owners as paid");
            return;
          }
          try {
            await GeneralApiSvc.setOwnersToPaid(checked, user.sub);
            setOwners(owners.filter((o) => !checked.includes(o.ownerId)));
            setChecked([]);
          } catch (e: any) {
            setError(e?.message || "Failed to mark owners paid. Nothing was saved.");
          }
        }}
      >
        SAVE
      </Button>
    </AdminPanel>
  );
};
