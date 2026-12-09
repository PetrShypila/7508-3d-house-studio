# 7508 56th Ave NE — 3D House & Remodel Studio

Interactive 3D architectural model & remodel configurator for **7508 56th Ave NE, Seattle, WA 98115** (based on Approved Plan Set `7151165-CN`, Twindo scans, kitchen layouts, and site photos).

## Workflow: Laptop Editing → GitHub Push → iPhone/iPad Read-Only Viewing

### 1. Edit on Your Laptop (Auto-Saves Directly to `design.json`)
Double-click **`start.command`** (or run in Terminal):
```bash
python3 server.py
```
- Opens `http://127.0.0.1:8080/` in your browser.
- Every change you make (brick/siding colors, Floor & Decor tiles, kitchen layout, bathroom tub↔shower swaps, wall edits, furniture moves) **automatically writes straight to `design.json`** in this repository — no export needed.

### 2. Push Changes to GitHub
Whenever you want to snapshot & publish your latest edits:
```bash
git add design.json
git commit -m "Update house design"
git push
```

### 3. View Read-Only on iPhone & iPad (GitHub Pages)
1. Enable **GitHub Pages** on your repository (**Settings → Pages → Deploy from branch `main`, root `/`**).
2. Open `https://<your-username>.github.io/<repo-name>/` on your iPhone or iPad (tap **Share → Add to Home Screen** for fullscreen app mode).
3. It automatically fetches the latest committed `design.json` in read-only sync mode — tap the **`↻`** button in the top bar anytime after pushing new edits from your laptop.

## Rebuilding `index.html` After Source Edits
If you modify files under `src/`, rebuild the standalone `index.html`:
```bash
python3 build.py
```
