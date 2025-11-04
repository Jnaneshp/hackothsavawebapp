// 2. Wait for the entire page to load
document.addEventListener('DOMContentLoaded', () => {

    // --- PAGE ELEMENTS ---
    const loadingPage = document.getElementById('loading-page');
    const scannerPage = document.getElementById('scanner-page');
    const videoElement = document.getElementById('webcam-feed');
    const backButton = document.getElementById('back-to-scanner-btn');
    const infoTitle = document.getElementById('info-title');
    const infoArtist = document.getElementById('info-artist');
    const infoDescription = document.getElementById('info-description');
    const playAudioBtn = document.getElementById('play-audio-btn');
    const capturedImageElement = document.getElementById('captured-image');

    // --- ✨ RATING & FEEDBACK WIDGET ELEMENTS ✨ ---
    const ratingWidget = document.getElementById('rating-widget');
    const feedbackWidget = document.getElementById('feedback-widget'); // Added feedback widget

    // --- Button Elements ---
    const scanImageBtn = document.getElementById('scan-image-btn');
    const scanQrBtn = document.getElementById('scan-qr-btn');

    // --- APP STATE ---
    let model;
    let isScanning = false;
    let capturedImageData = null;
    let currentSpeech = null;
    let isAudioPlaying = false;
    
    // --- ✨ ANALYTICS STATE VARIABLES ✨ ---
    let dwellStartTime = null;
    let currentPaintingIdForAnalytics = null;

    // --- Backend API URLs ---
    const CLASSIFY_API = 'https://realmeta-backend-1.onrender.com/api/classify';
    const SEARCH_PAINTING_API = 'https://backend-02-reru.onrender.com/api/paintings/search';

    // This is our main "app start" function
    function initApp() {
        showPage('loading-page');

        setTimeout(() => {
            showPage('scanner-page');
            startCamera(); 
            loadMLModel();
        }, 3000); 
    }

    async function startCamera() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: 'environment' }
            });
            videoElement.srcObject = stream;
            
            videoElement.addEventListener('loadedmetadata', () => {
                videoElement.play();
                console.log("📹 Camera stream playing.");
            });

        } catch (error) {
            console.error('❌ Error accessing camera:', error);
            document.querySelector('.scanner-instruction').textContent = "Camera access denied. Please enable camera in settings.";
        }
    }

    async function loadMLModel() {
        console.log("⏳ Loading ML model (placeholder)...");
        
        setTimeout(() => {
            model = true; 
            console.log("✅ Model loaded.");
        }, 1000); 
    }

    // Function to capture image from video
    function captureImage() {
        const canvas = document.createElement('canvas');
        canvas.width = videoElement.videoWidth;
        canvas.height = videoElement.videoHeight;
        
        const context = canvas.getContext('2d');
        context.drawImage(videoElement, 0, 0);
        
        capturedImageData = canvas.toDataURL('image/jpeg', 0.8);
        console.log('✅ Image captured successfully!');
        console.log('📊 Image size:', capturedImageData.length, 'bytes');
        
        return capturedImageData;
    }

    // --- Send image to Classification API ---
    async function sendImageToClassify(imageData) {
        try {
            console.log('🔄 Converting image to blob...');
            
            // Convert base64 to Blob
            const byteString = atob(imageData.split(',')[1]);
            const mimeString = imageData.split(',')[0].match(/:(.*?);/)[1];
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            
            for (let i = 0; i < byteString.length; i++) {
                ia[i] = byteString.charCodeAt(i);
            }
            
            const blob = new Blob([ab], { type: mimeString });
            
            // Create FormData and append image
            const formData = new FormData();
            formData.append('image', blob, 'captured.jpg');
            
            console.log('📤 Sending image to Classification API...');
            console.log('🔗 API URL:', CLASSIFY_API);
            
            const response = await fetch(CLASSIFY_API, {
                method: 'POST',
                body: formData
            });

            console.log('📊 Response status:', response.status);

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const apiData = await response.json();
            console.log('✅ Classification API response:', apiData);
            
            return apiData;

        } catch (error) {
            console.error('❌ Error sending image to Classification API:', error);
            throw error;
        }
    }

    // --- Main function to fetch painting info from backend ---
    async function fetchPaintingInfoFromBackend(imageData) {
        try {
            // Send image to Classification API
            const apiData = await sendImageToClassify(imageData);
            
            if (!apiData) {
                throw new Error('No response from API');
            }

            if (apiData.status !== 'success') {
                throw new Error(apiData.message || 'API failed');
            }

            console.log('📋 API data received:', apiData);

            // Extract painting details from response
            if (apiData.artworkDetails) {
                showPaintingInfoFromBackend(apiData.artworkDetails);
                return;
            }

            throw new Error('No artwork details found');

        } catch (error) {
            console.error('❌ Error fetching painting info:', error);
            alert('❌ Error: ' + error.message);
            isScanning = false;
            scanImageBtn.textContent = '📷 Scan Image';
            scanImageBtn.disabled = false;
        }
    }

    // --- Display painting info from backend response (FIXED - SHOWS ALL DESCRIPTIONS) ---
    function showPaintingInfoFromBackend(paintingData) {
        try {
            const title = paintingData.title || 'Unknown Artwork';
            const artist = paintingData.artist || 'Unknown Artist';
            
            // ✅ COMBINE ALL DESCRIPTIONS
            const fullDescription = [
                paintingData.description,
                paintingData.historical_context ? `\n\nHistorical Context: ${paintingData.historical_context}` : '',
                paintingData.artistic_technique ? `\n\nArtistic Technique: ${paintingData.artistic_technique}` : '',
                paintingData.significance ? `\n\nSignificance: ${paintingData.significance}` : ''
            ].filter(text => text).join('');

            infoTitle.textContent = title;
            infoArtist.textContent = artist;
            infoDescription.textContent = fullDescription;

            // Display captured image
            if (capturedImageData) {
                capturedImageElement.src = capturedImageData;
                console.log('🖼 Displaying captured image');
            }

            // --- ✨ ADDED RATING, FEEDBACK & ANALYTICS ✨ ---
            // Sanitize the title to use as a Firebase-safe ID
            const paintingId = title.replace(/\s+/g, '_').replace(/[.#$/\[\]]/g, '').toLowerCase();
            const paintingName = title;
            
            // 1. Setup Rating & Feedback Widgets
            if (typeof setupRatingWidget === 'function') {
                setupRatingWidget(paintingId, paintingName);
            } else {
                console.error("rating.js (setupRatingWidget) is not loaded yet.");
            }
            
            // 2. Start Dwell Time Timer & Log Scan Event
            currentPaintingIdForAnalytics = paintingId;
            dwellStartTime = Date.now();
            if (typeof logScanEvent === 'function') {
                logScanEvent(paintingId, paintingName);
            } else {
                console.error("rating.js (logScanEvent) is not loaded yet.");
            }
            // --- END OF NEW FEATURES CALL ---

            console.log('✅ Showing painting info:', { title, artist });
            showPage('info-page');
            isScanning = false;
            scanImageBtn.textContent = '📷 Scan Image';
            scanImageBtn.disabled = false;

        } catch (error) {
            console.error('❌ Error displaying painting info:', error);
            alert('❌ Error displaying painting information.');
            isScanning = false;
            scanImageBtn.textContent = '📷 Scan Image';
            scanImageBtn.disabled = false;
        }
    }

    // --- Text-to-Speech Function ---
    function playAudioGuide() {
        const SpeechSynthesisUtterance = window.SpeechSynthesisUtterance || window.webkitSpeechSynthesisUtterance;
        
        if (!SpeechSynthesisUtterance) {
            alert('Your browser does not support audio guide. Please use Chrome, Edge, or Safari.');
            return;
        }

        if (isAudioPlaying) {
            window.speechSynthesis.cancel();
            isAudioPlaying = false;
            playAudioBtn.textContent = '▶ Play Audio Guide';
            console.log('🔇 Audio stopped');
            return;
        }

        const textToRead = `${infoTitle.textContent}. By ${infoArtist.textContent}. ${infoDescription.textContent}`;
        const utterance = new SpeechSynthesisUtterance(textToRead);
        
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.volume = 1;
        utterance.lang = 'en-US';

        utterance.onstart = () => {
            isAudioPlaying = true;
            playAudioBtn.textContent = '⏸ Stop Audio';
            console.log('🔊 Audio guide started');
        };

        utterance.onend = () => {
            isAudioPlaying = false;
            playAudioBtn.textContent = '▶ Play Audio Guide';
            console.log('✅ Audio guide finished');
        };

        utterance.onerror = (event) => {
            console.error('❌ Speech synthesis error:', event.error);
            isAudioPlaying = false;
            playAudioBtn.textContent = '▶ Play Audio Guide';
        };

        window.speechSynthesis.speak(utterance);
    }

    // --- Audio Button Event Listener ---
    playAudioBtn.addEventListener('click', playAudioGuide);

    // --- Scan Image Button ---
    scanImageBtn.addEventListener('click', async () => {
        if (isScanning) return;
        
        isScanning = true;
        console.log('🔍 Scanning Image...');
        
        try {
            captureImage();
            scanImageBtn.textContent = '📷 Processing...';
            scanImageBtn.disabled = true;
            
            await fetchPaintingInfoFromBackend(capturedImageData);
            
        } catch (error) {
            console.error('❌ Error in scan:', error);
            scanImageBtn.textContent = '📷 Scan Image';
            scanImageBtn.disabled = false;
            isScanning = false;
            alert('❌ Scan failed. Please try again.');
        }
    });

    // --- QR Code Scanner Function ---
    async function scanQRCodeFromVideo() {
        return new Promise((resolve, reject) => {
            let scanAttempts = 0;
            const maxAttempts = 30;
            
            function attemptScan() {
                if (scanAttempts >= maxAttempts) {
                    scanQrBtn.textContent = '📱 Scan QR';
                    scanQrBtn.disabled = false;
                    isScanning = false;
                    alert('❌ No QR code detected. Try again.');
                    reject('No QR code found');
                    return;
                }
                
                const canvas = document.createElement('canvas');
                canvas.width = videoElement.videoWidth;
                canvas.height = videoElement.videoHeight;
                
                const context = canvas.getContext('2d');
                context.drawImage(videoElement, 0, 0);
                
                const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
                
                if (typeof jsQR !== 'undefined') {
                    const code = jsQR(imageData.data, imageData.width, imageData.height);
                    
                    if (code) {
                        console.log('✅ QR Code found:', code.data);
                        handleQRCodeResult(code.data);
                        resolve();
                        return;
                    }
                }
                
                scanAttempts++;
                console.log('📊 QR scan attempt', scanAttempts, '...');
                setTimeout(attemptScan, 100);
            }
            
            attemptScan();
        });
    }

    // --- Handle QR Code Result ---
    async function handleQRCodeResult(qrData) {
        try {
            const paintingName = qrData;
            console.log('🎯 Scanned painting name:', paintingName);
            
            const paintings = JSON.parse(localStorage.getItem('paintings')) || [];
            const painting = paintings.find(p => 
                p.name && p.name.toLowerCase() === paintingName.toLowerCase()
            );
            
            if (painting) {
                console.log('✅ Found painting in cache:', painting);
                showPaintingFromDatabase(painting);
                return;
            }
            
            console.log('⏳ Not in cache, fetching from backend...');
            await fetchPaintingByName(paintingName);
            
        } catch (error) {
            console.error('❌ Error handling QR code:', error);
            isScanning = false;
            scanQrBtn.textContent = '📱 Scan QR';
            scanQrBtn.disabled = false;
        }
    }

    // --- Fetch painting by NAME from backend ---
    async function fetchPaintingByName(name) {
        try {
            console.log('🌐 Fetching from backend:', name);
            
            const response = await fetch(
                `${SEARCH_PAINTING_API}?name=${encodeURIComponent(name)}`
            );
            
            if (!response.ok) {
                throw new Error(`Backend error: ${response.status}`);
            }
            
            const painting = await response.json();
            console.log('✅ Got painting:', painting);
            
            if (painting && painting.name) {
                showPaintingFromDatabase(painting);
                if (typeof logScan === 'function') {
                    logScan(painting._id);
                }
                return painting;
            }
            
            throw new Error('Invalid painting data');
            
        } catch (err) {
            console.error('❌ Error fetching painting by name:', err);
            alert('❌ Painting not found. Make sure it\'s added to admin dashboard!');
            isScanning = false;
            scanQrBtn.textContent = '📱 Scan QR';
            scanQrBtn.disabled = false;
            return null;
        }
    }

    // --- Display painting from database ---
    function showPaintingFromDatabase(painting) {
        try {
            const title = painting.name || painting.title || 'Unknown Artwork';
            const artist = painting.artist || painting.artist_name || 'Unknown Artist';
            const description = painting.description || 'No description available';

            infoTitle.textContent = title;
            infoArtist.textContent = artist;
            infoDescription.textContent = description;

            if (painting.image) {
                capturedImageElement.src = painting.image;
                console.log('🖼 Displaying painting image from database');
            } else {
                capturedImageElement.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect fill="%23333" width="100" height="100"/%3E%3C/svg%3E';
            }

            // --- ✨ ADDED RATING, FEEDBACK & ANALYTICS ✨ ---
            const paintingId = painting._id; // This is a perfect ID
            const paintingName = title;
            
            // 1. Setup Rating & Feedback Widgets
            if (typeof setupRatingWidget === 'function') {
                setupRatingWidget(paintingId, paintingName);
            } else {
                console.error("rating.js (setupRatingWidget) is not loaded yet.");
            }
            
            // 2. Start Dwell Time Timer & Log Scan Event
            currentPaintingIdForAnalytics = paintingId;
            dwellStartTime = Date.now();
            if (typeof logScanEvent === 'function') {
                logScanEvent(paintingId, paintingName);
            } else {
                console.error("rating.js (logScanEvent) is not loaded yet.");
            }
            // --- END OF NEW FEATURES CALL ---

            console.log('✅ Showing painting from database:', { title, artist });
            showPage('info-page');
            isScanning = false;
            scanQrBtn.textContent = '📱 Scan QR';
            scanQrBtn.disabled = false;

        } catch (error) {
            console.error('❌ Error displaying painting:', error);
            alert('❌ Error displaying painting information.');
            isScanning = false;
            scanQrBtn.textContent = '📱 Scan QR';
            scanQrBtn.disabled = false;
        }
    }

    // --- Scan QR Button Handler ---
    scanQrBtn.addEventListener('click', async () => {
        if (isScanning) return;
        
        isScanning = true;
        console.log('🔍 Scanning QR Code...');
        scanQrBtn.textContent = '📱 Scanning...';
        scanQrBtn.disabled = true;
        
        try {
            await scanQRCodeFromVideo();
        } catch (error) {
            console.error('❌ Error in QR scan:', error);
            scanQrBtn.textContent = '📱 Scan QR';
            scanQrBtn.disabled = false;
            isScanning = false;
        }
    });

    // Back button event listener
    backButton.addEventListener('click', () => {
        isScanning = false;
        if (isAudioPlaying) {
            window.speechSynthesis.cancel();
            isAudioPlaying = false;
            playAudioBtn.textContent = '▶ Play Audio Guide';
        }
        
        // --- ✨ ADDED RATING, FEEDBACK & ANALYTICS RESET ✨ ---
        
        // 1. Stop Dwell Time Timer & Save
        if (dwellStartTime && currentPaintingIdForAnalytics) {
            const dwellTimeSeconds = Math.round((Date.now() - dwellStartTime) / 1000);
            if (typeof saveDwellTime === 'function') {
                saveDwellTime(currentPaintingIdForAnalytics, dwellTimeSeconds);
            }
            // Reset analytics vars
            dwellStartTime = null;
            currentPaintingIdForAnalytics = null;
        }

        // 2. Hide Rating Widget
        if (ratingWidget) {
            ratingWidget.style.display = 'none';
        }

        // 3. Hide Feedback Widget
        if (feedbackWidget) {
            feedbackWidget.style.display = 'none';
        }
        // --- END OF NEW FEATURES RESET ---
        
        showPage('scanner-page');
    });

    // Helper function to switch pages
    function showPage(pageId) {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });

        const pageToShow = document.getElementById(pageId);
        if (pageToShow) {
            pageToShow.classList.add('active');
        }
    }

    // Run the app!
    initApp();
});

