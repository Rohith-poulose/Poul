import { db, analytics } from './firebase.js';
import { collection, getDocs, doc, getDoc, query, where, orderBy } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { logEvent } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js';
import { formatCurrency } from './utils.js';
import { addToCart } from './cart.js';

// Load all products
export async function loadAllProducts(searchTerm = '', category = '') {
    try {
        const productsRef = collection(db, 'products');
        let q = query(productsRef, orderBy('createdAt', 'desc'));
        
        const querySnapshot = await getDocs(q);
        let products = [];
        
        querySnapshot.forEach((doc) => {
            products.push({ id: doc.id, ...doc.data() });
        });
        
        // Filter by search term
        if (searchTerm) {
            products = products.filter(p => 
                p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.sku?.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }
        
        // Filter by category
        if (category) {
            products = products.filter(p => p.category === category);
        }
        
        displayProducts(products);
        
        const loadingState = document.getElementById('loadingState');
        const emptyState = document.getElementById('emptyState');
        if (loadingState) loadingState.style.display = 'none';
        if (emptyState) {
            emptyState.style.display = products.length === 0 ? 'block' : 'none';
        }
    } catch (error) {
        console.error('Error loading products:', error);
        const loadingState = document.getElementById('loadingState');
        if (loadingState) {
            loadingState.innerHTML = '<p class="text-red-500">Error loading products. Please try again.</p>';
        }
    }
}

// Load featured products (limit to 8)
export async function loadFeaturedProducts() {
    try {
        const productsRef = collection(db, 'products');
        const q = query(productsRef, orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        
        let products = [];
        querySnapshot.forEach((doc) => {
            products.push({ id: doc.id, ...doc.data() });
        });
        
        // Show only first 8 products
        products = products.slice(0, 8);
        displayProducts(products);
    } catch (error) {
        console.error('Error loading featured products:', error);
    }
}

// Display products in grid
function displayProducts(products) {
    const productsGrid = document.getElementById('productsGrid');
    if (!productsGrid) return;
    
    if (products.length === 0) {
        productsGrid.innerHTML = '<p class="col-span-full text-center text-gray-500">No products found.</p>';
        return;
    }
    
    productsGrid.innerHTML = products.map(product => `
        <div class="product-card">
            <a href="product-details.html?id=${product.id}" class="block relative overflow-hidden">
                <img src="${product.images && product.images.length > 0 ? product.images[0] : 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400&h=300&fit=crop'}" 
                     alt="${product.name}" 
                     class="w-full h-64 object-cover">
                <div class="absolute top-4 right-4 z-10">
                    <span class="badge ${product.stock > 0 ? 'badge-success' : 'badge-danger'}">
                        ${product.stock > 0 ? 'In Stock' : 'Out of Stock'}
                    </span>
                </div>
                <div class="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300"></div>
            </a>
            <div class="p-6">
                <a href="product-details.html?id=${product.id}">
                    <h3 class="font-bold text-xl mb-2 hover:text-blue-600 transition-colors text-gray-800">${product.name}</h3>
                </a>
                <p class="text-gray-500 text-sm mb-3 uppercase tracking-wide font-semibold">${product.category || 'Uncategorized'}</p>
                <p class="price text-3xl font-bold mb-4">${formatCurrency(product.price || 0)}</p>
                <div class="flex items-center justify-between flex-wrap gap-3">
                    <span class="text-sm font-bold ${product.stock > 0 ? 'text-green-600' : 'text-red-600'}">
                        ${product.stock > 0 ? `${product.stock} available` : 'Out of Stock'}
                    </span>
                    <button onclick="addToCartFromProduct('${product.id}', ${product.stock > 0 ? 'true' : 'false'})" 
                            class="btn-primary ${product.stock === 0 ? 'opacity-50 cursor-not-allowed' : ''}"
                            ${product.stock === 0 ? 'disabled' : ''}>
                        Add to Cart
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// Make addToCartFromProduct available globally
window.addToCartFromProduct = async function(productId, inStock) {
    if (!inStock) {
        alert('Product is out of stock');
        return;
    }
    await addToCart(productId, 1);
};

// Load product details
export async function loadProductDetails(productId) {
    try {
        const productDoc = await getDoc(doc(db, 'products', productId));
        if (!productDoc.exists()) {
            document.getElementById('productDetails').innerHTML = '<p class="text-red-500">Product not found.</p>';
            return;
        }
        
        const product = { id: productDoc.id, ...productDoc.data() };
        displayProductDetails(product);
        
        // Track product view
        if (analytics) {
            logEvent(analytics, 'view_item', {
                currency: 'INR',
                value: product.price,
                items: [{
                    item_id: productId,
                    item_name: product.name,
                    category: product.category,
                    price: product.price
                }]
            });
        }
        
        // Google Analytics
        if (typeof gtag !== 'undefined') {
            gtag('event', 'view_item', {
                currency: 'INR',
                value: product.price,
                items: [{
                    item_id: productId,
                    item_name: product.name,
                    category: product.category,
                    price: product.price
                }]
            });
        }
    } catch (error) {
        console.error('Error loading product details:', error);
        document.getElementById('productDetails').innerHTML = '<p class="text-red-500">Error loading product. Please try again.</p>';
    }
}

// Display product details
function displayProductDetails(product) {
    const productDetails = document.getElementById('productDetails');
    if (!productDetails) return;
    
    const images = product.images && product.images.length > 0 ? product.images : ['https://via.placeholder.com/600'];
    
    productDetails.innerHTML = `
        <div class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                ${images.map((img, idx) => `
                    <img src="${img}" alt="${product.name} ${idx + 1}" class="w-full rounded-lg">
                `).join('')}
            </div>
        </div>
        <div class="space-y-6">
            <div>
                <h1 class="text-4xl font-bold mb-4">${product.name}</h1>
                <p class="text-3xl font-bold text-blue-900 mb-4">${formatCurrency(product.price || 0)}</p>
                <span class="inline-block px-3 py-1 rounded-full text-sm ${product.stock > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">
                    ${product.stock > 0 ? `In Stock (${product.stock} available)` : 'Out of Stock'}
                </span>
            </div>
            
            <div>
                <h2 class="text-2xl font-bold mb-2">Product Details</h2>
                <div class="space-y-2">
                    <p><strong>SKU:</strong> ${product.sku || 'N/A'}</p>
                    <p><strong>Category:</strong> ${product.category || 'Uncategorized'}</p>
                    ${product.modelCompatibility ? `<p><strong>Model Compatibility:</strong> ${product.modelCompatibility}</p>` : ''}
                </div>
            </div>
            
            ${product.description ? `
                <div>
                    <h2 class="text-2xl font-bold mb-2">Description</h2>
                    <p class="text-gray-700">${product.description}</p>
                </div>
            ` : ''}
            
            <div class="flex gap-4">
                <input type="number" id="productQuantity" value="1" min="1" max="${product.stock}" class="w-20 px-4 py-2 border rounded-lg">
                <button onclick="addToCartFromDetails('${product.id}', ${product.stock})" 
                        class="flex-1 bg-blue-900 text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-800 ${product.stock === 0 ? 'opacity-50 cursor-not-allowed' : ''}"
                        ${product.stock === 0 ? 'disabled' : ''}>
                    Add to Cart
                </button>
            </div>
        </div>
    `;
}

// Make addToCartFromDetails available globally
window.addToCartFromDetails = async function(productId, maxStock) {
    const quantity = parseInt(document.getElementById('productQuantity').value) || 1;
    if (quantity > maxStock) {
        alert(`Only ${maxStock} items available in stock`);
        return;
    }
    if (maxStock === 0) {
        alert('Product is out of stock');
        return;
    }
    await addToCart(productId, quantity);
};

