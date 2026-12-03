import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { apiRequest } from './services/api.js';

export default function AdminLogin({ onSuccess, onBack }) {
  const [loginName, setLoginName] = useState(''); const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await apiRequest('/auth/login', { method: 'POST', body: { login_name: loginName, password } });
      const data = response.data;
      if (data?.user?.role !== 'admin') { setError('Ce compte ne possède pas le rôle administrateur.'); return; }
      onSuccess({ ...data.user, token: data.token });
    } catch (cause) { setError(cause.message === 'Failed to fetch' ? 'Le serveur UniGate ne répond pas. Vérifiez que le backend est démarré.' : cause.message); }
    finally { setBusy(false); }
  }
  return <main className="login-page"><button className="login-back" onClick={onBack}><ArrowLeft size={16}/> Retour au campus</button><section className="login-card"><div className="login-symbol"><ShieldCheck size={24}/></div><div className="eyebrow">UNIGATE <span>·</span> ESPACE SÉCURISÉ</div><h1>Connexion administrateur</h1><p>Connectez-vous pour accéder au centre de contrôle du campus.</p><form onSubmit={submit}><label>Nom de connexion<input autoComplete="username" value={loginName} onChange={e=>setLoginName(e.target.value)} required placeholder="Votre identifiant"/></label><label>Mot de passe<div className="password-wrap"><input autoComplete="current-password" type={visible?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Votre mot de passe"/><button type="button" aria-label={visible?'Masquer':'Afficher'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>{error&&<div role="alert" className="login-error">{error}</div>}<button className="login-submit" disabled={busy}>{busy?'Connexion…':'Se connecter'}</button></form><small className="login-foot">Simulation logicielle de contrôle d’accès</small></section></main>
}
