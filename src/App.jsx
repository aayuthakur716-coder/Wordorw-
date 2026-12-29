import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { removeBackground } from '@imgly/background-removal';
import {
  ArrowRight, Bell, CalendarDays, Check, ChevronDown, ChevronRight, CircleHelp,
  CloudSun, Heart, ImagePlus, LogOut, Menu, MessageCircle, Plus, Search, Shirt,
  SlidersHorizontal, Sparkles, Trash2, Upload, WandSparkles, X, UserRound,
  Footprints, Layers3, Bookmark, Sun, Moon, LoaderCircle
} from 'lucide-react';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://egcwdsswisgjoyvgudao.supabase.co';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage
  }
}) : null;
const BUCKET = 'closet-images';
const categories = ['All','Tops','Bottoms','Shoes','Outerwear','Full body','Accessories'];
const itemTypes = ['T-shirt','Shirt','Polo shirt','Jeans','Trousers','Shorts','Shoes','Sneakers','Boots','Sandals','Jacket','Leather jacket','Hoodie','Sweatshirt','Sweater','Coat','Blazer','Dress','Kurta','Accessories','Other'];
const wearTypes = ['Casual','Formal','Home','Sports','Party','Traditional','Outdoor','Work'];
const situations = ['Everyday','College','Party','Wedding','Office','Travel','Dinner','Outdoor'];
const styles = ['Personal style','Minimal','Streetwear','Smart casual','Old money','Sporty'];
const iconFor = (category) => category === 'Shoes' ? Footprints : category === 'Outerwear' ? Layers3 : Shirt;
const pick = (items, category) => items.filter(x => x.category === category);
const fallbackImage = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 220"%3E%3Crect width="240" height="220" rx="18" fill="%23efeee9"/%3E%3Cpath d="M85 48l-27 17-24 42 28 17 15-22v74h86v-74l15 22 28-17-24-42-27-17-13 17h-44z" fill="%23b9b8b0"/%3E%3C/svg%3E';

function App() {
  const [session,setSession] = useState(null);
  const [authMode,setAuthMode] = useState('login');
  const [rememberEmail,setRememberEmail] = useState(true);
  const [email,setEmail] = useState(()=>localStorage.getItem('wordorw-login-email') || '');
  const [password,setPassword] = useState('');
  const [authBusy,setAuthBusy] = useState(false);
  const [authError,setAuthError] = useState('');
  const [tab,setTab] = useState('Home');
  const [items,setItems] = useState([]);
  const [outfits,setOutfits] = useState([]);
  const [activeCategory,setActiveCategory] = useState('All');
  const [query,setQuery] = useState('');
  const [modal,setModal] = useState('');
  const [selectedFile,setSelectedFile] = useState(null);
  const [preview,setPreview] = useState('');
  const [processed,setProcessed] = useState(null);
  const [removing,setRemoving] = useState(false);
  const [uploading,setUploading] = useState(false);
  const [form,setForm] = useState({name:'',category:'Tops',itemType:'T-shirt',size:'',color:'',wearType:'Casual',audience:'Both',notes:''});
  const [stylePrompt,setStylePrompt] = useState('Teach me current clothing trends, colour combinations and styling ideas that suit my existing wardrobe. Explain why each combination works and suggest outfits using only my saved clothes.');
  const [promptSaved,setPromptSaved] = useState(false);
  const [settingsBusy,setSettingsBusy] = useState(false);
  const [formError,setFormError] = useState('');
  const [situation,setSituation] = useState('Everyday');
  const [style,setStyle] = useState('Personal style');
  const [suggestion,setSuggestion] = useState([]);
  const [saved,setSaved] = useState(false);
  const [chatInput,setChatInput] = useState('');
  const [chatBusy,setChatBusy] = useState(false);
  const [chat,setChat] = useState([{role:'assistant',text:'Hi! I’m your AI stylist. Ask me what to wear, how to combine colours, or how to style pieces in your closet.'}]);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s) => setSession(s));
    return () => subscription.unsubscribe();
  },[]);
  useEffect(() => {
    if (session) loadData();
    else { setItems([]); setOutfits([]); }
  },[session]);
  async function loadData() {
    const [{data:wardrobe,error:wErr},{data:looks,error:oErr}] = await Promise.all([
      supabase.from('wardrobe_items').select('*').order('created_at',{ascending:false}),
      supabase.from('saved_outfits').select('*').order('created_at',{ascending:false})
    ]);
    if (!wErr) setItems(wardrobe || []);
    if (!oErr) setOutfits(looks || []);
    const {data:styleSettings} = await supabase.from('user_style_settings').select('learning_prompt').eq('user_id',session.user.id).maybeSingle();
    if (styleSettings?.learning_prompt) setStylePrompt(styleSettings.learning_prompt);
  }
  async function signIn(e) {
    e.preventDefault(); setAuthError(''); setAuthBusy(true);
    if (rememberEmail) localStorage.setItem('wordorw-login-email',email.trim());
    else localStorage.removeItem('wordorw-login-email');
    const mode = authMode;
    const result = mode === 'signup'
      ? await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin}})
      : await supabase.auth.signInWithPassword({email:email.trim(),password});
    setAuthBusy(false);
    if (result.error) {
      const message = result.error.message || 'Something went wrong. Please try again.';
      if (mode === 'signup' && /rate limit|too many requests/i.test(message)) {
        setAuthMode('login');
        setPassword('');
        setAuthError('Supabase has temporarily limited confirmation emails. Your account may already have been created. Please check your inbox and spam folder for a confirmation link, then sign in. Do not create another account. If no email arrives, wait before requesting another confirmation email.');
      } else {
        setAuthError(message);
      }
    } else if (mode === 'signup' && !result.data.session) {
      setAuthMode('login');
      setPassword('');
      setAuthError('Account created. Please confirm the email link, then sign in. Your email is saved here.');
    } else if (mode === 'signup' && result.data.session) {
      setAuthMode('login');
      setPassword('');
    }
  }
  async function signOut() { await supabase.auth.signOut(); }
  function resetAdd() {
    setSelectedFile(null); setPreview(''); setProcessed(null); setForm({name:'',category:'Tops',itemType:'T-shirt',size:'',color:'',wearType:'Casual',audience:'Both',notes:''}); setFormError(''); setModal('add');
  }
  function onFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setFormError('Please choose an image file.'); return; }
    setSelectedFile(file); setProcessed(null); setFormError('');
    setPreview(URL.createObjectURL(file));
  }
  async function cutout() {
    if (!selectedFile) return;
    setRemoving(true); setFormError('');
    try {
      const blob = await removeBackground(selectedFile,{output:{format:'image/png',quality:0.92}});
      setProcessed(blob);
      setPreview(URL.createObjectURL(blob));
    } catch (err) {
      setFormError('Background removal could not finish. Try a clearer photo or upload the original image.');
    } finally { setRemoving(false); }
  }
  async function saveClothing(e) {
    e.preventDefault();
    if (!selectedFile || !form.name.trim()) { setFormError('Add a photo and item name first.'); return; }
    setUploading(true); setFormError('');
    try {
      const file = processed || selectedFile;
      const ext = processed ? 'png' : (selectedFile.type.split('/')[1] || 'jpg').replace('jpeg','jpg');
      const path = session.user.id + '/' + crypto.randomUUID() + '.' + ext;
      const {error:upErr} = await supabase.storage.from(BUCKET).upload(path,file,{contentType:processed?'image/png':selectedFile.type,upsert:false});
      if (upErr) throw upErr;
      const {data,error:dbErr} = await supabase.from('wardrobe_items').insert({
        user_id:session.user.id,name:form.name.trim(),category:form.category,item_type:form.itemType,size:form.size.trim() || null,wear_type:form.wearType,audience:form.audience,color:form.color.trim() || null,
        notes:form.notes.trim() || null,image_path:path
      }).select().single();
      if (dbErr) { await supabase.storage.from(BUCKET).remove([path]); throw dbErr; }
      setItems(prev => [data,...prev]); setModal(''); setTab('Closet');
    } catch(err) { setFormError(err.message || 'Could not save this item.'); }
    finally { setUploading(false); }
  }
  async function signedImage(path) {
    const {data,error} = await supabase.storage.from(BUCKET).createSignedUrl(path,3600);
    return error ? '' : data.signedUrl;
  }
  const [imageUrls,setImageUrls] = useState({});
  useEffect(() => {
    if (!session || !items.length) return;
    let alive = true;
    Promise.all(items.map(async item => [item.id,await signedImage(item.image_path)]))
      .then(entries => { if(alive) setImageUrls(Object.fromEntries(entries)); });
    return () => { alive = false; };
  },[items,session]);
  async function deleteItem(item) {
    if (!confirm('Remove this clothing item from your closet?')) return;
    await supabase.storage.from(BUCKET).remove([item.image_path]);
    const {error} = await supabase.from('wardrobe_items').delete().eq('id',item.id);
    if (!error) setItems(prev => prev.filter(x => x.id !== item.id));
  }
  const visibleItems = useMemo(() => items.filter(item =>
    (activeCategory === 'All' || item.category === activeCategory) &&
    (item.name + ' ' + (item.color || '')).toLowerCase().includes(query.toLowerCase())
  ),[items,activeCategory,query]);
  function createSuggestion() {
    const groups = ['Tops','Bottoms','Shoes','Outerwear','Full body'];
    const chosen = [];
    const onePiece = pick(items,'Full body');
    if (onePiece.length && (situation === 'Party' || situation === 'Wedding')) chosen.push(onePiece[0]);
    else {
      ['Tops','Bottoms','Shoes'].forEach(c => { const list = pick(items,c); if(list.length) chosen.push(list[(Math.floor(Math.random()*list.length))]); });
    }
    const outer = pick(items,'Outerwear');
    if (outer.length && (situation === 'Travel' || situation === 'Outdoor' || situation === 'Dinner')) chosen.push(outer[Math.floor(Math.random()*outer.length)]);
    const accessories = pick(items,'Accessories');
    if(accessories.length) chosen.push(accessories[0]);
    setSuggestion(chosen); setSaved(false);
  }
  async function saveOutfit() {
    if (!suggestion.length) return;
    const {data,error} = await supabase.from('saved_outfits').insert({
      user_id:session.user.id,title:style + ' ' + situation + ' look',situation,style,item_ids:suggestion.map(x=>x.id)
    }).select().single();
    if (!error) { setOutfits(prev=>[data,...prev]); setSaved(true); }
  }
  async function sendChat(e) {
    e.preventDefault();
    const prompt = chatInput.trim();
    if (!prompt || chatBusy) return;
    const history = [...chat.slice(1).map(m => ({role:m.role,content:m.text})), {role:'user',content:prompt}];
    setChat(prev=>[...prev,{role:'user',text:prompt}]);
    setChatInput('');
    setChatBusy(true);
    try {
      const {data,error} = await supabase.functions.invoke('wordorw-stylist', {
        body: {
          messages: history,
          learningPrompt: stylePrompt,
          wardrobe: items.map(item => ({
            name:item.name, category:item.category, type:item.item_type,
            colour:item.color, occasion:item.wear_type, audience:item.audience
          }))
        }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setChat(prev=>[...prev,{role:'assistant',text:data?.reply || 'I could not create a reply. Please try again.'}]);
    } catch (err) {
      setChat(prev=>[...prev,{role:'assistant',text:err.message || 'The AI stylist is temporarily unavailable. Please try again.'}]);
    } finally {
      setChatBusy(false);
    }
  }

  if (!supabase) return <div className="setup-screen"><div className="brand-mark">W<span>.</span></div><h1>Connect your wardrobe</h1><p>Add your Supabase publishable key to Vercel environment variables to activate sign-in and cloud storage.</p><code>VITE_SUPABASE_ANON_KEY</code></div>;
  if (!session) return <main className="auth-screen"><div className="auth-card"><div className="brand-mark">W<span>.</span></div><p className="eyebrow">YOUR PERSONAL STYLE SPACE</p><h1>Your wardrobe,<br/><em>reimagined.</em></h1><p className="muted">Save what you own. Find new ways to wear it.</p><form onSubmit={signIn} className="auth-form"><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="6" required autoComplete={authMode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></label><label className="remember-row"><input type="checkbox" checked={rememberEmail} onChange={e=>setRememberEmail(e.target.checked)}/> Remember my email on this device</label>{authError && <p className="error">{authError}</p>}<button className="primary full" disabled={authBusy}>{authBusy?'Please wait…':authMode==='signup'?'Create account':'Sign in'} <ArrowRight size={17}/></button></form><p className="switch-auth">{authMode==='signup'?'Already have an account?':'New to Wordorw?'} <button onClick={()=>{setAuthMode(authMode==='signup'?'login':'signup');setAuthError('')}}>{authMode==='signup'?'Sign in':'Create account'}</button></p><p className="tiny muted">Your closet is private to your account.</p></div></main>;

  return <div className="app-shell">
    <header className="topbar"><button className="wordmark" onClick={()=>setTab('Home')}>W<span>.</span></button><div className="top-actions"><span className="welcome">YOUR STYLE, YOUR RULES</span><button className="icon-btn" title="Profile" onClick={()=>setTab('Profile')}><UserRound size={20}/></button><button className="icon-btn" title="Sign out" onClick={signOut}><LogOut size={19}/></button></div></header>
    <main className="main-content">
      {tab==='Home' && <section className="home-view">
        <div className="hero"><div className="hero-copy"><p className="eyebrow light">THE DIGITAL CLOSET</p><h1>Get dressed.<br/><em>Feel like you.</em></h1><p>Your clothes. Fresh combinations. Less “what should I wear?”</p><button className="hero-cta" onClick={()=>setTab('Planner')}>Find my outfit <ArrowRight size={17}/></button></div><div className="hero-art"><div className="hanger"><Shirt size={100} strokeWidth={1}/><Sparkles className="spark" size={24}/></div><span>CURATED BY YOU</span></div></div>
        <div className="progress-card"><div><span className="eyebrow">YOUR CLOSET</span><h2>{items.length} <small>pieces saved</small></h2><p>{items.length>=3?'Your stylist has enough to start mixing looks.':'Add a few pieces to unlock outfit combinations.'}</p></div><div className="progress-ring"><strong>{Math.min(items.length,12)}</strong><span>/ 12</span></div></div>
        <div className="section-heading"><div><p className="eyebrow">START HERE</p><h2>Make it yours</h2></div><button className="text-link" onClick={()=>setTab('Closet')}>My closet <ArrowRight size={16}/></button></div>
        <div className="action-grid"><button className="action-card" onClick={resetAdd}><span className="action-icon"><ImagePlus/></span><strong>Add clothes</strong><small>Upload & clean your photos</small><ArrowRight className="action-arrow" size={17}/></button><button className="action-card" onClick={()=>setTab('Planner')}><span className="action-icon"><WandSparkles/></span><strong>Create an outfit</strong><small>Dress for any occasion</small><ArrowRight className="action-arrow" size={17}/></button></div>
        <div className="section-heading"><div><p className="eyebrow">YOUR STYLE JOURNAL</p><h2>Recent outfits</h2></div><button className="text-link" onClick={()=>setTab('Planner')}>View all <ArrowRight size={16}/></button></div>
        {outfits.length ? <div className="saved-row">{outfits.slice(0,3).map(o=><button className="saved-card" key={o.id} onClick={()=>setTab('Planner')}><span className="saved-icon"><Sparkles/></span><strong>{o.title}</strong><small>{o.situation} · {o.style}</small></button>)}</div> : <div className="empty-inline"><Bookmark size={20}/><span>Your saved looks will show up here.</span></div>}
      </section>}
      {tab==='Closet' && <section className="closet-view">
        <div className="page-heading"><div><p className="eyebrow">THE GOOD STUFF</p><h1>Your closet</h1><p className="muted">{items.length} pieces, endless combinations.</p></div><button className="primary" onClick={resetAdd}><Plus size={18}/> Add piece</button></div>
        <div className="searchbar"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search your clothes…"/><SlidersHorizontal size={18}/></div>
        <div className="category-tabs">{categories.map(c=><button key={c} className={activeCategory===c?'active':''} onClick={()=>setActiveCategory(c)}>{c}</button>)}</div>
        {visibleItems.length ? <div className="clothes-grid">{visibleItems.map(item=><article className="clothing-card" key={item.id}><div className="clothing-photo"><img src={imageUrls[item.id] || fallbackImage} alt={item.name}/><button className="delete-btn" onClick={()=>deleteItem(item)} title="Delete item"><Trash2 size={15}/></button></div><div className="clothing-meta"><strong>{item.name}</strong><span>{item.item_type || item.category} · {item.color || 'Colour not set'}</span><span>{item.size ? 'Size '+item.size+' · ' : ''}{item.wear_type || 'Casual'} · {item.audience || 'Both'}</span></div></article>)}</div> : <div className="empty-state"><div className="empty-icon"><Shirt size={32}/></div><h3>{items.length?'No pieces in this category':'Your closet is waiting'}</h3><p>{items.length?'Try another filter or search term.':'Add a photo of a shirt, jacket, shoes or anything you own.'}</p><button className="primary" onClick={resetAdd}><Plus size={17}/> Add your first piece</button></div>}
      </section>}
      {tab==='Planner' && <section className="planner-view"><div className="page-heading"><div><p className="eyebrow">THE PERSONAL STYLIST</p><h1>Build a look</h1><p className="muted">Only pieces already in your closet.</p><button className="text-link" onClick={()=>setTab('Stylist')}><MessageCircle size={16}/> Chat with AI stylist</button></div><span className="round-spark"><Sparkles/></span></div><div className="planner-panel"><label className="field-label">WHAT'S THE PLAN?</label><div className="choice-grid">{situations.map(s=><button key={s} className={situation===s?'selected':''} onClick={()=>{setSituation(s);setSuggestion([]);}}>{s}</button>)}</div><label className="field-label space-top">PICK YOUR VIBE</label><div className="style-pills">{styles.map(s=><button key={s} className={style===s?'selected':''} onClick={()=>{setStyle(s);setSuggestion([]);}}>{s}</button>)}</div><button className="primary wide" onClick={createSuggestion} disabled={!items.length}><Sparkles size={18}/> Create my look</button>{!items.length&&<p className="hint">Add at least a few clothing pieces to get started.</p>}</div>
        {suggestion.length>0 && <div className="look-result"><div className="look-title"><div><p className="eyebrow">YOUR OUTFIT EDIT</p><h2>{style} for {situation.toLowerCase()}</h2></div><button className="icon-btn" onClick={createSuggestion}><WandSparkles size={19}/></button></div><div className="look-grid">{suggestion.map(item=><div className="look-item" key={item.id}><img src={imageUrls[item.id]||fallbackImage} alt={item.name}/><div><strong>{item.name}</strong><small>{item.category}</small></div></div>)}</div><p className="look-note">A mix built from {suggestion.length} piece{suggestion.length===1?'':'s'} in your wardrobe. Try swapping pieces to make it your own.</p><button className="primary wide" onClick={saveOutfit} disabled={saved}>{saved?<><Check size={18}/> Saved to outfits</>:<><Bookmark size={18}/> Save this outfit</>}</button></div>}
        <div className="note-strip"><CloudSun size={20}/><span>Weather-aware styling and live trend inspiration are next on the roadmap.</span></div>
      </section>}
      {tab==='Stylist' && <section className="chat-view"><div className="page-heading"><div><p className="eyebrow">YOUR STYLE COMPANION</p><h1>Ask your stylist</h1><p className="muted">Tell me the occasion and the vibe.</p></div><span className="round-spark"><MessageCircle/></span></div><div className="chat-window">{chat.map((m,i)=><div className={'chat-bubble '+m.role} key={i}>{m.text}</div>)}</div><form className="chat-form" onSubmit={sendChat}><input value={chatInput} onChange={e=>setChatInput(e.target.value)} disabled={chatBusy} placeholder="Ask your AI stylist…"/><button className="primary" aria-label="Send" disabled={chatBusy||!chatInput.trim()}>{chatBusy?<LoaderCircle className="spin" size={18}/>:<ArrowRight size={18}/>}</button></form><p className="hint">AI suggestions use your saved clothing details. Avoid sharing private or sensitive information in chat.</p></section>}
      {tab==='Settings' && <section className="settings-view"><div className="page-heading"><div><p className="eyebrow">LEARN & EXPLORE</p><h1>Style settings</h1><p className="muted">Teach your stylist what you want to learn.</p></div><span className="round-spark"><Sparkles/></span></div><div className="planner-panel"><label className="field-label">YOUR STYLE-LEARNING PROMPT</label><p className="settings-help">Write what you want the stylist to teach you: new trends, colour pairings, clothing types, styling ideas and outfit inspiration.</p><textarea className="style-prompt" value={stylePrompt} onChange={e=>{setStylePrompt(e.target.value);setPromptSaved(false);}} placeholder="Example: Teach me current streetwear trends and colour combinations…"/><div className="prompt-examples"><span className="field-label">TRY A STARTER PROMPT</span><button type="button" onClick={()=>{setStylePrompt('Teach me current streetwear trends, trending colours and easy outfit combinations using my own wardrobe. Explain each look in simple steps.');setPromptSaved(false);}}>Streetwear trends</button><button type="button" onClick={()=>{setStylePrompt('Teach me colour theory for outfits. Show which colours work together and build combinations using clothes saved in my closet.');setPromptSaved(false);}}>Colour combinations</button><button type="button" onClick={()=>{setStylePrompt('Teach me how to style my jackets, shirts, hoodies and shoes for casual, formal, college and party situations using only my closet.');setPromptSaved(false);}}>How to style my clothes</button></div><button className="primary wide" disabled={settingsBusy||!stylePrompt.trim()} onClick={async()=>{setSettingsBusy(true);const {error}=await supabase.from('user_style_settings').upsert({user_id:session.user.id,learning_prompt:stylePrompt.trim(),updated_at:new Date().toISOString()});setSettingsBusy(false);if(!error)setPromptSaved(true);}}>{settingsBusy?'Saving…':promptSaved?<><Check size={17}/> Prompt saved</>:<><Bookmark size={17}/> Save learning prompt</>}</button><p className="hint">Your prompt is saved to your account. Live AI trend lessons and answers need an AI provider connection; this settings feature currently stores your instructions for that stylist.</p></div><button className="secondary wide" onClick={()=>setTab('Profile')}>Back to profile</button></section>}
      {tab==='Profile' && <section className="profile-view"><p className="eyebrow">YOUR ACCOUNT</p><h1>Profile</h1><div className="profile-card"><div className="avatar">{(session.user.email||'W')[0].toUpperCase()}</div><div><strong>{session.user.email}</strong><span>Wordorw member</span></div></div><div className="settings-row"><span>Wardrobe pieces</span><strong>{items.length}</strong></div><div className="settings-row"><span>Saved outfits</span><strong>{outfits.length}</strong></div><button className="secondary wide" onClick={()=>setTab('Settings')}><Sparkles size={17}/> Style learning settings</button><button className="secondary wide" onClick={signOut}><LogOut size={17}/> Sign out</button></section>}
    </main>
    <nav className="bottom-nav"><button className={tab==='Home'?'active':''} onClick={()=>setTab('Home')}><span>⌂</span>Home</button><button className={tab==='Closet'?'active':''} onClick={()=>setTab('Closet')}><Shirt size={21}/>Closet</button><button className="nav-add" onClick={resetAdd}><Plus size={27}/></button><button className={tab==='Planner'?'active':''} onClick={()=>setTab('Planner')}><WandSparkles size={20}/>Style</button><button className={tab==='Profile'?'active':''} onClick={()=>setTab('Profile')}><UserRound size={20}/>Profile</button></nav>
    {modal==='add' && <div className="modal-backdrop" onClick={()=>setModal('')}><div className="add-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">GROW YOUR CLOSET</p><h2>Add a clothing piece</h2></div><button className="icon-btn" onClick={()=>setModal('')}><X/></button></div><form onSubmit={saveClothing}><input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>onFile(e.target.files?.[0])}/>{preview?<div className="upload-preview"><img src={preview} alt="Clothing preview"/><button type="button" className="change-photo" onClick={()=>fileRef.current?.click()}>Change photo</button></div>:<button type="button" className="upload-zone" onClick={()=>fileRef.current?.click()}><Upload size={28}/><strong>Choose a clothing photo</strong><span>JPG, PNG or WEBP · up to 10 MB</span></button>}{selectedFile && <div className="remove-tools"><span>{processed?'Transparent background ready':'Want a clean cutout?'}</span><button type="button" className="secondary small" onClick={cutout} disabled={removing}>{removing?<><LoaderCircle className="spin" size={15}/> Removing…</>:<><WandSparkles size={15}/> Remove background</>}</button></div>}<div className="form-grid"><label>Item name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Black relaxed tee"/></label><label>Wardrobe category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.filter(c=>c!=='All').map(c=><option key={c}>{c}</option>)}</select></label><label>Clothing type<select value={form.itemType} onChange={e=>setForm({...form,itemType:e.target.value})}>{itemTypes.map(t=><option key={t}>{t}</option>)}</select></label><label>Colour<input value={form.color} onChange={e=>setForm({...form,color:e.target.value})} placeholder="e.g. Black"/></label><label>Size<input value={form.size} onChange={e=>setForm({...form,size:e.target.value})} placeholder="e.g. M, 32, UK 8"/></label><label>Wear type<select value={form.wearType} onChange={e=>setForm({...form,wearType:e.target.value})}>{wearTypes.map(t=><option key={t}>{t}</option>)}</select></label><label>Who can wear it?<select value={form.audience} onChange={e=>setForm({...form,audience:e.target.value})}><option value="Girls">Girls</option><option value="Boys">Boys</option><option value="Both">Both</option></select></label><label>Notes (optional)<input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Fit, fabric, details…"/></label></div>{formError&&<p className="error">{formError}</p>}<button className="primary wide" disabled={uploading||!selectedFile}>{uploading?<><LoaderCircle className="spin" size={17}/> Saving…</>:<><Plus size={18}/> Save to my closet</>}</button><p className="tiny muted">Photos are stored privately in your Supabase account.</p></form></div></div>}
  </div>;
}
export default App;
