import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { IHome, IJournal, IPlan, IPlus, IProgress } from './icons';
import { QuickAdd } from './QuickAdd';

const LEFT = [
  { to: '/', label: 'Oggi', icon: IHome, end: true },
  { to: '/plan', label: 'Piano', icon: IPlan },
];
const RIGHT = [
  { to: '/journal', label: 'Diario', icon: IJournal },
  { to: '/progress', label: 'Progressi', icon: IProgress },
];

function Tab({ to, label, icon: Icon, end }: (typeof LEFT)[number]) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
      {({ isActive }) => (
        <>
          <Icon weight={isActive ? 'fill' : 'regular'} />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}

/** Oggi · Piano · ＋ · Diario · Progressi. Il profilo si apre dall'avatar in alto a destra. */
export function TabBar() {
  const [add, setAdd] = useState(false);
  return (
    <>
      <div className="tabbar">
        <nav>
          {LEFT.map((t) => <Tab key={t.to} {...t} />)}
          <button className="tab-add" aria-label="Nuovo allenamento" onClick={() => setAdd(true)}><IPlus weight="bold" /></button>
          {RIGHT.map((t) => <Tab key={t.to} {...t} />)}
        </nav>
      </div>
      {add && <QuickAdd onClose={() => setAdd(false)} />}
    </>
  );
}
