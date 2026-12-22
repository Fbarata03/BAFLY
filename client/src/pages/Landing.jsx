import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { socket } from '../socket';
import BanScreen from '../components/BanScreen';
import LoginScreen from '../components/LoginScreen';
import CallPreview from '../components/CallPreview';
import usePageMeta from '../usePageMeta';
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
      <LoginScreen
        apiUrl={API_URL}
        onlineCount={onlineCount}
        minVisibleOnline={MIN_VISIBLE_ONLINE}
      />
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
            {user.role === 'admin' && (
              <Link className="auth-admin" to="/admin">Painel admin</Link>
            )}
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
          <CallPreview className="landing-call" />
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
