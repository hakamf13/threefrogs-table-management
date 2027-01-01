import { createHash } from 'node:crypto';
export const STAGING_URL='https://jiqxozpdprqlhwdvicnr.supabase.co';
const KNOWN_PRODUCTION_KEY_SHA256='69c1bd84ef4aff8e86205a1e3a29ff21fe8e55c777558309f955dff6df62b90f';
export function validate(env) {
  if (env.VERCEL !== '1' || env.VERCEL_ENV !== 'preview' || env.VERCEL_GIT_COMMIT_REF !== 'feature') throw Error('Hanya Vercel Preview branch feature yang diizinkan. Production diblokir.');
  if (env.APP_ENV !== 'staging') throw Error('APP_ENV harus staging.');
  if (env.SUPABASE_URL !== STAGING_URL) throw Error('SUPABASE_URL harus project staging yang tepat (jangan memakai production).');
  const key=env.SUPABASE_ANON_KEY;
  if (typeof key !== 'string' || !/^sb_publishable_[A-Za-z0-9_-]{20,180}$/.test(key)) throw Error('Gunakan publishable key staging, bukan secret/service_role/legacy JWT.');
  if (createHash('sha256').update(key).digest('hex') === KNOWN_PRODUCTION_KEY_SHA256) throw Error('Publishable key production yang diketahui ditolak.');
  return {version:1,environment:'staging',url:STAGING_URL,key};
}
