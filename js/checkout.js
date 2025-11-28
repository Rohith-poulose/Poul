import { auth, db, analytics } from './firebase.js';
import { collection, addDoc, doc, getDoc, updateDoc, query, where, getDocs, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { logEvent } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js';
import { requireAuth } from './auth.js';
import { getCart, clearCart, getCartTotal, updateCartSummary } from './cart.js';
import { formatCurrency } from './utils.js';

// ⚠️ RAZORPAY CONFIGURATION REQUIRED ⚠️
// Replace the placeholder below with your actual Razorpay Key ID
// Get it from: Razorpay Dashboard → Settings → API Keys
const RAZORPAY_KEY_ID = "rzp_test_Rkwj1NjagGW4yT";

let appliedCoupon = null;
let referralDiscount = 0;
let walletDiscount = 0;
let walletPointsUsed = 0;

// Initialize checkout page
export async function initCheckout() {
    console.log('Initializing checkout page...');
    
    // Check authentication
    const isAuthenticated = await requireAuth();
    if (!isAuthenticated) {
        console.log('User not authenticated, redirecting to login');
        return;
    }
    
    // Check if cart has items
    const cart = getCart();
    console.log('Cart items on checkout page:', cart);
    console.log('Cart length:', cart.length);
    
    if (cart.length === 0) {
        console.log('Cart is empty, redirecting to cart page');
        alert('Your cart is empty. Please add items to cart first.');
        window.location.href = 'cart.html';
        return;
    }
    
    // Track checkout started
    if (analytics) {
        logEvent(analytics, 'begin_checkout', {
            currency: 'INR',
            value: getCartTotal(),
            items: cart.map(item => ({
                item_id: item.productId,
                item_name: item.name,
                price: item.price,
                quantity: item.quantity
            }))
        });
    }
    
    if (typeof gtag !== 'undefined') {
        gtag('event', 'begin_checkout', {
            currency: 'INR',
            value: getCartTotal(),
            items: cart.map(item => ({
                item_id: item.productId,
                item_name: item.name,
                price: item.price,
                quantity: item.quantity
            }))
        });
    }
    
    // Load order summary
    loadOrderSummary();
    
    // Load user wallet points
    await loadUserWallet();
    
    // Setup event listeners
    setupEventListeners();
}

// Load order summary
function loadOrderSummary() {
    const cart = getCart();
    const orderItems = document.getElementById('orderItems');
    
    if (orderItems) {
        orderItems.innerHTML = cart.map(item => `
            <div class="flex justify-between mb-2">
                <span>${item.name} x ${item.quantity}</span>
                <span>${formatCurrency(item.price * item.quantity)}</span>
            </div>
        `).join('');
    }
    
    const subtotal = getCartTotal();
    updateCheckoutSummary(subtotal, 0, referralDiscount, walletDiscount);
}

// Load user wallet points
async function loadUserWallet() {
    try {
        const user = auth.currentUser;
        if (!user) return;
        
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
            const userData = userDoc.data();
            const walletPoints = userData.walletPoints || 0;
            
            // Show wallet points option (1 point = ₹1)
            const walletSection = document.getElementById('walletSection');
            if (walletSection && walletPoints > 0) {
                walletSection.innerHTML = `
                    <div class="bg-white p-4 rounded-lg shadow mb-4">
                        <div class="flex justify-between items-center">
                            <div>
                                <p class="font-semibold">Wallet Points</p>
                                <p class="text-sm text-gray-500">Available: ${walletPoints} points (₹${walletPoints})</p>
                            </div>
                            <label class="flex items-center">
                                <input type="checkbox" id="useWalletPoints" class="mr-2">
                                <span>Use Wallet Points</span>
                            </label>
                        </div>
                    </div>
                `;
                
                document.getElementById('useWalletPoints').addEventListener('change', (e) => {
                    if (e.target.checked) {
                        const subtotal = getCartTotal();
                        const maxWalletDiscount = Math.min(walletPoints, subtotal);
                        walletDiscount = maxWalletDiscount;
                        walletPointsUsed = maxWalletDiscount;
                        updateCheckoutSummary(subtotal, appliedCoupon ? calculateCouponDiscount(subtotal) : 0, referralDiscount, walletDiscount);
                    } else {
                        walletDiscount = 0;
                        walletPointsUsed = 0;
                        const subtotal = getCartTotal();
                        updateCheckoutSummary(subtotal, appliedCoupon ? calculateCouponDiscount(subtotal) : 0, referralDiscount, walletDiscount);
                    }
                });
            }
        }
    } catch (error) {
        console.error('Error loading wallet:', error);
    }
}

// Setup event listeners
function setupEventListeners() {
    // Apply coupon button
    const applyCouponBtn = document.getElementById('applyCouponBtn');
    if (applyCouponBtn) {
        applyCouponBtn.addEventListener('click', handleApplyCoupon);
    }
    
    // Payment method change
    const paymentMethod = document.getElementById('paymentMethod');
    const upiSection = document.getElementById('upiSection');
    if (paymentMethod && upiSection) {
        paymentMethod.addEventListener('change', (e) => {
            if (e.target.value === 'upi') {
                upiSection.style.display = 'block';
            } else {
                upiSection.style.display = 'none';
            }
        });
    }
    
    // Place order button
    const placeOrderBtn = document.getElementById('placeOrderBtn');
    if (placeOrderBtn) {
        placeOrderBtn.addEventListener('click', handlePlaceOrder);
    }
    
    // Checkout form submission
    const checkoutForm = document.getElementById('checkoutForm');
    if (checkoutForm) {
        checkoutForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handlePlaceOrder();
        });
    }
}

// Handle apply coupon
async function handleApplyCoupon() {
    const couponCode = document.getElementById('couponCode').value.trim();
    const couponMessage = document.getElementById('couponMessage');
    
    if (!couponCode) {
        if (couponMessage) {
            couponMessage.textContent = 'Please enter a coupon code';
            couponMessage.className = 'mt-2 text-sm text-red-500';
        }
        return;
    }
    
    try {
        const couponsRef = collection(db, 'coupons');
        const q = query(couponsRef, where('code', '==', couponCode.toUpperCase()));
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
            if (couponMessage) {
                couponMessage.textContent = 'Invalid coupon code';
                couponMessage.className = 'mt-2 text-sm text-red-500';
            }
            return;
        }
        
        const couponDoc = querySnapshot.docs[0];
        const coupon = { id: couponDoc.id, ...couponDoc.data() };
        
        // Validate coupon
        if (!coupon.active) {
            if (couponMessage) {
                couponMessage.textContent = 'Coupon is not active';
                couponMessage.className = 'mt-2 text-sm text-red-500';
            }
            return;
        }
        
        if (coupon.expiry && coupon.expiry.toDate() < new Date()) {
            if (couponMessage) {
                couponMessage.textContent = 'Coupon has expired';
                couponMessage.className = 'mt-2 text-sm text-red-500';
            }
            return;
        }
        
        if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
            if (couponMessage) {
                couponMessage.textContent = 'Coupon usage limit reached';
                couponMessage.className = 'mt-2 text-sm text-red-500';
            }
            return;
        }
        
        // Apply coupon
        appliedCoupon = coupon;
        const subtotal = getCartTotal();
        const discount = calculateCouponDiscount(subtotal);
        
        if (couponMessage) {
            couponMessage.textContent = `Coupon applied! Discount: ${formatCurrency(discount)}`;
            couponMessage.className = 'mt-2 text-sm text-green-500';
        }
        
        updateCheckoutSummary(subtotal, discount, referralDiscount, walletDiscount);
    } catch (error) {
        console.error('Error applying coupon:', error);
        if (couponMessage) {
            couponMessage.textContent = 'Error applying coupon. Please try again.';
            couponMessage.className = 'mt-2 text-sm text-red-500';
        }
    }
}

// Calculate coupon discount
function calculateCouponDiscount(subtotal) {
    if (!appliedCoupon) return 0;
    
    if (appliedCoupon.type === 'percent') {
        return (subtotal * appliedCoupon.value) / 100;
    } else {
        return Math.min(appliedCoupon.value, subtotal);
    }
}

// Update checkout summary
function updateCheckoutSummary(subtotal, couponDiscount, referralDiscount, walletDiscount) {
    const total = subtotal - couponDiscount - referralDiscount - walletDiscount;
    
    const subtotalEl = document.getElementById('subtotal');
    const couponDiscountEl = document.getElementById('couponDiscount');
    const referralDiscountEl = document.getElementById('referralDiscount');
    const walletDiscountEl = document.getElementById('walletDiscount');
    const totalEl = document.getElementById('total');
    const placeOrderBtn = document.getElementById('placeOrderBtn');
    
    if (subtotalEl) subtotalEl.textContent = formatCurrency(subtotal);
    if (couponDiscountEl) couponDiscountEl.textContent = `-${formatCurrency(couponDiscount)}`;
    if (referralDiscountEl) referralDiscountEl.textContent = `-${formatCurrency(referralDiscount)}`;
    if (walletDiscountEl) walletDiscountEl.textContent = `-${formatCurrency(walletDiscount)}`;
    if (totalEl) totalEl.textContent = formatCurrency(Math.max(0, total));
    if (placeOrderBtn) placeOrderBtn.disabled = total <= 0;
}

// Handle place order
async function handlePlaceOrder() {
    const user = auth.currentUser;
    if (!user) {
        window.location.href = 'login.html';
        return;
    }
    
    // Validate form
    const fullName = document.getElementById('fullName').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const addressLine1 = document.getElementById('addressLine1').value.trim();
    const city = document.getElementById('city').value.trim();
    const state = document.getElementById('state').value.trim();
    const pincode = document.getElementById('pincode').value.trim();
    const country = document.getElementById('country').value.trim();
    
    if (!fullName || !phone || !addressLine1 || !city || !state || !pincode || !country) {
        alert('Please fill in all required fields');
        return;
    }
    
    const cart = getCart();
    if (cart.length === 0) {
        alert('Your cart is empty');
        return;
    }
    
    // Calculate totals
    const subtotal = getCartTotal();
    const couponDiscount = appliedCoupon ? calculateCouponDiscount(subtotal) : 0;
    const total = subtotal - couponDiscount - referralDiscount - walletDiscount;
    
    if (total <= 0) {
        alert('Invalid order total');
        return;
    }
    
    // Get payment method
    const paymentMethod = document.getElementById('paymentMethod').value;
    const upiId = document.getElementById('upiId')?.value.trim() || null;
    
    // Validate UPI ID if UPI payment selected
    if (paymentMethod === 'upi') {
        if (!upiId) {
            alert('Please enter your UPI ID');
            return;
        }
        // Basic UPI ID validation
        if (!upiId.includes('@')) {
            alert('Please enter a valid UPI ID (e.g., yourname@paytm)');
            return;
        }
    }
    
    // Prepare order data
    const orderData = {
        userId: user.uid,
        items: cart.map(item => ({
            productId: item.productId,
            name: item.name,
            price: item.price,
            quantity: item.quantity
        })),
        totalAmount: total,
        subtotal: subtotal,
        couponUsed: appliedCoupon ? appliedCoupon.code : null,
        couponDiscount: couponDiscount,
        referralDiscount: referralDiscount,
        walletDiscount: walletDiscount,
        walletPointsUsed: walletPointsUsed,
        address: {
            fullName,
            phone,
            addressLine1,
            addressLine2: document.getElementById('addressLine2').value.trim(),
            city,
            state,
            pincode,
            country
        },
        orderStatus: 'Received',
        timestamp: serverTimestamp(),
        paymentStatus: 'pending',
        paymentMethod: paymentMethod,
        upiId: upiId
    };
    
    // Handle UPI Payment
    if (paymentMethod === 'upi') {
        await handleUPIPayment(orderData, cart, total);
        return;
    }
    
    // Initialize Razorpay payment (for Razorpay option)
    if (typeof Razorpay === 'undefined') {
        alert('Payment gateway not loaded. Please check your Razorpay configuration.');
        return;
    }
    
    const options = {
        key: RAZORPAY_KEY_ID,
        amount: Math.round(total * 100), // Amount in paise
        currency: 'INR',
        name: 'POUL Marine Mechanics',
        description: `Order for ${cart.length} item(s)`,
        handler: async function(response) {
            // Payment successful
            try {
                // Create order in Firestore
                orderData.paymentStatus = 'paid';
                orderData.paymentId = response.razorpay_payment_id;
                orderData.razorpayOrderId = response.razorpay_order_id;
                
                const orderRef = await addDoc(collection(db, 'orders'), orderData);
                
                // Update product stock
                for (const item of cart) {
                    const productRef = doc(db, 'products', item.productId);
                    const productDoc = await getDoc(productRef);
                    if (productDoc.exists()) {
                        const currentStock = productDoc.data().stock;
                        await updateDoc(productRef, {
                            stock: currentStock - item.quantity
                        });
                    }
                }
                
                // Update coupon usage
                if (appliedCoupon) {
                    const couponRef = doc(db, 'coupons', appliedCoupon.id);
                    await updateDoc(couponRef, {
                        usedCount: (appliedCoupon.usedCount || 0) + 1
                    });
                }
                
                // Update user wallet (deduct used points, add cashback)
                const userRef = doc(db, 'users', user.uid);
                const userDoc = await getDoc(userRef);
                if (userDoc.exists()) {
                    const userData = userDoc.data();
                    const currentWallet = userData.walletPoints || 0;
                    const newWallet = currentWallet - walletPointsUsed + Math.round(total * 0.02); // 2% cashback
                    await updateDoc(userRef, {
                        walletPoints: Math.max(0, newWallet)
                    });
                }
                
                // Track purchase event
                if (analytics) {
                    logEvent(analytics, 'purchase', {
                        transaction_id: orderRef.id,
                        value: total,
                        currency: 'INR',
                        items: cart.map(item => ({
                            item_id: item.productId,
                            item_name: item.name,
                            price: item.price,
                            quantity: item.quantity
                        }))
                    });
                }
                
                if (typeof gtag !== 'undefined') {
                    gtag('event', 'purchase', {
                        transaction_id: orderRef.id,
                        value: total,
                        currency: 'INR',
                        items: cart.map(item => ({
                            item_id: item.productId,
                            item_name: item.name,
                            price: item.price,
                            quantity: item.quantity
                        }))
                    });
                }
                
                // Clear cart
                clearCart();
                
                // Redirect to success page
                window.location.href = `my-orders.html?orderId=${orderRef.id}`;
            } catch (error) {
                console.error('Error creating order:', error);
                alert('Order created but there was an error. Please contact support with payment ID: ' + response.razorpay_payment_id);
            }
        },
        prefill: {
            name: fullName,
            email: user.email,
            contact: phone
        },
        theme: {
            color: '#1e3a8a'
        }
    };
    
    const rzp = new Razorpay(options);
    
    rzp.on('payment.failed', function(response) {
        alert('Payment failed. Please try again.');
        console.error('Payment failed:', response.error);
    });
    
    rzp.open();
}

// Handle UPI Payment
async function handleUPIPayment(orderData, cart, total) {
    try {
        console.log('Starting UPI payment process...', { orderData, cart, total });
        
        // Create order in Firestore with pending payment
        orderData.paymentStatus = 'pending';
        orderData.paymentMethod = 'upi';
        
        console.log('Creating order in Firestore...');
        const orderRef = await addDoc(collection(db, 'orders'), orderData);
        console.log('Order created successfully:', orderRef.id);
        
        // Update product stock (reserve items)
        console.log('Updating product stock...');
        for (const item of cart) {
            try {
                const productRef = doc(db, 'products', item.productId);
                const productDoc = await getDoc(productRef);
                if (productDoc.exists()) {
                    const currentStock = productDoc.data().stock;
                    await updateDoc(productRef, {
                        stock: currentStock - item.quantity
                    });
                    console.log(`Stock updated for product ${item.productId}`);
                }
            } catch (stockError) {
                console.error(`Error updating stock for product ${item.productId}:`, stockError);
            }
        }
        
        // Update coupon usage
        if (appliedCoupon) {
            try {
                console.log('Updating coupon usage...');
                const couponRef = doc(db, 'coupons', appliedCoupon.id);
                await updateDoc(couponRef, {
                    usedCount: (appliedCoupon.usedCount || 0) + 1
                });
            } catch (couponError) {
                console.error('Error updating coupon:', couponError);
            }
        }
        
        // Update user wallet (deduct used points, add cashback)
        try {
            console.log('Updating user wallet...');
            const userRef = doc(db, 'users', auth.currentUser.uid);
            const userDoc = await getDoc(userRef);
            if (userDoc.exists()) {
                const userData = userDoc.data();
                const currentWallet = userData.walletPoints || 0;
                const newWallet = currentWallet - walletPointsUsed + Math.round(total * 0.02); // 2% cashback
                await updateDoc(userRef, {
                    walletPoints: Math.max(0, newWallet)
                });
                console.log('Wallet updated');
            }
        } catch (walletError) {
            console.error('Error updating wallet:', walletError);
        }
        
        // Clear cart
        console.log('Clearing cart...');
        clearCart();
        console.log('Cart cleared');
        
        // Track purchase event
        if (analytics) {
            logEvent(analytics, 'purchase', {
                transaction_id: orderRef.id,
                value: total,
                currency: 'INR',
                items: cart.map(item => ({
                    item_id: item.productId,
                    item_name: item.name,
                    price: item.price,
                    quantity: item.quantity
                }))
            });
        }
        
        if (typeof gtag !== 'undefined') {
            gtag('event', 'purchase', {
                transaction_id: orderRef.id,
                value: total,
                currency: 'INR',
                items: cart.map(item => ({
                    item_id: item.productId,
                    item_name: item.name,
                    price: item.price,
                    quantity: item.quantity
                }))
            });
        }
        
        // Show UPI payment instructions
        const upiId = orderData.upiId;
        const paymentMessage = `UPI Payment Instructions:\n\n1. Open your UPI app (PhonePe, Google Pay, Paytm, etc.)\n2. Send payment to: ${upiId}\n3. Amount: ₹${total.toFixed(2)}\n4. Order ID: ${orderRef.id.substring(0, 8)}\n\nAfter payment, your order will be confirmed.\nYou can track your order in "My Orders" section.\n\nOrder ID: ${orderRef.id}`;
        
        // Show UPI payment instructions
        const upiId = orderData.upiId;
        const paymentMessage = `UPI Payment Instructions:\n\n1. Open your UPI app (PhonePe, Google Pay, Paytm, etc.)\n2. Send payment to: ${upiId}\n3. Amount: ₹${total.toFixed(2)}\n4. Order ID: ${orderRef.id.substring(0, 8)}\n\nAfter payment, your order will be confirmed.\nYou can track your order in "My Orders" section.\n\nOrder ID: ${orderRef.id}`;
        
        console.log('Showing payment instructions...');
        console.log('Order ID:', orderRef.id);
        
        // Show alert and then redirect
        alert(paymentMessage);
        
        console.log('Redirecting to orders page...');
        // Redirect to orders page
        window.location.href = `my-orders.html?orderId=${orderRef.id}`;
        
    } catch (error) {
        console.error('Error creating UPI order:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            name: error.name
        });
        alert('Error creating order. Please try again.\n\nError: ' + error.message + '\n\nCheck browser console (F12) for more details.');
    }
}

// Initialize checkout on page load
if (window.location.pathname.includes('checkout.html')) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCheckout);
    } else {
        initCheckout();
    }
}

