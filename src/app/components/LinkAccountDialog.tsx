import { useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Typography,
} from "@mui/material";
import { useAppSelector } from "../hooks";
import { useDispatch } from "react-redux";
import GeneralApiSvc from "../services/GeneralApiSvc";
import {
  synchronizeAuth0WithDbLogin,
  updateLoginInfo,
} from "../redux/actions/LoginActions";

export const providerLabel = (provider?: string): string => {
  if (!provider) return "another sign-in method";
  if (provider === "google-oauth2") return "Google";
  if (provider === "auth0") return "email & password";
  if (provider === "apple") return "Apple";
  return provider;
};

const hintDismissKey = (ownerId: number) => `fp_link_hint_dismissed_${ownerId}`;

/**
 * Prevents/fixes duplicate profiles when one person uses two Auth0 logins with the same email
 * (e.g. "Continue with Google" one year, email & password the next).
 *
 * - required: a NEW login's email matches an existing profile. The API refused to create a
 *   second profile; the user links (or explicitly opts out).
 * - hint: two profiles already exist for this email. Non-blocking, dismissible.
 *
 * Linking is user-proved: the user signs into the other login in a popup; the API verifies
 * that second token with Auth0 before linking/merging. Emails alone never merge anything.
 */
export function LinkAccountDialog() {
  const dispatch = useDispatch();
  const profile = useAppSelector((s) => s.profile);
  const { user, getAccessTokenSilently, loginWithPopup } = useAuth0();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [hintDismissed, setHintDismissed] = useState(false);

  const required = profile.linkRequired;
  const hint =
    profile.authSynchronized &&
    profile.owner.duplicateLoginProvider &&
    !hintDismissed &&
    !localStorage.getItem(hintDismissKey(profile.owner.ownerId))
      ? profile.owner.duplicateLoginProvider
      : undefined;
  const provider = required ?? hint;
  if (!provider || !user) return null;

  const label = providerLabel(provider);

  const link = async () => {
    setBusy(true);
    setError(undefined);
    try {
      // Token for the login we're on now, then prove the other login in a popup.
      const currentToken = await getAccessTokenSilently();
      await loginWithPopup({
        authorizationParams: {
          prompt: "login",
          ...(provider === "google-oauth2" ? { connection: "google-oauth2" } : {}),
        },
      });
      // Session is now the other login; the API links it with currentToken's login.
      await GeneralApiSvc.linkIdentity(currentToken);
      // Re-sync so the profile reflects the merged account.
      dispatch(
        updateLoginInfo({
          ...profile,
          linkRequired: undefined,
          authSynchronized: false,
        }),
      );
    } catch (e: any) {
      setError(
        e?.message?.includes("Popup closed")
          ? "Sign-in window was closed before finishing."
          : e?.message || "Couldn't link your logins. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const createSeparate = () => {
    dispatch(synchronizeAuth0WithDbLogin(user, true) as any);
  };

  const dismissHint = () => {
    localStorage.setItem(hintDismissKey(profile.owner.ownerId), "1");
    setHintDismissed(true);
  };

  return (
    <Dialog open maxWidth="xs" fullWidth onClose={required ? undefined : dismissHint}>
      <DialogTitle>
        {required ? "You already have a profile" : "Link your other profile?"}
      </DialogTitle>
      <DialogContent>
        <Typography paragraph>
          {required
            ? `Your email is already used by a profile that signs in with ${label}.`
            : `You also have a separate profile that signs in with ${label}. Your picks and history may be split between them.`}
        </Typography>
        <Typography paragraph>
          Sign in with {label} once to link them. After that, either login opens the same
          profile.
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ flexDirection: "column", alignItems: "stretch", gap: 1, px: 3, pb: 2 }}>
        <Button variant="contained" onClick={link} disabled={busy}>
          {busy ? "Linking…" : `Sign in with ${label} to link`}
        </Button>
        {required ? (
          <Link component="button" variant="caption" onClick={createSeparate} disabled={busy}>
            That's not me — create a separate profile
          </Link>
        ) : (
          <Button size="small" onClick={dismissHint} disabled={busy}>
            Not now
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
