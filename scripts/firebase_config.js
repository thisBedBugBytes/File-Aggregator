// firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-app.js";
import { getAuth,onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-firestore.js";

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAVw8ycQbLO5wg-fKdojzGu6WDpTHXVYrE",
  authDomain: "file-aggregator.firebaseapp.com",
  projectId: "file-aggregator",
  storageBucket: "file-aggregator.firebasestorage.app",
  messagingSenderId: "254115331238",
  appId: "1:254115331238:web:19b85eff82477b671e0867",
  measurementId: "G-XBT6LQ3ZXG"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export auth and firestore instances
const auth = getAuth(app);
const db = getFirestore(app);
let currentUser = null;
onAuthStateChanged(auth, user=>{
    currentUser = user;
});
function getCurrentUser() {
    return currentUser;
  }
export { auth, db, currentUser };
