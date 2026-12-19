import { PreviewEchoCard } from "../landing/PreviewEcho";
import { HERO_ECHO } from "../landing/previewData";

/**
 * The home page's hero preview: a sample Echo as the Feed shows it, its
 * record turning as if the song were playing.
 */
function MomentCard() {
  return (
    <div
      role="img"
      aria-label={`A sample Echo: ${HERO_ECHO.user.name} feeling nostalgic to ${HERO_ECHO.song.title} by ${HERO_ECHO.song.artist}, with a photo of a night drive.`}
      className="w-full max-w-80 sm:max-w-88"
    >
      <div aria-hidden="true" className="shadow-2xl shadow-purple-500/15 rounded-3xl">
        <PreviewEchoCard echo={HERO_ECHO} playing />
      </div>
    </div>
  );
}

export default MomentCard;
