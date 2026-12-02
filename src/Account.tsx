import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { message, supabase, validatedSession, clearInvalidSession, isInvalidSession, expiredSessionMessage } from './api';
import type { Wallet } from './types';
export function Account({user,balance,onRefresh,passwordRequested=false,onDemo}:{user:User|null;balance:Wallet|null;onRefresh:()=>Promise<void>;passwordRequested?:boolean;onDemo:()=>void}){
  const [mode,setMode]=useState<'login'|'signup'|'reset'|'password'>('login');
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const permanent=!!user&&!user.is_anonymous;
  useEffect(()=>{setMode(permanent&&passwordRequested?'password':'login');},[permanent,passwordRequested]);
  useEffect(()=>{const {data:{subscription}}=supabase.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY')setMode('password');});return ()=>subscription.unsubscribe();},[]);
  useEffect(()=>{
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.has('error')) {
      setError('Login belum berhasil atau dibatalkan. Silakan coba lagi.');
      history.replaceState(history.state, '', location.pathname + location.search);
    }
  },[]);
  async function googleLogin(){
    if(busy)return;
    setBusy(true);setError('');setNotice('');
    try{
      const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`,{headers:{apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}});
      if(!response.ok)throw new Error('Layanan login belum bisa dihubungi. Coba lagi.');
      const settings=await response.json();
      if(!settings.external?.google)throw new Error('Login Google belum tersedia. Silakan masuk menggunakan email.');
      const credentials={provider:'google' as const,options:{redirectTo:`${window.location.origin}/akun`,queryParams:{prompt:'select_account'},skipBrowserRedirect:true}};
      const current = await validatedSession();
      const {data,error}=mode==='signup'&&current?.user.is_anonymous
        ? await supabase.auth.linkIdentity(credentials)
        : await supabase.auth.signInWithOAuth(credentials);
      if(error)throw error;
      if(!data.url)throw new Error('Login Google belum bisa dimulai. Coba lagi.');
      window.location.assign(data.url);
    }catch(e){setError(message(e));setBusy(false);}
  }
  async function submit(e:React.FormEvent){
    e.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');
    const redirect=`${window.location.origin}/akun`;
    try{
      if(mode==='login'){
        const {error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;await onRefresh();
      } else if(mode==='signup'){
        const current = await validatedSession();
        if (!current?.user.is_anonymous && password.length < 8) {
          await onRefresh();
          setNotice('Lengkapi kata sandi minimal 8 karakter untuk melanjutkan pendaftaran.');
          return;
        }
        if(current?.user.is_anonymous){const {error}=await supabase.auth.updateUser({email},{emailRedirectTo:redirect});if(error)throw error;}
        else {const {error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:redirect}});if(error)throw error;}
        setNotice('Periksa email untuk memverifikasi akun. Setelah kembali, kamu bisa mengatur kata sandi. Bonus diberikan satu kali setelah verifikasi.');
      } else if(mode==='reset'){
        const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:redirect});if(error)throw error;
        setNotice('Jika alamat ini terdaftar, tautan untuk mengatur ulang kata sandi akan dikirim. Periksa inbox dan spam.');
      } else {
        const {error}=await supabase.auth.updateUser({password});if(error)throw error;setPassword('');setNotice('Kata sandi berhasil disimpan.');await onRefresh();setMode('login');
      }
    }catch(e){if(isInvalidSession(e)){await clearInvalidSession();await onRefresh();setError(expiredSessionMessage);}else setError(message(e));}finally{setBusy(false);}
  }
  async function logout(){setBusy(true);setError('');const {error}=await supabase.auth.signOut();if(error)setError(message(error));else await onRefresh();setBusy(false);}
  return <div className="account-layout"><section className="account-intro"><span className="eyebrow">Kesempatan untuk mengenal skincaremu</span><h1>{permanent?'Akun SkinSync kamu':'Coba dulu. Kenali lebih jauh.'}</h1><p>Satu trial tanpa akun. Verifikasi akun untuk mendapatkan dua kredit tambahan, cukup sekali.</p><div className="credit-explanation"><strong>1 + 2 kesempatan</strong><p>Satu hasil yang berhasil ditampilkan menggunakan satu kesempatan. Scan atau analisis yang gagal tidak memotong kredit.</p></div><p className="caption">Trial mengikuti identitas sesi, bukan per orang. Menghapus data browser dapat menghilangkan akses sesi anonim. Sisa trial tetap tersedia jika akun dibuat dari sesi yang sama.</p></section>
  <section className="panel account-form">{permanent&&mode!=='password'?<><span className="eyebrow">Sudah masuk</span><h2>{user.email}</h2><div className="balance-number">{balance?balance.available:'â€¦'} <span>kesempatan tersedia</span></div>{balance?.pending_id&&<p className="caption">Satu kesempatan sedang menunggu penyelesaian hasil sebelumnya.</p>}<a className="primary full button-link" href="#katalog">Buka katalog</a><button className="secondary full" disabled={busy} onClick={()=>setMode('password')}>Atur kata sandi</button><button className="text-button" disabled={busy} onClick={()=>void logout()}>Keluar akun</button></>:<>
    <h2>{mode==='login'?'Masuk ke akunmu':mode==='signup'?'Buat akun SkinSync':mode==='reset'?'Pulihkan akun':'Atur kata sandi'}</h2>
    {mode!=='reset'&&mode!=='password'&&<div className="form-tabs"><button className={mode==='login'?'active':''} disabled={busy} onClick={()=>{setMode('login');setError('');}}>Masuk</button><button className={mode==='signup'?'active':''} disabled={busy} onClick={()=>{setMode('signup');setError('');}}>Daftar</button></div>}
    {(mode==='login'||mode==='signup')&&<><button type="button" className="secondary full google-login" disabled={busy} onClick={()=>void googleLogin()}><svg className="google-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-1.99 3.02v2.51h3.23c1.89-1.74 2.98-4.3 2.98-7.36Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.23-2.51c-.9.6-2.04.96-3.39.96-2.6 0-4.81-1.76-5.6-4.12H3.07v2.59A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 13.92a6 6 0 0 1 0-3.84V7.49H3.07a10 10 0 0 0 0 9.02l3.33-2.59Z"/><path fill="#EA4335" d="M12 5.96c1.47 0 2.79.51 3.82 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.49l3.33 2.59C7.19 7.72 9.4 5.96 12 5.96Z"/></svg><span>Lanjutkan dengan Google</span></button></>}
    {(mode==='login'||mode==='signup')&&<button type="button" className="secondary full" disabled={busy} onClick={onDemo}>Akun Demo</button>}
    {(mode==='login'||mode==='signup')&&<p className="auth-divider">atau gunakan email</p>}
    <form onSubmit={e=>void submit(e)}>{mode!=='password'&&<><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" value={email} required maxLength={254} onChange={e=>setEmail(e.target.value)}/></>}
    {(mode==='login'||mode==='password'||(mode==='signup'&&!user?.is_anonymous))&&<><label htmlFor="password">Kata sandi {mode==='password'&&'baru'}</label><input id="password" type="password" autoComplete={mode==='login'?'current-password':'new-password'} value={password} minLength={8} maxLength={128} required onChange={e=>setPassword(e.target.value)}/>{mode!=='login'&&<p className="caption">Gunakan minimal 8 karakter.</p>}</>}
    {mode==='signup'&&<p className="caption">Email dipakai untuk akun dan verifikasi. Kata sandi dikelola oleh layanan autentikasi. Dua kredit tambahan diberikan setelah verifikasi email berhasil.</p>}
    {mode==='login'&&<button type="button" className="text-button" disabled={busy} onClick={()=>{setMode('reset');setError('');}}>Lupa kata sandi?</button>}
    <button className="primary full" disabled={busy}>{busy?'Memprosesâ€¦':mode==='login'?'Masuk':mode==='signup'?'Kirim verifikasi akun':mode==='reset'?'Kirim tautan pemulihan':'Simpan kata sandi'}</button></form>
    {mode!=='login'&&<button className="text-button" disabled={busy} onClick={()=>{setMode(mode==='reset'?'login':'reset');setError('');}}>{mode==='reset'?'Kembali ke masuk':'Lupa kata sandi?'}</button>}
    </>}{notice&&<p className="notice" role="status">{notice}</p>}{error&&<p className="error" role="alert">{error}</p>}</section></div>;
}
