import { useLiveQuery } from 'dexie-react-hooks';
import { Route, Routes, useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { TabBar } from './components/TabBar';
import { db } from './db/db';
import { useProfile } from './hooks';
import Home from './pages/Home';
import Onboarding from './pages/Onboarding';
import Gyms from './pages/Gyms';
import GymEdit from './pages/GymEdit';
import Workouts from './pages/Workouts';
import WorkoutEdit from './pages/WorkoutEdit';
import Exercises from './pages/Exercises';
import ExerciseDetail from './pages/ExerciseDetail';
import CustomExerciseEdit from './pages/CustomExerciseEdit';
import SessionPlayer from './pages/SessionPlayer';
import Run from './pages/Run';
import RunEdit from './pages/RunEdit';
import RunPlayer from './pages/RunPlayer';
import Journal from './pages/Journal';
import History from './pages/History';
import SessionDetail from './pages/SessionDetail';
import More from './pages/More';
import ProfileEdit from './pages/ProfileEdit';
import { ISparkle } from './components/icons';
import ImportShared from './pages/ImportShared';

const FULLSCREEN = ['/session', '/run/play'];

function UpdateBanner() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    // Su iPhone l'app installata resta sospesa a lungo: senza questi controlli vedrebbe una nuova versione
    // solo dopo essere stata chiusa del tutto. Cerchiamo aggiornamenti quando torna in primo piano e ogni ora.
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => { if (navigator.onLine) void reg.update().catch(() => {}); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 60 * 60 * 1000);
    },
  });
  if (!needRefresh) return null;
  return (
    <div style={{ position: 'fixed', top: 'calc(8px + env(safe-area-inset-top))', left: 12, right: 12, zIndex: 90, display: 'flex', justifyContent: 'center' }}>
      <button className="banner" style={{ maxWidth: 616 }} onClick={() => updateServiceWorker(true)}>
        <ISparkle weight="fill" /> <span className="grow">Nuova versione disponibile</span> Aggiorna
      </button>
    </div>
  );
}

export default function App() {
  useProfile(); // sincronizza le preferenze audio
  const profile = useLiveQuery(async () => (await db.profile.get('me')) ?? null, []);
  const { pathname } = useLocation();

  if (profile === undefined) return null; // caricamento IndexedDB
  if (profile === null && !pathname.startsWith('/import')) return <Onboarding />;

  const showTabs = !FULLSCREEN.some((p) => pathname.startsWith(p));
  return (
    <div className="app">
      <UpdateBanner />
      <div key={pathname} className="route">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/gyms" element={<Gyms />} />
        <Route path="/gyms/:id" element={<GymEdit />} />
        <Route path="/workouts" element={<Workouts />} />
        <Route path="/workouts/:id" element={<WorkoutEdit />} />
        <Route path="/exercises" element={<Exercises />} />
        <Route path="/exercises/custom/:id" element={<CustomExerciseEdit />} />
        <Route path="/exercises/:id" element={<ExerciseDetail />} />
        <Route path="/session" element={<SessionPlayer />} />
        <Route path="/run" element={<Run />} />
        <Route path="/run/play" element={<RunPlayer />} />
        <Route path="/run/:id" element={<RunEdit />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id" element={<SessionDetail />} />
        <Route path="/more" element={<More />} />
        <Route path="/profile" element={<ProfileEdit />} />
        <Route path="/import" element={<ImportShared />} />
        <Route path="*" element={<Home />} />
      </Routes>
      </div>
      {showTabs && <TabBar />}
    </div>
  );
}
