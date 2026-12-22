import { SiteFooter, SiteHeader } from "../../components/site.tsx";

export default function Privacy() {
  return (
    <div className="privacy">
      <SiteHeader />
      <main className="wrap">
        <h1>Privacy</h1>
        <section className="find"><h2>What we keep</h2><p>Nothing after the analysis. Your file is deleted as soon as the result is ready or the analysis fails. The result isn&apos;t saved, so it&apos;s gone when you close the page.</p></section>
        <section className="find"><h2>What you see on screen</h2><p>The document beside your result is the copy already open in your browser. It isn&apos;t sent anywhere again.</p></section>
        <section className="find"><h2>If you leave early</h2><p>If an upload is interrupted, the file may stay in our private storage until a later clean-up removes it.</p></section>
        <section className="find"><h2>Who else sees it</h2><p>Your document is sent to outside AI services to be read. The free services we use may keep it or train on it, so don&apos;t upload anything sensitive.</p></section>
      </main>
      <SiteFooter />
    </div>
  );
}
