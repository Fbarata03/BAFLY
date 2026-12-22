import React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import usePageMeta from '../usePageMeta';
import { openPrivacySettings } from '../consent';
import './Legal.css';

const TERMS = (
  <>
    <h1>Termos de Serviço</h1>
    <p className="legal-updated">Última atualização: dezembro de 2026</p>

    <h2>1. Aceitação dos Termos</h2>
    <p>Ao aceder e utilizar o BAFLY, aceitas estes Termos de Serviço na íntegra. Se não concordares com algum dos termos, não deves utilizar esta plataforma.</p>

    <h2>2. Idade Mínima</h2>
    <p>O BAFLY é <strong>exclusivamente para maiores de 18 anos</strong>. Ao utilizares a plataforma, confirmas que tens 18 anos ou mais. Contas de menores são banidas permanentemente.</p>

    <h2>3. Regras de Conduta</h2>
    <p>É estritamente proibido:</p>
    <ul>
      <li>Mostrar nudez ou conteúdo sexual de qualquer tipo, <strong>mesmo que a outra pessoa consinta</strong></li>
      <li>A presença de menores de 18 anos na chamada, mesmo que só apareçam no fundo da imagem</li>
      <li>Gravar, fotografar, transmitir ou divulgar chamadas ou mensagens sem autorização de todas as pessoas envolvidas</li>
      <li>Assediar, ameaçar ou intimidar outros utilizadores</li>
      <li>Partilhar conteúdo ilegal, incluindo qualquer material de abuso sexual de menores, que é denunciado às autoridades</li>
      <li>Usar a plataforma para spam ou fins comerciais não autorizados</li>
      <li>Tentar atacar ou comprometer a segurança da plataforma</li>
    </ul>

    <h2>4. Privacidade nas Conversas</h2>
    <p>Não partilhes informações pessoais como nome completo, morada, número de telefone ou dados bancários com desconhecidos. Sabe como tratamos os teus dados na <Link to="/privacidade">Política de Privacidade</Link>.</p>

    <h2>5. Denúncias</h2>
    <p>Usa o botão "Denunciar" sempre que vires um comportamento inadequado. A equipa de moderação analisa as denúncias e toma as medidas necessárias. Denúncias falsas ou abusivas podem levar à suspensão da conta.</p>

    <h2>6. Responsabilidade</h2>
    <p>Cada utilizador é responsável pelo seu próprio comportamento. O BAFLY fornece a infraestrutura técnica que liga os utilizadores e atua sobre as denúncias que recebe.</p>

    <h2>7. Bans e Suspensões</h2>
    <p>Reservamo-nos o direito de suspender ou banir permanentemente qualquer conta que viole estes termos, sem aviso prévio.</p>

    <h2>8. Alterações aos Termos</h2>
    <p>Podemos atualizar estes termos a qualquer momento. Se continuares a usar a plataforma depois de uma alteração, aceitas os novos termos.</p>

    <h2>9. Contacto</h2>
    <p>Para questões relacionadas com estes termos: <strong>[PREENCHER: email de contacto]</strong></p>
  </>
);

const PRIVACY = (
  <>
    <h1>Política de Privacidade</h1>
    <p className="legal-updated">Última atualização: dezembro de 2026</p>

    <h2>1. Responsável pelo Tratamento</h2>
    <p>Responsável: <strong>[PREENCHER: nome ou empresa e morada]</strong><br />Email: <strong>[PREENCHER: email de privacidade]</strong></p>

    <h2>2. Dados que Recolhemos</h2>
    <ul>
      <li><strong>Dados de conta:</strong> nome de utilizador e palavra-passe cifrada (bcrypt). Se entrares com Google ou Facebook, também o nome e o email que essa conta partilha connosco.</li>
      <li><strong>Dados de sessão:</strong> início e fim de cada chamada, e as contas envolvidas.</li>
      <li><strong>Dados técnicos:</strong> endereço IP, usado para estimar o país, aplicar bans e prevenir abusos.</li>
      <li><strong>Mensagens de texto do chat:</strong> são guardadas no servidor. Prazo de conservação: [PREENCHER].</li>
      <li><strong>Denúncias:</strong> o motivo, a descrição e uma captura do vídeo da pessoa denunciada, tirada no momento da denúncia.</li>
    </ul>
    <p>O vídeo e o áudio das chamadas não são gravados por nós.</p>

    <h2>3. Para que Usamos os Dados</h2>
    <ul>
      <li>Fazer funcionar o serviço de videochat e as contas</li>
      <li>Moderar conteúdo, analisar denúncias e aplicar bans</li>
      <li>Mostrar publicidade, só se aceitares (ver secção 5)</li>
      <li>Cumprir obrigações legais</li>
    </ul>

    <h2>4. Serviços de Terceiros</h2>
    <ul>
      <li><strong>Google AdSense</strong> (Google Ireland Ltd.): publicidade. Só é carregado depois de dares consentimento.</li>
      <li><strong>Google Fonts</strong> (Google): tipos de letra. O teu navegador liga-se aos servidores da Google para os descarregar.</li>
      <li><strong>flagcdn.com</strong>: imagens das bandeiras dos países. O teu navegador liga-se a este serviço.</li>
      <li><strong>Login com Google e Facebook</strong> (Google e Meta Platforms): só se escolheres entrar dessa forma.</li>
      <li><strong>Alojamento do site e da API:</strong> FBNEX.</li>
      <li><strong>Base de dados:</strong> Neon (PostgreSQL), nos Estados Unidos.</li>
      <li><strong>Ligação de vídeo:</strong> o vídeo passa diretamente entre os dois navegadores (WebRTC). Para estabelecer a ligação usamos servidores STUN da Google e da Cloudflare. Quando a ligação direta falha, o vídeo passa cifrado pelo servidor de retransmissão (TURN) da Open Relay (Metered).</li>
    </ul>
    <p>Não vendemos os teus dados. Partilhamos dados com autoridades quando a lei o exige.</p>

    <h2>5. Cookies e Armazenamento Local</h2>
    <ul>
      <li><strong>Essenciais:</strong> guardamos no teu navegador (armazenamento local) a tua sessão e os filtros da pesquisa. Sem isto, o serviço não funciona.</li>
      <li><strong>Publicidade:</strong> o Google AdSense usa cookies para mostrar e medir anúncios. Só são ativados se aceitares na mensagem de consentimento. Podes mudar a tua escolha a qualquer momento em "Definições de privacidade", no fundo da página.</li>
    </ul>

    <h2>6. Conservação dos Dados</h2>
    <p>Os dados de conta são mantidos enquanto a conta estiver ativa. Os restantes prazos são: [PREENCHER]. Podes pedir a eliminação da tua conta a qualquer momento.</p>

    <h2>7. Os Teus Direitos (RGPD)</h2>
    <p>Tens direito a aceder aos teus dados, corrigi-los, pedir a sua eliminação ou portabilidade e opor-te ao tratamento. Também podes apresentar queixa à CNPD (cnpd.pt).</p>

    <h2>8. Segurança</h2>
    <p>Usamos ligações cifradas (HTTPS/WSS) e guardamos as palavras-passe cifradas. Nenhum sistema é 100% seguro, por isso usa a plataforma com cuidado.</p>

    <h2>9. Menores</h2>
    <p>O BAFLY é só para maiores de 18 anos. Não recolhemos intencionalmente dados de menores. Se detetarmos que um utilizador é menor, a conta é eliminada.</p>

    <h2>10. Contacto</h2>
    <p>Para exerceres os teus direitos ou colocares questões de privacidade: <strong>[PREENCHER: email de privacidade]</strong></p>
  </>
);

const Legal = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isPrivacy = location.pathname === '/privacidade';
  usePageMeta(isPrivacy
    ? { title: 'Política de Privacidade | BAFLY', description: 'Que dados o BAFLY recolhe, para quê, com quem os partilha e quais são os teus direitos (RGPD).', path: '/privacidade' }
    : { title: 'Termos de Serviço | BAFLY', description: 'Regras de utilização do BAFLY: só maiores de 18 anos, sem nudez nem conteúdo sexual e sem gravar chamadas.', path: '/termos' });

  return (
    <div className="legal-page">
      <header className="legal-header">
        <Link className="legal-logo" to="/" aria-label="BAFLY, início">
          <span className="logo-ba">BA</span>
          <span className="logo-fly">FLY</span>
        </Link>
        <nav className="legal-nav">
          <Link className={!isPrivacy ? 'active' : ''} to="/termos">Termos</Link>
          <Link className={isPrivacy ? 'active' : ''} to="/privacidade">Privacidade</Link>
        </nav>
      </header>

      <main className="legal-content">
        {isPrivacy ? PRIVACY : TERMS}
      </main>

      <footer className="legal-footer">
        <button onClick={() => navigate(-1)}>← Voltar</button>
        <button type="button" onClick={openPrivacySettings}>Definições de privacidade</button>
        <span>© 2026 BAFLY · Criado por Feliciano Barata, programador angolano.</span>
      </footer>
    </div>
  );
};

export default Legal;
