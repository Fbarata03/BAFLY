import React from 'react';
import { Link } from 'react-router-dom';
import usePageMeta from '../usePageMeta';
import './NotFound.css';

const NotFound = () => {
  usePageMeta({
    title: 'Página não encontrada | BAFLY',
    description: 'Esta página não existe. Volta ao início do BAFLY.',
    noindex: true,
  });

  return (
    <main className="nf-root">
      <div className="nf-logo">
        <span className="logo-ba">BA</span>
        <span className="logo-fly">FLY</span>
      </div>
      <p className="nf-code">404</p>
      <h1 className="nf-title">Esta página não existe.</h1>
      <p className="nf-text">O link pode estar errado ou a página pode ter sido removida.</p>
      <Link className="nf-btn" to="/">Voltar ao início</Link>
    </main>
  );
};

export default NotFound;
