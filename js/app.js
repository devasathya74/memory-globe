import { initVisualizer, destroyVisualizer } from './visualizer.js';
import {
    onAuthChange,
    loginUser,
    registerUser,
    logoutUser,
    resetPassword
} from './auth.js';
import { db, auth } from './firebase-config.js';
import {
    collection,
    addDoc,
    query,
    where,
    orderBy,
    getDocs,
    getDoc,
    deleteDoc,
    doc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

// --- DOM Elements ---
const loginSection = document.getElementById('login-section');
const signupSection = document.getElementById('signup-section');
const homeSection = document.getElementById('home-section');
const uiContainer = document.getElementById('ui-container');
const backBtn = document.getElementById('back-btn');

// User Guide Elements
const openGuide = document.getElementById('openGuide');
const closeGuide = document.getElementById('closeGuide');
const guideOverlay = document.getElementById('userGuideOverlay');

// User Guide Popup Logic
if (openGuide && closeGuide && guideOverlay) {
    openGuide.addEventListener('click', () => {
        guideOverlay.style.display = 'flex';
    });

    closeGuide.addEventListener('click', () => {
        guideOverlay.style.display = 'none';
    });

    guideOverlay.addEventListener('click', (e) => {
        if (e.target === guideOverlay) {
            guideOverlay.style.display = 'none';
        }
    });
}

// Forms
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');

// Inputs
const loginEmail = document.getElementById('login-email');
const loginPass = document.getElementById('login-password');
const signupEmail = document.getElementById('signup-email');
const signupPass = document.getElementById('signup-password');
const photoLinkInput = document.getElementById('photo-link');

// Buttons & Links
const showSignupBtn = document.getElementById('show-signup');
const showLoginBtn = document.getElementById('show-login');
const showForgotBtn = document.getElementById('show-forgot');
const generateBtn = document.getElementById('generate-btn');
const logoutBtn = document.getElementById('logout-btn');
const saveMemoryBtn = document.getElementById('save-memory-btn');
const oldMemoriesBtn = document.getElementById('old-memories-btn');
const memoriesModal = document.getElementById('memories-modal');
const closeMemories = document.getElementById('close-memories');
const memoriesList = document.getElementById('memories-list');

// --- Helper Functions to Switch Views ---
function showSection(section) {
    // Hide all
    loginSection.classList.add('hidden-section');
    loginSection.classList.remove('active-section');
    signupSection.classList.add('hidden-section');
    signupSection.classList.remove('active-section');
    homeSection.classList.add('hidden-section');
    homeSection.classList.remove('active-section');

    // Show one
    section.classList.remove('hidden-section');
    // Small delay to allow CSS transition if needed, or just add active
    setTimeout(() => section.classList.add('active-section'), 10);
}

// --- Startup Logic (Smooth Refresh) ---
const startupLoader = document.getElementById('startup-loading');
if (localStorage.getItem('isLoggedIn') === 'true') {
    // Show loader immediately to prevent login flash
    startupLoader.classList.remove('hidden-modal');

    // CRITICAL: Hide login/signup sections immediately to prevent ANY flash
    loginSection.style.display = 'none';
    signupSection.style.display = 'none';
} else {
    // Not logged in previously, ensure loader is hidden
    startupLoader.classList.add('hidden-modal');
}

// --- Auth State Handler ---
// --- Auth State Handler ---
// --- Auth State Handler ---
// --- Auth State Handler ---
onAuthChange((user) => {
    if (user) {
        console.log("User logged in:", user.email);
        localStorage.setItem('isLoggedIn', 'true'); // Persist state

        // 1. Apply Theme first
        document.body.classList.add('sky-theme');

        // Async fetch from Firestore
        (async () => {
            try {
                const userDoc = await getDoc(doc(db, "users", user.uid));
                if (userDoc.exists() && userDoc.data().lastLink) {
                    photoLinkInput.value = userDoc.data().lastLink;
                }
            } catch (e) {
                console.error("Error loading user data:", e);
            }
        })();

        // 2. Preload Background Image
        const bgImage = new Image();
        bgImage.src = 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80';

        bgImage.onload = () => {
            console.log("Background loaded. Switching view.");

            // Hide startup loader if active
            const startupLoader = document.getElementById('startup-loading');
            startupLoader.style.opacity = '0';
            setTimeout(() => {
                startupLoader.classList.add('hidden-modal');
                startupLoader.style.opacity = '1'; // Reset for next time
            }, 500);

            // Slight delay for smooth CSS transition effect
            setTimeout(() => {
                showSection(homeSection);
            }, 500);
            startTwinkling();
            startPlanets();
        };

        // Fallback
        bgImage.onerror = () => {
            console.log("Background load failed. Switching view anyway.");

            // Hide startup loader
            const startupLoader = document.getElementById('startup-loading');
            startupLoader.classList.add('hidden-modal');

            showSection(homeSection);
            startTwinkling();
            startPlanets();
        };

    } else {
        console.log("User logged out");
        localStorage.removeItem('isLoggedIn'); // Clear state

        // Hide startup loader immediately if it was showing (e.g. session expired)
        const startupLoader = document.getElementById('startup-loading');
        startupLoader.classList.add('hidden-modal');

        // Reset display styles (fixes issue from startup hiding)
        loginSection.style.display = '';
        signupSection.style.display = '';

        showSection(loginSection);
        document.body.classList.remove('sky-theme');
        stopTwinkling();
        stopPlanets();

        if (window.isVisualizerActive) {
            destroyVisualizer();
            window.isVisualizerActive = false;
        }
    }
});

// Twinkling Animation Logic
let twinkleTimeout;

function startTwinkling() {
    clearTimeout(twinkleTimeout);

    // Extreme Random Loop: Could be very fast (100ms) or slow (3.5s)
    const randomDelay = Math.random() * 3500 + 100;

    twinkleTimeout = setTimeout(() => {
        // Chaotic Burst: 1 to 5 stars at once
        const count = Math.random() > 0.6 ? Math.floor(Math.random() * 5) + 1 : 1;

        for (let i = 0; i < count; i++) {
            // Stagger them slightly so they don't appear exactly same frame
            setTimeout(() => spawnStar(), Math.random() * 300);
        }
        startTwinkling(); // Loop
    }, randomDelay);
}

function stopTwinkling() {
    clearTimeout(twinkleTimeout);
    const stars = document.querySelectorAll('.twinkle-star');
    stars.forEach(s => s.remove());
}

function spawnStar() {
    if (!document.body.classList.contains('sky-theme')) return;

    // Forbidden Elements (Cards, Inputs, Buttons)
    const forbidden = document.querySelectorAll('.glass-card, input, button, .popup-content');

    let x, y, safe = false;
    let attempts = 0;

    while (!safe && attempts < 20) {
        x = Math.random() * window.innerWidth;
        y = Math.random() * window.innerHeight;
        safe = true;

        for (let el of forbidden) {
            const rect = el.getBoundingClientRect();
            // Tiny buffer 
            const buffer = 40;
            if (
                x > rect.left - buffer &&
                x < rect.right + buffer &&
                y > rect.top - buffer &&
                y < rect.bottom + buffer
            ) {
                safe = false;
                break;
            }
        }
        attempts++;
    }

    if (!safe) return;

    const star = document.createElement('div');
    star.classList.add('twinkle-star');

    star.style.left = `${x}px`;
    star.style.top = `${y}px`;

    // --- Extreme Randomness Props ---
    // 1. Random Duration (Flash vs Slow Burn): 0.5s to 4.5s
    const duration = 0.5 + Math.random() * 4.0;
    star.style.setProperty('--duration', `${duration}s`);

    // 2. Random Scale (Microscopic to Bright Dot)
    const scale = 0.4 + Math.random() * 1.6; // 0.4 to 2.0
    star.style.transform = `scale(${scale})`;

    document.body.appendChild(star);

    // Cleanup must match this star's unique duration
    setTimeout(() => {
        star.remove();
    }, duration * 1000 + 100);
}

// --- Orbital Solar System ---
const solarSystemData = [
    // Compacted Scale to fit on screen (Max Radius ~500px)
    // Sizes reduced by ~40%, Speeds slowed down (increased duration)
    { name: 'planet-mercury', size: 12, radius: 90, speed: 20 },
    { name: 'planet-venus', size: 25, radius: 130, speed: 35 },
    { name: 'planet-earth', size: 26, radius: 170, speed: 50 },
    { name: 'planet-mars', size: 14, radius: 210, speed: 70 },
    { name: 'planet-jupiter', size: 60, radius: 290, speed: 160 },
    { name: 'planet-saturn', size: 50, radius: 360, speed: 240 },
    { name: 'planet-uranus', size: 35, radius: 430, speed: 360 },
    { name: 'planet-neptune', size: 34, radius: 490, speed: 440 }
];

function startPlanets() {
    // Avoid duplicates
    if (document.getElementById('solar-system-container')) return;

    const container = document.createElement('div');
    container.id = 'solar-system-container';

    // Sun
    const sun = document.createElement('div');
    sun.id = 'sun';
    container.appendChild(sun);

    // Planets & Orbits
    solarSystemData.forEach(p => {
        // Orbit Ring (Container for rotation around Sun)
        const ring = document.createElement('div');
        ring.classList.add('orbit-ring');
        ring.style.width = `${p.radius * 2}px`;
        ring.style.height = `${p.radius * 2}px`;
        ring.style.animationDuration = `${p.speed}s`;

        // Random starting angle
        ring.style.animationDelay = `-${Math.random() * p.speed}s`;

        // Planet Wrapper (Holds the Planet + Moon, maintains position on ring)
        const wrapper = document.createElement('div');
        wrapper.style.position = 'absolute';
        wrapper.style.top = '50%';
        wrapper.style.right = '0';
        wrapper.style.transform = 'translate(50%, -50%)';
        wrapper.style.width = `${p.size}px`;
        wrapper.style.height = `${p.size}px`;

        // Planet Visual (The spinning image)
        const planet = document.createElement('div');
        planet.classList.add('planet', p.name);
        planet.style.position = 'absolute';
        planet.style.top = '0';
        planet.style.left = '0';
        planet.style.width = '100%';
        planet.style.height = '100%';
        // Remove .planet generic positioning since wrapper handles it
        // styles.css .planet has position: absolute etc. We override or rely on it fitting 100%
        // Actually .planet styles in CSS set position:absolute, top:50%, right:0, transform...
        // We need to RESET those for the inner planet.
        planet.style.right = 'auto';
        planet.style.transform = 'none';

        // Add Moon only for Earth
        if (p.name === 'planet-earth') {
            const moonOrbit = document.createElement('div');
            moonOrbit.classList.add('moon-orbit');
            // Adjust orbit size slightly larger than Earth
            moonOrbit.style.width = `${p.size * 2.5}px`;
            moonOrbit.style.height = `${p.size * 2.5}px`;

            const moon = document.createElement('div');
            moon.classList.add('moon');
            moonOrbit.appendChild(moon);

            wrapper.appendChild(moonOrbit);
        }

        wrapper.appendChild(planet);
        ring.appendChild(wrapper);
        container.appendChild(ring);
    });

    document.body.appendChild(container);
}

function stopPlanets() {
    const container = document.getElementById('solar-system-container');
    if (container) container.remove();
}

// Deprecated spawnPlanet (removed)
function spawnPlanet() { }

// --- Event Listeners ---

// Switch to Signup
showSignupBtn.addEventListener('click', (e) => {
    e.preventDefault();
    showSection(signupSection);
});

// Switch to Login
showLoginBtn.addEventListener('click', (e) => {
    e.preventDefault();
    showSection(loginSection);
});

// Forgot Password (Simple prompt for demo)
showForgotBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    const email = prompt("Enter your email to reset password:");
    if (email) {
        const res = await resetPassword(email);
        if (res.success) alert("Password reset email sent!");
        else alert(res.error);
    }
});

// Login Submit
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = loginEmail.value;
    const pass = loginPass.value;
    const res = await loginUser(email, pass);
    if (!res.success) alert("Login Failed: " + res.error);
});

// Signup Submit
signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = signupEmail.value;
    const pass = signupPass.value;
    const res = await registerUser(email, pass);
    if (!res.success) alert("Signup Failed: " + res.error);
});

// Logout
logoutBtn.addEventListener('click', async () => {
    if (saveMemoryBtn) saveMemoryBtn.classList.add('hidden-ui');
    await logoutUser();
});

// Generate Globe (Visualization)
generateBtn.addEventListener('click', () => {
    const link = photoLinkInput.value;
    if (!link) {
        alert("Please paste a link (any text for demo)!");
        return;
    }

    // Hide Home UI
    homeSection.style.opacity = '0';
    setTimeout(() => {
        homeSection.classList.add('hidden-section');
        backBtn.classList.remove('hidden-ui');

        // Start Visualization
        window.isVisualizerActive = true;
        initVisualizer({
            onImageClick: showImagePopup
        });
    }, 500);
});

// Back Button logic
backBtn.addEventListener('click', () => {
    destroyVisualizer();
    window.isVisualizerActive = false;

    backBtn.classList.add('hidden-ui');
    homeSection.classList.remove('hidden-section');

    // Ensure Save Button is hidden
    if (saveMemoryBtn) saveMemoryBtn.classList.add('hidden-ui');

    setTimeout(() => homeSection.style.opacity = '1', 10);
});

// --- Memory Features ---

// 1. Save Memory
// 1. Save Memory
saveMemoryBtn.addEventListener('click', async () => {
    const link = photoLinkInput.value;
    const user = auth.currentUser; // We need current user

    if (!user || !link) return;

    // Confirmation (User Request)
    if (!confirm("Save this memory?")) return;

    saveMemoryBtn.disabled = true;
    saveMemoryBtn.innerHTML = "Saving...";

    try {
        await addDoc(collection(db, "memories"), {
            userId: user.uid,
            link: link,
            timestamp: serverTimestamp(),
            title: `Memory ${new Date().toLocaleDateString()}`
        });
        alert("Memory Saved to Cloud!");
        saveMemoryBtn.classList.add('hidden-ui'); // Hide after save
    } catch (e) {
        console.error("Error saving memory: ", e);
        alert("Failed to save memory.");
    } finally {
        saveMemoryBtn.disabled = false;
        saveMemoryBtn.innerHTML = "&#10084; Save Memory";
    }
});

// Old Memories button removed - event listener code deleted

// 3. Show Saved Memories (New Button Listener)
const showMemoriesBtn = document.getElementById('show-memories-btn');
if (showMemoriesBtn) {
    showMemoriesBtn.addEventListener('click', async () => {
        memoriesModal.classList.remove('hidden-modal');
        memoriesModal.style.visibility = 'visible';
        memoriesModal.style.opacity = '1';

        fetchMemories();
    });
}

// 4. Fetch & Render Memories
// import statement moved to top

async function fetchMemories() {
    memoriesList.innerHTML = '<p style="text-align:center; color: #ccc;">Loading your timeline...</p>';

    const user = auth.currentUser;
    if (!user) {
        memoriesList.innerHTML = '<p>Please log in to view memories.</p>';
        return;
    }

    try {
        const q = query(
            collection(db, "memories"),
            where("userId", "==", user.uid)
        );
        const querySnapshot = await getDocs(q);

        memoriesList.innerHTML = ''; // Clear

        if (querySnapshot.empty) {
            memoriesList.innerHTML = '<p style="text-align:center;">No saved memories yet.</p>';
            return;
        }

        let memories = [];
        querySnapshot.forEach((docSnap) => {
            memories.push({ id: docSnap.id, ...docSnap.data() });
        });

        // Sort Descending
        memories.sort((a, b) => {
            const tA = a.timestamp ? a.timestamp.toMillis() : 0;
            const tB = b.timestamp ? b.timestamp.toMillis() : 0;
            return tB - tA;
        });

        memories.forEach((data) => {
            const date = data.timestamp ? data.timestamp.toDate().toLocaleString() : 'Just now';

            const item = document.createElement('div');
            item.className = 'memory-item';

            // Container for text (Click to load)
            const contentDiv = document.createElement('div');
            contentDiv.style.flex = '1';
            contentDiv.style.cursor = 'pointer';
            contentDiv.innerHTML = `
                <span>${data.title || 'Untitled Memory'}</span>
                <span class="memory-date">${date}</span>
            `;
            contentDiv.onclick = () => {
                photoLinkInput.value = data.link;
                memoriesModal.style.opacity = '0';
                setTimeout(() => {
                    memoriesModal.classList.add('hidden-modal');
                    generateBtn.click();
                }, 300);
            };

            // Delete Button
            const deleteBtn = document.createElement('button');
            deleteBtn.innerHTML = '&times;';
            deleteBtn.className = 'btn-delete-memory';
            deleteBtn.title = "Delete Memory";

            // Explicitly set styles to ensure it receives clicks
            deleteBtn.style.zIndex = "100"; // Increased z-index
            deleteBtn.style.position = "relative";

            // Prevent drag/selection issues
            deleteBtn.onmousedown = (e) => e.stopPropagation();

            deleteBtn.onclick = async (e) => {
                console.log("Delete button clicked for ID:", data.id);
                e.preventDefault();
                e.stopPropagation(); // Stop bubbling to contentDiv

                // Re-added Confirmation (User Request)
                if (!confirm("Delete this memory?")) return;

                try {
                    const docRef = doc(db, "memories", data.id);
                    await deleteDoc(docRef);
                    console.log("Document deleted");
                    item.remove();
                    if (memoriesList.children.length === 0) {
                        memoriesList.innerHTML = '<p style="text-align:center;">No saved memories yet.</p>';
                    }
                } catch (err) {
                    console.error("Error deleting:", err);
                    alert("Could not delete. Check console.");
                }
            };

            item.appendChild(contentDiv);
            item.appendChild(deleteBtn);
            memoriesList.appendChild(item);
        });

    } catch (e) {
        console.error("Error fetching memories:", e);
        memoriesList.innerHTML = '<p style="color:red;">Error loading memories.</p>';
    }
}

// Close Memories Modal
closeMemories.addEventListener('click', () => {
    memoriesModal.style.opacity = '0';
    setTimeout(() => {
        memoriesModal.classList.add('hidden-modal');
        memoriesModal.style.visibility = 'hidden';
    }, 300);
});

// --- Image Popup Logic ---
const imagePopup = document.getElementById('image-popup');
const popupImg = document.getElementById('popup-img');
const closePopup = document.getElementById('close-popup');

export function showImagePopup(url) {
    if (!imagePopup || !popupImg) return;

    popupImg.src = url;
    imagePopup.classList.remove('hidden-modal');
    imagePopup.style.visibility = 'visible';
    imagePopup.style.opacity = '1';

    // Download Button Logic
    const dlBtn = document.getElementById('download-btn');
    if (dlBtn) {
        dlBtn.onclick = async (e) => {
            e.stopPropagation(); // Prevent closing popup
            dlBtn.innerText = "Downloading...";
            dlBtn.disabled = true;

            try {
                // Direct Download via Blob (User Request: "new tab na open hokar directly image download ho")
                const response = await fetch(url);
                const blob = await response.blob();
                const blobUrl = window.URL.createObjectURL(blob);

                const a = document.createElement('a');
                a.href = blobUrl;
                a.download = `memory-${Date.now()}.jpg`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(blobUrl);
            } catch (err) {
                console.error("Download failed:", err);
                alert("Download failed. Opening in new tab instead.");
                window.open(url, '_blank');
            } finally {
                dlBtn.innerText = "Download Image";
                dlBtn.disabled = false;
            }
        };
    }
}

if (closePopup && imagePopup) {
    closePopup.addEventListener('click', () => {
        imagePopup.style.opacity = '0';
        setTimeout(() => {
            imagePopup.classList.add('hidden-modal');
            imagePopup.style.visibility = 'hidden';
            popupImg.src = '';
        }, 300);
    });

    // Close on click outside
    imagePopup.addEventListener('click', (e) => {
        if (e.target === imagePopup) {
            closePopup.click();
        }
    });
}
