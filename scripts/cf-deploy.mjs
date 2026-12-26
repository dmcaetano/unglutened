// Publishes to Cloudflare Pages, always on Diogo's own account. Pages refuses `account_id` in wrangler.toml, so it is pinned here.
import { spawnSync } from 'node:child_process';
const env = { ...process.env, CLOUDFLARE_ACCOUNT_ID: '4d1e25d8d2f61748f0e5043c5af9ea53' };
const r = spawnSync('npx wrangler pages deploy public --project-name unglutened --branch main', { stdio: 'inherit', shell: true, env });
process.exit(r.status ?? 1);
