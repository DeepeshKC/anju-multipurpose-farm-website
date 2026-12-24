
import {reply,sameOrigin,safeJson,sessionCookie,signingSecretConfigured} from '../../_shared.js';
import {passwordConfigured,verifyPassword} from '../../_password.js';

export async function onRequestPost({request,env}){
 if(!sameOrigin(request))return reply({error:'Invalid origin'},403);

 try {
 if(!env.DB||!passwordConfigured(env)||!signingSecretConfigured(env)){
  console.error('Admin login failed: invalid authentication configuration');
  return reply({error:'Authentication temporarily unavailable'},503);
 }

 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 const now=Math.floor(Date.now()/1000);

 // Reserve an attempt atomically before checking credentials.
 const row=await env.DB.prepare(`INSERT INTO login_attempts(ip,attempts,window_start) VALUES(?,1,?)
 ON CONFLICT(ip) DO UPDATE SET attempts=CASE WHEN ?-window_start>=900 THEN 1 ELSE attempts+1 END,
 window_start=CASE WHEN ?-window_start>=900 THEN ? ELSE window_start END
 WHERE ?-window_start>=900 OR attempts<8 RETURNING attempts`).bind(ip,now,now,now,now,now).first();
 if(!row){
  // Read the current window without changing the atomic reservation logic.
  const blocked=await env.DB.prepare('SELECT window_start FROM login_attempts WHERE ip=?').bind(ip).first();
  const current=Math.floor(Date.now()/1000);
  // A concurrent successful login may have removed the row, or the window may have expired.
  // Keep this request blocked, but allow a prompt retry in either case.
  const retryAfter=blocked && Number.isSafeInteger(blocked.window_start)
   ? Math.max(1,Math.min(900,blocked.window_start+900-current)) : 1;
  const minutes=Math.floor(retryAfter/60);
  const seconds=retryAfter%60;
  const duration=[minutes?`${minutes} minute${minutes===1?'':'s'}`:'',seconds?`${seconds} second${seconds===1?'':'s'}`:''].filter(Boolean).join(' and ');
  return reply({error:`Too many attempts. Try again in ${duration}.`},429,{'Retry-After':String(retryAfter)});
 }

 const body=await safeJson(request);
 const candidate=typeof body?.password==='string'?body.password:'';

 if(!(await verifyPassword(candidate,env))){
  return reply({error:'Incorrect password'},401);
 }

 await env.DB.prepare('DELETE FROM login_attempts WHERE ip=?').bind(ip).run();

 return reply({ok:true},200,{'set-cookie':await sessionCookie(env)});
 } catch {
  console.error('Admin login failed: internal authentication error');
  return reply({error:'Authentication temporarily unavailable'},503);
 }
}
