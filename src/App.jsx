import { useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import LandingLayout from "./layouts/LandingLayout";
import AppLayout from "./layouts/AppLayout";
import FocusLayout from "./layouts/FocusLayout";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import Feed from "./pages/Feed";
import CreateMemory from "./pages/CreateMemory";
import MemoryDetails from "./pages/MemoryDetails";
import AuthLayout from "./layouts/AuthLayout";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import ScrollToTop from "./components/common/ScrollToTop";
import EditMemory from "./pages/EditMemory";
import EditProfile from "./pages/EditProfile";
import useEchoCycle from "./hooks/useEchoCycle";
import useEchoNotification from "./hooks/useEchoNotification";
import EchoNotification from "./components/echo/EchoNotification";
import SpotifyCallback from "./pages/SpotifyCallback";
import Friends from "./pages/Friends";
import PublicProfile from "./pages/PublicProfile";
import SoundJourney from "./pages/SoundJourney";
import Notifications from "./pages/Notifications";
import Welcome from "./pages/Welcome";
import EchoSplash from "./components/splash/EchoSplash";
import { shouldPlaySplash } from "./utils/splash";

// In development, ?splash=guide opens the splash with its pen strokes
// drawn on the logo (see EchoSplash), and stays until clicked.
const SPLASH_GUIDE = import.meta.env.DEV
  && new URLSearchParams(window.location.search).get("splash") === "guide";

function App() {
  useEchoCycle();

  const { notification, dismissNotification } = useEchoNotification();

  // "Echo" written by hand when the app opens: once per visit (tab).
  const [showSplash, setShowSplash] = useState(() => SPLASH_GUIDE || shouldPlaySplash());

  return (
    <BrowserRouter>
          <ScrollToTop />

          {showSplash && (
            <EchoSplash showMaskGuide={SPLASH_GUIDE} onDone={() => setShowSplash(false)} />
          )}

          {/* Development only: play the splash again */}
          {import.meta.env.DEV && !showSplash && (
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="fixed bottom-24 left-2 z-[90] rounded-full bg-white/10 px-3 py-1.5 text-xs text-zinc-300 opacity-40 transition hover:opacity-100"
            >
              Replay splash
            </button>
          )}

          <EchoNotification
            type={notification?.type}
            onClose={dismissNotification}
          />

          <Routes>

            <Route element={<LandingLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/spotify/callback" element={<SpotifyCallback />} />
            </Route>

            {/* Protected App */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/feed" element={<Feed />} />
                <Route path="/create" element={<CreateMemory />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/edit" element={<EditProfile />} />
                <Route path="/memory/:id" element={<MemoryDetails />} />
                <Route path="/memory/:id/edit" element={<EditMemory />} />
                <Route path="/friends" element={<Friends />} />
                <Route path="/u/:username" element={<PublicProfile />} />
                <Route path="/notifications" element={<Notifications />} />
              </Route>

              {/* Full screen, without the app's navigation */}
              <Route path="/recap/:year" element={<SoundJourney />} />
              <Route element={<FocusLayout />}>
                <Route path="/welcome" element={<Welcome />} />
              </Route>
            </Route>


            {/* Authentication */}
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

          </Routes>
        </BrowserRouter>
  );
    
}

export default App;