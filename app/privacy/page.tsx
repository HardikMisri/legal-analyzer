import { SiteFooter, SiteHeader } from "../../components/site.tsx";
import { visitor } from "../../lib/supabase.ts";

export default async function Privacy() {
  return (
    <div className="privacy">
      <SiteHeader who={await visitor()} />
      <main className="wrap">
        <h1>Privacy</h1>
        <section className="find"><h2>What we keep</h2><p>Your file and its explanation, for 3 days after upload if you&apos;re a guest, or 7 days if you&apos;re signed in. After that nobody can open them on the site, and they&apos;re erased within a day. If the analysis fails, the file is deleted straight away.</p></section>
        <section className="find"><h2>Deleting sooner</h2><p>&quot;Delete now&quot; erases the file and its explanation from our storage immediately. This can&apos;t be undone.</p></section>
        <section className="find"><h2>Who can open it</h2><p>Only you. A guest&apos;s documents open only in the browser they used. If you sign in, they open wherever you&apos;re signed in. The person who runs this site has technical access to its storage.</p></section>
        <section className="find"><h2>Your account</h2><p>If you create one, we store your email address, and your password in scrambled form. Guests get a cookie that remembers their documents.</p></section>
        <section className="find"><h2>Who else sees it</h2><p>Your document is sent to outside AI services to be read. The free services we use may keep it or train on it, even after you delete it here, so don&apos;t upload anything sensitive.</p></section>
      </main>
      <SiteFooter />
    </div>
  );
}
