import { auth, db } from './firebase.js';
import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { 
    doc, 
    setDoc, 
    getDoc, 
    serverTimestamp 
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { generateReferralCode } from './utils.js';

// Check if user is authenticated and update UI
export function initAuth() {
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            // User is signed in
            updateAuthUI(user);
            
            // Check if user is admin
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists() && userDoc.data().role === 'admin') {
                const adminLink = document.getElementById('adminLink');
                if (adminLink) adminLink.style.display = 'block';
            }
        } else {
            // User is signed out
            updateAuthUI(null);
        }
    });
}

// Update UI based on auth state
function updateAuthUI(user) {
    const loginLink = document.getElementById('loginLink');
    const logoutBtn = document.getElementById('logoutBtn');
    const userEmail = document.getElementById('userEmail');
    const ordersLink = document.getElementById('ordersLink');
    const adminLink = document.getElementById('adminLink');
    const adminLogoutBtn = document.getElementById('adminLogoutBtn');
    
    if (user) {
        if (loginLink) loginLink.style.display = 'none';
        if (logoutBtn) {
            logoutBtn.style.display = 'block';
            logoutBtn.onclick = handleLogout;
        }
        if (userEmail) {
            userEmail.textContent = user.email;
            userEmail.style.display = 'block';
        }
        if (ordersLink) ordersLink.style.display = 'block';
        if (adminLogoutBtn) {
            adminLogoutBtn.onclick = handleLogout;
        }
    } else {
        if (loginLink) loginLink.style.display = 'block';
        if (logoutBtn) logoutBtn.style.display = 'none';
        if (userEmail) userEmail.style.display = 'none';
        if (ordersLink) ordersLink.style.display = 'none';
        if (adminLink) adminLink.style.display = 'none';
    }
}

// Register new user
export async function registerUser(email, password, name, referralCode = null) {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // Generate unique referral code for new user
        const userReferralCode = generateReferralCode();
        
        // Create user document in Firestore
        const userData = {
            email: email,
            name: name,
            referralCode: userReferralCode,
            walletPoints: 0,
            createdAt: serverTimestamp()
        };
        
        // If referral code was provided during signup, validate and store it
        if (referralCode) {
            const referralDoc = await getDoc(doc(db, 'users', referralCode));
            if (referralDoc.exists()) {
                userData.referredBy = referralCode;
                // Apply referral reward (5% of first order value as wallet points)
                // This will be applied on first purchase
            }
        }
        
        await setDoc(doc(db, 'users', user.uid), userData);
        
        return { success: true, user };
    } catch (error) {
        console.error('Registration error:', error);
        return { success: false, error: error.message };
    }
}

// Login user
export async function loginUser(email, password) {
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        return { success: true, user: userCredential.user };
    } catch (error) {
        console.error('Login error:', error);
        return { success: false, error: error.message };
    }
}

// Logout user
export async function handleLogout() {
    try {
        await signOut(auth);
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Logout error:', error);
    }
}

// Check if user is admin
export async function isAdmin() {
    const user = auth.currentUser;
    if (!user) {
        console.log('No user logged in');
        return false;
    }
    
    try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (!userDoc.exists()) {
            console.log('User document does not exist in Firestore');
            return false;
        }
        
        const userData = userDoc.data();
        const isAdminUser = userData.role === 'admin';
        
        console.log('User role check:', {
            uid: user.uid,
            role: userData.role,
            isAdmin: isAdminUser,
            userData: userData
        });
        
        return isAdminUser;
    } catch (error) {
        console.error('Admin check error:', error);
        return false;
    }
}

// Protect route - redirect to login if not authenticated
export function requireAuth() {
    return new Promise((resolve) => {
        onAuthStateChanged(auth, (user) => {
            if (!user) {
                window.location.href = 'login.html';
                resolve(false);
            } else {
                resolve(true);
            }
        });
    });
}

// Protect admin route - redirect if not admin
export async function requireAdmin() {
    // Wait for auth state to be ready
    return new Promise((resolve) => {
        onAuthStateChanged(auth, async (user) => {
            if (!user) {
                window.location.href = 'login.html';
                resolve(false);
                return;
            }
            
            const admin = await isAdmin();
            if (!admin) {
                window.location.href = 'index.html';
                resolve(false);
                return;
            }
            
            resolve(true);
        });
    });
}

// Initialize auth on page load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuth);
} else {
    initAuth();
}

// Handle login form
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        
        const result = await loginUser(email, password);
        if (result.success) {
            window.location.href = 'index.html';
        } else {
            const errorEl = document.getElementById('loginError');
            if (errorEl) {
                errorEl.textContent = result.error;
                errorEl.style.display = 'block';
            }
        }
    });
}

// Handle signup form
const signupForm = document.getElementById('signupForm');
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('signupEmail').value;
        const password = document.getElementById('signupPassword').value;
        const name = document.getElementById('signupName').value;
        const referralCode = document.getElementById('referralCode').value.trim() || null;
        
        const result = await registerUser(email, password, name, referralCode);
        if (result.success) {
            const successEl = document.getElementById('signupSuccess');
            if (successEl) {
                successEl.textContent = 'Account created successfully! Redirecting...';
                successEl.style.display = 'block';
            }
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 2000);
        } else {
            const errorEl = document.getElementById('signupError');
            if (errorEl) {
                errorEl.textContent = result.error;
                errorEl.style.display = 'block';
            }
        }
    });
}

