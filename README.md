# Atelier Solis — 3D Architectural Residence

A standalone static Three.js website featuring a scrollable 3D Foyer OLED display followed by an architectural walkthrough across four interior gallery rooms.

## Project Structure

- `index.html` — Entry HTML page
- `styles.css` — Layout, header, progress rail, and responsive styling
- `app.js` — Three.js 3D house, PBR textures, Lobby scrollable webpage TV, Living Salon Artist Info TV, and camera spline
- `assets/` — Local painting assets (`painting-1.jpg`–`painting-6.jpg`) and `paintings-data.js`

## Local Preview

```bash
npx serve .
```
Or with Python:
```bash
python -m http.server 8080
```

## Deploy

Zero build step required—upload this folder directly to **Vercel**, **Netlify**, **Cloudflare Pages**, or **GitHub Pages** with the project root set to `.` and `index.html` as the entry point.
