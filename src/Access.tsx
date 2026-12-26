import { useEffect, useState, type ReactNode } from "react";
import { Box, CloudCheck, LogOut, UserRound } from "lucide-react";
import { api, authRequest, accountOrigin, connect, hosted, signedIn, syncNow, useSyncStatus, type Account } from "./storage";
import { Art } from "./art";
import "./access.css";

function markGuest(on: boolean) { try { if (on) sessionStorage.setItem("rushlab.visitor","yes"); else sessionStorage.removeItem("rushlab.visitor"); } catch {} }
function hasGuest() { try { return sessionStorage.getItem("rushlab.visitor")==="yes"; } catch { return false; } }
function Circuit() {
  return <svg viewBox="0 0 540 220" className="accessCircuit" role="img" aria-label="Traffic flowing from users through two API servers into a database">
    <defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#39505e"/></pattern></defs><rect width="540" height="220" fill="url(#dots)" opacity=".7"/>
    {["M66 110H143C187 110 168 49 212 49H328C372 49 353 110 397 110H474","M66 110H143C187 110 168 171 212 171H328C372 171 353 110 397 110H474"].map(path=><g key={path} fill="none" strokeLinecap="round"><path d={path} stroke="#265356" strokeWidth="3"/><path d={path} className="flow" stroke="#69f8cd" strokeWidth="3" strokeDasharray="8 98"/></g>)}
    {([["users",66,110],["server",270,49],["server",270,171],["db",474,110]] as const).map(([kind,x,y])=><g key={x+":"+y}><circle cx={x} cy={y} r="46" fill="#12232b" stroke="#2d4d50"/><svg width="78" height="78" x={x-39} y={y-39}><Art kind={kind}/></svg></g>)}
  </svg>;
}
export function Access({children}:{children:(account?:Account)=>ReactNode}) {
 const [stage,setStage]=useState<"check"|"form"|"guest"|"ready">(hosted?"check":hasGuest()?"guest":"form");
 const [register,setRegister]=useState(()=>new URLSearchParams(location.search).get("enter")==="register");
 const [username,setUsername]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
 const [error,setError]=useState(""); const [busy,setBusy]=useState(false); const [account,setAccount]=useState<Account>();
 function enter(value:Account){markGuest(false);connect(value);setAccount(value);setStage("ready");}
 async function loadWorkspace(name?:string){const response=await api();let value=await response.json();if(!response.ok)throw Error(value.error||"Could not load your workspace.");if(!value.revision){const created=await api("POST",{name:name||value.name||"RushLab user"});value=await created.json();if(!created.ok)throw Error(value.error||"Could not create your workspace.");}enter(value);}
 async function checkSession(){try{const response=await authRequest("me");if(!response.ok){setStage(hasGuest()?"guest":"form");return;}const person=await response.json();await loadWorkspace(person.name);}catch{setError("Could not reach your account. Please try again.");setStage("form");}}
 useEffect(()=>{if(hosted)void checkSession();},[]);
 async function submit(event:{preventDefault():void}){event.preventDefault();if(busy)return;setBusy(true);setError("");try{const response=await authRequest(register?"register":"login",{username,email,password});const value=await response.json();if(!response.ok)throw Error(value.error||"Could not sign in.");await loadWorkspace(value.name);}catch(err){setError(err instanceof Error?err.message:"Could not sign in.");}finally{setBusy(false);}}
 if(stage==="ready"||stage==="guest")return children(account);
 const accountUrl=accountOrigin ? accountOrigin+"/?enter="+(register?"register":"login")+location.hash : "";
 return <div className="access"><div className="accessInner"><section className="accessIntro"><div className="brand"><svg viewBox="0 0 38 32" aria-hidden="true"><path fill="currentColor" d="M0 28L12 4h7L7 28zm11 0L23 4h7L18 28zm11 0 8-16h7l-8 16z"/></svg>RushLab</div><h1>Build a backend.<br/><em>Put it to the test.</em></h1><p>Draw your architecture, simulate real traffic patterns and see where requests slow down.</p><Circuit/></section><section className="accessPanel" aria-label="Workspace access">
 {stage==="check"?<p role="status">Opening your workspace…</p>:<><div className="accessTabs">{["Log in","Register"].map((label,index)=><button type="button" key={label} aria-pressed={register===!!index} onClick={()=>{setRegister(!!index);setError("");}}>{label}</button>)}</div><h2>{register?"Create your workspace":"Welcome back"}</h2><p>{register?"Create a RushLab account with your email and password.":"Log in to reopen your projects, simulation history and interview scores on any device."}</p>
 {hosted?<form onSubmit={submit}>{register&&<label>Username<input value={username} onChange={event=>setUsername(event.target.value)} required minLength={2} maxLength={32} autoComplete="username" placeholder="Your name"/></label>}<label>Email<input type="email" value={email} onChange={event=>setEmail(event.target.value)} required autoComplete="email" placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={event=>setPassword(event.target.value)} required minLength={12} maxLength={128} autoComplete={register?"new-password":"current-password"} placeholder="At least 12 characters"/></label><button className="primary" disabled={busy}>{busy?(register?"Creating account…":"Logging in…"):(register?"Create account":"Log in")}</button>{error&&<p role="alert">{error}</p>}</form>:accountUrl?<a className="accessPrimary" target="_top" href={accountUrl}>Open RushLab {register?"registration":"login"}</a>:<p role="status">Account login is available when you run the Node app with npm run dev. This static preview supports guest mode.</p>}
 <div className="accessDetail"><UserRound size={16}/><span>Your password is protected by the RushLab account service.</span></div>{!hosted&&<><div className="or">or</div><button className="guestEnter" onClick={()=>{markGuest(true);setStage("guest");}}><Box/>Continue as guest</button><small>Guest projects stay in this browser.</small></>}</>}</section></div></div>;
}
export function AccountPanel({name}:{name:string}) {
 const sync=useSyncStatus();
 if(!signedIn())return <div className="accountPanel"><h3><CloudCheck/>Save across devices</h3><p>Log in for a private workspace. Export a guest project as JSON and import it after signing in to transfer it.</p><button className="choice" onClick={()=>{markGuest(false);location.replace(location.pathname);}}>Back to login</button></div>;
 return <div className="accountPanel"><h3><UserRound/>{name}</h3><p>Signed in to your RushLab account. Your designs, run history, prices and scores are saved to this account.</p><p role="status">{sync}</p>{sync!=="Synced"&&sync!=="Saving… "&&sync!=="Saving…"&&<><p>Export your changes before reloading. Another session may have edited these projects.</p><button onClick={syncNow}>Retry sync</button></>}{sync==="Saving…"?<button disabled>Saving changes…</button>:<button className="choice" onClick={async()=>{await authRequest("logout");markGuest(false);location.reload();}}><LogOut size={16}/>Log out</button>}</div>;
}
