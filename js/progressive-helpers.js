// Helper functions for progressive globe building

async function buildInitialGlobe(imagesToLoad, generateBtn) {
    // Prioritize Highest Resolution Image for Center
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
                console.log("Best Center Image Found:", bestUrl, "Pixels:", results[0].pixels);
                imagesToLoad = imagesToLoad.filter(u => u !== bestUrl);
                imagesToLoad.unshift(bestUrl);
            }
        } catch (e) {
            console.warn("Skipping resolution check:", e);
        }
    }

    generateBtn.innerText = "Building Globe...";
    createExplosionImages(imagesToLoad);

    const saveBtn = document.getElementById('save-memory-btn');
    if (saveBtn) saveBtn.classList.remove('hidden-ui');
}

async function continueBackgroundExtraction(linkInput, generateBtn) {
    let retryCount = 1; // Start from 1 since we already did first attempt
    const maxRetries = 10;

    while (continuousExtracting && retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds

        try {
            const scrapedImages = await scrapeGooglePhotos(linkInput);
            let newImagesFound = 0;
            const newImages = [];

            scrapedImages.forEach(img => {
                if (!extractedImageSet.has(img)) {
                    extractedImageSet.add(img);
                    newImages.push(img);
                    newImagesFound++;
                }
            });

            console.log(`Background attempt ${retryCount + 1}: Found ${newImagesFound} new images | Total: ${extractedImageSet.size}`);

            // Add new images to globe dynamically
            if (newImages.length > 0) {
                addImagesToGlobe(newImages);
                generateBtn.innerText = `Globe Ready! (${extractedImageSet.size} images, still searching...)`;
            }

            retryCount++;

        } catch (err) {
            console.error(`Background extraction attempt ${retryCount + 1} failed:`, err);
            retryCount++;
        }
    }

    generateBtn.innerText = `Globe Complete! (${extractedImageSet.size} images)`;
    generateBtn.disabled = false;
    continuousExtracting = false;
    localStorage.setItem('lastGooglePhotosLink', linkInput);
}

function addImagesToGlobe(newImages) {
    // Add new images as an additional outer layer
    const loader = new THREE.TextureLoader();
    const currentLayerCount = imageNodes.length;
    const newLayerIndex = Math.floor(currentLayerCount / 20) + 1;

    // Calculate radius for new layer
    const baseRadius = 10;
    const radiusIncrement = 7.5;
    const newRadius = baseRadius + (newLayerIndex * radiusIncrement);

    // Distribute new images on new layer
    const points = getFibonacciSpherePoints(newImages.length, newRadius);

    newImages.forEach((url, idx) => {
        createImageMesh(url, points[idx], loader, newLayerIndex, idx);
    });

    console.log(`Added ${newImages.length} images to new layer ${newLayerIndex} at radius ${newRadius}`);
}
