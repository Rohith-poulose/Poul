import { db } from './firebase.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { formatCurrency } from './utils.js';

// Get cart from localStorage
export function getCart() {
    try {
        const cart = localStorage.getItem('cart');
        if (!cart) {
            console.log('No cart found in localStorage');
            return [];
        }
        const parsedCart = JSON.parse(cart);
        console.log('Cart retrieved from localStorage:', parsedCart);
        return parsedCart;
    } catch (error) {
        console.error('Error reading cart from localStorage:', error);
        return [];
    }
}

// Save cart to localStorage
function saveCart(cart) {
    try {
        console.log('Saving cart to localStorage:', cart);
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartCount();
        console.log('Cart saved successfully');
    } catch (error) {
        console.error('Error saving cart to localStorage:', error);
        alert('Error saving cart. Please try again.');
    }
}

// Update cart count in navigation
export function updateCartCount() {
    const cart = getCart();
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const cartCountElements = document.querySelectorAll('#cartCount');
    cartCountElements.forEach(el => {
        if (el) el.textContent = totalItems;
    });
}

// Add item to cart
export async function addToCart(productId, quantity = 1) {
    try {
        // Get product details from Firestore
        const productDoc = await getDoc(doc(db, 'products', productId));
        if (!productDoc.exists()) {
            alert('Product not found');
            return;
        }
        
        const product = productDoc.data();
        
        // Check stock availability
        if (product.stock < quantity) {
            alert(`Only ${product.stock} items available in stock`);
            return;
        }
        
        const cart = getCart();
        const existingItemIndex = cart.findIndex(item => item.productId === productId);
        
        if (existingItemIndex > -1) {
            // Update quantity
            const newQuantity = cart[existingItemIndex].quantity + quantity;
            if (newQuantity > product.stock) {
                alert(`Only ${product.stock} items available in stock`);
                return;
            }
            cart[existingItemIndex].quantity = newQuantity;
        } else {
            // Add new item
            cart.push({
                productId: productId,
                name: product.name,
                price: product.price,
                image: product.images && product.images.length > 0 ? product.images[0] : '',
                quantity: quantity,
                stock: product.stock
            });
        }
        
        saveCart(cart);
        
        // Track add to cart event
        if (typeof gtag !== 'undefined') {
            gtag('event', 'add_to_cart', {
                currency: 'INR',
                value: product.price * quantity,
                items: [{
                    item_id: productId,
                    item_name: product.name,
                    category: product.category,
                    price: product.price,
                    quantity: quantity
                }]
            });
        }
        
        // Show success message
        showCartNotification('Item added to cart!');
        
        // If on cart page, reload it
        if (window.location.pathname.includes('cart.html')) {
            loadCartPage();
        }
    } catch (error) {
        console.error('Error adding to cart:', error);
        alert('Error adding item to cart. Please try again.');
    }
}

// Remove item from cart
export function removeFromCart(productId) {
    const cart = getCart();
    const filteredCart = cart.filter(item => item.productId !== productId);
    saveCart(filteredCart);
    
    if (window.location.pathname.includes('cart.html')) {
        loadCartPage();
    }
}

// Update item quantity in cart
export function updateCartQuantity(productId, quantity) {
    if (quantity <= 0) {
        removeFromCart(productId);
        return;
    }
    
    const cart = getCart();
    const item = cart.find(item => item.productId === productId);
    if (item) {
        if (quantity > item.stock) {
            alert(`Only ${item.stock} items available in stock`);
            return;
        }
        item.quantity = quantity;
        saveCart(cart);
        
        if (window.location.pathname.includes('cart.html')) {
            loadCartPage();
        }
    }
}

// Clear cart
export function clearCart() {
    localStorage.removeItem('cart');
    updateCartCount();
}

// Get cart total
export function getCartTotal() {
    const cart = getCart();
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
}

// Load cart page
export async function loadCartPage() {
    const cart = getCart();
    const cartItems = document.getElementById('cartItems');
    const emptyCart = document.getElementById('emptyCart');
    const checkoutBtn = document.getElementById('checkoutBtn');
    
    if (cart.length === 0) {
        if (cartItems) cartItems.style.display = 'none';
        if (emptyCart) emptyCart.style.display = 'block';
        if (checkoutBtn) checkoutBtn.disabled = true;
        updateCartSummary(0, 0, 0, 0);
        return;
    }
    
    if (emptyCart) emptyCart.style.display = 'none';
    if (cartItems) {
        cartItems.style.display = 'block';
        cartItems.innerHTML = cart.map(item => `
            <div class="cart-item flex flex-col md:flex-row gap-6">
                <img src="${item.image || 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400&h=400&fit=crop'}" 
                     alt="${item.name}" 
                     class="w-full md:w-48 h-48 object-cover rounded-2xl shadow-lg">
                <div class="flex-1">
                    <h3 class="font-bold text-xl mb-2 text-gray-800">${item.name}</h3>
                    <p class="text-2xl font-bold mb-4 price">${formatCurrency(item.price)}</p>
                    <div class="flex items-center gap-4 flex-wrap">
                        <div class="flex items-center gap-3 bg-gray-100 rounded-xl p-2">
                            <button onclick="updateCartQuantity('${item.productId}', ${item.quantity - 1})" 
                                    class="bg-white px-4 py-2 rounded-lg font-bold text-gray-700 hover:bg-gray-200 transition-all shadow-sm">-</button>
                            <span class="px-6 font-bold text-lg">${item.quantity}</span>
                            <button onclick="updateCartQuantity('${item.productId}', ${item.quantity + 1})" 
                                    class="bg-white px-4 py-2 rounded-lg font-bold text-gray-700 hover:bg-gray-200 transition-all shadow-sm">+</button>
                        </div>
                        <button onclick="removeFromCart('${item.productId}')" 
                                class="text-red-600 hover:text-red-800 font-semibold hover:underline">Remove</button>
                    </div>
                </div>
                <div class="text-right">
                    <p class="text-2xl font-bold price">${formatCurrency(item.price * item.quantity)}</p>
                </div>
            </div>
        `).join('');
    }
    
    if (checkoutBtn) {
        checkoutBtn.disabled = false;
        // Add click handler to navigate to checkout (only if not already added)
        if (!checkoutBtn.hasAttribute('data-listener-added')) {
            checkoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                const currentCart = getCart();
                console.log('Cart before navigating to checkout:', currentCart);
                console.log('Cart items count:', currentCart.length);
                
                if (currentCart.length === 0) {
                    alert('Your cart is empty. Please add items to cart first.');
                    return;
                }
                
                // Verify cart is saved before navigating
                const savedCart = localStorage.getItem('cart');
                console.log('Cart in localStorage before navigation:', savedCart);
                
                window.location.href = 'checkout.html';
            });
            checkoutBtn.setAttribute('data-listener-added', 'true');
        }
    }
    
    const subtotal = getCartTotal();
    updateCartSummary(subtotal, 0, 0, 0);
}

// Update cart summary
export function updateCartSummary(subtotal, couponDiscount, referralDiscount, walletDiscount) {
    const total = subtotal - couponDiscount - referralDiscount - walletDiscount;
    
    const subtotalEl = document.getElementById('subtotal');
    const couponDiscountEl = document.getElementById('couponDiscount');
    const referralDiscountEl = document.getElementById('referralDiscount');
    const walletDiscountEl = document.getElementById('walletDiscount');
    const totalEl = document.getElementById('total');
    
    if (subtotalEl) subtotalEl.textContent = formatCurrency(subtotal);
    if (couponDiscountEl) couponDiscountEl.textContent = `-${formatCurrency(couponDiscount)}`;
    if (referralDiscountEl) referralDiscountEl.textContent = `-${formatCurrency(referralDiscount)}`;
    if (walletDiscountEl) walletDiscountEl.textContent = `-${formatCurrency(walletDiscount)}`;
    if (totalEl) totalEl.textContent = formatCurrency(Math.max(0, total));
}

// Show cart notification
function showCartNotification(message) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg z-50';
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// Make functions available globally
window.removeFromCart = removeFromCart;
window.updateCartQuantity = updateCartQuantity;

// Initialize cart count on page load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updateCartCount);
} else {
    updateCartCount();
}

// Load cart page if on cart.html
if (window.location.pathname.includes('cart.html')) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', loadCartPage);
    } else {
        loadCartPage();
    }
}

// Debug: Log cart on page load to verify it's not being cleared
window.addEventListener('load', () => {
    const cart = getCart();
    console.log('Cart on window load:', cart);
    console.log('Cart length:', cart.length);
});

