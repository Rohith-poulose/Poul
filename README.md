# POUL Marine Mechanics - E-commerce Platform

A complete marine spare parts e-commerce platform built with HTML, CSS, JavaScript, and Firebase.

## Features

- 🔐 User Authentication (Email/Password)
- 🛒 Product Catalog with Search & Filters
- 🛍️ Shopping Cart (localStorage)
- 💳 Razorpay Payment Integration
- 📦 Order Management & Tracking
- 🎁 Coupon System
- 👥 Referral System with Wallet Points
- 👨‍💼 Admin Dashboard
- 📊 Analytics Integration

## Project Structure

```
/
├── public/
│   ├── index.html              # Home page
│   ├── products.html           # All products
│   ├── product-details.html    # Product details
│   ├── cart.html               # Shopping cart
│   ├── checkout.html           # Checkout page
│   ├── my-orders.html          # User orders
│   ├── admin.html              # Admin dashboard
│   ├── login.html              # Login page
│   └── signup.html             # Registration page
├── js/
│   ├── firebase.js             # Firebase configuration
│   ├── auth.js                 # Authentication
│   ├── products.js             # Product management
│   ├── cart.js                 # Cart functionality
│   ├── checkout.js             # Checkout & payment
│   ├── orders.js               # Order management
│   ├── admin.js                # Admin dashboard
│   └── utils.js                # Utility functions
├── css/
│   └── style.css               # Custom styles
└── images/
    └── products/               # Product images
```

## Setup Instructions

### 1. Firebase Configuration

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select existing
3. Enable **Authentication** → **Email/Password**
4. Enable **Firestore Database** (start in test mode)
5. Enable **Firebase Storage** (start in test mode)
6. Get your Firebase config from **Project Settings** → **General** → **Your apps**
7. Open `js/firebase.js` and replace the placeholder values:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY_HERE",              // Replace
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",  // Replace
  projectId: "YOUR_PROJECT_ID",             // Replace
  storageBucket: "YOUR_PROJECT_ID.appspot.com",  // Replace
  messagingSenderId: "YOUR_SENDER_ID",       // Replace
  appId: "YOUR_APP_ID"                       // Replace
};
```

8. Set up Firestore Security Rules (see `js/firebase.js` for example rules)

### 2. Razorpay Configuration

1. Sign up at [Razorpay](https://razorpay.com/)
2. Get your API keys from **Dashboard** → **Settings** → **API Keys**
3. Open `js/checkout.js` and replace:

```javascript
const RAZORPAY_KEY_ID = "YOUR_RAZORPAY_KEY_ID_HERE";  // Replace with your Key ID
```

### 3. Google Analytics (Optional)

1. Create a Google Analytics account
2. Get your Measurement ID (G-XXXXXXXXXX)
3. Replace `G-PLACEHOLDER_ID` in all HTML files with your actual Measurement ID

### 4. First Admin User

1. Register a user account through `signup.html`
2. Go to Firebase Console → **Firestore Database**
3. Find the user document in `users` collection
4. Add field: `role: "admin"` (type: string, value: "admin")
5. Now that user can access the admin dashboard

## Deployment

### Netlify

1. Push your code to GitHub
2. Connect your repository to Netlify
3. Set build command: (leave empty, no build needed)
4. Set publish directory: `public`
5. Deploy!

### Vercel

1. Push your code to GitHub
2. Import project in Vercel
3. Set root directory: `.`
4. Deploy!

## Usage

### For Users

1. Browse products on the home page
2. Click on a product to view details
3. Add products to cart
4. Proceed to checkout
5. Apply coupon codes (if available)
6. Complete payment via Razorpay
7. Track orders in "My Orders"

### For Admins

1. Login with admin account
2. Access admin dashboard
3. **Overview**: View sales stats, charts, low stock alerts
4. **Products**: Add, edit, delete products
5. **Orders**: View and update order tracking
6. **Coupons**: Create and manage discount coupons
7. **Referral**: Track referral system statistics

## Firestore Collections

- `users` - User accounts with referral codes and wallet points
- `products` - Product catalog
- `orders` - Customer orders with tracking
- `coupons` - Discount coupons

## Features in Detail

### Authentication
- Email/password registration and login
- Admin role-based access control
- Protected routes

### Products
- Product listing with search and category filters
- Product details page
- Image support (Firebase Storage or external URLs)
- Stock management

### Cart
- localStorage-based cart
- Add/remove/update quantities
- Cart persists across sessions

### Checkout
- Address collection
- Coupon code validation
- Wallet points usage
- Razorpay payment integration
- Automatic stock update after purchase

### Orders
- Order history for users
- Real-time order tracking
- Status updates (Received, Packed, Shipped, etc.)
- Courier tracking information

### Admin Dashboard
- Sales overview with charts
- Product CRUD operations
- Order management and tracking updates
- Coupon management
- Referral system tracking

### Referral System
- Unique referral codes for each user
- Referral code input during signup
- Wallet points rewards
- Referral tracking in admin dashboard

### Coupons
- Percentage or fixed amount discounts
- Usage limits and expiry dates
- Active/inactive status
- Usage tracking

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## License

This project is proprietary software for POUL Marine Mechanics.

## Support

For issues or questions, please contact the development team.

