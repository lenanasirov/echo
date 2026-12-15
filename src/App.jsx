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

function App() {
  useEchoCycle();

  const { notification, dismissNotification } = useEchoNotification();
  
  return (
    <BrowserRouter>
          <ScrollToTop />

          {notification && (
            <EchoNotification
              type={notification.type}
              onClose={dismissNotification}
            />
          )}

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