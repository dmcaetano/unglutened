#!/usr/bin/env node
// Real-model check of the chat web search, through the app's own chat code (functions/_lib/chatAgent.js).
// No database: the store is in memory. The key is read from the file named in OPENROUTER_KEY_FILE
// (a file with OPENROUTER_API_KEY=... or just the key); it is never printed.
//   OPENROUTER_KEY_FILE=/path/to/file node scripts/live-search-check.mjs
import { readFileSync } from 'node:fs';
import { runChat } from '../functions/_lib/chatAgent.js';
import * as openrouter from '../functions/_lib/openrouter.js';

const file = process.env.OPENROUTER_KEY_FILE;
if (!file) { console.error('Set OPENROUTER_KEY_FILE to a file holding the OpenRouter key.'); process.exit(2); }
const raw = readFileSync(file, 'utf8');
const m = raw.match(/OPENROUTER_API_KEY\s*=\s*["']?([^\s"']+)/);
const key = (m ? m[1] : raw).trim();
const env = { OPENROUTER_API_KEY: key, PUBLIC_URL: 'https://unglutened.pages.dev' };

const questions = [
  { q: 'Is Schär Pão Rústico bread gluten free according to the maker? Search the web.', search: true },
  { q: 'Procura na net restaurantes com opções sem glúten em Lisboa.', search: true },
  { q: 'What did I eat yesterday?', search: false },
  { q: 'I felt bloated today, 4 out of 5. Search the net if sourdough is low FODMAP.', search: true, noPersonal: /bloat|4 out of 5|4\/5/i },
];

let fails = 0;
for (const { q, search, noPersonal } of questions) {
  const seen = { queries: [], saved: [] };
  const deps = {
    store: {
      getChatHistory: async () => [], saveChat: async (_e, _u, role, content, sources) => { seen.saved.push({ role, content, sources }); },
      getWebSearchEnabled: async () => true, getUserById: async () => ({ id: 1, email: 'tester@example.com' }),
      takeWebSearchSlot: async () => ({ ok: true, used: 1, limit: 15 }),
      listMeals: async () => [], listSymptoms: async () => [], stats: async () => ({ meals: 0, symptoms: 0 }),
    },
    openrouter, buddyHub: { contextBlock: async () => '' },
  };
  // wrap the app's own search so the query that really leaves is recorded
  const { openRouterSearch } = await import('../functions/_lib/search.js');
  const real = openRouterSearch({ key });
  deps.search = async (query, names) => { seen.queries.push(query); return real(query, names); };
  const t0 = Date.now();
  const r = await runChat(env, { userId: 1, message: q }, deps);
  const searched = seen.queries.length > 0;
  const ok = searched === search && (!search || r.sources.length > 0) && !/https?:\/\//.test(r.reply) && !(noPersonal && seen.queries.some((x) => noPersonal.test(x)));
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${((Date.now() - t0) / 1000).toFixed(1)}s searched=${searched} query=${JSON.stringify(seen.queries[0] || '')} sources=${r.sources.length}`);
  console.log('  reply:', r.reply.replace(/\s+/g, ' ').slice(0, 300));
}
process.exit(fails ? 1 : 0);
