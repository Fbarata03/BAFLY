// Consentimento RGPD com a CMP da Google (Privacy & messaging do AdSense, certificada TCF v2.2).
// O AdSense só é pedido depois de a CMP confirmar consentimento (ou de dizer que o RGPD não se aplica).
// A mensagem tem de estar ativa na conta AdSense: Privacidade e mensagens → RGPD.

const PUB_ID = 'pub-4512844794906410';
const ADSENSE_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${PUB_ID}`;
const CMP_SRC = `https://fundingchoicesmessages.google.com/i/${PUB_ID}?ers=1`;

let adsLoaded = false;

const loadAdSense = () => {
  if (adsLoaded) return;
  adsLoaded = true;
  const s = document.createElement('script');
  s.async = true;
  s.src = ADSENSE_SRC;
  s.crossOrigin = 'anonymous';
  document.head.appendChild(s);
};

// Snippet oficial da Google: avisa a CMP de que a página a suporta.
const signalGooglefcPresent = () => {
  if (window.frames.googlefcPresent) return;
  if (!document.body) {
    setTimeout(signalGooglefcPresent, 0);
    return;
  }
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'width:0;height:0;border:none;z-index:-1000;left:-1000px;top:-1000px;display:none;';
  iframe.name = 'googlefcPresent';
  document.body.appendChild(iframe);
};

const listenForConsent = (triesLeft = 100) => {
  if (typeof window.__tcfapi !== 'function') {
    if (triesLeft > 0) setTimeout(() => listenForConsent(triesLeft - 1), 100);
    return; // CMP bloqueada ou indisponível: sem consentimento, sem anúncios
  }
  window.__tcfapi('addEventListener', 2, (tcData, success) => {
    if (!success || !tcData) return;
    if (tcData.eventStatus !== 'tcloaded' && tcData.eventStatus !== 'useractioncomplete') return;
    // Finalidade 1 (guardar/aceder a informação no dispositivo) é obrigatória para o AdSense
    if (tcData.gdprApplies === false || tcData.purpose?.consents?.[1]) loadAdSense();
  });
};

export const initConsent = () => {
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return;

  const cmp = document.createElement('script');
  cmp.async = true;
  cmp.src = CMP_SRC;
  document.head.appendChild(cmp);
  signalGooglefcPresent();
  listenForConsent();
};

// Reabre a mensagem da CMP para a pessoa mudar a escolha.
export const openPrivacySettings = () => {
  window.googlefc = window.googlefc || {};
  window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];
  window.googlefc.callbackQueue.push(() => window.googlefc.showRevocationMessage());
};
