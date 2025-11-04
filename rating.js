/*
  This file contains all the new Firebase and Rating logic.
  Your app.js will call functions from this file.
*/


// --- 0. FIREBASE CONFIG ---
// This is your config object from the Firebase console
const firebaseConfig = {
    apiKey: "AIzaSyCcVgXu_aXPGg6tsejr18EfAu8x3jTGEAU",
    authDomain: "museumai-74f2d.firebaseapp.com",
    projectId: "museumai-74f2d",
    storageBucket: "museumai-74f2d.firebasestorage.app",
    messagingSenderId: "1075953257551",
    appId: "1:1075953257551:web:b604fb55005d40e5b96e3a",
    measurementId: "G-HBCCFK8QDL"
};


// --- 1. SCRIPT-WIDE VARIABLES ---
let db = null;
let currentPaintingId = null; // Store the painting ID for all features
let currentPaintingName = null; // Store the painting name for analytics


// Get elements for rating
let ratingWidget, ratingContainer, stars, thanksMsg, avgRatingMsg;


// Get elements for feedback
let feedbackWidget, feedbackForm, feedbackInput, feedbackSubmitBtn, feedbackThanksMsg;



// --- 2. INITIALIZE FIREBASE ---
// We must wait for the DOM to load to find our elements
document.addEventListener('DOMContentLoaded', () => {
    // --- Assign elements after DOM loads ---
    ratingWidget = document.getElementById('rating-widget');
    ratingContainer = document.querySelector('.star-rating'); // Changed from ID
    stars = document.querySelectorAll('.star-rating .star');
    thanksMsg = document.getElementById('rating-thanks');
    avgRatingMsg = document.getElementById('average-rating');


    feedbackWidget = document.getElementById('feedback-widget');
    feedbackForm = document.getElementById('feedback-form');
    feedbackInput = document.getElementById('feedback-input');
    feedbackSubmitBtn = document.getElementById('feedback-submit-btn');
    feedbackThanksMsg = document.getElementById('feedback-thanks');


    // --- Add event listeners ---
    addRatingClickListeners();
    addFeedbackSubmitListener();
});


try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    
    // --- AUTH BLOCK REMOVED ---
    // We are no longer calling firebase.auth() here, which fixes the error.
    
    enableFirestoreOffline();


} catch (error) {
    console.error("Firebase initialization failed:", error);
}


// --- 3. ENABLE FIRESTORE OFFLINE ---
function enableFirestoreOffline() {
    db.enablePersistence({synchronizeTabs: true})
        .then(() => {
            console.log("Firebase: Offline persistence enabled.");
        })
        .catch((err) => {
            if (err.code == 'failed-precondition') {
                console.warn("Firebase: Offline persistence failed (multiple tabs open?).");
            } else if (err.code == 'unimplemented') {
                console.warn("Firebase: Offline persistence not available in this browser.");
            }
        });
}


// --- 4. SETUP WIDGETS (Called by app.js) ---
/**
 * This is the main function your app.js will call after a successful scan.
 * @param {string} paintingId - The unique ID for the painting
 * @param {string} paintingName - The human-readable name for the painting
 */
function setupRatingWidget(paintingId, paintingName) {
    
    // Store the ID and Name for all features
    currentPaintingId = paintingId;
    currentPaintingName = paintingName;


    // --- RATING WIDGET LOGIC ---
    if (ratingWidget) {
        ratingWidget.style.display = 'block';
        ratingContainer.classList.remove('saved');
        stars.forEach(star => star.classList.remove('selected'));
        thanksMsg.style.display = 'none';
        avgRatingMsg.textContent = 'Loading average rating...';
        getAverageRating(currentPaintingId);
    } else {
        console.error("Rating widget not found. DOM not loaded?");
    }


    // --- FEEDBACK WIDGET LOGIC ---
    if (feedbackWidget) {
        feedbackWidget.style.display = 'block';
    }
    if (feedbackInput) {
        feedbackInput.value = '';
        feedbackInput.disabled = false;
    }
    if (feedbackSubmitBtn) {
        feedbackSubmitBtn.disabled = false;
        feedbackSubmitBtn.textContent = 'Submit';
    }
    if (feedbackThanksMsg) {
        feedbackThanksMsg.style.display = 'none';
    }
}


// --- 5. RATING CLICK HANDLER ---
function addRatingClickListeners() {
    stars.forEach(star => {
        star.addEventListener('click', () => {
            if (ratingContainer.classList.contains('saved')) {
                console.log("Rating already saved for this session.");
                return;
            }
            
            const rating = parseInt(star.getAttribute('data-value'));
            ratingContainer.classList.add('saved'); // Lock the stars
            updateStars(rating); // Visually select the stars
            thanksMsg.style.display = 'block';
            
            saveRatingToFirestore(rating);
        });
    });
}


// --- 6. FEEDBACK FORM SUBMIT HANDLER ---
function addFeedbackSubmitListener() {
    if (feedbackForm) {
        feedbackForm.addEventListener('submit', async (e) => {
            e.preventDefault(); // Prevent page reload
            
            const feedbackText = feedbackInput.value;
            if (!feedbackText.trim() || !currentPaintingId) {
                return; // Don't submit empty feedback
            }


            // Disable form to prevent double-submit
            feedbackInput.disabled = true;
            feedbackSubmitBtn.disabled = true;
            feedbackSubmitBtn.textContent = 'Submitting...';


            try {
                await saveFeedbackToFirestore(feedbackText);
                feedbackThanksMsg.style.display = 'block';
                console.log('Feedback saved (or queued offline).');


            } catch (error) {
                console.error("Error saving feedback: ", error);
                feedbackInput.disabled = false;
                feedbackSubmitBtn.disabled = false;
                feedbackSubmitBtn.textContent = 'Submit';
                alert('Could not save feedback. Please try again.');
            }
        });
    }
}


// --- 7. SAVE FEEDBACK TO FIRESTORE ---
async function saveFeedbackToFirestore(feedbackText) {
    if (!db) return Promise.reject("Firestore DB not initialized.");
    if (!currentPaintingId) return Promise.reject("No paintingId set.");


    try {
        const docRef = await db.collection('feedback').add({
            paintingId: currentPaintingId,
            paintingName: currentPaintingName, // Save the name
            feedback: feedbackText,
            submittedAt: new Date()
        });
        console.log("Feedback saved with ID: ", docRef.id);
        return docRef;
    } catch (error) {
        console.error("Error adding feedback to Firestore: ", error);
        throw error;
    }
}


// --- 8. SAVE RATING TO FIRESTORE ---
async function saveRatingToFirestore(rating) {
    if (!db) return Promise.reject("Firestore DB not initialized.");
    if (!currentPaintingId) return Promise.reject("No paintingId set.");


    try {
        const docRef = await db.collection('ratings').add({
            paintingId: currentPaintingId,
            paintingName: currentPaintingName, // Save the name
            rating: rating,
            submittedAt: new Date()
        });
        console.log("Rating saved (or queued offline) with ID: ", docRef.id);
    } catch (error) {
        console.error("Error adding rating to Firestore: ", error);
    }
}


// --- 9. GET AVERAGE RATING (Real-time) ---
function getAverageRating(paintingId) {
    if (!db) {
        console.error("Firestore DB is not initialized.");
        return;
    }


    // Use onSnapshot for REAL-TIME updates.
    db.collection('ratings')
      .where('paintingId', '==', paintingId)
      .onSnapshot((snapshot) => {
          if (snapshot.empty) {
              showAverageRating(0, 0); // No ratings yet
              return;
          }
          
          let totalRating = 0;
          let ratingCount = snapshot.size;
          
          snapshot.forEach(doc => {
              totalRating += doc.data().rating;
          });
          
          const average = totalRating / ratingCount;
          showAverageRating(average, ratingCount);


      }, (error) => {
          console.error("Error getting average rating: ", error);
          avgRatingMsg.textContent = 'Could not load rating.';
      });
}


// --- 10. HELPER FUNCTIONS ---
function updateStars(rating) {
    stars.forEach(star => {
        if (star.getAttribute('data-value') <= rating) {
            star.classList.add('selected');
        } else {
            star.classList.remove('selected');
        }
    });
}


function showAverageRating(average, count) {
    if (count === 0) {
        avgRatingMsg.textContent = 'No ratings yet. Be the first!';
    } else {
        const avgRounded = average.toFixed(1);
        const plural = count === 1 ? 'rating' : 'ratings';
        avgRatingMsg.textContent = `Average: ${avgRounded} ★ (${count} ${plural})`;
    }
}


// --- 11. ANALYTICS FUNCTIONS (Called by app.js) ---


/**
 * Logs a single scan event.
 * Called from app.js every time a scan is successful.
 */
async function logScanEvent(paintingId, paintingName) {
    if (!db) return Promise.reject("Firestore DB not initialized.");
    
    try {
        await db.collection('analytics_scans').add({
            paintingId: paintingId,
            paintingName: paintingName, // Save the name!
            timestamp: new Date()
        });
        console.log(`Analytics: Logged scan for ${paintingName} (${paintingId})`);
    } catch (error) {
        console.error("Error logging scan event: ", error);
    }
}


/**
 * Saves the dwell time (how long a user was on the info page).
 * Called from app.js when the user clicks "Back".
 */
async function saveDwellTime(paintingId, dwellTimeSeconds) {
    if (!db) return Promise.reject("Firestore DB not initialized.");
    
    try {
        await db.collection('analytics_dwell').add({
            paintingId: paintingId,
            paintingName: currentPaintingName, // Save the name
            dwellTimeSeconds: dwellTimeSeconds,
            timestamp: new Date()
        });
        console.log(`Analytics: Saved ${dwellTimeSeconds}s dwell time for ${paintingId}`);
    } catch (error) {
        console.error("Error saving dwell time: ", error);
    }
}
