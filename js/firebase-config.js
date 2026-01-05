// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-analytics.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyBb7mW3rqvBgxoTVd7KM8k914pTcse0t5Y",
    authDomain: "memory-globe-90342.firebaseapp.com",
    projectId: "memory-globe-90342",
    storageBucket: "memory-globe-90342.firebasestorage.app",
    messagingSenderId: "440334850010",
    appId: "1:440334850010:web:3835facc3558a2761a92e3",
    measurementId: "G-K7GRWPDL38"
};

import { getFirestore } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, analytics, db };
