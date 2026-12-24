import { NavLink } from 'react-router-dom';
import { IHome, IJournal, IProfile, IRun, IWorkout } from './icons';

const TABS = [
  { to: '/', label: 'Oggi', icon: IHome, end: true },
  { to: '/workouts', label: 'Schede', icon: IWorkout },
  { to: '/run', label: 'Corsa', icon: IRun },
  { to: '/journal', label: 'Diario', icon: IJournal },
  { to: '/more', label: 'Profilo', icon: IProfile },
];

export function TabBar() {
  return (
    <div className="tabbar">
      <nav>
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
            {({ isActive }) => (
              <>
                <Icon weight={isActive ? 'fill' : 'regular'} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
