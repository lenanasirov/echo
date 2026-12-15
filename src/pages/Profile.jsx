import { useSelector, useDispatch } from "react-redux";
import { FiEdit2 } from "react-icons/fi";
import { Link, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";

import MemoryGrid from "../components/memory/MemoryGrid";
import { useAuth } from "../hooks/useAuth";
import { isMemoryOwner } from "../utils/memoryUtils";
import { fetchMemories } from "../store/slices/memoriesSlice";
import { fetchFriends } from "../store/slices/friendsSlice";
import StatsSection from "../components/stats/StatsSection";
import ProfileTabs from "../components/profile/ProfileTabs";
import ProfileHeader from "../components/profile/ProfileHeader";
import ProfileSettingsMenu from "../components/profile/ProfileSettingsMenu";
import FriendsListDialog from "../components/profile/FriendsListDialog";
import ShareProfileButton from "../components/profile/ShareProfileButton";
import { useMyStats } from "../hooks/useMyStats";

function Profile() {
  const dispatch = useDispatch();

  const { memories, status} = useSelector(
    (state) => state.memories
  );

  const { user } = useAuth();
  // Errors from the settings menu (Spotify, Log out).
  const [settingsError, setSettingsError] = useState("");

  useEffect(() => {
      if (status === "idle") {
          dispatch(fetchMemories());
      }
  }, [status, dispatch]);

  const { friends, friendsStatus } = useSelector((state) => state.friends);

  useEffect(() => {
      dispatch(fetchFriends());
  }, [dispatch]);

  // The profile should only display the current user's memories
  const userMemories = memories.filter(
    (memory) => isMemoryOwner(memory, user)
  );

  // The counts come from the server, so they cover every memory, not
  // only the ones loaded on this page.
  const statsState = useMyStats();
  const allTimeTotals = statsState.allTime?.totals;

  // Echoes is the default tab; ?tab=stats opens Stats, so a reload or
  // the back button keeps it.
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "stats" ? "stats" : "echoes";
  const handleTabChange = (tab) => {
      setSearchParams(tab === "stats" ? { tab: "stats" } : {}, { replace: true });
  };

  // The Echoes count opens the Echoes tab and scrolls down to it; the
  // Friends count opens the friends list.
  const tabsRef = useRef(null);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const closeFriends = useCallback(() => setIsFriendsOpen(false), []);
  const showEchoes = () => {
      handleTabChange("echoes");
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => {
          tabsRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      });
  };
  const echoCount = allTimeTotals?.memories;
  const friendCount = friendsStatus === "succeeded" || friends.length > 0 ? friends.length : null;

  if (!user) {
    return null;
}

  return (
    // overflow-x-clip: the record's glow may reach past the screen.
    <section
        className="
            overflow-x-clip
            px-5 sm:px-8
            pt-6
            pb-12
            md:pt-8
            md:pb-16
        "
    >
        <div
            className="
                mx-auto
                max-w-5xl
            "
        >

            <ProfileHeader
                user={user}
                showStreak
                showMood
                editable
                joinedAt={user.createdAt}
                topMood={statsState.allTime?.moods?.[0]?.mood}
                counts={[
                    { label: echoCount === 1 ? "Echo" : "Echoes", value: echoCount, onClick: showEchoes },
                    {
                        label: friendCount === 1 ? "Friend" : "Friends",
                        value: friendCount,
                        onClick: () => setIsFriendsOpen(true)
                    }
                ]}
                cornerActions={
                    <div className="flex gap-2">
                        <Link
                            to="/profile/edit"
                            className="flex h-10 items-center gap-2 rounded-full border border-white/10 bg-black/30 px-4 text-sm font-medium text-zinc-200 backdrop-blur transition hover:border-purple-500 hover:text-white"
                        >
                            <FiEdit2 aria-hidden="true" />
                            Edit
                            <span className="sr-only">profile</span>
                        </Link>
                        <ShareProfileButton user={user} />
                        <ProfileSettingsMenu onError={setSettingsError} />
                    </div>
                }
                footer={settingsError && (
                    <p role="alert" className="mt-4 text-sm text-red-400">
                        {settingsError}
                    </p>
                )}
            />

          <FriendsListDialog
              open={isFriendsOpen}
              friends={friends}
              isLoading={friendsStatus === "loading"}
              onClose={closeFriends}
          />

          {/* Echoes and Stats */}
          <div ref={tabsRef} className="mt-10 scroll-mt-24">
              <ProfileTabs
                  tabs={[
                      { id: "echoes", label: "Echoes" },
                      { id: "stats", label: "Stats" }
                  ]}
                  activeTab={activeTab}
                  onChange={handleTabChange}
              />

              <div
                  id={`profile-panel-${activeTab}`}
                  role="tabpanel"
                  aria-labelledby={`profile-tab-${activeTab}`}
                  className="mt-6"
              >
                  {activeTab === "stats" ? (
                      <StatsSection statsState={statsState} />
                  ) : (
                      <MemoryGrid memories={userMemories} />
                  )}
              </div>
          </div>

        </div>

    </section>
  );
}

export default Profile;