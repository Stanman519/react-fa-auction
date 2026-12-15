import { Fragment } from "react";
import { Avatar, Box } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../../store";
import { updateUI } from "../../../redux/actions/UiActions";
import { seePicksForUser } from "../../../redux/actions/OverUnderActions";
import { terminal as T, fontStacks } from "../../../../theme";
import { RankedOuUser, useOuStandings } from "./useOuStandings";

const TOP = 3;

/** Who to show: the podium, plus you if you're below it. */
export function peekRows(
  ranked: RankedOuUser[],
  myOwnerId: number | undefined,
): { rows: RankedOuUser[]; gapBeforeLast: boolean } {
  const top = ranked.slice(0, TOP);
  const me = ranked.find((r) => r.user.owner.ownerId === myOwnerId);
  if (!me || me.rank <= TOP) return { rows: top, gapBeforeLast: false };
  return { rows: [...top, me], gapBeforeLast: me.rank > TOP + 1 };
}

/**
 * In-season standings card at the top of the O/U page. The full table lives in a
 * drawer behind a bar button, which on phones was a lone glyph nobody found.
 */
export default function OverUnderStandingsPeek(): JSX.Element | null {
  const dispatch = useDispatch();
  const ranked = useOuStandings();
  const myOwnerId = useSelector(
    (s: RootState) => s.profile.owner?.ownerId,
  );
  if (ranked.length === 0) return null;

  const { rows, gapBeforeLast } = peekRows(ranked, myOwnerId);
  const openFull = () => dispatch(updateUI({ modal: "ou-standings" }));

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 1280,
        mt: 2,
        background: T.panel,
        border: `1px solid ${T.lineBold}`,
      }}
    >
      <Box
        onClick={openFull}
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 1.5,
          height: 40,
          borderBottom: `1px solid ${T.line}`,
          cursor: "pointer",
        }}
      >
        <span
          style={{
            fontFamily: fontStacks.mono,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.1em",
            color: T.text,
          }}
        >
          <span style={{ color: T.lime }}>●</span> STANDINGS
          <span style={{ color: T.textMute, fontWeight: 400 }}>
            {" "}
            · {ranked.length}
          </span>
        </span>
        <span
          style={{
            fontFamily: fontStacks.mono,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: "#000",
            background: T.lime,
            padding: "5px 10px",
            whiteSpace: "nowrap",
          }}
        >
          FULL STANDINGS ▸
        </span>
      </Box>

      {rows.map((r, i) => {
        const isMe = r.user.owner.ownerId === myOwnerId;
        return (
          <Fragment key={r.user.id}>
            {gapBeforeLast && i === rows.length - 1 && (
              <Box
                sx={{
                  textAlign: "center",
                  color: T.textMute,
                  fontFamily: fontStacks.mono,
                  fontSize: 10,
                  lineHeight: "16px",
                  borderBottom: `1px solid ${T.line}`,
                }}
              >
                ⋯
              </Box>
            )}
            <Box
              onClick={() => dispatch(seePicksForUser(r.user.id))}
              sx={{
                display: "grid",
                gridTemplateColumns: "28px 32px 1fr auto",
                alignItems: "center",
                gap: 1.25,
                px: 1.5,
                py: 1,
                cursor: "pointer",
                background: isMe ? T.panel2 : "transparent",
                boxShadow: isMe ? `inset 3px 0 0 ${T.lime}` : "none",
                "&:not(:last-of-type)": { borderBottom: `1px solid ${T.line}` },
                "&:hover": { background: T.panel2 },
              }}
            >
              <span
                style={{
                  fontFamily: fontStacks.mono,
                  fontSize: 16,
                  fontWeight: 700,
                  fontVariantNumeric: "tabular-nums",
                  color: r.rank <= TOP ? T.lime : T.textDim,
                }}
              >
                {r.rank}
              </span>
              <Avatar
                alt={r.user.owner.displayName}
                src={r.user.owner.avatar}
                imgProps={{ referrerPolicy: "no-referrer" }}
                variant="square"
                sx={{ height: 32, width: 32, borderRadius: "2px", fontSize: 13 }}
              />
              <Box sx={{ minWidth: 0 }}>
                <Box
                  sx={{
                    fontFamily: fontStacks.sans,
                    fontSize: 15,
                    fontWeight: 600,
                    color: T.text,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {r.user.owner.displayName}
                  {isMe && (
                    <span
                      style={{
                        marginLeft: 6,
                        fontFamily: fontStacks.mono,
                        fontSize: 9,
                        fontWeight: 700,
                        letterSpacing: "0.08em",
                        color: T.lime,
                      }}
                    >
                      YOU
                    </span>
                  )}
                </Box>
                <Box
                  sx={{
                    fontFamily: fontStacks.mono,
                    fontSize: 11,
                    color: T.textMute,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  <span style={{ color: T.lime }}>{r.tally.w}W</span>{" "}
                  <span style={{ color: T.red }}>{r.tally.l}L</span>{" "}
                  {r.tally.tbd} LEFT
                  {r.tally.doublesHit > 0 && (
                    <span style={{ color: T.amber }}> · {r.tally.doublesHit}×2X</span>
                  )}
                </Box>
              </Box>
              <Box sx={{ textAlign: "right" }}>
                <Box
                  sx={{
                    fontFamily: fontStacks.mono,
                    fontSize: 22,
                    fontWeight: 700,
                    lineHeight: 1,
                    color: T.text,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {r.tally.pts}
                </Box>
                <Box
                  sx={{
                    fontFamily: fontStacks.mono,
                    fontSize: 9,
                    letterSpacing: "0.08em",
                    color: T.textMute,
                  }}
                >
                  PTS
                </Box>
              </Box>
            </Box>
          </Fragment>
        );
      })}
    </Box>
  );
}
