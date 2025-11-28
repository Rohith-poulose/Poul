import { auth, db } from './firebase.js';
import { collection, query, where, getDocs, orderBy, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { requireAuth } from './auth.js';
import { formatCurrency, formatDate, getOrderStatusColor } from './utils.js';

// Load user orders
export async function loadUserOrders() {
    const isAuthenticated = await requireAuth();
    if (!isAuthenticated) return;
    
    const user = auth.currentUser;
    if (!user) return;
    
    try {
        const ordersRef = collection(db, 'orders');
        const q = query(
            ordersRef,
            where('userId', '==', user.uid),
            orderBy('timestamp', 'desc')
        );
        
        // Use real-time listener
        onSnapshot(q, (snapshot) => {
            const orders = [];
            snapshot.forEach((doc) => {
                orders.push({ id: doc.id, ...doc.data() });
            });
            
            displayOrders(orders);
        }, (error) => {
            console.error('Error loading orders:', error);
            document.getElementById('loadingOrders').innerHTML = '<p class="text-red-500">Error loading orders. Please try again.</p>';
        });
    } catch (error) {
        console.error('Error loading orders:', error);
        document.getElementById('loadingOrders').innerHTML = '<p class="text-red-500">Error loading orders. Please try again.</p>';
    }
}

// Display orders
function displayOrders(orders) {
    const ordersList = document.getElementById('ordersList');
    const emptyOrders = document.getElementById('emptyOrders');
    const loadingOrders = document.getElementById('loadingOrders');
    
    if (loadingOrders) loadingOrders.style.display = 'none';
    
    if (orders.length === 0) {
        if (ordersList) ordersList.style.display = 'none';
        if (emptyOrders) emptyOrders.style.display = 'block';
        return;
    }
    
    if (emptyOrders) emptyOrders.style.display = 'none';
    if (ordersList) {
        ordersList.style.display = 'block';
        ordersList.innerHTML = orders.map(order => `
            <div class="bg-white rounded-lg shadow-md p-6 mb-6">
                <div class="flex justify-between items-start mb-4">
                    <div>
                        <h3 class="text-xl font-bold">Order #${order.id.substring(0, 8)}</h3>
                        <p class="text-gray-500 text-sm">Placed on ${formatDate(order.timestamp)}</p>
                    </div>
                    <span class="px-4 py-2 rounded-full text-white text-sm ${getOrderStatusColor(order.orderStatus)}">
                        ${order.orderStatus}
                    </span>
                </div>
                
                <div class="mb-4">
                    <h4 class="font-semibold mb-2">Items:</h4>
                    <ul class="space-y-2">
                        ${order.items.map(item => `
                            <li class="flex justify-between">
                                <span>${item.name} x ${item.quantity}</span>
                                <span>${formatCurrency(item.price * item.quantity)}</span>
                            </li>
                        `).join('')}
                    </ul>
                </div>
                
                <div class="border-t pt-4 mb-4">
                    <div class="flex justify-between mb-2">
                        <span>Subtotal:</span>
                        <span>${formatCurrency(order.subtotal || order.totalAmount)}</span>
                    </div>
                    ${order.couponDiscount > 0 ? `
                        <div class="flex justify-between mb-2 text-green-600">
                            <span>Coupon Discount (${order.couponUsed}):</span>
                            <span>-${formatCurrency(order.couponDiscount)}</span>
                        </div>
                    ` : ''}
                    ${order.referralDiscount > 0 ? `
                        <div class="flex justify-between mb-2 text-green-600">
                            <span>Referral Discount:</span>
                            <span>-${formatCurrency(order.referralDiscount)}</span>
                        </div>
                    ` : ''}
                    ${order.walletDiscount > 0 ? `
                        <div class="flex justify-between mb-2 text-green-600">
                            <span>Wallet Points Used:</span>
                            <span>-${formatCurrency(order.walletDiscount)}</span>
                        </div>
                    ` : ''}
                    <div class="flex justify-between text-xl font-bold">
                        <span>Total:</span>
                        <span>${formatCurrency(order.totalAmount)}</span>
                    </div>
                </div>
                
                ${order.address ? `
                    <div class="border-t pt-4 mb-4">
                        <h4 class="font-semibold mb-2">Shipping Address:</h4>
                        <p class="text-gray-600">
                            ${order.address.fullName}<br>
                            ${order.address.addressLine1}<br>
                            ${order.address.addressLine2 ? order.address.addressLine2 + '<br>' : ''}
                            ${order.address.city}, ${order.address.state} ${order.address.pincode}<br>
                            ${order.address.country}<br>
                            Phone: ${order.address.phone}
                        </p>
                    </div>
                ` : ''}
                
                ${order.courierName || order.trackingId ? `
                    <div class="border-t pt-4 mb-4">
                        <h4 class="font-semibold mb-2">Tracking Information:</h4>
                        ${order.courierName ? `<p><strong>Courier:</strong> ${order.courierName}</p>` : ''}
                        ${order.trackingId ? `
                            <p><strong>Tracking ID:</strong> 
                                ${order.trackingUrl ? `<a href="${order.trackingUrl}" target="_blank" class="text-blue-600 hover:underline">${order.trackingId}</a>` : order.trackingId}
                            </p>
                        ` : ''}
                        ${order.estimatedDelivery ? `<p><strong>Estimated Delivery:</strong> ${formatDate(order.estimatedDelivery)}</p>` : ''}
                    </div>
                ` : ''}
                
                ${order.adminNote ? `
                    <div class="border-t pt-4 mb-4">
                        <h4 class="font-semibold mb-2">Admin Note:</h4>
                        <p class="text-gray-600">${order.adminNote}</p>
                    </div>
                ` : ''}
                
                ${order.trackingHistory && order.trackingHistory.length > 0 ? `
                    <div class="border-t pt-4">
                        <h4 class="font-semibold mb-4">Tracking History:</h4>
                        <div class="space-y-2">
                            ${order.trackingHistory.map(entry => `
                                <div class="flex items-start gap-3">
                                    <div class="w-2 h-2 rounded-full bg-blue-500 mt-2"></div>
                                    <div>
                                        <p class="font-semibold">${entry.status}</p>
                                        <p class="text-sm text-gray-500">${formatDate(entry.timestamp)}</p>
                                        ${entry.note ? `<p class="text-sm text-gray-600 mt-1">${entry.note}</p>` : ''}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}
                
                ${order.courierSlipUrl ? `
                    <div class="border-t pt-4 mt-4">
                        <h4 class="font-semibold mb-2">Courier Slip:</h4>
                        <a href="${order.courierSlipUrl}" target="_blank" class="text-blue-600 hover:underline">View Courier Slip</a>
                    </div>
                ` : ''}
            </div>
        `).join('');
    }
}

// Initialize orders page
if (window.location.pathname.includes('my-orders.html')) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', loadUserOrders);
    } else {
        loadUserOrders();
    }
}

