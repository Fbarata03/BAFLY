import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { openPrivacySettings } from '../consent';
import CallPreview from './CallPreview';
import './LoginScreen.css';

const FacebookIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="ls-social-icon">
    <path fill="#1877F2" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.513c-1.491 0-1.956.93-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
    <path fill="#fff" d="M16.671 15.563l.532-3.49h-3.328v-2.25c0-.944.465-1.874 1.956-1.874h1.513v-2.97s-1.374-.235-2.686-.235c-2.741 0-4.533 1.672-4.533 4.697v2.632H7.078v3.49h3.047V24a12.1 12.1 0 0 0 3.75 0v-8.437h2.796z" />
  </svg>
);

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="ls-social-icon">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

const LoginScreen = ({ apiUrl, onlineCount, minVisibleOnline, onLoggedIn }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Escreve o teu utilizador e a palavra-passe.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setError(res.status === 401
          ? 'Utilizador ou palavra-passe errados.'
          : 'Não foi possível entrar. Tenta outra vez.');
        return;
      }
      localStorage.setItem('auth_token', data.token);
      if (data.user) localStorage.setItem('auth_user', JSON.stringify(data.user));
      setPassword('');
      onLoggedIn(data.user || null);
    } catch {
      setError('Sem ligação ao servidor. Verifica a internet e tenta outra vez.');
    } finally {
      setLoading(false);
    }
  };

  const errorProps = error ? { 'aria-invalid': true, 'aria-describedby': 'ls-error' } : {};

  return (
    <div className="ls-root">
      <div className="ls-glow" aria-hidden="true" />

      <main className="ls-card">
        {/* ── Formulário ── */}
        <section className="ls-form-side" aria-labelledby="ls-title">
          <div className="ls-logo ls-in" style={{ '--i': 0 }}>
            <span className="ls-logo-ba">BA</span>FLY
          </div>

          <h1 id="ls-title" className="ls-title ls-in" style={{ '--i': 1 }}>Entrar</h1>
          <p className="ls-sub ls-in" style={{ '--i': 1 }}>Bem-vindo de volta ao BAFLY.</p>

          <form className="ls-form ls-in" style={{ '--i': 2 }} onSubmit={handleSubmit} noValidate>
            <div className="ls-field">
              <label htmlFor="ls-user">Utilizador</label>
              <input
                id="ls-user"
                type="text"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck="false"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                {...errorProps}
              />
            </div>

            <div className="ls-field">
              <label htmlFor="ls-pass">Palavra-passe</label>
              <div className="ls-pass">
                <input
                  id="ls-pass"
                  type={showPass ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  {...errorProps}
                />
                <button
                  type="button"
                  className="ls-pass-toggle"
                  onClick={() => setShowPass((v) => !v)}
                  aria-pressed={showPass}
                  aria-label={showPass ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}
                >
                  {showPass ? 'Esconder' : 'Mostrar'}
                </button>
              </div>
            </div>

            <p id="ls-error" className="ls-error" role="alert">{error}</p>

            <button type="submit" className="ls-submit" disabled={loading}>
              {loading ? <span className="ls-spinner" aria-hidden="true" /> : null}
              {loading ? 'A entrar…' : 'Entrar'}
            </button>
          </form>

          <div className="ls-divider ls-in" style={{ '--i': 3 }} aria-hidden="true"><span>Ou continua com</span></div>

          <div className="ls-social ls-in" style={{ '--i': 3 }}>
            <button type="button" className="ls-social-btn" onClick={() => { window.location.href = `${apiUrl}/api/auth/google/start`; }}>
              <GoogleIcon /> Google
            </button>
            <button type="button" className="ls-social-btn" onClick={() => { window.location.href = `${apiUrl}/api/auth/facebook/start`; }}>
              <FacebookIcon /> Facebook
            </button>
          </div>

          <p className="ls-m-signup">
            Ainda não tens conta? <Link to="/auth?mode=register">Criar conta grátis</Link>
          </p>

          <footer className="ls-footer ls-in" style={{ '--i': 4 }}>
            <p className="ls-age"><span className="ls-age-badge" aria-hidden="true">18+</span> Só para maiores de 18 anos</p>
            <nav className="ls-legal" aria-label="Informação legal">
              <Link to="/termos">Termos</Link>
              <span aria-hidden="true">·</span>
              <Link to="/privacidade">Privacidade</Link>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={openPrivacySettings}>Definições de privacidade</button>
            </nav>
          </footer>
        </section>

        {/* ── Painel de boas-vindas ── */}
        <aside className="ls-panel" aria-labelledby="ls-panel-title">
          <div className="ls-panel-inner">
            <div className="ls-m-brand" aria-hidden="true">BAFLY</div>
            <CallPreview className="ls-call" />
            <p className="ls-m-headline">Conhece alguém novo. Agora.</p>

            <h2 id="ls-panel-title" className="ls-panel-title">Olá!</h2>
            <p className="ls-panel-text">
              Conhece alguém novo, agora. Pessoas reais, em vídeo, a um clique de distância.
            </p>
            <ul className="ls-perks">
              <li>Grátis</li>
              <li>Escolhe o país</li>
              <li>Denuncia com um toque</li>
            </ul>
            <Link className="ls-panel-btn" to="/auth?mode=register">Criar conta</Link>
            {onlineCount >= minVisibleOnline && (
              <p className="ls-online">
                <span className="ls-online-dot" aria-hidden="true" />
                {onlineCount.toLocaleString('pt-PT')} online agora
              </p>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
};

export default LoginScreen;
