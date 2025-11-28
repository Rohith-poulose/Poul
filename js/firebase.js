// Firebase Configuration
// ⚠️ MANUAL CONFIGURATION REQUIRED ⚠️
// Replace the placeholder values below with your actual Firebase project credentials
// Get these from: Firebase Console → Project Settings → General → Your apps

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { getStorage } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js';
import { getAnalytics } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js';

// ⚠️ PLACEHOLDER CONFIG - REPLACE WITH YOUR ACTUAL VALUES ⚠️
const firebaseConfig = {
    apiKey: "AIzaSyB6af60CQ2FnsoZ50FgBtoRML9Tt_VfxMU",
    authDomain: "poul-marine.firebaseapp.com",
    projectId: "poul-marine",
    storageBucket: "poul-marine.firebasestorage.app",
    messagingSenderId: "641789219242",
    appId: "1:641789219242:web:a2a26121b91bf8b833dbd3"
  };


// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Initialize Analytics (optional)
let analytics = null;
try {
  analytics = getAnalytics(app);
} catch (e) {
  console.log('Analytics not available:', e);
}
export { analytics };

// Firestore Security Rules Reference
// ⚠️ IMPORTANT: Set up these security rules in Firebase Console → Firestore → Rules
/*
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can read/write their own user document
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
      allow read: if request.auth != null && 
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    // Products are readable by all, writable by admins only
    match /products/{productId} {
      allow read: if true;
      allow write: if request.auth != null && 
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    // Orders: users can read their own, admins can read all
    match /orders/{orderId} {
      allow read: if request.auth != null && 
        (resource.data.userId == request.auth.uid || 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
      allow create: if request.auth != null && request.auth.uid == request.resource.data.userId;
      allow update: if request.auth != null && 
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    
    // Coupons: readable by all authenticated users, writable by admins only
    match /coupons/{couponId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && 
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
  }
}
*/

