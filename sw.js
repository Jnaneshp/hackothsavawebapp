// ===== SW.JS - FIXED VERSION =====

const CACHE_NAME = 'realmeta-v4';
const FILES_TO_CACHE = [
    '/',
    'index.html',
    'style.css',
    'app.js',
    'cache.js',
    'lottie/loading-animation.json',
    'lottie/scanning-animation.json',
    'lottie/starry.json',
];

// ===== 1. INSTALL - Cache local files only =====
self.addEventListener('install', (event) => {
    console.log('⚙️ Service Worker installing...');
    
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('🔒 Caching app files...');
                return cache.addAll(FILES_TO_CACHE);
            })
            .catch(err => {
                console.error('❌ Cache error:', err);
            })
    );
    
    self.skipWaiting();
});

// ===== 2. ACTIVATE - Delete old caches =====
self.addEventListener('activate', (event) => {
    console.log('✅ Service Worker activating...');
    
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('🗑️ Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    
    self.clients.claim();
});

// ===== 3. FETCH - Smart routing =====
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    
    // ✅ EXTERNAL APIs - Let them pass through (no caching)
    const isExternal = (
        url.hostname.includes('realmeta-backend') ||
        url.hostname.includes('localhost') && url.port !== location.port ||
        url.hostname.includes('127.0.0.1') && url.port !== location.port ||
        url.hostname.includes('onrender.com') ||
        url.hostname.includes('googleapis.com') ||
        url.hostname.includes('groq.com')
    );
    
    if (isExternal) {
        // External API - fetch from network only
        event.respondWith(
            fetch(request)
                .catch(() => {
                    console.log('📴 Offline - API unavailable:', url.hostname);
                    return new Response(JSON.stringify({ error: 'Offline' }), {
                        status: 503,
                        headers: { 'Content-Type': 'application/json' }
                    });
                })
        );
        return;
    }
    
    // ✅ LOCAL FILES - Cache first strategy
    event.respondWith(
        caches.match(request)
            .then((cachedResponse) => {
                if (cachedResponse) {
                    console.log('📦 Serving from cache:', request.url);
                    return cachedResponse;
                }
                
                // Not in cache - fetch from network
                return fetch(request)
                    .then((networkResponse) => {
                        // Only cache successful GET requests
                        if (request.method === 'GET' && networkResponse.status === 200) {
                            const responseClone = networkResponse.clone();
                            caches.open(CACHE_NAME).then((cache) => {
                                cache.put(request, responseClone);
                            });
                        }
                        return networkResponse;
                    })
                    .catch((error) => {
                        console.log('📴 Offline - file unavailable:', request.url);
                        return new Response('Offline', { status: 503 });
                    });
            })
    );
});
