// Every page under /es is in Spanish. The <html> tag is written once for the
// whole app and says English, so the Spanish pages say it here: on the content
// itself, for what reads the HTML the server sends, and on the <html> tag as
// soon as the browser reads the page (LanguageProvider keeps it so afterwards).
export default function SpanishSiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="es" data-page-language="es">
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.lang='es'" }} />
      {children}
    </div>
  )
}
