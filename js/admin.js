import { auth, db, storage } from './firebase.js';
import { 
    collection, 
    getDocs, 
    addDoc, 
    doc, 
    getDoc, 
    updateDoc, 
    deleteDoc, 
    query, 
    where, 
    orderBy, 
    limit,
    serverTimestamp,
    Timestamp
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { ref, uploadBytes, getDownloadURL } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js';
import { requireAdmin } from './auth.js';
import { formatCurrency, formatDate, formatDateOnly } from './utils.js';

let weeklySalesChart = null;

// Initialize admin dashboard
export async function initAdmin() {
    const isAdmin = await requireAdmin();
    if (!isAdmin) return;
    
    // Set admin email
    const user = auth.currentUser;
    if (user) {
        const adminEmail = document.getElementById('adminEmail');
        if (adminEmail) adminEmail.textContent = user.email;
    }
    
    // Setup tab switching
    setupTabs();
    
    // Load overview data
    loadOverview();
    
    // Load products
    loadProducts();
    
    // Load orders
    loadOrders();
    
    // Load coupons
    loadCoupons();
    
    // Load referral data
    loadReferralData();
    
    // Setup product form
    setupProductForm();
    
    // Setup coupon form
    setupCouponForm();
    
    // Setup order form
    setupOrderForm();
}

// Setup tab switching
function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-tab');
            
            // Update active button
            tabButtons.forEach(b => {
                b.classList.remove('active', 'border-blue-900', 'border-b-2');
            });
            btn.classList.add('active', 'border-blue-900', 'border-b-2');
            
            // Show/hide tab content
            tabContents.forEach(content => {
                content.style.display = 'none';
            });
            
            const targetTab = document.getElementById(`${tabName}Tab`);
            if (targetTab) {
                targetTab.style.display = 'block';
                
                // Reload data when switching tabs
                if (tabName === 'overview') {
                    loadOverview();
                } else if (tabName === 'products') {
                    loadProducts();
                } else if (tabName === 'orders') {
                    loadOrders();
                } else if (tabName === 'coupons') {
                    loadCoupons();
                } else if (tabName === 'referral') {
                    loadReferralData();
                }
            }
        });
    });
}

// Load overview data
async function loadOverview() {
    try {
        // Load total sales
        const ordersRef = collection(db, 'orders');
        const ordersSnapshot = await getDocs(ordersRef);
        
        let totalSales = 0;
        let todaySales = 0;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const weeklySales = {};
        const productSales = {};
        
        ordersSnapshot.forEach(doc => {
            const order = doc.data();
            if (order.paymentStatus === 'paid') {
                totalSales += order.totalAmount || 0;
                
                // Today's sales
                const orderDate = order.timestamp?.toDate() || new Date();
                if (orderDate >= today) {
                    todaySales += order.totalAmount || 0;
                }
                
                // Weekly sales
                const weekKey = getWeekKey(orderDate);
                weeklySales[weekKey] = (weeklySales[weekKey] || 0) + order.totalAmount;
                
                // Product sales
                order.items?.forEach(item => {
                    productSales[item.productId] = (productSales[item.productId] || 0) + item.quantity;
                });
            }
        });
        
        document.getElementById('totalSales').textContent = formatCurrency(totalSales);
        document.getElementById('todaySales').textContent = formatCurrency(todaySales);
        
        // Load total users
        const usersRef = collection(db, 'users');
        const usersSnapshot = await getDocs(usersRef);
        document.getElementById('totalUsers').textContent = usersSnapshot.size;
        
        // Load total orders
        document.getElementById('totalOrders').textContent = ordersSnapshot.size;
        
        // Load weekly sales chart
        loadWeeklySalesChart(weeklySales);
        
        // Load best selling products
        await loadBestSellingProducts(productSales);
        
        // Load low stock alerts
        await loadLowStockAlerts();
    } catch (error) {
        console.error('Error loading overview:', error);
    }
}

// Get week key for grouping
function getWeekKey(date) {
    const weekStart = new Date(date);
    weekStart.setDate(date.getDate() - date.getDay());
    return weekStart.toISOString().split('T')[0];
}

// Load weekly sales chart
function loadWeeklySalesChart(weeklySales) {
    const ctx = document.getElementById('weeklySalesChart');
    if (!ctx) return;
    
    const labels = Object.keys(weeklySales).sort().slice(-7);
    const data = labels.map(key => weeklySales[key] || 0);
    
    if (weeklySalesChart) {
        weeklySalesChart.destroy();
    }
    
    weeklySalesChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels.map(key => formatDateOnly(Timestamp.fromDate(new Date(key)))),
            datasets: [{
                label: 'Sales (₹)',
                data: data,
                borderColor: 'rgb(30, 58, 138)',
                backgroundColor: 'rgba(30, 58, 138, 0.1)',
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

// Load best selling products
async function loadBestSellingProducts(productSales) {
    const bestSellingProducts = document.getElementById('bestSellingProducts');
    if (!bestSellingProducts) return;
    
    const sortedProducts = Object.entries(productSales)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
    
    let html = '<div class="space-y-2">';
    for (const [productId, quantity] of sortedProducts) {
        try {
            const productDoc = await getDoc(doc(db, 'products', productId));
            if (productDoc.exists()) {
                const product = productDoc.data();
                html += `
                    <div class="flex justify-between items-center p-2 bg-gray-50 rounded">
                        <span>${product.name}</span>
                        <span class="font-semibold">${quantity} sold</span>
                    </div>
                `;
            }
        } catch (error) {
            console.error('Error loading product:', error);
        }
    }
    html += '</div>';
    
    bestSellingProducts.innerHTML = html || '<p class="text-gray-500">No sales data yet</p>';
}

// Load low stock alerts
async function loadLowStockAlerts() {
    const lowStockAlerts = document.getElementById('lowStockAlerts');
    if (!lowStockAlerts) return;
    
    try {
        const productsRef = collection(db, 'products');
        const productsSnapshot = await getDocs(productsRef);
        
        const lowStockProducts = [];
        productsSnapshot.forEach(doc => {
            const product = { id: doc.id, ...doc.data() };
            if (product.stock < 10) {
                lowStockProducts.push(product);
            }
        });
        
        if (lowStockProducts.length === 0) {
            lowStockAlerts.innerHTML = '<p class="text-green-600">All products are well stocked!</p>';
            return;
        }
        
        lowStockAlerts.innerHTML = `
            <div class="space-y-2">
                ${lowStockProducts.map(product => `
                    <div class="flex justify-between items-center p-3 bg-red-50 rounded border border-red-200">
                        <div>
                            <p class="font-semibold">${product.name}</p>
                            <p class="text-sm text-gray-600">SKU: ${product.sku || 'N/A'}</p>
                        </div>
                        <span class="text-red-600 font-bold">${product.stock} left</span>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        console.error('Error loading low stock alerts:', error);
    }
}

// Load products
async function loadProducts() {
    try {
        const productsRef = collection(db, 'products');
        const productsSnapshot = await getDocs(query(productsRef, orderBy('createdAt', 'desc')));
        
        const tbody = document.getElementById('productsTableBody');
        if (!tbody) return;
        
        if (productsSnapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-8 text-center text-gray-500">No products found</td></tr>';
            return;
        }
        
        tbody.innerHTML = productsSnapshot.docs.map(doc => {
            const product = { id: doc.id, ...doc.data() };
            return `
                <tr class="border-b">
                    <td class="px-4 py-3">${product.name}</td>
                    <td class="px-4 py-3">${product.sku || 'N/A'}</td>
                    <td class="px-4 py-3">${formatCurrency(product.price || 0)}</td>
                    <td class="px-4 py-3 ${product.stock < 10 ? 'text-red-600 font-semibold' : ''}">${product.stock || 0}</td>
                    <td class="px-4 py-3">${product.category || 'Uncategorized'}</td>
                    <td class="px-4 py-3">
                        <button onclick="editProduct('${product.id}')" class="text-blue-600 hover:text-blue-800 mr-2">Edit</button>
                        <button onclick="deleteProduct('${product.id}')" class="text-red-600 hover:text-red-800">Delete</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

// Setup product form
function setupProductForm() {
    const addProductBtn = document.getElementById('addProductBtn');
    const productForm = document.getElementById('productForm');
    const productModal = document.getElementById('productModal');
    const closeProductModal = document.getElementById('closeProductModal');
    
    if (addProductBtn) {
        addProductBtn.addEventListener('click', () => {
            openProductModal();
        });
    }
    
    if (closeProductModal) {
        closeProductModal.addEventListener('click', () => {
            productModal.classList.add('hidden');
        });
    }
    
    if (productForm) {
        productForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveProduct();
        });
    }
    
    // Handle image preview
    const productImages = document.getElementById('productImages');
    const productImageUrls = document.getElementById('productImageUrls');
    const productImagePreview = document.getElementById('productImagePreview');
    
    if (productImages) {
        productImages.addEventListener('change', (e) => {
            previewImages(e.target.files);
        });
    }
    
    if (productImageUrls) {
        productImageUrls.addEventListener('input', (e) => {
            previewImageUrls(e.target.value);
        });
    }
}

// Open product modal
function openProductModal(productId = null) {
    const modal = document.getElementById('productModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('productForm');
    
    if (productId) {
        modalTitle.textContent = 'Edit Product';
        loadProductForEdit(productId);
    } else {
        modalTitle.textContent = 'Add Product';
        form.reset();
        document.getElementById('productId').value = '';
        document.getElementById('productImagePreview').innerHTML = '';
    }
    
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

// Load product for editing
async function loadProductForEdit(productId) {
    try {
        const productDoc = await getDoc(doc(db, 'products', productId));
        if (!productDoc.exists()) return;
        
        const product = productDoc.data();
        document.getElementById('productId').value = productId;
        document.getElementById('productName').value = product.name || '';
        document.getElementById('productPrice').value = product.price || '';
        document.getElementById('productStock').value = product.stock || '';
        document.getElementById('productSku').value = product.sku || '';
        document.getElementById('productCategory').value = product.category || '';
        document.getElementById('productModel').value = product.modelCompatibility || '';
        document.getElementById('productDescription').value = product.description || '';
        
        // Preview existing images
        if (product.images && product.images.length > 0) {
            const preview = document.getElementById('productImagePreview');
            preview.innerHTML = product.images.map(img => `
                <img src="${img}" alt="Preview" class="w-full h-24 object-cover rounded">
            `).join('');
        }
    } catch (error) {
        console.error('Error loading product:', error);
    }
}

// Save product
async function saveProduct() {
    try {
        // Get form values
        const productId = document.getElementById('productId').value;
        const name = document.getElementById('productName').value.trim();
        const price = parseFloat(document.getElementById('productPrice').value);
        const stock = parseInt(document.getElementById('productStock').value);
        const sku = document.getElementById('productSku').value.trim();
        const category = document.getElementById('productCategory').value;
        const modelCompatibility = document.getElementById('productModel').value.trim();
        const description = document.getElementById('productDescription').value.trim();
        
        // Validate required fields
        if (!name) {
            alert('Please enter a product name');
            return;
        }
        if (!price || price <= 0) {
            alert('Please enter a valid price');
            return;
        }
        if (stock < 0 || isNaN(stock)) {
            alert('Please enter a valid stock quantity');
            return;
        }
        if (!sku) {
            alert('Please enter a SKU');
            return;
        }
        if (!category) {
            alert('Please select a category');
            return;
        }
        
        // Handle images
        let images = [];
        
        // Get images from URLs (this works without Firebase Storage)
        const imageUrls = document.getElementById('productImageUrls').value;
        if (imageUrls) {
            images = imageUrls.split('\n')
                .map(url => url.trim())
                .filter(url => url && url.startsWith('http'));
        }
        
        // Upload files to Firebase Storage (optional - only if Storage is available)
        const files = document.getElementById('productImages').files;
        if (files.length > 0) {
            try {
                for (const file of files) {
                    const storageRef = ref(storage, `products/${Date.now()}_${file.name}`);
                    await uploadBytes(storageRef, file);
                    const url = await getDownloadURL(storageRef);
                    images.push(url);
                }
            } catch (storageError) {
                console.warn('Firebase Storage not available. Using external URLs only.', storageError);
                // Don't show alert if user is using external URLs - just continue
                if (images.length === 0) {
                    alert('Note: Image upload requires Firebase Storage (paid plan). Please use external image URLs instead. You can paste image URLs in the text area below.');
                }
            }
        }
        
        const productData = {
            name,
            price,
            stock,
            sku,
            category,
            modelCompatibility: modelCompatibility || null,
            description: description || null,
            images: images.length > 0 ? images : [],
            updatedAt: serverTimestamp()
        };
        
        if (productId) {
            // Update existing product
            await updateDoc(doc(db, 'products', productId), productData);
            alert('Product updated successfully!');
        } else {
            // Create new product
            productData.createdAt = serverTimestamp();
            await addDoc(collection(db, 'products'), productData);
            alert('Product added successfully!');
        }
        
        // Close modal and reload products
        document.getElementById('productModal').classList.add('hidden');
        document.getElementById('productForm').reset();
        document.getElementById('productImagePreview').innerHTML = '';
        loadProducts();
    } catch (error) {
        console.error('Error saving product:', error);
        alert('Error saving product: ' + error.message + '\n\nPlease check:\n1. All required fields are filled\n2. Firebase is properly configured\n3. You have admin permissions');
    }
}

// Delete product
window.deleteProduct = async function(productId) {
    if (!confirm('Are you sure you want to delete this product?')) return;
    
    try {
        await deleteDoc(doc(db, 'products', productId));
        loadProducts();
    } catch (error) {
        console.error('Error deleting product:', error);
        alert('Error deleting product. Please try again.');
    }
};

// Edit product
window.editProduct = function(productId) {
    openProductModal(productId);
};

// Preview images
function previewImages(files) {
    const preview = document.getElementById('productImagePreview');
    preview.innerHTML = '';
    
    Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = document.createElement('img');
            img.src = e.target.result;
            img.className = 'w-full h-24 object-cover rounded';
            preview.appendChild(img);
        };
        reader.readAsDataURL(file);
    });
}

// Preview image URLs
function previewImageUrls(urls) {
    const preview = document.getElementById('productImagePreview');
    const urlArray = urls.split('\n').map(url => url.trim()).filter(url => url);
    
    preview.innerHTML = urlArray.map(url => `
        <img src="${url}" alt="Preview" class="w-full h-24 object-cover rounded" onerror="this.style.display='none'">
    `).join('');
}

// Load orders
async function loadOrders(statusFilter = '') {
    try {
        let ordersRef = collection(db, 'orders');
        let q = query(ordersRef, orderBy('timestamp', 'desc'));
        
        if (statusFilter) {
            q = query(ordersRef, where('orderStatus', '==', statusFilter), orderBy('timestamp', 'desc'));
        }
        
        const ordersSnapshot = await getDocs(q);
        const ordersList = document.getElementById('ordersList');
        
        if (!ordersList) return;
        
        if (ordersSnapshot.empty) {
            ordersList.innerHTML = '<p class="text-gray-500">No orders found</p>';
            return;
        }
        
        ordersList.innerHTML = ordersSnapshot.docs.map(doc => {
            const order = { id: doc.id, ...doc.data() };
            return `
                <div class="bg-white p-6 rounded-lg shadow mb-4">
                    <div class="flex justify-between items-start mb-4">
                        <div>
                            <h3 class="text-lg font-bold">Order #${order.id.substring(0, 8)}</h3>
                            <p class="text-sm text-gray-500">${formatDate(order.timestamp)}</p>
                            <p class="text-sm">User: ${order.userId.substring(0, 8)}...</p>
                        </div>
                        <span class="px-3 py-1 rounded-full text-white text-sm bg-blue-500">${order.orderStatus}</span>
                    </div>
                    <div class="mb-4">
                        <p><strong>Items:</strong> ${order.items?.length || 0}</p>
                        <p><strong>Total:</strong> ${formatCurrency(order.totalAmount || 0)}</p>
                    </div>
                    <button onclick="openOrderModal('${order.id}')" class="bg-blue-900 text-white px-4 py-2 rounded hover:bg-blue-800">
                        Update Tracking
                    </button>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading orders:', error);
    }
}

// Setup order form
function setupOrderForm() {
    const orderForm = document.getElementById('orderForm');
    const orderModal = document.getElementById('orderModal');
    const closeOrderModal = document.getElementById('closeOrderModal');
    
    if (closeOrderModal) {
        closeOrderModal.addEventListener('click', () => {
            orderModal.classList.add('hidden');
        });
    }
    
    if (orderForm) {
        orderForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await updateOrder();
        });
    }
    
    // Order status filter
    const orderStatusFilter = document.getElementById('orderStatusFilter');
    if (orderStatusFilter) {
        orderStatusFilter.addEventListener('change', (e) => {
            loadOrders(e.target.value);
        });
    }
}

// Open order modal
window.openOrderModal = async function(orderId) {
    try {
        const orderDoc = await getDoc(doc(db, 'orders', orderId));
        if (!orderDoc.exists()) return;
        
        const order = orderDoc.data();
        document.getElementById('orderId').value = orderId;
        document.getElementById('orderStatus').value = order.orderStatus || 'Received';
        document.getElementById('courierName').value = order.courierName || '';
        document.getElementById('trackingId').value = order.trackingId || '';
        document.getElementById('trackingUrl').value = order.trackingUrl || '';
        document.getElementById('estimatedDelivery').value = order.estimatedDelivery ? 
            order.estimatedDelivery.toDate().toISOString().split('T')[0] : '';
        document.getElementById('adminNote').value = order.adminNote || '';
        
        const modal = document.getElementById('orderModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    } catch (error) {
        console.error('Error loading order:', error);
    }
};

// Update order
async function updateOrder() {
    try {
        const orderId = document.getElementById('orderId').value;
        const orderStatus = document.getElementById('orderStatus').value;
        const courierName = document.getElementById('courierName').value;
        const trackingId = document.getElementById('trackingId').value;
        const trackingUrl = document.getElementById('trackingUrl').value;
        const estimatedDelivery = document.getElementById('estimatedDelivery').value;
        const adminNote = document.getElementById('adminNote').value;
        
        const updateData = {
            orderStatus,
            courierName: courierName || null,
            trackingId: trackingId || null,
            trackingUrl: trackingUrl || null,
            estimatedDelivery: estimatedDelivery ? Timestamp.fromDate(new Date(estimatedDelivery)) : null,
            adminNote: adminNote || null,
            updatedAt: serverTimestamp()
        };
        
        // Add to tracking history
        const orderDoc = await getDoc(doc(db, 'orders', orderId));
        if (orderDoc.exists()) {
            const existingOrder = orderDoc.data();
            const trackingHistory = existingOrder.trackingHistory || [];
            trackingHistory.push({
                status: orderStatus,
                timestamp: serverTimestamp(),
                note: adminNote || null
            });
            updateData.trackingHistory = trackingHistory;
        }
        
        // Handle courier slip upload (optional - only if Storage is available)
        const courierSlip = document.getElementById('courierSlip').files[0];
        if (courierSlip) {
            try {
                const storageRef = ref(storage, `courier-slips/${Date.now()}_${courierSlip.name}`);
                await uploadBytes(storageRef, courierSlip);
                const url = await getDownloadURL(storageRef);
                updateData.courierSlipUrl = url;
            } catch (storageError) {
                console.warn('Firebase Storage not available for courier slip upload.', storageError);
                alert('Note: Courier slip upload is not available. Firebase Storage requires a paid plan. You can add the courier slip URL manually later.');
                // Continue without courier slip upload
            }
        }
        
        await updateDoc(doc(db, 'orders', orderId), updateData);
        
        document.getElementById('orderModal').classList.add('hidden');
        loadOrders();
    } catch (error) {
        console.error('Error updating order:', error);
        alert('Error updating order. Please try again.');
    }
}

// Load coupons
async function loadCoupons() {
    try {
        const couponsRef = collection(db, 'coupons');
        const couponsSnapshot = await getDocs(query(couponsRef, orderBy('createdAt', 'desc')));
        
        const tbody = document.getElementById('couponsTableBody');
        if (!tbody) return;
        
        if (couponsSnapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-8 text-center text-gray-500">No coupons found</td></tr>';
            return;
        }
        
        tbody.innerHTML = couponsSnapshot.docs.map(doc => {
            const coupon = { id: doc.id, ...doc.data() };
            const isExpired = coupon.expiry && coupon.expiry.toDate() < new Date();
            const isLimitReached = coupon.usageLimit && coupon.usedCount >= coupon.usageLimit;
            const isActive = coupon.active && !isExpired && !isLimitReached;
            
            return `
                <tr class="border-b">
                    <td class="px-4 py-3 font-semibold">${coupon.code}</td>
                    <td class="px-4 py-3">${coupon.type === 'percent' ? 'Percentage' : 'Fixed'}</td>
                    <td class="px-4 py-3">${coupon.type === 'percent' ? `${coupon.value}%` : formatCurrency(coupon.value)}</td>
                    <td class="px-4 py-3">${coupon.usedCount || 0} / ${coupon.usageLimit || '∞'}</td>
                    <td class="px-4 py-3">
                        <span class="px-2 py-1 rounded ${isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">
                            ${isActive ? 'Active' : 'Inactive'}
                        </span>
                    </td>
                    <td class="px-4 py-3">
                        <button onclick="editCoupon('${coupon.id}')" class="text-blue-600 hover:text-blue-800 mr-2">Edit</button>
                        <button onclick="deleteCoupon('${coupon.id}')" class="text-red-600 hover:text-red-800">Delete</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading coupons:', error);
    }
}

// Setup coupon form
function setupCouponForm() {
    const addCouponBtn = document.getElementById('addCouponBtn');
    const couponForm = document.getElementById('couponForm');
    const couponModal = document.getElementById('couponModal');
    const closeCouponModal = document.getElementById('closeCouponModal');
    
    if (addCouponBtn) {
        addCouponBtn.addEventListener('click', () => {
            openCouponModal();
        });
    }
    
    if (closeCouponModal) {
        closeCouponModal.addEventListener('click', () => {
            couponModal.classList.add('hidden');
        });
    }
    
    if (couponForm) {
        couponForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveCoupon();
        });
    }
}

// Open coupon modal
function openCouponModal(couponId = null) {
    const modal = document.getElementById('couponModal');
    const modalTitle = document.getElementById('couponModalTitle');
    const form = document.getElementById('couponForm');
    
    if (couponId) {
        modalTitle.textContent = 'Edit Coupon';
        loadCouponForEdit(couponId);
    } else {
        modalTitle.textContent = 'Create Coupon';
        form.reset();
        document.getElementById('couponId').value = '';
        document.getElementById('couponActive').checked = true;
    }
    
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

// Load coupon for editing
async function loadCouponForEdit(couponId) {
    try {
        const couponDoc = await getDoc(doc(db, 'coupons', couponId));
        if (!couponDoc.exists()) return;
        
        const coupon = couponDoc.data();
        document.getElementById('couponId').value = couponId;
        document.getElementById('couponCode').value = coupon.code || '';
        document.getElementById('couponType').value = coupon.type || 'percent';
        document.getElementById('couponValue').value = coupon.value || '';
        document.getElementById('couponExpiry').value = coupon.expiry ? 
            coupon.expiry.toDate().toISOString().split('T')[0] : '';
        document.getElementById('couponUsageLimit').value = coupon.usageLimit || '';
        document.getElementById('couponActive').checked = coupon.active !== false;
    } catch (error) {
        console.error('Error loading coupon:', error);
    }
}

// Save coupon
async function saveCoupon() {
    try {
        const couponId = document.getElementById('couponId').value;
        const code = document.getElementById('couponCode').value.toUpperCase().trim();
        const type = document.getElementById('couponType').value;
        const value = parseFloat(document.getElementById('couponValue').value);
        const expiry = document.getElementById('couponExpiry').value;
        const usageLimit = document.getElementById('couponUsageLimit').value;
        const active = document.getElementById('couponActive').checked;
        
        const couponData = {
            code,
            type,
            value,
            expiry: expiry ? Timestamp.fromDate(new Date(expiry)) : null,
            usageLimit: usageLimit ? parseInt(usageLimit) : null,
            active,
            updatedAt: serverTimestamp()
        };
        
        if (couponId) {
            // Preserve usedCount when updating
            const existingDoc = await getDoc(doc(db, 'coupons', couponId));
            if (existingDoc.exists()) {
                couponData.usedCount = existingDoc.data().usedCount || 0;
            }
            await updateDoc(doc(db, 'coupons', couponId), couponData);
        } else {
            couponData.usedCount = 0;
            couponData.createdAt = serverTimestamp();
            await addDoc(collection(db, 'coupons'), couponData);
        }
        
        document.getElementById('couponModal').classList.add('hidden');
        loadCoupons();
    } catch (error) {
        console.error('Error saving coupon:', error);
        alert('Error saving coupon. Please try again.');
    }
}

// Delete coupon
window.deleteCoupon = async function(couponId) {
    if (!confirm('Are you sure you want to delete this coupon?')) return;
    
    try {
        await deleteDoc(doc(db, 'coupons', couponId));
        loadCoupons();
    } catch (error) {
        console.error('Error deleting coupon:', error);
        alert('Error deleting coupon. Please try again.');
    }
};

// Edit coupon
window.editCoupon = function(couponId) {
    openCouponModal(couponId);
};

// Load referral data
async function loadReferralData() {
    try {
        const usersRef = collection(db, 'users');
        const usersSnapshot = await getDocs(usersRef);
        
        let totalReferrals = 0;
        const referrerStats = {};
        const referralUsers = [];
        
        usersSnapshot.forEach(doc => {
            const user = { id: doc.id, ...doc.data() };
            if (user.referredBy) {
                totalReferrals++;
                referrerStats[user.referredBy] = (referrerStats[user.referredBy] || 0) + 1;
            }
            if (user.referralCode) {
                referralUsers.push(user);
            }
        });
        
        // Display referral stats
        const referralStats = document.getElementById('referralStats');
        if (referralStats) {
            referralStats.innerHTML = `
                <div class="space-y-2">
                    <p><strong>Total Referrals:</strong> ${totalReferrals}</p>
                    <p><strong>Users with Referral Codes:</strong> ${referralUsers.length}</p>
                </div>
            `;
        }
        
        // Display top referrers
        const topReferrers = document.getElementById('topReferrers');
        if (topReferrers) {
            const sortedReferrers = Object.entries(referrerStats)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5);
            
            if (sortedReferrers.length === 0) {
                topReferrers.innerHTML = '<p class="text-gray-500">No referrals yet</p>';
            } else {
                topReferrers.innerHTML = `
                    <div class="space-y-2">
                        ${sortedReferrers.map(([userId, count]) => `
                            <div class="flex justify-between p-2 bg-gray-50 rounded">
                                <span>${userId.substring(0, 8)}...</span>
                                <span class="font-semibold">${count} referrals</span>
                            </div>
                        `).join('')}
                    </div>
                `;
            }
        }
        
        // Display all users with referrals
        const referralUsersDiv = document.getElementById('referralUsers');
        if (referralUsersDiv) {
            if (referralUsers.length === 0) {
                referralUsersDiv.innerHTML = '<p class="text-gray-500">No users with referral codes</p>';
            } else {
                referralUsersDiv.innerHTML = `
                    <div class="overflow-x-auto">
                        <table class="w-full">
                            <thead class="bg-gray-100">
                                <tr>
                                    <th class="px-4 py-3 text-left">Email</th>
                                    <th class="px-4 py-3 text-left">Referral Code</th>
                                    <th class="px-4 py-3 text-left">Referred By</th>
                                    <th class="px-4 py-3 text-left">Wallet Points</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${referralUsers.map(user => `
                                    <tr class="border-b">
                                        <td class="px-4 py-3">${user.email || 'N/A'}</td>
                                        <td class="px-4 py-3 font-semibold">${user.referralCode || 'N/A'}</td>
                                        <td class="px-4 py-3">${user.referredBy ? user.referredBy.substring(0, 8) + '...' : 'N/A'}</td>
                                        <td class="px-4 py-3">${user.walletPoints || 0}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                `;
            }
        }
    } catch (error) {
        console.error('Error loading referral data:', error);
    }
}

// Initialize admin on page load
if (window.location.pathname.includes('admin.html')) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAdmin);
    } else {
        initAdmin();
    }
}

