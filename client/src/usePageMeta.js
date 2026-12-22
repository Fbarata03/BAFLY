import { useEffect } from 'react';

const setMeta = (selector, attr, value) => {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
};

// Título, descrição e URL canónico próprios para cada página.
const usePageMeta = ({ title, description, path, noindex = false }) => {
  useEffect(() => {
    document.title = title;
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);
    if (path) {
      setMeta('link[rel="canonical"]', 'href', `https://bafly.online${path}`);
      setMeta('meta[property="og:url"]', 'content', `https://bafly.online${path}`);
    }
    setMeta('meta[name="robots"]', 'content', noindex ? 'noindex, nofollow' : 'index, follow');
  }, [title, description, path, noindex]);
};

export default usePageMeta;
