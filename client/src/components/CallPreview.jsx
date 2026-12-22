import React from 'react';
import landingBg from '../assets/landing-cover.png';
import './CallPreview.css';

// Ilustração de uma videochamada, feita com a foto de capa: a outra pessoa em grande, "Tu" no canto.
const CallPreview = ({ className = '' }) => (
  <div className={`cp ${className}`} aria-hidden="true">
    <div className="cp-main" style={{ backgroundImage: `url(${landingBg})` }}>
      <span className="cp-live"><span className="cp-dot" />Ao vivo</span>
      <span className="cp-name">Desconhecido</span>
    </div>
    <div className="cp-pip" style={{ backgroundImage: `url(${landingBg})` }}>
      <span>Tu</span>
    </div>
    <div className="cp-bar">
      <span className="cp-btn">
        <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" /></svg>
      </span>
      <span className="cp-btn cp-next">
        <svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 18l8.5-6L6 6v12zm9-12v12h2V6h-2z" /></svg>
        Próximo
      </span>
      <span className="cp-btn cp-end">
        <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85a1 1 0 0 1-1.41-.01L.29 13.08a1 1 0 0 1 0-1.41C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67a1 1 0 0 1 0 1.41l-2.48 2.48a1 1 0 0 1-1.41.01 11.8 11.8 0 0 0-2.67-1.85 1 1 0 0 1-.56-.9v-3.1A15 15 0 0 0 12 9z" /></svg>
      </span>
    </div>
  </div>
);

export default CallPreview;
