const encoder = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const unhex = value => Uint8Array.from(value.match(/../g), x => parseInt(x, 16));
export const ITERATIONS = 100000;
export function validHash(value) {
  return typeof value === 'string' && /^pbkdf2-sha256\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/.test(value);
}
async function derive(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt, iterations:ITERATIONS}, key, 256));
}
export async function createHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2-sha256$${ITERATIONS}$${hex(salt)}$${hex(await derive(password,salt))}`;
}
function equal(a,b) {
  let diff = a.length ^ b.length;
  for(let i=0;i<Math.max(a.length,b.length);i++) diff |= (a[i]||0) ^ (b[i]||0);
  return diff===0;
}
export function passwordConfigured(env) {
  return env.ADMIN_PASSWORD_HASH !== undefined ? validHash(env.ADMIN_PASSWORD_HASH) : !!env.ADMIN_PASSWORD;
}
export async function verifyPassword(candidate,env) {
  if (!passwordConfigured(env) || typeof candidate !== 'string' || candidate.length > 4096) return false;
  if (env.ADMIN_PASSWORD_HASH !== undefined) {
    const [, , salt, expected] = env.ADMIN_PASSWORD_HASH.split('$');
    return equal(await derive(candidate,unhex(salt)),unhex(expected));
  }
  return equal(encoder.encode(candidate),encoder.encode(env.ADMIN_PASSWORD));
}
