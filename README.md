# Inventory PLU LookUp (Web App)

Offline-capable web version of **Inventory PLU LookUp**, ready to host on **GitHub Pages**.

## Deploy to GitHub Pages
1. Create a new **public** repository on GitHub (for example, `inventory-plu-lookup-web`).
2. Extract this ZIP and upload/push all files to the root of the `main` branch.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.
5. After ~1 minute, your app will be live at:
   `https://<your-username>.github.io/<repo-name>/`

## Included Files
- `index.html`, `styles.css`, `app.js` — 2×2 tile hub and separate Filters/Parts search in Midnight Graphite & Neon Amber
- `data/plu.csv` — 611 filter PLUs
- `data/parts.csv` — 5,840 part PLUs
- `icons/*.png` — detailed line-art tile icons
- `manifest.json` & `sw.js` — offline caching / Add to Home Screen support (iOS & Android)
