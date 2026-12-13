# PlayStation Counter + OpenRouter AI

## Files
- `playstation-counter.html`: your existing counter with an AI chat panel added.
- `server.js`: secure server-side proxy. The OpenRouter key is read only from the server environment.

## Deploy the server on Render
1. Create a **private GitHub repository** and upload `server.js`, `package.json`, and `.gitignore` (the HTML file can be stored in the same repo if desired).
2. In Render choose **New > Web Service**, connect that repository, and configure:
   - Runtime: Node
   - Build Command: `npm install`
   - Start Command: `npm start`
3. Add environment variable `OPENROUTER_API_KEY` with your own OpenRouter key. Never put it in the HTML or commit it to GitHub.
4. Optional: add `OPENROUTER_MODEL` with a model slug supported by your OpenRouter account. Default is `openrouter/auto`.
5. Deploy. Check `https://YOUR-SERVICE.onrender.com/health` and expect `{"ok":true,...}`.

## Connect the HTML
Open `playstation-counter.html` in a text editor and find `const AI_API_URL =` near the end. Replace the placeholder URL with:
`https://YOUR-SERVICE.onrender.com/api/chat`
Then save and open the HTML file on your phone.

## Notes
- Existing counter data remains in the browser's existing `localStorage` key; the AI panel does not clear or migrate it.
- The AI receives a read-only summary of active devices, completed sessions, and extra amounts when you ask a question.
- The AI cannot start/stop devices or edit/delete records.
- Render free instances may sleep when idle and take time to wake. OpenRouter usage may incur charges depending on the selected model.
