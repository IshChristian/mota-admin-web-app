import { useEffect, useState } from 'react';
import { Activity, Car, Mail, Truck, Fuel, Ticket, CircleDollarSign, FileWarning, HelpCircle, Info, Landmark, LayoutDashboard, LogOut, Map, Menu, Search, Settings, ShieldCheck, UserCircle, Users, WifiOff, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { NotificationBell } from './NotificationBell';
import { useAuth } from '../auth';

const items = [
  ['/overview', 'Overview', LayoutDashboard, 'admin:access', ''],
  ['/users', 'Users', Users, 'user:view', 'People'],
  ['/drivers', 'Drivers', Car, 'driver:view', 'People'],
  ['/registrations', 'Registrations', ShieldCheck, 'registration:view', 'People'],
  ['/kyc', 'KYC review', ShieldCheck, 'kyc:view', 'People'],
  ['/rides', 'Rides', Car, 'ride:view', 'Operations'],
  ['/support', 'Caller support', Users, 'support:view', 'Operations'],
  ['/safety-disputes', 'Safety & disputes', ShieldCheck, 'support:view', 'Operations'],
  ['/operations-map', 'Live map', Map, 'support:view', 'Operations'],
  ['/moving', 'House moving', Truck, 'support:view', 'Operations'],
  ['/email-delivery', 'Email delivery', Mail, 'notification:send', 'Operations'],
  ['/finance', 'Transactions', CircleDollarSign, 'finance:view', 'Money'],
  ['/withdrawals', 'Withdrawals', Landmark, 'withdrawal:view', 'Money'],
  ['/fuel-vouchers', 'Fuel vouchers', Fuel, 'fuel_voucher:view', 'Money'],
  ['/promo-codes', 'Promo codes', Ticket, 'promo:view', 'Money'],
  ['/loans', 'Loans', Landmark, 'loan:view', 'Money'],
  ['/fines', 'Fines', FileWarning, 'fines:view', 'Money'],
  ['/analysis', 'Data analysis', Activity, 'analytics:view', 'Reports'],
  ['/audit', 'Audit trail', Activity, 'audit:view', 'Reports'],
  ['/roles', 'Staff & roles', Users, 'role:view', 'System'],
  ['/data-access', 'Data access', ShieldCheck, 'data:access_manage', 'System'],
  ['/access-requests', 'Access requests', ShieldCheck, 'access_request:approve', 'System'],
  ['/settings', 'Settings', Settings, 'settings:view', 'System'],
] as const;

export function Shell() {
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const location = useLocation();
  const { staff, can, logout } = useAuth();
  const visible = items.filter((item) => can(item[3]));
  const title = items.find((item) => location.pathname.startsWith(item[0]))?.[1] || (location.pathname === '/profile' ? 'My profile' : 'MOTA Control');

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  return <div className="min-h-screen text-slate-100">
    {!online ? <div className="fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-bold text-ink"><WifiOff size={16}/>Offline — live dashboard information may be outdated.</div> : null}
    {open ? <button aria-label="Close menu" className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} /> : null}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-white/10 bg-ink/95 p-5 backdrop-blur-xl transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="mb-5 flex shrink-0 items-center justify-between"><NavLink to="/overview" className="flex items-center gap-3"><img src="/mota-logo.png" alt="MOTA" className="h-12 w-20 object-contain"/><span><b>MOTA CONTROL</b><small className="block text-xs text-slate-500">Operations console</small></span></NavLink><button aria-label="Close navigation" className="lg:hidden" onClick={() => setOpen(false)}><X/></button></div>
      <nav aria-label="Main" className="nav-scroll min-h-0 flex-1 overflow-y-auto pr-1">{visible.map(([path,label,Icon,,group], index) => <div key={path}>{group && group !== visible[index - 1]?.[4] ? <div className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{group}</div> : null}<NavLink to={path} onClick={() => setOpen(false)} className={({isActive}) => `flex items-center gap-3 rounded-xl px-4 py-2 text-sm font-medium ${isActive ? 'bg-lime text-ink' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}><Icon size={17}/>{label}</NavLink></div>)}</nav>
      <div className="my-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
        <Link aria-label="Search" to="/info/search" className="grid place-items-center rounded-xl bg-white/5 p-2 text-slate-400 hover:text-white"><Search size={17}/><small>Search</small></Link>
        <Link aria-label="Help" to="/info/help" className="grid place-items-center rounded-xl bg-white/5 p-2 text-slate-400 hover:text-white"><HelpCircle size={17}/><small>Help</small></Link>
        <Link aria-label="About" to="/info/about" className="grid place-items-center rounded-xl bg-white/5 p-2 text-slate-400 hover:text-white"><Info size={17}/><small>About</small></Link>
      </div>
      <div className="shrink-0 rounded-2xl border border-white/10 bg-white/5 p-4"><NavLink to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3"><UserCircle size={28}/><span className="min-w-0"><b className="block truncate text-sm">{staff?.name}</b><small className="capitalize text-slate-500">{staff?.role.replace('_',' ')}</small></span></NavLink><button onClick={logout} className="mt-3 flex items-center gap-2 text-xs text-slate-400 hover:text-white"><LogOut size={14}/>Log out</button></div>
    </aside>
    <main className="lg:pl-72">
      <header className="sticky top-0 z-20 flex h-20 items-center gap-4 border-b border-white/10 bg-ink/80 px-5 backdrop-blur-xl md:px-8"><button aria-label="Open navigation" className="lg:hidden" onClick={() => setOpen(true)}><Menu/></button><div><h1 className="text-xl font-semibold">{title}</h1><p className="hidden text-xs text-slate-500 sm:block">Live operations and access control</p></div><Link aria-label="Search" to="/info/search" className="ml-auto rounded-xl border border-white/10 p-2.5"><Search size={18}/></Link><NotificationBell/></header>
      <div className="p-5 md:p-8"><Outlet/></div>
      <footer className="border-t border-white/10 px-5 py-6 text-center text-xs text-slate-600"><Link to="/info/privacy" className="hover:text-slate-300">Privacy</Link><span className="mx-3">•</span><Link to="/info/terms" className="hover:text-slate-300">Terms</Link><span className="mx-3">•</span><Link to="/info/contact" className="hover:text-slate-300">Contact</Link></footer>
    </main>
  </div>;
}
