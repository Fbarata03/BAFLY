import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { socket } from '../socket';
import BanScreen from '../components/BanScreen';
import usePageMeta from '../usePageMeta';
import { openPrivacySettings } from '../consent';
import landingBg from '../assets/landing-cover.png';
import './Landing.css';

const PROD_BACKEND = "https://api.bafly.online";
const API_URL =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? ""
    : import.meta.env.VITE_API_URL || PROD_BACKEND;

const DEFAULT_COUNTRY_OPTIONS = [
  { value: 'Any', label: 'Qualquer', flag: null },
  { value: 'PT', label: 'Portugal', flag: 'PT' },
  { value: 'BR', label: 'Brasil', flag: 'BR' },
  { value: 'AO', label: 'Angola', flag: 'AO' },
  { value: 'MZ', label: 'Moçambique', flag: 'MZ' },
  { value: 'CV', label: 'Cabo Verde', flag: 'CV' },
  { value: 'GW', label: 'Guiné-Bissau', flag: 'GW' },
  { value: 'ST', label: 'São Tomé e Príncipe', flag: 'ST' },
  { value: 'TL', label: 'Timor‑Leste', flag: 'TL' },
  { value: 'GQ', label: 'Guiné Equatorial', flag: 'GQ' },
  { value: 'MO', label: 'Macau', flag: 'MO' },
];

const flagUrl = (code) => `https://flagcdn.com/24x18/${String(code).toLowerCase()}.png`;

const GENDER_OPTIONS = [
  { value: 'Any', label: 'Qualquer' },
  { value: 'Male', label: 'Masculino' },
  { value: 'Female', label: 'Feminino' },
];

// O contador só aparece a partir deste valor, para não mostrar uma sala vazia.
const MIN_VISIBLE_ONLINE = 20;

const TAGLINE_LINES = ['Conhece alguém novo.', 'Agora.'];
const CATCHLINE = 'Escolhe o país, liga a câmara e começa a falar.';

const Tagline = ({ lines }) => (
  <h1 className="tagline">
    {lines.map((line, i) => (
      <span key={line} className={i === lines.length - 1 ? 'tagline-line tagline-accent' : 'tagline-line'}>
        {line}
      </span>
    ))}
  </h1>
);

const Landing = () => {
  usePageMeta({
    title: 'BAFLY | Chat de vídeo ao vivo · Grátis · Só +18',
    description: 'Conhece alguém novo, agora. Escolhe o país, liga a câmara e começa a falar. Chat de vídeo grátis, só para maiores de 18 anos.',
    path: '/',
  });
  const [gender, setGender] = useState('Any');
  const [country, setCountry] = useState('Any');
  const [countryOptions, setCountryOptions] = useState(DEFAULT_COUNTRY_OPTIONS);
  const [onlineCount, setOnlineCount] = useState(0);
  const [queueCount, setQueueCount] = useState(0);
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const [isGenderOpen, setIsGenderOpen] = useState(false);
  const countryRef = useRef(null);
  const genderRef = useRef(null);
  const countryTouchedRef = useRef(false);
  const [simple, setSimple] = useState(!localStorage.getItem('auth_token') && !localStorage.getItem('auth_user'));
  const [banInfo, setBanInfo] = useState(null);
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    socket.on('online_count', (count) => setOnlineCount(count));
    socket.on('status', (s) => {
      if (s && typeof s.onlineCount === 'number') setOnlineCount(s.onlineCount);
      if (s && typeof s.queueSize === 'number') setQueueCount(s.queueSize);
    });
    const onConnect = () => socket.emit('get_online_count');
    socket.on('connect', onConnect);
    socket.connect();
    
    const token = localStorage.getItem('auth_token');
    const u = localStorage.getItem('auth_user');
    
    if (u) {
      try { 
        setUser(JSON.parse(u)); 
        setSimple(false); // If user exists, show full landing
      } catch {}
    } else if (token) {
      fetch(`${API_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json().catch(() => ({})))
        .then(d => { 
          if (d?.user) { 
            localStorage.setItem('auth_user', JSON.stringify(d.user)); 
            setUser(d.user);
            setSimple(false); // If user exists, show full landing
          } 
        })
        .catch(() => {});
    }

    // Verificar se utilizador está banido
    fetch(`${API_URL}/api/auth/ban-check`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
      .then(r => r.json().catch(() => ({})))
      .then(d => { if (d?.banned) setBanInfo({ reason: d.reason, expires_at: d.expires_at }); })
      .catch(() => {});

    return () => {
      socket.off('online_count');
      socket.off('status');
      socket.off('connect', onConnect);
    };
  }, []);

  useEffect(() => {
    fetch('https://flagcdn.com/en/codes.json')
      .then((r) => r.json())
      .then((data) => {
        const entries = Object.entries(data || {});
        const countries = entries
          .filter(([code]) => typeof code === 'string' && code.length === 2)
          .map(([code, name]) => ({
            value: code.toUpperCase(),
            label: String(name),
            flag: code.toUpperCase(),
          }))
          .sort((a, b) => a.label.localeCompare(b.label, 'pt', { sensitivity: 'base' }));

        setCountryOptions([{ value: 'Any', label: 'Qualquer', flag: null }, ...countries]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/api/geo/me`)
      .then((r) => r.json().catch(() => ({})))
      .then((d) => {
        const code = d?.countryCode ? String(d.countryCode).toUpperCase() : null;
        if (code && !countryTouchedRef.current && country === 'Any') setCountry(code);
      })
      .catch(() => {});
  }, [country]);

  useEffect(() => {
    const onDown = (e) => {
      if (countryRef.current && !countryRef.current.contains(e.target)) setIsCountryOpen(false);
      if (genderRef.current && !genderRef.current.contains(e.target)) setIsGenderOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!loginUser.trim() || !loginPass) {
      setLoginError('Escreve o teu utilizador e a palavra-passe.');
      return;
    }
    setLoginLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUser.trim(), password: loginPass }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setLoginError(res.status === 401
          ? 'Utilizador ou palavra-passe errados.'
          : 'Não foi possível entrar. Tenta outra vez.');
        return;
      }
      localStorage.setItem('auth_token', data.token);
      if (data.user) {
        localStorage.setItem('auth_user', JSON.stringify(data.user));
        setUser(data.user);
      }
      setLoginPass('');
      setSimple(false);
    } catch {
      setLoginError('Sem ligação ao servidor. Verifica a internet e tenta outra vez.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleStart = async () => {
    try {
      if (simple) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          alert("O teu navegador não suporta acesso à câmara.");
          return;
        }
        const permStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        permStream.getTracks().forEach((t) => t.stop());
      }
    } catch (err) {
      alert("Ativa a câmara para começar.");
      return;
    }
    // Store filters in sessionStorage for Chat page
    sessionStorage.setItem('chat_filters', JSON.stringify({ gender, country }));
    navigate('/chat');
  };

  if (banInfo) {
    return <BanScreen reason={banInfo.reason} expiresAt={banInfo.expires_at} onContinue={() => setBanInfo(null)} />;
  }

  if (simple) {
    return (
      <div className="nl-root">
        <div className="nl-bg-left" style={{ backgroundImage: `url(${landingBg})` }} />
        <div className="nl-bg-right" style={{ backgroundImage: `url(${landingBg})` }} />
        <div className="nl-overlay" />

        <div className="nl-card">
          <div className="nl-logo nl-in" style={{ '--i': 0 }}>
            <span className="nl-logo-ba">BA</span>
            <span className="nl-logo-fly">FLY</span>
          </div>

          <h1 className="nl-title nl-in" style={{ '--i': 1 }}>
            Conhece alguém novo. <span className="nl-title-accent">Agora.</span>
          </h1>
          <p className="nl-sub nl-in" style={{ '--i': 1 }}>{CATCHLINE}</p>

          {onlineCount >= MIN_VISIBLE_ONLINE && (
            <div className="nl-online nl-in" style={{ '--i': 2 }}>
              <span className="nl-online-dot" aria-hidden="true" />
              {onlineCount.toLocaleString('pt-PT')} online agora
            </div>
          )}

          <div className="nl-actions">
            <button
              className="nl-btn nl-btn-fb nl-in"
              style={{ '--i': 3 }}
              onClick={() => { window.location.href = `${API_URL}/api/auth/facebook/start`; }}
            >
              <svg className="nl-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.513c-1.491 0-1.956.93-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
              </svg>
              Continuar com Facebook
            </button>

            <button
              className="nl-btn nl-btn-google nl-in"
              style={{ '--i': 4 }}
              onClick={() => { window.location.href = `${API_URL}/api/auth/google/start`; }}
            >
              <svg className="nl-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continuar com Google
            </button>

          </div>

          <div className="nl-divider nl-in" style={{ '--i': 5 }} aria-hidden="true"><span>ou</span></div>

          <form className="nl-form nl-in" style={{ '--i': 5 }} onSubmit={handleLogin} noValidate>
            <label className="nl-label" htmlFor="nl-user">Utilizador</label>
            <input
              id="nl-user"
              className="nl-input"
              type="text"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck="false"
              value={loginUser}
              onChange={(e) => setLoginUser(e.target.value)}
              aria-invalid={Boolean(loginError)}
              aria-describedby={loginError ? 'nl-login-error' : undefined}
            />

            <label className="nl-label" htmlFor="nl-pass">Palavra-passe</label>
            <div className="nl-pass-wrap">
              <input
                id="nl-pass"
                className="nl-input"
                type={showPass ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                aria-invalid={Boolean(loginError)}
                aria-describedby={loginError ? 'nl-login-error' : undefined}
              />
              <button
                type="button"
                className="nl-pass-toggle"
                onClick={() => setShowPass((v) => !v)}
                aria-pressed={showPass}
                aria-label={showPass ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}
              >
                {showPass ? 'Esconder' : 'Mostrar'}
              </button>
            </div>

            <p id="nl-login-error" className="nl-error" role="alert" aria-live="polite">{loginError}</p>

            <button type="submit" className="nl-btn nl-btn-entrar" disabled={loginLoading}>
              {loginLoading ? 'A entrar…' : 'Entrar'}
            </button>
          </form>

          <p className="nl-signup nl-in" style={{ '--i': 6 }}>
            Ainda não tens conta? <Link className="nl-signup-link" to="/auth?mode=register">Criar conta</Link>
          </p>

          <div className="nl-footer nl-in" style={{ '--i': 7 }}>
            <span className="nl-age" aria-hidden="true">18+</span>
            <span>Grátis · Só para maiores de 18 anos</span>
          </div>
          <div className="nl-legal nl-in" style={{ '--i': 7 }}>
            <Link className="nl-legal-link" to="/termos">Termos de Serviço</Link>
            <Link className="nl-legal-link" to="/privacidade">Privacidade</Link>
            <button type="button" className="nl-legal-link nl-legal-btn" onClick={openPrivacySettings}>
              Definições de privacidade
            </button>
          </div>
        </div>
      </div>
    );
  }

  const showOnline = onlineCount >= MIN_VISIBLE_ONLINE;

  return (
    <div className="landing-page">
      <div className="landing-glow" aria-hidden="true" />
      <header className="landing-header">
        <div className="logo">
          <span className="logo-ba">BA</span>
          <span className="logo-fly">FLY</span>
        </div>
        {user ? (
          <div className="auth-link">
            <span className="auth-hello">Olá, {user.displayName || user.username}</span>
            <button
              className="auth-signout"
              onClick={() => {
                localStorage.removeItem('auth_token');
                localStorage.removeItem('auth_user');
                setSimple(true);
                setUser(null);
                navigate('/');
              }}
            >
              Sair
            </button>
          </div>
        ) : (
          <div />
        )}
      </header>

      <main className="landing-main">
        <div className="landing-hero">
          <Tagline lines={TAGLINE_LINES} />
          <p className="catchline">{CATCHLINE}</p>
        </div>

        <div className="console">
          {showOnline && (
            <div className="console-status">
              <span className="console-dot" aria-hidden="true" />
              {onlineCount.toLocaleString('pt-PT')} online agora
            </div>
          )}

          <div className="console-filters">
          <div className="filter-group">
            <label>Género</label>
            <div className="country-select" ref={genderRef}>
              <button
                type="button"
                className="country-trigger"
                onClick={() => { setIsGenderOpen((v) => !v); setIsCountryOpen(false); }}
                aria-haspopup="listbox"
                aria-expanded={isGenderOpen}
              >
                <span className="country-label">
                  {(GENDER_OPTIONS.find((o) => o.value === gender) || GENDER_OPTIONS[0]).label}
                </span>
                <span className="country-caret">▾</span>
              </button>
              {isGenderOpen && (
                <div className="country-menu" role="listbox">
                  {GENDER_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={opt.value === gender ? 'country-option active' : 'country-option'}
                      onClick={() => { setGender(opt.value); setIsGenderOpen(false); }}
                      role="option"
                      aria-selected={opt.value === gender}
                    >
                      <span className="country-label">{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="filter-group">
            <label>País</label>
            <div className="country-select" ref={countryRef}>
              <button
                type="button"
                className="country-trigger"
                onClick={() => { setIsCountryOpen((v) => !v); setIsGenderOpen(false); }}
                aria-haspopup="listbox"
                aria-expanded={isCountryOpen}
              >
                {(() => {
                  const selected = countryOptions.find((o) => o.value === country) || countryOptions[0];
                  return (
                    <>
                      {selected.flag ? (
                        <img className="country-flag" src={flagUrl(selected.flag)} alt={selected.flag} />
                      ) : (
                        <span className="country-globe">{'\u{1F30D}'}</span>
                      )}
                      <span className="country-label">{selected.label}</span>
                    </>
                  );
                })()}
                <span className="country-caret">▾</span>
              </button>
              {isCountryOpen && (
                <div className="country-menu" role="listbox">
                  {countryOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={opt.value === country ? 'country-option active' : 'country-option'}
                      onClick={() => {
                        countryTouchedRef.current = true;
                        setCountry(opt.value);
                        setIsCountryOpen(false);
                      }}
                      role="option"
                      aria-selected={opt.value === country}
                    >
                      {opt.flag ? (
                        <img className="country-flag" src={flagUrl(opt.flag)} alt={opt.flag} />
                      ) : (
                        <span className="country-globe">{'\u{1F30D}'}</span>
                      )}
                      <span className="country-label">{opt.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          </div>

          <button className="start-btn" onClick={handleStart}>
            <svg className="start-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z"/></svg> Começar agora
          </button>
        </div>

        <div className="features">
          <span>Grátis</span>
          <span>Só +18</span>
        </div>
      </main>
    </div>
  );
};

export default Landing;
