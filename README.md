# Photo Globe Visualizer - Setup Guide

## 🚀 How to Run (No Python Required!)

### Option 1: Using Live Server (Recommended)
1. Install **VS Code** (if you don't have it)
2. Install the **Live Server** extension in VS Code
3. Right-click on `index.html` → Select "Open with Live Server"
4. Your browser will open automatically!

### Option 2: Using Node.js
1. Install Node.js from https://nodejs.org
2. Open terminal in this folder
3. Run: `npx http-server -p 8000`
4. Open browser to: http://localhost:8000

### Option 3: Direct Browser (Limited - Firebase won't work)
- Simply double-click `index.html`
- ⚠️ Firebase features will be disabled due to CORS

## 📁 Project Structure (All Relative Paths)

```
image globe/
├── index.html          # Main HTML file
├── styles.css          # All styles
├── firestore.rules     # Firebase security rules
├── js/
│   ├── firebase-config.js  # Firebase configuration
│   ├── auth.js            # Authentication logic
│   ├── app.js             # Main app logic
│   └── visualizer.js      # 3D globe visualization
└── README.md          # This file
```

## ✅ All Paths Are Relative!

The project uses **relative paths** throughout:
- CSS: `href="styles.css"`
- JavaScript: `src="js/app.js"`
- Images: External CDN URLs (Unsplash, etc.)

**This means you can:**
- Move the entire folder anywhere
- Rename the parent directory
- Share the folder with others
- Deploy to any web server

## 🌐 Deployment Options

### Deploy to Netlify (Free)
1. Drag and drop this folder to https://app.netlify.com/drop
2. Done! You get a live URL

### Deploy to GitHub Pages
1. Create a GitHub repository
2. Push this folder
3. Enable GitHub Pages in Settings
4. Access via: `https://yourusername.github.io/repo-name`

### Deploy to Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```

## 🔧 Firebase Configuration

Update `js/firebase-config.js` with your Firebase project credentials.

## 🎨 Features

- 3D Photo Globe with Three.js
- Google Photos link scraping
- Firebase Authentication
- Save/Load memories
- Custom zoom towards cursor
- Beautiful loading animations
- HD planet backgrounds

## 📝 Notes

- No Python required!
- All dependencies loaded from CDN
- Works on any modern web server
- Fully portable project structure
