import { useEffect } from 'react';

function upsertMetaProperty(property: string, content: string): void {
  let meta = document.querySelector<HTMLMetaElement>(`meta[property="${property}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('property', property);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Dynamically synchronizes canonical URL and og:url using the active browser origin
 * so SEO crawlers and social share cards always resolve the exact deployed URL.
 */
export function useSeoMetadata(): void {
  useEffect(() => {
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    upsertCanonicalLink(canonicalUrl);
    upsertMetaProperty('og:url', canonicalUrl);
  }, []);
}
