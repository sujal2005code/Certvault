import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUp, ArrowDown, BookOpen, Check,
  Cloud, Eye, FolderPlus, GraduationCap,
  LogIn, LogOut, Pencil, Plus, ShieldCheck, Sparkles, Trash2, X, Zap
} from "lucide-react";
import PdfCanvas from "./PdfCanvas";
import {
  BUCKET, hasSupabaseConfig, publicFileUrl, slugify, supabase, wordCount,
  type Category, type Certificate
} from "./lib";

function App() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeCert, setActiveCert] = useState<Certificate | null>(null);
  const [session, setSession] = useState<any>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [adminOpen, setAdminOpen] = useState(window.location.pathname === "/admin");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    setLoadError("");
    const [catRes, certRes] = await Promise.all([
      supabase.from("categories").select("*").order("sort_order").order("name"),
      supabase.from("certificates").select("*, category:categories(*)").order("sort_order").order("issue_date", { ascending: false })
    ]);
    if (catRes.error || certRes.error) {
      setLoadError("Couldn't load the collection. Check your Supabase setup and database policies.");
    } else {
      setCategories(catRes.data ?? []);
      setCertificates(certRes.data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    const client = supabase;
    if (!client) { setAuthReady(true); return; }
    let active = true;

    const verifySession = async (nextSession: any) => {
      if (!active) return;
      setSession(nextSession);
      if (!nextSession) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const { data: allowed, error } = await client.rpc("is_certvault_admin");
      if (!active) return;
      if (error || allowed !== true) {
        setIsAdmin(false);
        setAccessDenied(true);
        setSession(null);
        setAuthReady(true);
        await client.auth.signOut();
        return;
      }

      setIsAdmin(true);
      setAccessDenied(false);
      setAuthReady(true);
    };

    client.auth.getSession().then(({ data }) => verifySession(data.session));
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      // Defer Supabase calls until its auth-state callback has finished.
      window.setTimeout(() => { void verifySession(next); }, 0);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const onPop = () => setAdminOpen(window.location.pathname === "/admin");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigateAdmin = (open: boolean) => {
    const path = open ? "/admin" : "/";
    window.history.pushState({}, "", path);
    setAdminOpen(open);
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const visibleCertificates = useMemo(
    () => selectedCategory ? certificates.filter(c => c.category_id === selectedCategory) : certificates,
    [certificates, selectedCategory]
  );

  const categoryCount = (id: string) => certificates.filter(c => c.category_id === id).length;

  async function login(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
    if (error) {
      setAccessDenied(true);
      setLoginError("");
    }
    setBusy(false);
  }

  async function logout() {
    await supabase?.auth.signOut();
    setIsAdmin(false);
    setAccessDenied(false);
    navigateAdmin(false);
  }

  if (!hasSupabaseConfig) {
    return <SetupScreen />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" onClick={e => { e.preventDefault(); setSelectedCategory(null); navigateAdmin(false); }}>
          <span className="brand-mark"><Zap size={21} fill="currentColor" /></span>
          <span>CERT<span className="brand-accent">VAULT</span></span>
          <span className="brand-spark">✦</span>
        </a>
        <nav className="top-nav">
          <button className="nav-link" onClick={() => { setSelectedCategory(null); navigateAdmin(false); }}>Gallery</button>
          {session ? <button className="nav-admin" onClick={() => navigateAdmin(true)}>Admin studio <Pencil size={14}/></button> : <button className="nav-link" onClick={() => navigateAdmin(true)}>Admin</button>}
        </nav>
      </header>

      {adminOpen ? (
        <main className="admin-page">
          {accessDenied ? (
            <AccessDenied onReturn={() => { setAccessDenied(false); setLoginError(""); setLoginPassword(""); navigateAdmin(false); }} onRetry={() => { setAccessDenied(false); setLoginError(""); setLoginPassword(""); }}/>
          ) : !authReady ? (
            <div className="empty-state auth-loading"><span className="loader"/> Checking vault credentials...</div>
          ) : !session ? (
            <section className="login-card comic-panel">
              <div className="eyebrow"><ShieldCheck size={16}/> PRIVATE ADMIN AREA</div>
              <h1>Backstage<br/><span>pass, please!</span></h1>
              <p>Only the vault owner can add or manage certificates.</p>
              <form onSubmit={login} className="stack-form">
                <label>Email address<input type="email" required value={loginEmail} onChange={e => setLoginEmail(e.target.value)} autoComplete="username"/></label>
                <label>Password<input type="password" required value={loginPassword} onChange={e => setLoginPassword(e.target.value)} autoComplete="current-password"/></label>
                {loginError && <div className="form-error">{loginError}</div>}
                <button className="comic-button primary" disabled={busy}>{busy ? "Checking..." : <><LogIn size={17}/> Enter the studio</>}</button>
              </form>
              <button className="text-button" onClick={() => navigateAdmin(false)}><ArrowLeft size={15}/> Back to public gallery</button>
            </section>
          ) : isAdmin ? (
            <AdminStudio categories={categories} certificates={certificates} refresh={loadData} logout={logout} setNotice={setNotice}/>
          ) : (
            <div className="empty-state auth-loading"><span className="loader"/> Verifying admin access...</div>
          )}
        </main>
      ) : (
        <>
          <main>
            <section className="hero">
              <div className="hero-doodle doodle-one">✳</div>
              <div className="hero-doodle doodle-two">✦</div>
              <div className="hero-copy">
                <div className="eyebrow"><Sparkles size={15}/> A LITTLE COLLECTION OF BIG MILESTONES</div>
                <h1>Every certificate<br/>tells a <span>story!</span></h1>
                <p>A little collection of skills, learning and achievements. Welcome to my corner of the internet.</p>
                <button className="comic-button yellow" onClick={() => document.getElementById("collections")?.scrollIntoView({ behavior: "smooth" })}>
                  Explore the vault <ArrowDown size={17}/>
                </button>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="burst burst-back">POW!</div>
                <div className="certificate-illustration">
                  <div className="paper-top"><span>✦ CERTIFICATE ✦</span></div>
                  <div className="paper-lines"><i/><i/><i/><b>★</b></div>
                  <div className="paper-ribbon">ACHIEVEMENT UNLOCKED</div>
                </div>
                <div className="orbit orbit-a">✦</div><div className="orbit orbit-b">★</div>
              </div>
            </section>

            <section className="stats-strip">
              <div><strong>{certificates.length}</strong><span>Certificates</span></div>
              <div><strong>{categories.length}</strong><span>Collections</span></div>
              <div><strong>∞</strong><span>Things to learn</span></div>
            </section>

            <section className="collections-section" id="collections">
              <div className="section-heading">
                <div><div className="eyebrow">PICK YOUR ADVENTURE</div><h2>The collections</h2></div>
                <span className="section-note">Choose a shelf and take a look <span>↘</span></span>
              </div>

              {loading ? <div className="empty-state"><span className="loader"/> Loading the vault...</div> :
                loadError ? <div className="empty-state error-state">{loadError}<button className="comic-button small" onClick={loadData}>Try again</button></div> :
                <div className="category-grid">
                  {categories.map((cat, i) => <button key={cat.id} className={`category-card cat-${i % 5} ${selectedCategory === cat.id ? "is-selected" : ""}`} onClick={() => { setSelectedCategory(selectedCategory === cat.id ? null : cat.id); setTimeout(() => document.getElementById("certificates")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }}>
                    <span className="category-icon">{categoryIcon(i)}</span>
                    <span className="category-name">{cat.name}</span>
                    <span className="category-count">{categoryCount(cat.id)} {categoryCount(cat.id) === 1 ? "certificate" : "certificates"}</span>
                    <span className="card-arrow">↗</span>
                  </button>)}
                </div>
              }
            </section>

            <section className="certificates-section" id="certificates">
              <div className="section-heading">
                <div><div className="eyebrow">{selectedCategory ? "INSIDE THIS COLLECTION" : "THE LATEST UNLOCKS"}</div><h2>{selectedCategory ? categories.find(c => c.id === selectedCategory)?.name : "Certificate wall"}</h2></div>
                {selectedCategory && <button className="text-button" onClick={() => setSelectedCategory(null)}><X size={15}/> Show all</button>}
              </div>
              {loading ? <div className="empty-state">Arranging the frames...</div> :
                visibleCertificates.length === 0 ? <div className="empty-state empty-comic"><BookOpen size={30}/><strong>{selectedCategory ? "Nothing on this shelf yet!" : "The wall is waiting for its first story!"}</strong><span>New achievements will appear here as they're added.</span></div> :
                <div className="certificate-grid">
                  {visibleCertificates.map((cert, i) => <CertificateCard key={cert.id} cert={cert} index={i} onClick={() => setActiveCert(cert)}/>)}
                </div>
              }
            </section>
          </main>
          <footer className="footer"><span className="footer-mark">✦</span> Made of curiosity, coffee and little victories. <span className="footer-mark">✦</span></footer>
        </>
      )}

      {activeCert && <CertificateViewer cert={activeCert} onClose={() => setActiveCert(null)} certificates={visibleCertificates} onChange={setActiveCert}/>}
      {notice && <div className="toast"><Check size={16}/>{notice}</div>}
    </div>
  );
}

function AccessDenied({ onReturn, onRetry }: { onReturn: () => void; onRetry: () => void }) {
  return <section className="access-denied comic-panel" role="alert" aria-live="assertive">
    <div className="denied-topline">CERTVAULT SECURITY COMIC <span>ISSUE #403</span></div>
    <div className="denied-layout">
      <div className="denied-copy">
        <div className="denied-eyebrow"><ShieldCheck size={16}/> RESTRICTED ZONE — TURN BACK</div>
        <h1>HEY! YOU’RE<br/><span>NOT SUPPOSED</span><br/>TO BE HERE!</h1>
        <p className="denied-subtitle">This vault is for its owner only. Nice try, mystery visitor.</p>
        <div className="denied-stamp">ACCESS<br/>DENIED</div>
      </div>
      <div className="guard-scene" aria-hidden="true">
        <div className="guard-burst">WHO<br/>GOES<br/>THERE?!</div>
        <div className="guard-character"><div className="guard-hair"/><div className="guard-head"><i/><i/><b/></div><div className="guard-body"><span>SECURITY</span></div><div className="guard-arm"/></div>
        <div className="guard-speech">This vault isn't yours to enter. <strong>BACK OFF!</strong></div>
      </div>
    </div>
    <div className="denied-actions">
      <button className="comic-button primary" onClick={onReturn}><ArrowLeft size={17}/> Back to gallery</button>
      <button className="comic-button yellow" onClick={onRetry}>Try sign-in again <LogIn size={17}/></button>
    </div>
    <div className="denied-foot">NO ACCESS · NO EXCEPTIONS · KEEP YOUR CAPE OUTSIDE</div>
  </section>;
}

function categoryIcon(i: number) {
  const icons = [<ShieldCheck/>, <Cloud/>, <Zap/>, <BookOpen/>, <GraduationCap/>];
  return icons[i % icons.length];
}

function SetupScreen() {
  return <div className="setup-screen"><div className="setup-card comic-panel"><div className="brand"><span className="brand-mark"><Zap fill="currentColor"/></span>CERT<span className="brand-accent">VAULT</span></div><h1>Almost ready<br/><span>to open the vault!</span></h1><p>Add your Supabase project URL and publishable anon key to the Vercel environment variables.</p><ol><li>Create a <code>.env</code> file from <code>.env.example</code>.</li><li>Paste your Supabase Project URL and anon/publishable key.</li><li>Run the SQL in <code>supabase/schema.sql</code>.</li><li>Restart the dev server or redeploy Vercel.</li></ol><p className="small-muted">Never put a Supabase service-role key in frontend environment variables.</p></div></div>;
}

function CertificateCard({ cert, index, onClick }: { cert: Certificate; index: number; onClick: () => void }) {
  const url = publicFileUrl(cert.file_path);
  return <button className={`certificate-card frame-${index % 4}`} onClick={onClick}>
    <div className="frame-outer"><div className="frame-inner"><div className="paper-preview">
      <div className="preview-label">CERTIFICATE OF ACHIEVEMENT</div>
      <div className="preview-title">{cert.title}</div>
      <div className="preview-issuer">{cert.issuer}</div>
      <div className="preview-seal">✦</div>
      <div className="preview-signature">✍</div>
      <div className="preview-date">{cert.issue_date ? new Date(cert.issue_date + "T00:00:00").toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "ACHIEVEMENT"}</div>
      <div className="pdf-thumb-overlay"><PdfCanvas url={url} page={1} scale={1} thumbnail/></div>
    </div></div></div>
    <div className="certificate-meta"><span className="cert-category">{cert.category?.name ?? "Certificate"}</span><strong>{cert.title}</strong><span>{cert.issuer}</span><small>{cert.description}</small></div>
    <span className="view-sticker"><Eye size={13}/> VIEW</span>
  </button>;
}

function CertificateViewer({ cert, onClose, certificates, onChange }: { cert: Certificate; onClose: () => void; certificates: Certificate[]; onChange: (c: Certificate) => void }) {
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [scale, setScale] = useState(1);
  const index = certificates.findIndex(c => c.id === cert.id);
  useEffect(() => { setPage(1); setPages(1); setScale(1); }, [cert.id]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index < certificates.length - 1) onChange(certificates[index + 1]);
      if (e.key === "ArrowLeft" && index > 0) onChange(certificates[index - 1]);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, onChange, index, certificates]);
  return <div className="viewer-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="viewer-window">
      <header className="viewer-header"><div><span className="eyebrow">CERTIFICATE FILE</span><strong>{cert.title}</strong><small>{cert.issuer} · {cert.issue_date ? new Date(cert.issue_date + "T00:00:00").toLocaleDateString() : "Date not provided"}</small></div><button className="icon-button" onClick={onClose} aria-label="Close viewer"><X/></button></header>
      <div className="viewer-content"><PdfCanvas url={publicFileUrl(cert.file_path)} page={page} scale={scale} onPages={setPages}/></div>
      <footer className="viewer-controls">
        <button className="viewer-control" disabled={index <= 0} onClick={() => onChange(certificates[index - 1])}><ArrowLeft size={16}/> Previous cert</button>
        <div className="page-controls"><button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>−</button><span>{page} / {pages}</span><button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page >= pages}>+</button></div>
        <div className="zoom-controls"><button onClick={() => setScale(s => Math.max(.75, +(s - .15).toFixed(2)))} aria-label="Zoom out">−</button><span>{Math.round(scale * 100)}%</span><button onClick={() => setScale(s => Math.min(1.8, +(s + .15).toFixed(2)))} aria-label="Zoom in">+</button></div>
        <button className="viewer-control" disabled={index >= certificates.length - 1} onClick={() => onChange(certificates[index + 1])}>Next cert <ArrowRight size={16}/></button>
      </footer>
    </section>
  </div>;
}

function AdminStudio({ categories, certificates, refresh, logout, setNotice }: { categories: Category[]; certificates: Certificate[]; refresh: () => Promise<void>; logout: () => void; setNotice: (s: string) => void }) {
  const [tab, setTab] = useState<"certs" | "categories">("certs");
  const [editing, setEditing] = useState<Certificate | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [issuer, setIssuer] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [catError, setCatError] = useState("");

  function resetForm() {
    setEditing(null); setShowForm(false); setTitle(""); setCategoryId(categories[0]?.id ?? "");
    setIssuer(""); setIssueDate(""); setDescription(""); setFile(null); setFormError("");
  }
  function editCert(c: Certificate) {
    setEditing(c); setShowForm(true); setTitle(c.title); setCategoryId(c.category_id);
    setIssuer(c.issuer); setIssueDate(c.issue_date ?? ""); setDescription(c.description); setFile(null); setFormError("");
  }

  async function saveCert(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (!title.trim() || !categoryId || !issuer.trim() || !description.trim()) { setFormError("Please complete all required fields."); return; }
    const count = wordCount(description);
    if (count < 10 || count > 12) { setFormError(`Description must be 10–12 words. Yours has ${count}.`); return; }
    if (!editing && !file) { setFormError("Choose a PDF certificate to upload."); return; }
    if (file && (file.type !== "application/pdf" || file.size > 20 * 1024 * 1024)) { setFormError("Upload a PDF file up to 20 MB."); return; }
    setSaving(true); setFormError("");
    let filePath = editing?.file_path ?? "";
    try {
      if (file) {
        filePath = `${crypto.randomUUID()}.pdf`;
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(filePath, file, { contentType: "application/pdf", upsert: false });
        if (uploadError) throw uploadError;
      }
      const payload = { title: title.trim(), category_id: categoryId, issuer: issuer.trim(), issue_date: issueDate || null, description: description.trim(), file_path: filePath };
      if (editing) {
        const { error } = await supabase.from("certificates").update(payload).eq("id", editing.id);
        if (error) throw error;
        if (file && editing.file_path) await supabase.storage.from(BUCKET).remove([editing.file_path]);
      } else {
        const { error } = await supabase.from("certificates").insert(payload);
        if (error) throw error;
      }
      await refresh(); resetForm(); setNotice(editing ? "Certificate updated!" : "Certificate added to the vault!");
    } catch (err: any) {
      setFormError(err?.message ?? "Something went wrong while saving.");
    } finally { setSaving(false); }
  }

  async function deleteCert(c: Certificate) {
    if (!supabase || !window.confirm(`Delete "${c.title}" permanently?`)) return;
    const { error } = await supabase.from("certificates").delete().eq("id", c.id);
    if (error) { setNotice(error.message); return; }
    await supabase.storage.from(BUCKET).remove([c.file_path]);
    await refresh(); setNotice("Certificate deleted.");
  }

  async function addCategory(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    const name = newCategory.trim();
    if (!name) return;
    setCatError("");
    const { error } = await supabase.from("categories").insert({ name, slug: slugify(name), sort_order: categories.length });
    if (error) { setCatError(error.message.includes("duplicate") ? "That category already exists." : error.message); return; }
    setNewCategory(""); await refresh(); setNotice("New category created!");
  }

  async function renameCategory(c: Category) {
    const name = window.prompt("Rename category", c.name);
    if (!name?.trim() || name.trim() === c.name) return;
    const { error } = await supabase!.from("categories").update({ name: name.trim(), slug: slugify(name) }).eq("id", c.id);
    if (error) { setNotice(error.message); return; }
    await refresh(); setNotice("Category renamed.");
  }

  async function deleteCategory(c: Category) {
    if (!supabase || certificates.some(cert => cert.category_id === c.id)) {
      setNotice("Move or delete this category's certificates before deleting the category."); return;
    }
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    const { error } = await supabase.from("categories").delete().eq("id", c.id);
    if (error) { setNotice(error.message); return; }
    await refresh(); setNotice("Category deleted.");
  }

  async function moveCategory(c: Category, direction: -1 | 1) {
    const index = categories.findIndex(x => x.id === c.id);
    const other = categories[index + direction];
    if (!other) return;
    await Promise.all([
      supabase!.from("categories").update({ sort_order: other.sort_order }).eq("id", c.id),
      supabase!.from("categories").update({ sort_order: c.sort_order }).eq("id", other.id)
    ]);
    await refresh();
  }

  return <section className="admin-studio">
    <div className="admin-heading"><div><div className="eyebrow"><ShieldCheck size={15}/> PRIVATE BACKSTAGE</div><h1>Vault <span>control room</span></h1><p>Keep your collection looking its best.</p></div><button className="comic-button light small" onClick={logout}><LogOut size={15}/> Sign out</button></div>
    <div className="admin-tabs"><button className={tab === "certs" ? "active" : ""} onClick={() => { setTab("certs"); resetForm(); }}>Certificates <b>{certificates.length}</b></button><button className={tab === "categories" ? "active" : ""} onClick={() => { setTab("categories"); resetForm(); }}>Categories <b>{categories.length}</b></button></div>
    {tab === "certs" ? <>
      <div className="admin-toolbar"><div><h2>Your certificates</h2><p>All published certificates are visible to everyone.</p></div><button className="comic-button primary" onClick={() => { resetForm(); setCategoryId(categories[0]?.id ?? ""); setShowForm(true); }}><Plus size={17}/> Add certificate</button></div>
      {showForm && <form className="admin-form comic-panel" onSubmit={saveCert}>
        <div className="form-title-row"><h3>{editing ? "Edit certificate" : "Add a new certificate"}</h3><button type="button" className="icon-button" onClick={resetForm}><X/></button></div>
        <div className="form-grid">
          <label>Certificate title *<input value={title} onChange={e => setTitle(e.target.value)} required maxLength={120} placeholder="e.g. AWS Cloud Practitioner Essentials"/></label>
          <label>Category *<select value={categoryId} onChange={e => setCategoryId(e.target.value)} required><option value="">Choose category</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Issuing organization *<input value={issuer} onChange={e => setIssuer(e.target.value)} required maxLength={100} placeholder="e.g. Amazon Web Services"/></label>
          <label>Issue date<input type="date" value={issueDate} onChange={e => setIssueDate(e.target.value)}/></label>
          <label className="full-field">Short description * <span className="field-hint">10–12 words ({wordCount(description)} currently)</span><textarea value={description} onChange={e => setDescription(e.target.value)} required minLength={20} maxLength={120} rows={2} placeholder="Describe what this certificate represents in 10–12 words."/></label>
          <label className="full-field file-field">Certificate PDF * {editing && <span className="field-hint">Leave empty to keep the current PDF.</span>}<input type="file" accept="application/pdf,.pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} required={!editing}/><span className="field-hint">PDF only · maximum 20 MB</span></label>
        </div>
        {formError && <div className="form-error">{formError}</div>}
        <div className="form-actions"><button type="button" className="comic-button light" onClick={resetForm}>Cancel</button><button className="comic-button primary" disabled={saving}>{saving ? "Saving..." : <><Check size={16}/> {editing ? "Save changes" : "Publish certificate"}</>}</button></div>
      </form>}
      <div className="admin-list">{certificates.map(c => <div className="admin-list-item" key={c.id}><div className="admin-file-icon"><BookOpen/></div><div className="admin-file-copy"><strong>{c.title}</strong><span>{c.category?.name ?? "Uncategorized"} · {c.issuer}</span></div><button className="icon-button" title="Edit" onClick={() => editCert(c)}><Pencil size={17}/></button><button className="icon-button danger" title="Delete" onClick={() => deleteCert(c)}><Trash2 size={17}/></button></div>)}{certificates.length === 0 && <div className="empty-state">No certificates yet. Add your first one!</div>}</div>
    </> : <>
      <div className="admin-toolbar"><div><h2>Your collections</h2><p>Add a category whenever a new learning area comes along.</p></div></div>
      <form className="new-category-form" onSubmit={addCategory}><input value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="New category name..." maxLength={50}/><button className="comic-button primary" disabled={!newCategory.trim()}><FolderPlus size={16}/> Create category</button></form>
      {catError && <div className="form-error">{catError}</div>}
      <div className="admin-list">{categories.map((c, i) => <div className="admin-list-item" key={c.id}><div className="admin-file-icon category-mini"><BookOpen/></div><div className="admin-file-copy"><strong>{c.name}</strong><span>{certificates.filter(x => x.category_id === c.id).length} certificates</span></div><button className="icon-button" title="Move up" disabled={i === 0} onClick={() => moveCategory(c, -1)}><ArrowUp size={17}/></button><button className="icon-button" title="Move down" disabled={i === categories.length - 1} onClick={() => moveCategory(c, 1)}><ArrowDown size={17}/></button><button className="icon-button" title="Rename" onClick={() => renameCategory(c)}><Pencil size={17}/></button><button className="icon-button danger" title="Delete" onClick={() => deleteCategory(c)}><Trash2 size={17}/></button></div>)}</div>
    </>}
  </section>;
}

export default App;
