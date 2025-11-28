# Configuration Guide - Where to Update Codes

This guide shows you exactly where to update placeholder values with your actual credentials.

## 🔥 1. Firebase Configuration

### File: `js/firebase.js`

**Location:** Lines 13-20

**Current Code (Placeholder):**
```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY_HERE",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

**What to Replace:**
- `YOUR_API_KEY_HERE` → Your Firebase API Key
- `YOUR_PROJECT_ID` → Your Firebase Project ID (appears 3 times)
- `YOUR_SENDER_ID` → Your Firebase Messaging Sender ID
- `YOUR_APP_ID` → Your Firebase App ID

**How to Get These Values:**
1. Go to https://console.firebase.google.com/
2. Select your project (or create new one)
3. Click the gear icon ⚙️ → **Project Settings**
4. Scroll down to **Your apps** section
5. Click on **Web app** icon (</>) or add a web app
6. Copy the `firebaseConfig` object values
7. Paste them into `js/firebase.js`

**Example After Update:**
```javascript
const firebaseConfig = {
  apiKey: "AIzaSyC1234567890abcdefghijklmnopqrstuvw",
  authDomain: "poul-marine.firebaseapp.com",
  projectId: "poul-marine",
  storageBucket: "poul-marine.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};
```

---

## 💳 2. Razorpay Configuration

### File: `js/checkout.js`

**Location:** Line 9

**Current Code (Placeholder):**
```javascript
const RAZORPAY_KEY_ID = "YOUR_RAZORPAY_KEY_ID_HERE";
```

**What to Replace:**
- `YOUR_RAZORPAY_KEY_ID_HERE` → Your Razorpay Key ID

**How to Get This Value:**
1. Go to https://razorpay.com/ and sign up/login
2. Go to **Dashboard** → **Settings** → **API Keys**
3. For testing: Use **Test Keys**
4. For production: Generate **Live Keys** (after KYC)
5. Copy the **Key ID** (starts with `rzp_test_` or `rzp_live_`)

**Example After Update:**
```javascript
const RAZORPAY_KEY_ID = "rzp_test_1234567890ABCDEF";  // For testing
// OR
const RAZORPAY_KEY_ID = "rzp_live_1234567890ABCDEF";  // For production
```

---

## 📊 3. Google Analytics Configuration (Optional)

### Files to Update:
- `public/index.html`
- `public/products.html`
- `public/product-details.html`
- `public/cart.html`
- `public/checkout.html`
- `public/my-orders.html`
- `public/login.html`
- `public/signup.html`
- `public/admin.html`

**Location in Each File:** In the `<head>` section, around lines 10-16

**Current Code (Placeholder):**
```html
<!-- Google Analytics - Replace G-PLACEHOLDER_ID with your actual Measurement ID -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-PLACEHOLDER_ID"></script>
<script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-PLACEHOLDER_ID');
</script>
```

**What to Replace:**
- `G-PLACEHOLDER_ID` → Your Google Analytics Measurement ID (appears 2 times in each file)

**How to Get This Value:**
1. Go to https://analytics.google.com/
2. Create an account and property
3. Get your **Measurement ID** (format: `G-XXXXXXXXXX`)
4. Replace `G-PLACEHOLDER_ID` in all 9 HTML files

**Example After Update:**
```html
<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ"></script>
<script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-ABC123XYZ');
</script>
```

---

## 👨‍💼 4. First Admin User Setup

### Location: Firebase Console (Not in code)

**Steps:**
1. Register a user account through `signup.html` ✅ (You've done this)
2. Copy your UID from Firebase Authentication ✅ (You've done this)
3. Go to https://console.firebase.google.com/
4. Select your project
5. Go to **Firestore Database** (in left sidebar)
6. Click on **Firestore Database** → **Data** tab
7. Look for the `users` collection (if it doesn't exist, it will be created when you add the document)
8. **If `users` collection exists:**
   - Click on the `users` collection
   - Find the document with your UID (the document ID should match your UID)
   - Click on that document
   - Click **Add field** button
   - Field name: `role`
   - Field type: Select **string**
   - Field value: `admin`
   - Click **Save**
9. **If `users` collection doesn't exist yet:**
   - Click **Start collection**
   - Collection ID: `users`
   - Document ID: Paste your UID here
   - Click **Add field**
   - Field name: `role`
   - Field type: Select **string**
   - Field value: `admin`
   - Click **Save**

**Result:** That user can now access `admin.html`

**Visual Guide:**
```
Firebase Console
  └── Firestore Database
      └── Data tab
          └── users (collection)
              └── [Your UID] (document)
                  └── role: "admin" (field)
```

**Quick Method (if users collection exists):**
1. In Firestore Database → Data tab
2. Click on `users` collection
3. Click on the document with your UID (document ID = your UID)
4. Click **Add field** → Name: `role`, Type: `string`, Value: `admin` → Save

---

## 📋 Summary Checklist

- [ ] **Firebase Config** - Update `js/firebase.js` (6 values)
- [ ] **Razorpay Key** - Update `js/checkout.js` (1 value)
- [ ] **Google Analytics** - Update all 9 HTML files (optional, 2 values per file)
- [ ] **First Admin** - Add `role: "admin"` in Firestore for one user

---

## 🚀 After Configuration

1. **Enable Firebase Services:**
   - Authentication → Email/Password
   - Firestore Database
   - Firebase Storage

2. **Set Firestore Security Rules:**
   - Go to Firestore → Rules tab
   - Copy rules from comments in `js/firebase.js`
   - Paste and publish

3. **Test the Application:**
   - Open `public/index.html` in browser
   - Register a test user
   - Make that user admin (step 4 above)
   - Test admin dashboard
   - Test product creation
   - Test checkout with Razorpay test keys

---

## ⚠️ Important Notes

1. **Firebase Config:** Must be updated before the app will work
2. **Razorpay:** Must be updated before payments will work
3. **Google Analytics:** Optional, can be skipped if not needed
4. **Admin User:** Must be created manually in Firestore (no code change needed)

---

## 🔒 Security Reminders

- Never commit actual API keys to public repositories
- Use environment variables for production deployments
- Keep your Razorpay Key Secret secure (only Key ID goes in frontend)
- Update Firestore security rules before going live

