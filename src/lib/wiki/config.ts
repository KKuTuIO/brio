// Only public, build-time settings belong in the SPA bundle. API and iframe
// requests always use the browser's own origin; mwOrigin is for URL rewriting.
export const config = {
 mwOrigin: import.meta.env.VITE_BRIO_MW_ORIGIN || '',
 siteOrigin: import.meta.env.VITE_BRIO_SITE_ORIGIN || '',
 navbarPage: import.meta.env.VITE_BRIO_NAVBAR_PAGE || 'MediaWiki:Navbar',
 mainPage: import.meta.env.VITE_BRIO_MAIN_PAGE || '',
 rcNamespaces: import.meta.env.VITE_BRIO_RC_NAMESPACES || '0|4|10|12|14',
 noindex: import.meta.env.VITE_BRIO_NOINDEX !== '0'
};
