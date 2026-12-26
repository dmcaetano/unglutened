# FEATURES — UnGlutened

Every product feature has an off switch. Where it lives, who controls it, and the test that proves it.

| Feature | Off switch | Default | Test with it off |
|---|---|---|---|
| Web search in chat (v1.5.1) | Per user: Settings > "Web search in chat" (`PUT /api/prefs {web_search:false}`, column `users.web_search_enabled`). Global kill: env `WEB_SEARCH_ENABLED=off` (Pages variable). | on | `test/test_web_search.mjs` "switch off (user or global)" |

## Web search in chat

- The model may ask for ONE `web_search` per message with one short public phrase (ingredients of a branded product,
  whether a source lists it gluten free / low FODMAP, restaurants with gluten-free options, what a food contains), or the
  user asks ("procura na net"). Questions answered from the user's own logs never search.
- The server cleans the query (no email, phone of 9+ digits, coordinates, postcode, street + number, the user's own name
  from the account email, health scores; 120 chars; a phrase about where/who the user is is refused), calls OpenRouter
  (`deepseek/deepseek-v4-flash`, plugin `web`, engine `parallel`, 4 results) in a separate call that holds only the query,
  then the chat model writes the answer from the delimited result.
- Web text is untrusted: it arrives as a tool message inside `<<<WEB_RESULTS ... END_WEB_RESULTS>>>`, never in the system
  prompt. While it is in the conversation, any write (add/update/delete meal or gut entry) is not executed: the chat shows a
  card "Not saved yet" with Save / Not now (`POST /api/chat/confirm`), and Undo after saving an add.
- Sources (title + https link, max 4) are stored with the assistant message (`chat_messages.sources`) and shown under it.
  The text has no raw links.
- Limit: 15 searches per user per UTC day, counted in table `web_searches` (atomic upsert), so the user cannot reset it.
- Failure, timeout, limit or switch off: the message still answers with what the app has and says so.
- Health: never calls a food safe, no diagnosis, says what the source claims with its date, tells the user to check the label or ask the place.
