// ===== CACHE.JS - PWA OFFLINE CACHING =====
// Fetches paintings from admin backend and caches for offline use

const API_URL = 'https://backend-02-reru.onrender.com/api/paintings/all';
// For production, change to: 'https://your-admin-backend.com/api/paintings/all'

// ===== FETCH PAINTINGS FROM BACKEND =====
async function fetchPaintingsFromBackend() {
  try {
    console.log('📥 Fetching paintings from backend...');
    console.log('🔗 URL:', API_URL);
    
    const response = await fetch(API_URL);
    
    if (!response.ok) {
      throw new Error(`Backend error: ${response.status}`);
    }
    
    const result = await response.json();
    console.log('✅ Received from backend:', result.count, 'paintings');
    
    // Backend returns { data: [...], count: N }
    const paintings = result.data || [];
    return paintings;
    
  } catch (error) {
    console.error('❌ Error fetching from backend:', error);
    return [];
  }
}

// ===== STORE IN INDEXEDDB =====
async function storePaintingsInIndexedDB(paintings) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('MuseumDB', 1);
    
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('paintings')) {
        db.createObjectStore('paintings', { keyPath: '_id' });
      }
    };
    
    request.onsuccess = (e) => {
      const db = e.target.result;
      const tx = db.transaction('paintings', 'readwrite');
      const store = tx.objectStore('paintings');
      
      // Clear old data
      store.clear();
      
      // Add new paintings
      paintings.forEach(p => {
        store.put(p);
        console.log('💾 Cached:', p.name);
      });
      
      console.log(`✅ Stored ${paintings.length} paintings in IndexedDB`);
      resolve();
    };
    
    request.onerror = () => {
      console.error('❌ IndexedDB error');
      resolve();
    };
  });
}

// ===== STORE IN LOCALSTORAGE =====
function storePaintingsInLocalStorage(paintings) {
  try {
    localStorage.setItem('paintings', JSON.stringify(paintings));
    console.log(`✅ Stored ${paintings.length} paintings in localStorage`);
  } catch (error) {
    console.error('❌ LocalStorage error:', error);
  }
}

// ===== INITIALIZE CACHE ON APP LOAD =====
async function initializePaintingCache() {
  try {
    console.log('🎨 Initializing cache on load...');
    
    if (navigator.onLine) {
      console.log('🔄 Online mode - fetching fresh data from backend...');
      
      // Fetch from backend
      const paintings = await fetchPaintingsFromBackend();
      
      if (paintings.length > 0) {
        // Cache in both localStorage and IndexedDB
        storePaintingsInLocalStorage(paintings);
        await storePaintingsInIndexedDB(paintings);
        
        console.log('✅ Cache initialized with fresh data');
        return paintings;
      } else {
        console.warn('⚠️ No paintings from backend, using existing cache');
        return await getPaintingsFromCache();
      }
    } else {
      console.log('📴 Offline mode - using cached data');
      return await getPaintingsFromCache();
    }
    
  } catch (error) {
    console.error('❌ Cache init error:', error);
    return [];
  }
}

// ===== GET ALL PAINTINGS FROM CACHE =====
async function getPaintingsFromCache() {
  try {
    // Try IndexedDB first (has full data including images)
    const idbPaintings = await getPaintingsFromIndexedDB();
    if (idbPaintings && idbPaintings.length > 0) {
      console.log('✅ Loaded from IndexedDB:', idbPaintings.length);
      return idbPaintings;
    }
  } catch (error) {
    console.log('⚠️ IndexedDB not available');
  }
  
  // Fallback to localStorage
  try {
    const cached = localStorage.getItem('paintings');
    if (cached) {
      const paintings = JSON.parse(cached);
      console.log('✅ Loaded from localStorage:', paintings.length);
      return paintings;
    }
  } catch (error) {
    console.error('❌ LocalStorage error:', error);
  }
  
  console.log('⚠️ No cache found');
  return [];
}

// ===== GET ALL FROM INDEXEDDB =====
async function getPaintingsFromIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('MuseumDB', 1);
    
    request.onsuccess = (e) => {
      const db = e.target.result;
      const tx = db.transaction('paintings', 'readonly');
      const store = tx.objectStore('paintings');
      const getAllRequest = store.getAll();
      
      getAllRequest.onsuccess = () => {
        resolve(getAllRequest.result);
      };
      
      getAllRequest.onerror = () => {
        resolve([]);
      };
    };
    
    request.onerror = () => {
      resolve([]);
    };
  });
}

// ===== GET PAINTING BY NAME (FOR QR SCANNING) =====
async function getPaintingFromCache(paintingName) {
  console.log('🔍 Searching cache for:', paintingName);
  
  // Get all cached paintings
  const paintings = await getPaintingsFromCache();
  console.log('📚 Available paintings:', paintings.map(p => p.name));
  
  // Search by name (case-insensitive)
  const painting = paintings.find(p => 
    p.name && p.name.toLowerCase() === paintingName.toLowerCase()
  );
  
  if (painting) {
    console.log('✅ Found painting:', {
      name: painting.name,
      artist: painting.artist,
      hasImage: !!painting.image
    });
    return painting;
  }
  
  console.log('❌ Painting not found:', paintingName);
  return null;
}

// ===== LOG SCAN (WHEN ONLINE) =====
async function logScan(paintingId) {
  try {
    if (navigator.onLine) {
      console.log('📊 Logging scan for painting:', paintingId);
      
      const response = await fetch(`https://backend-02-reru.onrender.com/api/paintings/${paintingId}/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        const result = await response.json();
        console.log('✅ Scan logged. Total scans:', result.scans);
      }
    } else {
      console.log('📴 Offline - scan not logged (will sync when online)');
    }
  } catch (error) {
    console.error('❌ Error logging scan:', error);
  }
}

// ===== INITIALIZE ON PAGE LOAD =====
window.addEventListener('load', () => {
  console.log('🎨 Initializing cache on load...');
  initializePaintingCache();
});

// ===== LISTEN FOR ONLINE/OFFLINE EVENTS =====
window.addEventListener('online', () => {
  console.log('🟢 Back online - syncing cache...');
  initializePaintingCache();
});

window.addEventListener('offline', () => {
  console.log('🔴 Going offline');
});