import { MenuBar } from "../menuBar";
import { useNavigate } from "react-router-dom";
import GamesTile, { GamesTileProps } from "./GamesTile";
import { useSelector } from "react-redux";
import { RootState } from "../../redux/reducers/RootReducer";
import { terminal as T, fontStacks } from "../../../theme";
import { MSD_GAME_NAME, MSD_ROUTE } from "./AllSportDraft/msdUtils";

function GamesHome({ isDemo = false }: { isDemo?: boolean }) {
  const navigate = useNavigate();
  const { profile } = useSelector((state: RootState) => state);
  const hasActiveOverUnderPool = profile.owner?.pools?.some(
    (p) => p.type === "over-under-wins",
  );
  // Pool membership comes from owner.pools (type "all-sport-draft"); admins can always get in to manage.
  const hasDraftPool =
    profile.owner?.premium || profile.owner?.pools?.some((p) => p.type === "all-sport-draft");
  const THA_GAMES: GamesTileProps[] = [
    {
      altTitle: "Over/Unders Game",
      disabled: !hasActiveOverUnderPool,
      onClick: () => navigate(`/over-unders`),
      tooltip:
        "Available in the pre-season. Choose if teams will beat their expectations.",
      imgFile: process.env.PUBLIC_URL + "/over_unders_logo.png",
    },
    {
      altTitle: MSD_GAME_NAME,
      disabled: !hasDraftPool,
      onClick: () => navigate(MSD_ROUTE),
      tooltip:
        "Snake-draft teams across 10 sports with your friends. Score when they go deep in the playoffs.",
      imgFile: process.env.PUBLIC_URL + "/all_sport_draft_logo.svg",
    },
    {
      altTitle: "Playoff Confidence Game",
      // Intentionally always open — lets owners revisit last year's results.
      disabled: false,
      onClick: () => navigate(`/confidence`),
      tooltip:
        "Available in the playoffs. Make your playoff picks and earn points based on your confidence.",
      imgFile: process.env.PUBLIC_URL + "/playoff_confidence_logo.png",
    },
  ];
  return (
    <div
      className="flex flex-col justify-start items-center"
      style={{
        overflowX: "hidden",
        minHeight: "100vh",
        background: T.bg,
        fontFamily: fontStacks.sans,
      }}
    >
      <MenuBar />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 420px))",
          gap: 16,
          justifyContent: "center",
          width: "100%",
          padding: 16,
        }}
      >
        {THA_GAMES.map((g, i) => {
          return <GamesTile key={i} {...g} />;
        })}
      </div>
    </div>
  );
}

export default GamesHome;
