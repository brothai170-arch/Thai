# SERAPH AI TRADING

A mobile-first XAUUSD AI analysis dashboard. Frontend: HTML/CSS/JS. Backend: Netlify Function. AI: Groq chat completions. Market candles: Yahoo Finance chart feed.

## Deploy from an iPhone

1. Revoke any Groq API key previously pasted into a chat or public page. Create a fresh key at https://console.groq.com/keys.
2. Download and extract this project ZIP in the iPhone Files app.
3. Open https://app.netlify.com/ in Safari and sign in.
4. Create a GitHub repository at https://github.com/new, then upload the extracted project files using GitHub's web interface. Keep the folder structure, especially `netlify/functions/analyze.mjs`.
5. In Netlify, choose **Add new site → Import an existing project**, connect GitHub, and select the repository. Build command can be `npm run build`; publish directory is `.`.
6. In the site's **Environment variables** settings, add `GROQ_API_KEY` with the newly generated key. Do not put the key in `index.html` or commit it to GitHub.
7. Trigger a deploy. Open the Netlify URL and tap **RUN AI ANALYSIS**.

## Local development

Requires Node.js 18+:

```bash
npm install
npx netlify dev
```

Set `GROQ_API_KEY` in the local environment before running Netlify Dev.

## Notes

- This app provides analysis only. It does not connect to MT5 or place trades.
- XAUUSD data availability and interval support depend on Yahoo Finance. Treat the displayed quote as a reference feed, not an executable broker price.
- Groq model availability can change; if `llama-3.3-70b-versatile` is unavailable for your account, update the model string in `netlify/functions/analyze.mjs` to a model enabled in your Groq console.
- API keys belong in Netlify environment variables only.
