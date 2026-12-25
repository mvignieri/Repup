import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { TabBar } from './components/TabBar';
import { db } from './db/db';
import { useProfile } from './hooks';
import Home from './pages/Home';
import Onboarding from './pages/Onboarding';
import Places from './pages/Gyms';
import PlaceEdit from './pages/GymEdit';
import Plan from './pages/Plan';
import Progress from './pages/Progress';
import LogActivity from './pages/LogActivity';
import { profileMigration } from './lib/plan';
import WorkoutEdit from './pages/WorkoutEdit';
import Exercises from './pages/Exercises';
import ExerciseDetail from './pages/ExerciseDetail';
import CustomExerciseEdit from './pages/CustomExerciseEdit';
import SessionPlayer from './pages/SessionPlayer';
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

/**
 * Alla prima apertura della 0.4: il piano settimanale passa dalle palestre al profilo e si scelgono
 * gli sport in base ai dati presenti. Idempotente: non fa nulla se il profilo ha già piano e sport.
 */
function useMigration() {
  const profile = useLiveQuery(() => db.profile.get('me'), []);
  useEffect(() => {
    if (!profile || (profile.plan !== undefined && profile.sports !== undefined)) return;
    void (async () => {
      const patch = profileMigration(profile, await db.gyms.toArray(), (await db.runPresets.count()) + (await db.runs.count()) > 0);
      if (patch) await db.profile.update('me', { ...patch, updatedAt: Date.now() });
    })();
  }, [profile]);
}

export default function App() {
  useProfile(); // sincronizza le preferenze audio
  useMigration();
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
        <Route path="/plan" element={<Plan />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/log" element={<LogActivity />} />
        <Route path="/places" element={<Places />} />
        <Route path="/places/:id" element={<PlaceEdit />} />
        <Route path="/gyms" element={<Navigate to="/places" replace />} />
        <Route path="/workouts" element={<Navigate to="/plan?tab=workouts" replace />} />
        <Route path="/workouts/:id" element={<WorkoutEdit />} />
        <Route path="/exercises" element={<Exercises />} />
        <Route path="/exercises/custom/:id" element={<CustomExerciseEdit />} />
        <Route path="/exercises/:id" element={<ExerciseDetail />} />
        <Route path="/session" element={<SessionPlayer />} />
        <Route path="/run" element={<Navigate to="/plan?tab=intervals" replace />} />
        <Route path="/run/play" element={<RunPlayer />} />
        <Route path="/run/:id" element={<RunEdit />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id" element={<SessionDetail />} />
        <Route path="/profile" element={<More />} />
        <Route path="/profile/edit" element={<ProfileEdit />} />
        <Route path="/more" element={<Navigate to="/profile" replace />} />
        <Route path="/import" element={<ImportShared />} />
        <Route path="*" element={<Home />} />
      </Routes>
      </div>
      {showTabs && <TabBar />}
    </div>
  );
}
