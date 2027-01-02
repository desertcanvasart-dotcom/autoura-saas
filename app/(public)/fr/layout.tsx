// Every page under /fr is in French. The <html> tag is written once for the
// whole app and says English, so the French pages say it here: on the content
// itself, for what reads the HTML the server sends, and on the <html> tag as
// soon as the browser reads the page (LanguageProvider keeps it so afterwards).
export default function FrenchSiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="fr" data-page-language="fr">
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.lang='fr'" }} />
      {children}
    </div>
  )
}
