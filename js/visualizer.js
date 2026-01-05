import { db, auth } from './firebase-config.js';
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

// =========================================================================
// 3D Globe Visualizer (Canvas 2D Engine with Pseudo-3D)
// =========================================================================

let canvas;
let ctx;
let nodes = [];
let state = {
    rotation: { x: 0, y: 0 },
    targetRotation: { x: 0, y: 0 },
    zoom: 1,
    targetZoom: 1,
    isDragging: false,
    lastMouse: { x: 0, y: 0 },
    autoRotate: true,
    hoveredNode: null
};

let animationId;
let onImageClickCallback = null;

// Configuration
const CONFIG = {
    nodeSize: 150,        // Default Desktop
    sphereRadius: 200,    // Default Desktop
    zoomSpeed: 8.0,
    damping: 0.05,
    maxZoom: 25,
    minZoom: 0.01,
    autoRotateSpeed: -0.0033, // GLOBE ROTATION SPEED FRAMEWORK
    perspective: 800,
    showZoomLevel: true
};
// ... (skip down to connections)
const defaultImages = [
    'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=500&h=500&fit=crop',
    'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=500&h=500&fit=crop',
    'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=500&h=500&fit=crop',
    'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=500&h=500&fit=crop',
    'https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?w=500&h=500&fit=crop',
    'https://images.unsplash.com/photo-1465146344425-f00d5f5c8f07?w=500&h=500&fit=crop'
];

export function initVisualizer(callbacks = {}) {
    console.log("Initializing 3D Globe Visualizer (Canvas)...");

    if (callbacks.onImageClick) {
        onImageClickCallback = callbacks.onImageClick;
    }

    // 1. Setup Canvas
    const container = document.getElementById('ui-container');
    let oldCanvas = document.getElementById('galaxy-canvas');
    if (oldCanvas) oldCanvas.remove();

    canvas = document.createElement('canvas');
    canvas.id = 'galaxy-canvas';
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.zIndex = '1';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'auto'; // FIX: Enable interaction
    canvas.style.touchAction = 'none';   // FIX: Prevent browser scrolling

    container.insertBefore(canvas, container.firstChild);
    ctx = canvas.getContext('2d');

    // 2. Handle Resize
    window.addEventListener('resize', onResize);
    onResize();

    // 3. Inputs
    setupInteraction();

    // 4. Start
    loop();
    handleInputLink();
}

function onResize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Mobile Responsiveness (Responsive Globe)
    if (window.innerWidth < 768) {
        CONFIG.nodeSize = 100;       // Smaller images on mobile
        CONFIG.sphereRadius = 140;   // Smaller globe to fit width
    } else {
        CONFIG.nodeSize = 150;
        CONFIG.sphereRadius = 200;
    }
}

// =========================================================================
// Data Handling & Sphere Layout
// =========================================================================

export function updateVisualizer(imageUrls) {
    console.log(`Creating Sphere with ${imageUrls.length} images...`);

    nodes = [];
    // Multi-Layer Sphere Layout (Grid Based)
    const layout = calculateGridSphere(imageUrls.length);

    imageUrls.forEach((url, i) => {
        const point = layout[i];

        const img = new Image();
        img.src = url;

        // Initialize State
        nodes.push({
            baseX: point.x, baseY: point.y, baseZ: point.z,
            x: 0, y: 0, z: 0,
            screenX: 0, screenY: 0, scale: 0,
            layerScale: point.layerScale,
            url: url,
            img: img,
            loaded: false,
            failed: false,
            animScale: 0, targetAnimScale: 1,
            neighbors: [], // Store connections
            // Grid Info
            grid: {
                layer: point.layer,
                row: point.row,
                col: point.col,
                maxRows: point.maxRows,
                maxCols: point.maxCols
            }
        });

        img.onload = () => { nodes[i].loaded = true; };
        img.onerror = () => {
            console.warn(`Failed to load image: ${url}`);
            nodes[i].failed = true;
            nodes[i].loaded = true;
        };
    });

    // 4-Nearest Neighbor Connections (Distance-Based)
    nodes.forEach(node => {
        const layer = node.grid.layer;

        // Get all nodes in the same layer
        const sameLayerNodes = nodes.filter(n => n.grid.layer === layer && n !== node);

        // Calculate distances and sort
        const distances = sameLayerNodes.map(n => {
            const dx = n.baseX - node.baseX;
            const dy = n.baseY - node.baseY;
            const dz = n.baseZ - node.baseZ;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            return { node: n, distance: dist };
        });

        // Sort by distance and take 4 nearest
        distances.sort((a, b) => a.distance - b.distance);
        const nearest4 = distances.slice(0, 4);

        // Store neighbors
        node.neighbors = nearest4.map(item => item.node);
    });
}

// Old neighbor calculation removed in favor of explicit grid linking


function calculateGridSphere(totalImages) {
    const points = [];
    const layerGap = 0.8; // Distance between shells

    let remaining = totalImages;
    let layerIndex = 0;

    while (remaining > 0) {
        if (layerIndex === 0) {
            // Layer 0: The Core (Single Image at Center)
            points.push({
                x: 0, y: 0, z: 0,
                layerScale: 1.0,
                // Grid Metadata
                layer: 0, row: 0, col: 0, maxRows: 1, maxCols: 1,
                isGrid: false
            });
            remaining--;
        } else {
            // Layers > 0: Concentric Shells
            // Capacity grows with Surface Area (r^2) to maintain constant density
            // Formula: ~12 images per unit radius squared (Reduced from 25 to fixes overlap)
            const maxForLayer = Math.floor(12 * layerIndex * layerIndex);
            const count = Math.min(remaining, maxForLayer);

            const layerRadius = layerIndex * layerGap;
            const layerScale = 1.0;

            // --- Density-Aware Grid Logic ---
            // 1. Determine Number of Rows
            // We aim for square aspects, but now columns are variable.
            // Estimate rows based on area. 
            let numRows = Math.floor(Math.sqrt(count));
            if (numRows < 2) numRows = 2; // Min 2 rows for shell

            // 2. Calculate ideal distribution based on circumference (sin(phi))
            const rowCapacities = new Array(numRows).fill(0);
            const rowPhis = new Array(numRows).fill(0);
            let totalCircumference = 0;

            for (let r = 0; r < numRows; r++) {
                // Latitude Phi (0 to PI)
                const phi = Math.PI * (r + 0.5) / numRows;
                rowPhis[r] = phi;

                // Weight = Circumference = 2 * PI * R * sin(phi)
                // We only need sin(phi) for proportionality
                const weight = Math.sin(phi);
                totalCircumference += weight;
            }

            // 3. Assign Columns per Row
            let assignedCount = 0;
            for (let r = 0; r < numRows; r++) {
                const weight = Math.sin(rowPhis[r]);
                // Proportional share of the layer's count
                let cols = Math.floor(count * (weight / totalCircumference));
                // Ensure at least 1 image per row if possible (unless poles are essentially points)
                if (cols < 1) cols = 1;

                rowCapacities[r] = cols;
                assignedCount += cols;
            }

            // 4. Handle Remainder (Distribute to widest rows / middle)
            let diff = count - assignedCount;
            while (diff !== 0) {
                // Determine direction: add or subtract
                const sign = Math.sign(diff);
                // Simply distribute to middle rows where capacity is highest
                const middle = Math.floor(numRows / 2);
                rowCapacities[middle] += sign;
                assignedCount += sign;
                diff -= sign;
            }

            // 5. Generate Points
            for (let r = 0; r < numRows; r++) {
                if (remaining <= 0) break;

                const phi = rowPhis[r];
                const cols = rowCapacities[r];

                // Actual items to place in this row (respecting global remaining)
                // In a perfect shell generation, this matches cols, but we might run out of global images.
                const itemsInRow = Math.min(remaining, cols);

                for (let c = 0; c < itemsInRow; c++) {
                    if (remaining <= 0) break;

                    const theta = 2 * Math.PI * c / itemsInRow;
                    const y = layerRadius * Math.cos(phi);
                    const r_slice = layerRadius * Math.sin(phi);

                    const x = r_slice * Math.sin(theta);
                    const z = r_slice * Math.cos(theta);

                    points.push({
                        x, y, z,
                        layerScale,
                        layer: layerIndex,
                        row: r,
                        col: c,
                        maxRows: numRows,
                        maxCols: itemsInRow, // This row's max cols
                        isGrid: true
                    });
                    remaining--;
                }
            }
        }
        layerIndex++;
    }

    // ===== OUTER LAYER AUTO-ADJUSTMENT (User Request) =====
    // Check if we have multiple layers and need to adjust the outer layer
    if (layerIndex > 2) {  // Need at least 2 layers (core + 1 shell) to have an "outer" layer
        const outerLayerIndex = layerIndex - 1;
        const outerLayerPoints = points.filter(p => p.layer === outerLayerIndex);

        if (outerLayerPoints.length > 0) {
            const capacity = Math.floor(12 * outerLayerIndex * outerLayerIndex);
            const actual = outerLayerPoints.length;
            const fillPercent = (actual / capacity) * 100;

            console.log(`Outer layer (${outerLayerIndex}): ${actual}/${capacity} images (${fillPercent.toFixed(1)}%)`);

            if (fillPercent < 49) {
                // MERGE: Move all outer layer images to previous layer
                console.log("Merging outer layer into previous layer (<49%)");
                outerLayerPoints.forEach(p => p.layer = outerLayerIndex - 1);

            } else if (fillPercent >= 40 && fillPercent <= 70) {
                // BORROW: Take 25% from previous layer
                console.log("Borrowing 25% from previous layer (40-70%)");
                const prevLayerPoints = points.filter(p => p.layer === outerLayerIndex - 1);
                const borrowCount = Math.floor(prevLayerPoints.length * 0.25);

                // Move last 25% to outer layer and redistribute
                for (let i = 0; i < borrowCount && i < prevLayerPoints.length; i++) {
                    const p = prevLayerPoints[prevLayerPoints.length - 1 - i];
                    p.layer = outerLayerIndex;

                    // Recalculate position for outer layer radius
                    const outerRadius = outerLayerIndex * layerGap;
                    const prevRadius = (outerLayerIndex - 1) * layerGap;
                    const scale = outerRadius / prevRadius;

                    p.x *= scale;
                    p.y *= scale;
                    p.z *= scale;
                }
            } else if (fillPercent > 70 && fillPercent < 100) {
                // AUTO-ADJUST: Recalculate distribution for actual count to eliminate blank spots
                console.log(`Auto-adjusting outer layer distribution (${fillPercent.toFixed(1)}%)`);

                const layerRadius = outerLayerIndex * layerGap;
                const count = actual;

                // Recalculate density-aware distribution for ACTUAL count
                let numRows = Math.floor(Math.sqrt(count));
                if (numRows < 2) numRows = 2;

                const rowPhis = [];
                let totalCircumference = 0;
                for (let r = 0; r < numRows; r++) {
                    const phi = Math.PI * (r + 0.5) / numRows;
                    rowPhis.push(phi);
                    totalCircumference += Math.sin(phi);
                }

                const rowCapacities = [];
                let assignedCount = 0;
                for (let r = 0; r < numRows; r++) {
                    const weight = Math.sin(rowPhis[r]);
                    let cols = Math.floor(count * (weight / totalCircumference));
                    if (cols < 1) cols = 1;
                    rowCapacities.push(cols);
                    assignedCount += cols;
                }

                // Distribute remainder
                let diff = count - assignedCount;
                while (diff !== 0) {
                    const sign = Math.sign(diff);
                    const middle = Math.floor(numRows / 2);
                    rowCapacities[middle] += sign;
                    assignedCount += sign;
                    diff -= sign;
                }

                // Reassign positions
                let pointIndex = 0;
                for (let r = 0; r < numRows && pointIndex < outerLayerPoints.length; r++) {
                    const phi = rowPhis[r];
                    const cols = rowCapacities[r];

                    for (let c = 0; c < cols && pointIndex < outerLayerPoints.length; c++) {
                        const p = outerLayerPoints[pointIndex];
                        const theta = 2 * Math.PI * c / cols;
                        const y = layerRadius * Math.cos(phi);
                        const r_slice = layerRadius * Math.sin(phi);

                        p.x = r_slice * Math.sin(theta);
                        p.y = y;
                        p.z = r_slice * Math.cos(theta);
                        p.row = r;
                        p.col = c;
                        p.maxRows = numRows;
                        p.maxCols = cols;

                        pointIndex++;
                    }
                }
            }
            // If exactly 100%, already perfect
        }
    }

    return points;
}

// =========================================================================
// Rendering Engine (Pseudo-3D)
// =========================================================================

function loop() {
    animationId = requestAnimationFrame(loop);

    // Safety check (Fix for "Cannot read properties of null")
    if (!canvas || !ctx) return;

    // 1. Update State
    // Zoom: Instant (No Damping) - User Request "Zooming delay remove kro"
    state.zoom = state.targetZoom;

    // Rotation: Damped
    state.rotation.x += (state.targetRotation.x - state.rotation.x) * CONFIG.damping;
    state.rotation.y += (state.targetRotation.y - state.rotation.y) * CONFIG.damping;

    // Continuous Auto Rotation (User Request)
    if (state.autoRotate) {
        // Adaptive Speed: Slower when zoomed in (User Request)
        // Formula: Base Speed / Zoom (clamped to avoid being too slow or fast)
        // Zoom 1.0 -> Speed 1x
        // Zoom 10.0 -> Speed 0.1x
        // Zoom 0.1 -> Speed 10x (capped)

        let adaptiveFactor = Math.max(0.2, state.zoom); // Don't get infinitely fast at 0 zoom
        let effectiveSpeed = CONFIG.autoRotateSpeed / adaptiveFactor;

        state.targetRotation.y += effectiveSpeed;
    }

    // Canvas clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    // 2. Project Points
    nodes.forEach(node => {
        // Animation update
        node.animScale += (node.targetAnimScale - node.animScale) * 0.1;

        // --- 3D Rotation Math ---
        // Contra-Rotation: Odd layers spin opposite to Even layers
        // This creates a complex machine look and visually isolates layers
        const dir = (node.grid.layer % 2 === 0) ? 1 : -1;
        const rotY = state.rotation.y * dir;

        let x1 = node.baseX * Math.cos(rotY) - node.baseZ * Math.sin(rotY);
        let z1 = node.baseZ * Math.cos(rotY) + node.baseX * Math.sin(rotY);

        let y2 = node.baseY * Math.cos(state.rotation.x) - z1 * Math.sin(state.rotation.x);
        let z2 = z1 * Math.cos(state.rotation.x) + node.baseY * Math.sin(state.rotation.x);

        // Apply Earth Axial Tilt (23.5 degrees) around Z-axis
        const tilt = 23.5 * Math.PI / 180;
        // Standard 2D Rotation matrix on X/Y plane
        let x_tilted = x1 * Math.cos(tilt) - y2 * Math.sin(tilt);
        let y_tilted = x1 * Math.sin(tilt) + y2 * Math.cos(tilt);

        const r = CONFIG.sphereRadius * state.zoom;

        // Final 3D Coordinates
        node.x = x_tilted * r;
        node.y = y_tilted * r;
        node.z = z2 * r;

        // --- Perspective Projection ---
        let scale = CONFIG.perspective / (CONFIG.perspective - node.z);

        if (node.z > CONFIG.perspective - 50) {
            scale = 0; // Cull
        }

        node.scale = scale * state.zoom * node.animScale;

        // 2D Screen Coords
        node.screenX = cx + node.x * scale;
        node.screenY = cy + node.y * scale;
    });

    // 3. Z-Sorting
    nodes.sort((a, b) => a.z - b.z);

    // 4. Draw Connections
    drawConnections();

    // 5. Draw Nodes
    drawNodes();

    // 6. Draw UI (Zoom Level)
    if (CONFIG.showZoomLevel) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`Zoom: ${state.zoom.toFixed(2)}x`, canvas.width - 20, canvas.height - 20);
    }
}

function drawConnections() {
    ctx.lineWidth = 2.5; // Thicker lines (Requested: Bold)

    for (let i = 0; i < nodes.length; i++) {
        const n1 = nodes[i];
        if (n1.z < 0 || !n1.loaded) continue;

        if (n1.neighbors) {
            n1.neighbors.forEach(n2 => {
                if (!n2) return;

                // Geometry Checks
                const dx = n2.screenX - n1.screenX;
                const dy = n2.screenY - n1.screenY;

                // Draw Line (Bold Dark White - Touching Images)
                // No gaps calculated, direct connection center-to-center
                // This ensures lines "touch" beneath the images (which are drawn on top)

                ctx.beginPath();
                // "Bold Dark White" interpreted as high opacity light grey
                ctx.strokeStyle = 'rgba(220, 220, 220, 0.8)';
                ctx.moveTo(n1.screenX, n1.screenY);
                ctx.lineTo(n2.screenX, n2.screenY);
                ctx.stroke();

                // Draw Dots at ends (White) matching line ends (center of nodes)
                // This adds a "joint" look
                ctx.fillStyle = '#ffffff';

                ctx.beginPath();
                ctx.arc(n1.screenX, n1.screenY, 3, 0, Math.PI * 2);
                ctx.fill();

                ctx.beginPath();
                ctx.arc(n2.screenX, n2.screenY, 3, 0, Math.PI * 2);
                ctx.fill();
            });
        }
    }
}

function drawNodes() {
    nodes.forEach(node => {
        if (!node.loaded) return;

        // Calculate Scale
        const size = CONFIG.nodeSize * node.scale * (node.layerScale || 1.0);
        if (size <= 0) return;

        // --- 3D Orientation (Facing Direction) ---
        // "Right face Right" -> Width squashes as x moves away from center
        // "Top face Up" -> Height squashes as y moves away from center

        const sphereR = CONFIG.sphereRadius * state.zoom;
        const normX = node.x / sphereR;
        const normY = node.y / sphereR;

        // Calculate foreshortening (Cosine of angle)
        const foreshortenX = Math.sqrt(Math.max(0.1, 1 - (normX * normX)));
        const foreshortenY = Math.sqrt(Math.max(0.1, 1 - (normY * normY)));

        const drawW = size * foreshortenX;
        const drawH = size * foreshortenY;

        // Draw Image or Placeholder
        ctx.save();

        // Clip circle (which becomes ellipse due to squash)
        ctx.beginPath();
        ctx.ellipse(node.screenX, node.screenY, drawW / 2, drawH / 2, 0, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        if (node.failed) {
            // Draw gradient placeholder for failed images
            const grd = ctx.createRadialGradient(node.screenX, node.screenY, 0, node.screenX, node.screenY, Math.max(drawW, drawH) / 2);
            grd.addColorStop(0, "#ff9a9e");
            grd.addColorStop(1, "#fad0c4");
            ctx.fillStyle = grd;
            ctx.fillRect(node.screenX - drawW / 2, node.screenY - drawH / 2, drawW, drawH);
        } else {
            try {
                ctx.drawImage(node.img, node.screenX - drawW / 2, node.screenY - drawH / 2, drawW, drawH);
            } catch (e) {
                // Fallback if drawImage fails weirdly
                ctx.fillStyle = "#ccc";
                ctx.fillRect(node.screenX - drawW / 2, node.screenY - drawH / 2, drawW, drawH);
            }
        }
        ctx.restore();
    });
}

// =========================================================================
// Interaction
// =========================================================================

function setupInteraction() {
    // --- Drag to Rotate ---
    const startDrag = (x, y) => {
        state.isDragging = true;
        // detailed-update: autoRotate remains true for continuous rotation
        state.lastMouse = { x, y };
    };

    const moveDrag = (x, y) => {
        updateHover(x, y);

        if (state.isDragging) {
            const dx = x - state.lastMouse.x;
            const dy = y - state.lastMouse.y;

            // Inverted Rotation Logic (Opposite of Swipe)
            state.targetRotation.y -= dx * 0.01; // Inverted X-axis swipe controls Y-rotation
            state.targetRotation.x -= dy * 0.01; // Inverted Y-axis swipe controls X-rotation

            // Unlocked X-Rotation (User Request: "Apne center pr charo trf ghoome")
            // No clamping strictly required.
            // state.targetRotation.x = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, state.targetRotation.x));

            state.lastMouse = { x, y };
        }
    };

    const endDrag = () => {
        state.isDragging = false;
    };

    // Listeners
    canvas.addEventListener('mousedown', e => startDrag(e.clientX, e.clientY));
    window.addEventListener('mousemove', e => moveDrag(e.clientX, e.clientY));
    window.addEventListener('mouseup', endDrag);

    // Touch Handling (Force 1-Finger Rotate, 2-Finger Zoom)
    let touchState = 'IDLE';
    let initialPinchDist = 0;

    // Tap Detection Vars
    let touchStartTime = 0;
    let touchStartPos = { x: 0, y: 0 };

    canvas.addEventListener('touchstart', e => {
        e.preventDefault();

        if (e.touches.length === 1) {
            touchState = 'ROTATE';
            touchStartTime = Date.now();
            touchStartPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            startDrag(e.touches[0].clientX, e.touches[0].clientY);
        } else if (e.touches.length === 2) {
            touchState = 'ZOOM';
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            initialPinchDist = Math.hypot(dx, dy);
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', e => {
        e.preventDefault();

        if (touchState === 'ROTATE' && e.touches.length === 1) {
            moveDrag(e.touches[0].clientX, e.touches[0].clientY);

        } else if (touchState === 'ZOOM' && e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.hypot(dx, dy);

            if (initialPinchDist > 0) {
                const delta = dist / initialPinchDist;
                // 20x Sensitivity Increase (User requested: "20 guna badha do")
                // Previous: 0.1
                // New: 0.1 * 20 = 2.0
                const mult = 1 + (delta - 1) * 2.0;
                state.targetZoom *= mult;
                state.targetZoom = Math.max(CONFIG.minZoom, Math.min(CONFIG.maxZoom, state.targetZoom));
            }
            initialPinchDist = dist;
        }
    }, { passive: false });

    window.addEventListener('touchend', e => {
        if (e.touches.length === 0) {
            touchState = 'IDLE';
            endDrag();

            // Detect Tap (Short duration + minimal movement)
            const duration = Date.now() - touchStartTime;
            const dist = Math.hypot(
                state.lastMouse.x - touchStartPos.x,
                state.lastMouse.y - touchStartPos.y
            );

            if (duration < 300 && dist < 10) {
                // It's a tap! explicit hit test
                const tappedNode = findNodeAt(touchStartPos.x, touchStartPos.y);
                if (tappedNode && onImageClickCallback) {
                    onImageClickCallback(tappedNode.url);
                }
            }
        } else if (e.touches.length === 1) {
            touchState = 'ROTATE';
            startDrag(e.touches[0].clientX, e.touches[0].clientY);
        }
    });

    // Zoom
    window.addEventListener('wheel', e => {
        e.preventDefault();
        const delta = e.deltaY;
        const zoomFactor = 1.1;

        if (delta < 0) state.targetZoom *= zoomFactor;
        else state.targetZoom /= zoomFactor;

        state.targetZoom = Math.max(CONFIG.minZoom, Math.min(CONFIG.maxZoom, state.targetZoom));
    }, { passive: false });

    // Click
    canvas.addEventListener('click', e => {
        if (state.hoveredNode && onImageClickCallback) {
            onImageClickCallback(state.hoveredNode.url);
        }
    });
}

function findNodeAt(mx, my) {
    let found = null;
    for (let i = nodes.length - 1; i >= 0; i--) {
        const node = nodes[i];
        // Skip hidden nodes (simple culling)
        if (node.scale < 0.5) continue;

        const dx = mx - node.screenX;
        const dy = my - node.screenY;
        // Hit testing - relax threshold slightly for easier tapping
        const r = (CONFIG.nodeSize * node.scale * (node.layerScale || 1)) / 1.5;

        // Give priority to closer nodes (larger scale) implicitly by loop order (z-sort done in loop? No, nodes sorted by Z in loop. 
        // We iterate backwards, so likely catching front nodes first if they were sorted?
        // Actually nodes are sorted by Z for drawing (back to front). 
        // So iterating backwards (front to back) is correct for hit testing!

        if (dx * dx + dy * dy < r * r) {
            found = node;
            break; // Found the top-most
        }
    }
    return found;
}

function updateHover(mx, my) {
    if (state.isDragging) {
        state.hoveredNode = null;
        document.body.style.cursor = 'grabbing';
        return;
    }

    const found = findNodeAt(mx, my);

    if (found !== state.hoveredNode) {
        state.hoveredNode = found;
        document.body.style.cursor = found ? 'pointer' : 'grab';
    }
}

async function handleInputLink() {
    const linkInput = document.getElementById('photo-link').value;
    const generateBtn = document.getElementById('generate-btn');
    let imagesToLoad = [...defaultImages];

    if (linkInput.includes('photos.google.com') || linkInput.includes('goo.gl')) {
        const loadingOverlay = document.getElementById('loading-overlay');
        const loadingStatus = document.getElementById('loading-status');
        loadingOverlay.classList.remove('hidden-modal');
        loadingStatus.textContent = 'Extracting photos from Google Photos...';

        generateBtn.innerText = "Extracting Photos...";
        generateBtn.disabled = true;

        try {
            const scrapedImages = await scrapeGooglePhotos(linkInput);
            if (scrapedImages.length > 0) {
                loadingStatus.textContent = `Found ${scrapedImages.length} images! Building globe...`;
                imagesToLoad = scrapedImages;
            } else {
                console.warn("No images found. Falling back to default demo images.");
            }
        } catch (err) {
            console.error("Scraping failed:", err);
        } finally {
            loadingOverlay.classList.add('hidden-modal');

            generateBtn.innerText = "Generate Globe";
            generateBtn.disabled = false;

            if (imagesToLoad.length > 0) {
                const saveBtn = document.getElementById('save-memory-btn');
                if (saveBtn) saveBtn.classList.remove('hidden-ui');

                // Firestore Persistence
                // Firestore Persistence (Non-blocking)
                const user = auth.currentUser;
                if (user) {
                    // Do not await this. Let it run in background.
                    setDoc(doc(db, "users", user.uid), {
                        lastLink: linkInput,
                        lastUpdated: new Date()
                    }, { merge: true })
                        .then(() => console.log("Link saved to Firestore"))
                        .catch(e => console.error("Failed to save link to Firestore:", e));
                }
            }
        }

    } else if (linkInput.length > 10 && (linkInput.includes('.jpg') || linkInput.includes('.png'))) {
        const customUrls = linkInput.split(',').map(s => s.trim()).filter(s => s.length > 0);
        if (customUrls.length > 0) {
            imagesToLoad = customUrls;
        }
    }

    if (imagesToLoad.length > 0) {
        generateBtn.innerText = "Selecting Best Image...";
        try {
            const checkCount = Math.min(imagesToLoad.length, 15);
            const candidates = imagesToLoad.slice(0, checkCount);

            const getSize = (url) => new Promise((resolve) => {
                const img = new Image();
                img.onload = () => resolve({ url, pixels: img.naturalWidth * img.naturalHeight });
                img.onerror = () => resolve({ url, pixels: 0 });
                img.src = url;
            });

            const results = await Promise.all(candidates.map(url => getSize(url)));
            results.sort((a, b) => b.pixels - a.pixels);
            const bestUrl = results[0].url;

            if (bestUrl) {
                imagesToLoad = imagesToLoad.filter(u => u !== bestUrl);
                imagesToLoad.unshift(bestUrl);
            }
        } catch (e) {
            console.warn("Skipping resolution check:", e);
        }
    }

    updateVisualizer(imagesToLoad);
}

async function scrapeGooglePhotos(albumUrl) {
    const proxies = [
        {
            url: (u) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
            type: 'text'
        },
        {
            url: (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
            type: 'text'
        }
    ];

    for (const proxy of proxies) {
        const proxyUrl = proxy.url(albumUrl);
        console.log(`Trying proxy (${proxy.type}):`, proxyUrl);

        try {
            const response = await fetch(proxyUrl, { cache: 'no-store' });

            if (!response.ok) {
                console.warn(`Proxy failed (${response.status}): ${proxyUrl}`);
                continue;
            }

            const text = await response.text();

            // Multiple regex patterns to catch various URL formats
            const patterns = [
                /\"(https:\/\/lh3\.googleusercontent\.com\/[^\"]+)\"/g,
                /\"(https:\/\/photos\.fife\.usercontent\.google\.com\/[^\"]+)\"/g,
                /[\"\\'](https:\/\/[^\"\']*googleusercontent[^\"\']+)[\"\\']/g,
                /url\s*=\s*[\"\']?(https:\/\/[^\"\'>\s]*googleusercontent[^\"\'>\s]+)[\"\']?/gi
            ];

            const uniqueUrls = new Set();

            // Try all regex patterns
            for (const regex of patterns) {
                let match;
                while ((match = regex.exec(text)) !== null) {
                    const url = match[1];
                    // Google Photos Specific Filters
                    if (url && (url.includes('lh3.googleusercontent.com') || url.includes('photos.fife.usercontent.google.com'))) {
                        if (url.length > 15) uniqueUrls.add(url);
                    }
                }
            }

            const results = Array.from(uniqueUrls).map(url => {
                // Ensure High Res
                const cleanUrl = url.replace(/=[^=]*$/, '');
                // Use WSrv as image proxy/resizer if needed, or direct
                return `https://wsrv.nl/?url=${encodeURIComponent(cleanUrl)}&w=1024&h=1024&fit=cover`;
            });

            if (results.length > 0) {
                console.log(`Success! Found ${results.length} images via ${proxyUrl}`);
                return results;
            }
        } catch (err) {
            console.warn("Proxy attempt error:", err);
        }
    }
    console.error("All proxies failed or no visuals found.");
    return [];
}

export function destroyVisualizer() {
    console.log("Destroying Visualizer...");
    if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }

    if (canvas) {
        // Remove canvas-bound listeners strictly
        if (typeof handleMouseDown !== 'undefined') canvas.removeEventListener('mousedown', handleMouseDown);
        if (typeof handleTouchStart !== 'undefined') canvas.removeEventListener('touchstart', handleTouchStart);
        if (typeof handleTouchMove !== 'undefined') canvas.removeEventListener('touchmove', handleTouchMove);
        if (typeof handleClick !== 'undefined') canvas.removeEventListener('click', handleClick);

        canvas.remove();
        canvas = null;
    }

    // Remove global listeners
    window.removeEventListener('resize', onResize);
    if (typeof handleMouseMove !== 'undefined') window.removeEventListener('mousemove', handleMouseMove);
    if (typeof handleMouseUp !== 'undefined') window.removeEventListener('mouseup', handleMouseUp);
    if (typeof handleTouchEnd !== 'undefined') window.removeEventListener('touchend', handleTouchEnd);
    if (typeof handleWheel !== 'undefined') window.removeEventListener('wheel', handleWheel);
}
