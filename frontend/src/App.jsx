import { Activity, ArrowDownLeft, ArrowUpRight, Bell, CarFront, ChevronDown, CircleHelp, LayoutDashboard, Map, Search, Settings2, ShieldCheck, Users, Construction } from 'lucide-react';
import { useEffect, useState } from 'react';
import CampusScene from './CampusScene.jsx';
import AdminLogin from './AdminLogin.jsx';
import CameraWall from './CameraWall.jsx';

function navigate(path) { window.history.pushState({}, '', path); window.dispatchEvent(new PopStateEvent('popstate')); }

const sections = [
  { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { id: 'simulation', label: 'Simulation 3D', icon: Map },
  { id: 'access', label: 'Accès & véhicules', icon: CarFront },
  { id: 'visitors', label: 'Visiteurs', icon: Users },
  { id: 'activity', label: 'Activité', icon: Activity },
];

const events = [
  { kind: 'in', plate: 'TAA 4821', name: 'Toyota Corolla · Étudiant', time: '09:42:18', tone: 'green' },
  { kind: 'out', plate: 'TBB 0914', name: 'Peugeot 208 · Personnel', time: '09:39:54', tone: 'muted' },
  { kind: 'in', plate: 'TCC 7730', name: 'Renault Duster · Visiteur', time: '09:37:02', tone: 'amber' },
];
export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [auth, setAuth] = useState(null);
  const [section, setSection] = useState('overview');
  useEffect(() => { const onPop = () => setPath(window.location.pathname); window.addEventListener('popstate', onPop); return () => window.removeEventListener('popstate', onPop); }, []);
  if (path === '/admin/login') return <AdminLogin onSuccess={user => { setAuth(user); navigate('/admin'); }} onBack={() => navigate('/')} />;
  if (path === '/admin' && !auth) { navigate('/admin/login'); return null; }
  if (path === '/') return <div className="immersive-shell"><CampusScene immersive/><div className="world-brand"><ShieldCheck/> <b>UniGate</b><small>CAMPUS</small></div><button className="admin-entry" onClick={() => navigate('/admin/login')}>Connexion admin <ArrowUpRight size={15}/></button><div className="world-caption"><span className="live"><i/> VISITE IMMERSIVE</span><h1>Bienvenue sur le campus</h1><p>Cliquez sur le campus pour commencer à explorer.</p><span className="world-help">WASD pour se déplacer · Souris pour regarder · Maj pour courir · Échap pour libérer la souris</span></div></div>;
  if (path === '/admin' && auth) return <AdminWorkspace user={auth} onLogout={() => { setAuth(null); navigate('/'); }} />;
  const current = sections.find(item => item.id === section);
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><ShieldCheck size={19}/></div><div><b>UniGate</b><small>CAMPUS CONTROL</small></div></div>
      <div className="campus-switch"><span className="campus-dot"/><span>Campus principal<small>Antananarivo, MG</small></span><ChevronDown size={15}/></div>
      <div className="nav-label">ESPACE DE TRAVAIL</div><nav>{sections.map(({id,label,icon:Icon})=><button key={id} className={`nav-item ${section===id?'active':''}`} onClick={()=>setSection(id)}><Icon/>{label}</button>)}</nav>
      <div className="sidebar-bottom"><a className="nav-item"><Settings2/>Paramètres</a><a className="nav-item"><CircleHelp/>Centre d’aide</a><div className="profile"><div className="avatar">RA</div><span><b>Rado Andrianina</b><small>Administrateur</small></span><ChevronDown size={15}/></div></div>
    </aside>
    <main className="main"><header className="topbar"><div className="breadcrumb">Opérations <span>/</span> <b>{current.label}</b></div><div className="top-actions"><div className="live"><i/> Interface prête</div><button className="icon-button" aria-label="Rechercher"><Search size={18}/></button><button className="icon-button notification" aria-label="Notifications"><Bell size={18}/><i/></button><div className="date">UniGate · Campus principal</div></div></header>
      {section==='overview' ? <>
      <section className="page-heading"><div><div className="eyebrow">CENTRE DE CONTRÔLE <span>·</span> TEMPS RÉEL</div><h1>Vue d’ensemble</h1><p>Suivez les accès et l’activité de votre campus en direct.</p></div><button className="filter-button">Aujourd’hui <ChevronDown size={15}/></button></section>
      <section className="metrics"><Metric label="Véhicules présents" value="24" note="sur le campus" icon={<CarFront/>} accent="green"/><Metric label="Entrées aujourd’hui" value="186" note={<><b>+12%</b> vs. hier</>} icon={<ArrowDownLeft/>} accent="blue"/><Metric label="Sorties aujourd’hui" value="162" note="Dernière sortie · 09:39" icon={<ArrowUpRight/>} accent="sand"/><Metric label="Alertes actives" value="02" note="Nécessitent votre attention" icon={<Bell/>} accent="rose"/></section>
      <section className="content-grid"><div className="panel campus-panel"><div className="panel-heading"><div><div className="panel-title">Vue du campus</div><div className="panel-subtitle">Simulation spatiale en direct</div></div><div className="live tiny"><i/> EN DIRECT</div></div><CampusScene/><div className="scene-legend"><span><i className="legend-in"/>Entrée <b>·</b> Ouverte</span><span><i className="legend-out"/>Sortie <b>·</b> Fermée</span><span><i className="legend-car"/>24 véhicules présents</span></div></div>
        <div className="panel events-panel"><div className="panel-heading"><div><div className="panel-title">Activité récente</div><div className="panel-subtitle">Derniers mouvements sur le campus</div></div><button className="more-button">Tout voir <span>↗</span></button></div><div className="events-list">{events.map(e=><div className="event" key={e.plate}><div className={`event-icon ${e.tone}`}>{e.kind==='in'?<ArrowDownLeft size={17}/>:<ArrowUpRight size={17}/>}</div><div className="event-info"><b>{e.plate}</b><small>{e.name}</small></div><time>{e.time}</time></div>)}</div><div className="empty-events"><span>✓</span>Tout est à jour</div><button className="all-events">Consulter le journal complet <span>→</span></button></div></section>
      </> : section==='simulation' ? <><section className="page-heading"><div><div className="eyebrow">ESPACE DE TRAVAIL <span>·</span> CAMPUS</div><h1>Simulation 3D</h1><p>Explorez la maquette et préparez les interactions des voies d’accès.</p></div><span className="filter-button">Maquette du campus</span></section><div className="panel simulation-full"><div className="panel-heading"><div><div className="panel-title">Campus principal</div><div className="panel-subtitle">Modèle 3D interactif · rotation et zoom</div></div><div className="live tiny"><i/> MODÈLE CHARGÉ</div></div><CampusScene/></div><div className="setup-note"><Construction size={17}/><span><b>Prochaine étape</b> — Repérer les voies d’entrée et de sortie sur la maquette pour y placer barrières, feux et capteurs virtuels.</span></div></>
      : <><section className="page-heading"><div><div className="eyebrow">ESPACE DE TRAVAIL <span>·</span> UNI GATE</div><h1>{current.label}</h1><p>Cette vue est prête à être reliée aux routes API du backend UniGate.</p></div></section><div className="panel coming-soon"><div className="coming-icon"><Construction size={22}/></div><h2>Écran en préparation</h2><p>La structure frontend est en place. Les données seront chargées depuis l’API dès que le contrat d’intégration sera branché.</p><code>{section==='access'?'/api/vehicles · /api/access-logs':section==='visitors'?'/api/visits · /api/unknown-vehicles':'/api/access-logs · /api/simulation-events'}</code></div></>}
      <footer>UNIGATE <span>·</span> SIMULATION DE CONTRÔLE D’ACCÈS <span className="foot-right">Interface frontend</span></footer>
    </main>
  </div>
}
function Metric({label,value,note,icon,accent}) { return <article className="metric"><div className="metric-top"><span>{label}</span><i className={accent}>{icon}</i></div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></article> }

function AdminWorkspace({ user, onLogout }) { return <div className="admin-auth-shell"><aside className="admin-rail"><div className="brand"><div className="brand-mark"><ShieldCheck size={19}/></div><div><b>UniGate</b><small>ADMINISTRATION</small></div></div><span className="nav-label">GESTION DU CAMPUS</span><div className="admin-active"><LayoutDashboard size={17}/> Tableau de bord</div><div className="admin-active"><CarFront size={17}/> Véhicules & accès</div><div className="admin-active"><Activity size={17}/> Journal d’activité</div><button className="logout-button" onClick={onLogout}>Déconnexion</button></aside><main className="admin-dash"><header className="admin-top"><div><b>Centre de contrôle</b><small>Campus principal · Antananarivo</small></div><span>{user.full_name || user.login_name}</span></header><section className="page-heading"><div><div className="eyebrow">ESPACE ADMINISTRATEUR <span>·</span> TEMPS RÉEL</div><h1>Tableau de bord</h1><p>Surveillez les voies et pilotez les mouvements du campus.</p></div><span className="filter-button">● Système opérationnel</span></section><div className="metrics"><Metric label="Véhicules présents" value="—" note="Données à connecter" icon={<CarFront/>} accent="green"/><Metric label="Autorisations" value="—" note="Aujourd’hui" icon={<ShieldCheck/>} accent="blue"/><Metric label="Refus" value="—" note="Aujourd’hui" icon={<Bell/>} accent="rose"/><Metric label="En attente" value="—" note="Décision requise" icon={<Activity/>} accent="sand"/></div><div className="camera-heading"><div><h2>Caméras du campus</h2><p>Vues virtuelles dynamiques de la scène Three.js</p></div><span className="live"><i/> EN DIRECT</span></div><CameraWall/><div className="setup-note"><CarFront size={17}/><span>Les commandes d’entrée et de sortie apparaîtront ici lorsqu’un véhicule sera détecté par une caméra virtuelle.</span></div></main></div> }
