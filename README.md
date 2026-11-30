# Dawn at Ten Paces — 19th-Century WebXR Duel (Meta Quest 3)

An HTML5 + WebXR (Three.js) 19th-century flintlock dueling experience designed for Meta Quest 3, with a Desktop Preview fallback.

## Rules & Mechanics
- Both the player and the AI rival have 19th-century duelist avatars (frock coat, waistcoat, cravat, boots, top hat, and flintlock pistol).
- Each round starts with the player **facing 180° away** from the AI rival.
- **3-second cooldown**: Pocket-watch ticks count down `3... 2... 1...` while safety is engaged.
- **1-second draw window**: On the brass bell (`DRAW!`), turn 180° and shoot down the AI avatar within **1.00 second**.
- **One shot**: You have **1 flintlock shot** per round.
  - Hit the AI avatar within 1.00s → **Player Wins**.
  - Miss or fail to shoot down the AI within 1.00s → the AI shoots the player's avatar and **AI Wins**.

## Running Locally

```bash
node serve.mjs
```

### Opening on Meta Quest 3
WebXR requires a secure context (`https://` or `http://localhost`):
- **USB / ADB (easiest locally)**: Connect Quest 3 via USB, run `adb reverse tcp:8080 tcp:8080`, then open `http://localhost:8080` in the Meta Quest Browser.
- **Static HTTPS Hosting**: Deploy the folder to any HTTPS static host (GitHub Pages, Netlify, Cloudflare Pages) and open the URL in Meta Quest Browser.

### Desktop Preview
Open `http://localhost:8080` in a desktop browser and click **PLAY DESKTOP PREVIEW**:
- Turn 180° with Mouse look or `A`/`D` (`Q`/`E`, Arrow keys).
- Fire with **Left Click** or **Space**.
- Restart with **R** or **Space**.
