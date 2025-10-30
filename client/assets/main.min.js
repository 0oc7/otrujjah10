// ========================================
// OTRUJJAH - نظام JavaScript محسّن V5.0
// ========================================

/* ========== 1. الإعدادات والثوابت ========== */
const CONFIG = {
    // Auto-detect API URL based on environment
    API_URL: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:3000/api'
        : '/api', // Use relative path for production (Vercel)
    ITEMS_PER_PAGE: 12,
    ANIMATION_DURATION: 400,
    TOAST_DURATION: 8000,           // Increased from 6000ms to 8000ms (8 seconds)
    TOAST_SUCCESS_DURATION: 4000,   // Increased from 5000ms to 4000ms (4 seconds) - will be shown longer by CSS
    TOAST_ERROR_DURATION: 10000,    // Increased from 7000ms to 10000ms (10 seconds)
    TOAST_WARNING_DURATION: 6000,   // New: Warning messages show for 6 seconds
    CAROUSEL_INTERVAL: 5000,
    DEBOUNCE_DELAY: 300,
    STORAGE_KEY: 'otrujjah_data',
    TOKEN_KEY: 'otrujjah_auth_token',
    USER_DATA_KEY: 'otrujjah_user_data',
    SHIPPING_COST: 50,
    WHATSAPP_NUMBER: '+201100836700',
    MAX_CART_ITEMS: 30,
    PAGE_TRANSITION_DELAY: 3000,    // Increased from 2000ms to 3000ms (3 seconds)
    SUCCESS_MESSAGE_DURATION: 5000  // Increased from 3500ms to 5000ms (5 seconds)
};
    

/* ========== 2. حالة التطبيق ========== */
const AppState = {
    allProducts: [],
    filteredProducts: [],
    currentPage: 1,
    currentFilter: 'all',
    searchTerm: '',
    currentSort: 'newest',
    cart: [],
    wishlist: [],
    currentUser: null,
    isLoggedIn: false,
    currentCategory: null,
    isLoading: false,
    isMobileMenuOpen: false,
    orders: []
};

/* ========== 3. خدمة API ========== */
class ApiService {
    static async request(endpoint, options = {}) {
        const token = this.getToken();
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        try {
            console.log(`🌐 API Request: ${options.method || 'GET'} ${CONFIG.API_URL}${endpoint}`);
            if (options.body) {
                console.log('📤 Request Body:', JSON.parse(options.body));
            }

            const response = await fetch(`${CONFIG.API_URL}${endpoint}`, {
                ...options,
                headers
            });

            const text = await response.text();
            console.log('📥 Response Status:', response.status, response.statusText);
            console.log('📥 Response Text:', text);
            
            const data = text ? JSON.parse(text) : null;
            console.log('📥 Parsed Response:', data);

            if (!response.ok) {
                console.error('❌ Response not OK:', response.status);
                throw new Error(data?.error || data?.message || `HTTP Error: ${response.status}`);
            }

            // Return the response directly, handling both {success, data} and direct data formats
            if (data && data.success !== undefined) {
                // Backend sends {success: true/false, data: ...}
                return data;
            } else {
                // Backend sends data directly
                return { success: true, data };
            }
        } catch (error) {
            console.error('❌ API Error:', error);
            return { success: false, error: error.message };
        }
    }

    static async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }

    static async post(endpoint, body) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(body)
        });
    }

    static async put(endpoint, body) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(body)
        });
    }

    static async delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }

    static getToken() {
        return localStorage.getItem(CONFIG.TOKEN_KEY) || 
               sessionStorage.getItem(CONFIG.TOKEN_KEY);
    }

    static setToken(token, remember = false) {
        const storage = remember ? localStorage : sessionStorage;
        storage.setItem(CONFIG.TOKEN_KEY, token);
    }

    static removeToken() {
        localStorage.removeItem(CONFIG.TOKEN_KEY);
        sessionStorage.removeItem(CONFIG.TOKEN_KEY);
    }
}

/* ========== 4. خدمة التخزين المحلي ========== */
class StorageService {
    static save(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
            return true;
        } catch (e) {
            console.error('Storage save error:', e);
            return false;
        }
    }

    static load(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : null;
        } catch (e) {
            console.error('Storage load error:', e);
            return null;
        }
    }

    static remove(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (e) {
            console.error('Storage remove error:', e);
            return false;
        }
    }

    static clear() {
        try {
            localStorage.clear();
            sessionStorage.clear();
            return true;
        } catch (e) {
            console.error('Storage clear error:', e);
            return false;
        }
    }
}

/* ========== 5. خدمة المصادقة ========== */
class AuthService {
    static async login(credentials, remember = false) {
        const endpoint = credentials.email === 'ad9002500@gmail.com' 
            ? '/auth/admin/login' 
            : '/auth/login';
            
        const result = await ApiService.post(endpoint, credentials);
        
        if (result.success) {
            // Fix: Read userId from response and rename it to id to match the rest of the code
            const { token, userId: id, username, email, role } = result.data;
            
            ApiService.setToken(token, remember);
            
            // Ensure id is a valid number when storing it
            const userData = { id: parseInt(id, 10), username, email, role };
            StorageService.save(CONFIG.USER_DATA_KEY, userData);
            
            AppState.currentUser = userData;
            AppState.isLoggedIn = true;
            
            // Set admin storage keys if user is admin
            const storage = remember ? localStorage : sessionStorage;
            const roleStr = role ? role.toString().toLowerCase().trim() : '';
            if (roleStr === 'admin' || roleStr === 'administrator') {
                storage.setItem('otrujjah_admin_token', token);
                storage.setItem('otrujjah_admin_user', JSON.stringify(userData));
            } else {
                // Clear admin keys for non-admin users
                localStorage.removeItem('otrujjah_admin_token');
                sessionStorage.removeItem('otrujjah_admin_token');
                localStorage.removeItem('otrujjah_admin_user');
                sessionStorage.removeItem('otrujjah_admin_user');
            }
            
            return { success: true, user: userData };
        }
        
        return result;
    }

    static async register(userData) {
        const result = await ApiService.post('/auth/register', userData);
        return result;
    }

    static logout() {
        ApiService.removeToken();
        StorageService.remove(CONFIG.USER_DATA_KEY);
        // Clear admin storage keys
        localStorage.removeItem('otrujjah_admin_token');
        sessionStorage.removeItem('otrujjah_admin_token');
        localStorage.removeItem('otrujjah_admin_user');
        sessionStorage.removeItem('otrujjah_admin_user');
        AppState.currentUser = null;
        AppState.isLoggedIn = false;
        AppState.orders = [];
    }

    static loadUserFromStorage() {
        const token = ApiService.getToken();
        const userData = StorageService.load(CONFIG.USER_DATA_KEY);
        
        console.log('🔄 Loading user from storage...');
        console.log('  Token exists:', !!token);
        console.log('  User data exists:', !!userData);
        
        if (token && userData) {
            // Ensure user ID is a number
            userData.id = parseInt(userData.id, 10);
            AppState.currentUser = userData;
            AppState.isLoggedIn = true;
            console.log('✅ User loaded successfully:', userData.username, '(ID:', userData.id, ')');
            return true;
        }
        
        console.log('❌ No user data found in storage');
        AppState.currentUser = null;
        AppState.isLoggedIn = false;
        return false;
    }

    static isAuthenticated() {
        if (AppState.isLoggedIn && AppState.currentUser) {
            return true;
        }
        
        // Try to load user data from storage if not already loaded
        const token = ApiService.getToken();
        const userData = StorageService.load(CONFIG.USER_DATA_KEY);
        
        if (token && userData) {
            // Ensure user ID is a number
            userData.id = parseInt(userData.id, 10);
            AppState.currentUser = userData;
            AppState.isLoggedIn = true;
            return true;
        }
        
        return false;
    }

    static async updateProfile(profileData) {
        if (!this.isAuthenticated()) {
            return { success: false, message: 'يرجى تسجيل الدخول أولاً' };
        }

        const result = await ApiService.put(`/users/${AppState.currentUser.id}`, profileData);
        
        if (result.success) {
            AppState.currentUser = { ...AppState.currentUser, ...profileData };
            StorageService.save(CONFIG.USER_DATA_KEY, AppState.currentUser);
        }
        
        return result;
    }
}

/* ========== 6. خدمة المنتجات ========== */
class ProductService {
    static async loadAll() {
        const result = await ApiService.get('/products');
        
        if (result.success) {
            AppState.allProducts = result.data.map(p => {
                // Parse categories if needed
                let categoryKeys = [];
                if (p.categoryKeys && Array.isArray(p.categoryKeys)) {
                    categoryKeys = p.categoryKeys;
                } else if (p.categories) {
                    try {
                        categoryKeys = typeof p.categories === 'string' ? JSON.parse(p.categories) : p.categories;
                    } catch (e) {
                        console.warn('Failed to parse categories for product:', p.id);
                        categoryKeys = [];
                    }
                }
                
                // Log category information for debugging
                console.log('Product ID:', p.id, 'Name:', p.name, 'Categories:', categoryKeys);
                
                return {
                    ...p,
                    name: p.name || p.product_name || 'منتج غير مسمى',
                    price: parseFloat(p.price) || 0,
                    image: p.imageUrl || p.image || 'assets/images/placeholder.png',
                    topNotes: p.topNotes || p.top_notes || '',
                    middleNotes: p.middleNotes || p.middle_notes || '',
                    baseNotes: p.baseNotes || p.base_notes || '',
                    type: p.type || p.product_type || 'محايد',
                    categoryKeys: categoryKeys
                };
            });
            
            console.log('✅ Loaded', AppState.allProducts.length, 'products');
            
            return { success: true, products: AppState.allProducts };
        }
        
        return result;
    }

    static async getById(id) {
        const result = await ApiService.get(`/products/${id}`);
        
        if (result.success) {
            return {
                success: true,
                product: {
                    ...result.data,
                    name: result.data.name || result.data.product_name || 'منتج غير مسمى',
                    price: parseFloat(result.data.price) || 0,
                    image: result.data.imageUrl || result.data.image || 'assets/images/placeholder.png',
                    topNotes: result.data.topNotes || result.data.top_notes || '',
                    middleNotes: result.data.middleNotes || result.data.middle_notes || '',
                    baseNotes: result.data.baseNotes || result.data.base_notes || '',
                    type: result.data.type || result.data.product_type || 'محايد'
                }
            };
        }
        
        return result;
    }

    static findById(id) {
        return AppState.allProducts.find(p => p.id === parseInt(id));
    }

    static filter(filters = {}) {
        console.log('🔍 Filtering products with filters:', filters);
        let products = [...AppState.allProducts];
        console.log('📊 Total products before filtering:', products.length);

        if (filters.category) {
            console.log('🏷️ Filtering by category:', filters.category);
            products = products.filter(p => {
                const categoryKeys = p.categoryKeys || [];
                console.log('Product ID:', p.id, 'Categories:', categoryKeys);
                const match = categoryKeys && categoryKeys.includes(filters.category);
                console.log('Category match result:', match);
                return match;
            });
            console.log('📊 Products after category filter:', products.length);
        }

        if (filters.search) {
            const term = filters.search.toLowerCase();
            products = products.filter(p =>
                (p.name && p.name.toLowerCase().includes(term)) ||
                (p.description && p.description.toLowerCase().includes(term)) ||
                (p.topNotes && p.topNotes.toLowerCase().includes(term)) ||
                (p.middleNotes && p.middleNotes.toLowerCase().includes(term)) ||
                (p.baseNotes && p.baseNotes.toLowerCase().includes(term)) ||
                (p.top_notes && p.top_notes.toLowerCase().includes(term)) ||
                (p.middle_notes && p.middle_notes.toLowerCase().includes(term)) ||
                (p.base_notes && p.base_notes.toLowerCase().includes(term))
            );
        }

        if (filters.note && filters.note !== 'all') {
            const keywords = PERFUME_NOTES[filters.note] || [];
            products = products.filter(p => {
                const allNotes = `${p.topNotes || p.top_notes || ''} ${p.middleNotes || p.middle_notes || ''} ${p.baseNotes || p.base_notes || ''}`.toLowerCase();
                return keywords.some(k => allNotes.includes(k.toLowerCase()));
            });
        }

        const sortedProducts = this.sort(products, filters.sort || 'newest');
        console.log('📊 Final filtered and sorted products:', sortedProducts.length);
        return sortedProducts;
    }

    static sort(products, sortType) {
        const sorted = [...products];
        
        switch (sortType) {
            case 'price-low':
                return sorted.sort((a, b) => a.price - b.price);
            case 'price-high':
                return sorted.sort((a, b) => b.price - a.price);
            case 'name':
                return sorted.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
            case 'newest':
            default:
                return sorted.sort((a, b) => b.id - a.id);
        }
    }
}

/* ========== 7. خدمة السلة ========== */
class CartService {
    static addItem(productId) {
        const product = ProductService.findById(productId);
        if (!product) return { success: false, message: 'المنتج غير موجود' };

        const existingItem = AppState.cart.find(item => item.id === productId);
        
        if (existingItem) {
            if (existingItem.quantity >= CONFIG.MAX_CART_ITEMS) {
                return { success: false, message: 'وصلت للحد الأقصى من الكمية' };
            }
            existingItem.quantity++;
        } else {
            AppState.cart.push({
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image,
                quantity: 1
            });
        }

        this.save();
        return { success: true, message: 'تم الإضافة للسلة بنجاح' };
    }

    static removeItem(productId) {
        AppState.cart = AppState.cart.filter(item => item.id !== productId);
        this.save();
        return { success: true, message: 'تم الحذف من السلة' };
    }

    static updateQuantity(productId, quantity) {
        const item = AppState.cart.find(i => i.id === productId);
        
        if (!item) return { success: false, message: 'المنتج غير موجود' };
        
        if (quantity <= 0) {
            return this.removeItem(productId);
        }
        
        if (quantity > CONFIG.MAX_CART_ITEMS) {
            return { success: false, message: 'الكمية أكبر من الحد المسموح' };
        }

        item.quantity = quantity;
        this.save();
        return { success: true };
    }

    static clear() {
        AppState.cart = [];
        this.save();
        return { success: true, message: 'تم تفريغ السلة' };
    }

    static getTotal() {
        return AppState.cart.reduce((sum, item) => 
            sum + (item.price * item.quantity), 0
        );
    }

    static getCount() {
        return AppState.cart.reduce((sum, item) => sum + item.quantity, 0);
    }

    static save() {
        StorageService.save(CONFIG.STORAGE_KEY, {
            cart: AppState.cart,
            wishlist: AppState.wishlist
        });
    }

    static load() {
        const data = StorageService.load(CONFIG.STORAGE_KEY);
        if (data) {
            AppState.cart = data.cart || [];
            AppState.wishlist = data.wishlist || [];
        }
    }
}

/* ========== 8. خدمة المفضلة ========== */
class WishlistService {
    static toggle(productId) {
        const index = AppState.wishlist.findIndex(id => id === productId);
        
        if (index > -1) {
            AppState.wishlist.splice(index, 1);
            CartService.save();
            return { success: true, added: false, message: 'تم الإزالة من المفضلة' };
        } else {
            AppState.wishlist.push(productId);
            CartService.save();
            return { success: true, added: true, message: 'تم الإضافة للمفضلة' };
        }
    }

    static isInWishlist(productId) {
        return AppState.wishlist.includes(productId);
    }

    static clear() {
        AppState.wishlist = [];
        CartService.save();
        return { success: true, message: 'تم مسح المفضلة' };
    }

    static getProducts() {
        return AppState.wishlist
            .map(id => ProductService.findById(id))
            .filter(p => p != null);
    }
}

/* ========== 9. خدمة الطلبات ========== */
class OrderService {
    static async create(orderData) {
        if (AppState.cart.length === 0) {
            return { success: false, error: 'السلة فارغة' };
        }

        // إعادة تحميل بيانات المستخدم من localStorage إذا لم تكن محملة
        if (!AppState.currentUser || !AppState.currentUser.id) {
            console.log('⚠️ User not in AppState, attempting to load from storage...');
            const loaded = AuthService.loadUserFromStorage();
            
            if (!loaded) {
                console.error('❌ User not authenticated');
                UIService.showToast('يجب تسجيل الدخول لإتمام الطلب', 'warning');
                setTimeout(() => {
                    window.location.href = 'login.html?redirect=checkout.html';
                }, 1500);
                return { success: false, error: 'يجب تسجيل الدخول لإتمام الطلب' };
            }
            
            console.log('✅ User loaded from storage:', AppState.currentUser);
        }

        // التحقق النهائي من وجود معرف المستخدم
        if (!AppState.currentUser || !AppState.currentUser.id) {
            console.error('❌ User ID missing even after loading from storage');
            console.error('❌ Current user state:', AppState.currentUser);
            UIService.showToast('خطأ في بيانات المستخدم. يرجى تسجيل الدخول مرة أخرى', 'error');
            setTimeout(() => {
                AuthService.logout();
                window.location.href = 'login.html?redirect=checkout.html';
            }, 1500);
            return { success: false, error: 'خطأ في بيانات المستخدم' };
        }

        // CRITICAL: Validate user_id is a valid number
        const userId = parseInt(AppState.currentUser.id);
        if (isNaN(userId) || userId <= 0) {
            console.error('❌ Invalid user ID:', AppState.currentUser.id);
            UIService.showToast('معرف المستخدم غير صالح. يرجى تسجيل الدخول مرة أخرى', 'error');
            setTimeout(() => {
                AuthService.logout();
                window.location.href = 'login.html';
            }, 1500);
            return { success: false, error: 'معرف المستخدم غير صالح' };
        }

        console.log('✅ Valid user ID confirmed:', userId);

        const subtotal = CartService.getTotal();
        const totalAmount = subtotal + CONFIG.SHIPPING_COST;

        const orderRequest = {
            user_id: userId,  // Use validated integer user_id
            products: AppState.cart,
            total_amount: totalAmount,
            shipping_address: {
                first_name: orderData.firstName,
                last_name: orderData.lastName,
                phone: orderData.phone,
                governorate: orderData.governorate,
                city: orderData.city,
                address: orderData.address,
                notes: orderData.notes
            },
            payment_method: orderData.paymentMethod
        };

        console.log('📦 Creating order for user ID:', userId);
        console.log('📦 Order request:', JSON.stringify(orderRequest, null, 2));
        
        const result = await ApiService.post('/orders', orderRequest);
        console.log('📬 Server response:', result);
        
        if (result.success) {
            CartService.clear();
            await this.loadUserOrders();
        } else {
            console.error('❌ Order creation failed:', result.error);
        }
        
        return result;
    }

    static async loadUserOrders() {
        if (!AuthService.isAuthenticated()) {
            return { success: false, message: 'يرجى تسجيل الدخول' };
        }

        const result = await ApiService.get(`/orders/user/${AppState.currentUser.id}`);
        
        if (result.success) {
            AppState.orders = result.data || [];
            return { success: true, orders: AppState.orders };
        }
        
        return result;
    }

    static generateWhatsAppMessage(orderData) {
        let message = '🛍️ *طلب جديد من متجر Otrujjah*\n\n';
        
        message += '*المنتجات:*\n';
        AppState.cart.forEach((item, index) => {
            message += `${index + 1}. ${item.name}\n`;
            message += `   السعر: ${item.price} ج.م × ${item.quantity}\n`;
        });
        
        const subtotal = CartService.getTotal();
        message += `\n*المجموع الفرعي:* ${subtotal} ج.م\n`;
        message += `*الشحن:* ${CONFIG.SHIPPING_COST} ج.م\n`;
        message += `*الإجمالي:* ${subtotal + CONFIG.SHIPPING_COST} ج.م\n\n`;
        
        message += '*معلومات العميل:*\n';
        message += `الاسم: ${orderData.firstName} ${orderData.lastName}\n`;
        message += `الهاتف: ${orderData.phone}\n`;
        message += `المحافظة: ${orderData.governorate}\n`;
        message += `المدينة: ${orderData.city}\n`;
        message += `العنوان: ${orderData.address}\n`;
        
        if (orderData.notes) {
            message += `\n*ملاحظات:* ${orderData.notes}\n`;
        }
        
        message += `\n*طريقة الدفع:* ${this.getPaymentMethodName(orderData.paymentMethod)}`;
        
        return message;
    }

    static getPaymentMethodName(method) {
        const methods = {
            'cod': 'الدفع عند الاستلام',
            'vodafone': 'فودافون كاش',
            'instapay': 'انستا باي'
        };
        return methods[method] || method;
    }
}

/* ========== 10. خدمة واجهة المستخدم ========== */
class UIService {
    static showToast(message, type = 'info') {
        const toastId = `toast-${Date.now()}`;
        const toast = document.createElement('div');
        toast.id = toastId;
        toast.className = `toast-notification ${type} show`; // Add 'show' class for CSS animation
        toast.setAttribute('role', 'alert');
        
        toast.style.cssText = 'animation: toastSlideLong 0.6s cubic-bezier(0.4, 0, 0.2, 1);';
        
        const icons = {
            success: '<i class="fas fa-check-circle"></i>',
            error: '<i class="fas fa-times-circle"></i>',
            warning: '<i class="fas fa-exclamation-triangle"></i>',
            info: '<i class="fas fa-info-circle"></i>'
        };
        
        toast.innerHTML = `
            <div class="toast-icon">${icons[type] || icons.info}</div>
            <div class="toast-message">${message}</div>
            <button class="toast-close" onclick="this.parentElement.remove()">×</button>
        `;
        
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.style.cssText = 'position: fixed; top: 20px; left: 20px; z-index: 10000;';
            document.body.appendChild(container);
        }
        
        container.appendChild(toast);
        
        // Use different durations based on message type
        let duration;
        switch (type) {
            case 'success':
                duration = CONFIG.TOAST_SUCCESS_DURATION;
                break;
            case 'error':
                duration = CONFIG.TOAST_ERROR_DURATION;
                break;
            case 'warning':
                duration = CONFIG.TOAST_WARNING_DURATION;
                break;
            default:
                duration = CONFIG.TOAST_DURATION;
        }
        
        // Add longer slide out animation
        setTimeout(() => {
            toast.style.animation = 'toastSlideOutLong 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
            setTimeout(() => toast.remove(), 600);
        }, duration);
    }

    static showLoading(show, message = 'جاري التحميل...') {
        let indicator = document.getElementById('loading-indicator');
        
        if (show) {
            if (!indicator) {
                indicator = document.createElement('div');
                indicator.id = 'loading-indicator';
                indicator.className = 'loading-indicator';
                indicator.innerHTML = `<div class="spinner"></div><p>${message}</p>`;
                document.body.appendChild(indicator);
            }
            indicator.querySelector('p').textContent = message;
            indicator.style.display = 'flex';
        } else if (indicator) {
            indicator.style.display = 'none';
        }
        
        AppState.isLoading = show;
    }

    static updateCartBadge() {
        const badges = document.querySelectorAll('#cart-count, .cart-badge');
        const count = CartService.getCount();
        badges.forEach(badge => {
            badge.textContent = count;
            badge.style.display = count > 0 ? 'inline-block' : 'none';
        });
    }

    static updateWishlistBadge() {
        const badges = document.querySelectorAll('#wishlist-count, .wishlist-badge');
        const count = AppState.wishlist.length;
        badges.forEach(badge => {
            badge.textContent = count;
            badge.style.display = count > 0 ? 'inline-block' : 'none';
        });
    }

    static updateAuthUI() {
        const guestMenu = document.getElementById('guest-menu');
        const loggedInMenu = document.getElementById('logged-in-menu');
        const userNameDisplay = document.getElementById('user-name-display');
        const userFullName = document.getElementById('user-full-name');
        const userEmail = document.getElementById('user-email');

        if (AppState.isLoggedIn && AppState.currentUser) {
            if (guestMenu) guestMenu.style.display = 'none';
            if (loggedInMenu) loggedInMenu.style.display = 'block';
            if (userNameDisplay) userNameDisplay.textContent = AppState.currentUser.username;
            if (userFullName) userFullName.textContent = AppState.currentUser.username;
            if (userEmail) userEmail.textContent = AppState.currentUser.email;
        } else {
            if (guestMenu) guestMenu.style.display = 'block';
            if (loggedInMenu) loggedInMenu.style.display = 'none';
            if (userNameDisplay) userNameDisplay.textContent = 'حسابي';
        }
    }

    static showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
        }
    }

    static closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
            document.body.style.overflow = '';
        }
    }

    static scrollTo(elementId) {
        const element = document.getElementById(elementId);
        element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    static scrollToTop() {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

/* ========== 11. خدمة الملف الشخصي ========== */
class ProfileService {
    static showProfileModal() {
        if (!AuthService.isAuthenticated()) {
            UIService.showToast('يرجى تسجيل الدخول أولاً', 'warning');
            return;
        }

        const modalHTML = `
            <div id="profile-modal" class="modal" style="display: flex;">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h3><i class="fas fa-user"></i> الملف الشخصي</h3>
                            <button class="modal-close" onclick="UIService.closeModal('profile-modal')">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                        <div class="modal-body">
                            <form id="profile-form" class="profile-form">
                                <div class="form-group">
                                    <label>الاسم الكامل</label>
                                    <input type="text" id="profile-username" value="${AppState.currentUser.username}" required>
                                </div>
                                <div class="form-group">
                                    <label>البريد الإلكتروني</label>
                                    <input type="email" id="profile-email" value="${AppState.currentUser.email}" required>
                                </div>
                                <div class="form-group">
                                    <label>رقم الهاتف</label>
                                    <input type="tel" id="profile-phone" value="${AppState.currentUser.phone || ''}" pattern="01[0-9]{9}">
                                </div>
                                <div class="form-actions">
                                    <button type="submit" class="btn-primary">
                                        <i class="fas fa-save"></i> حفظ التعديلات
                                    </button>
                                    <button type="button" class="btn-secondary" onclick="UIService.closeModal('profile-modal')">
                                        <i class="fas fa-times"></i> إلغاء
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('profile-modal');
        if (existingModal) {
            existingModal.remove();
        }

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const form = document.getElementById('profile-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.updateProfile();
        });
    }

    static async updateProfile() {
        const username = document.getElementById('profile-username').value;
        const email = document.getElementById('profile-email').value;
        const phone = document.getElementById('profile-phone').value;

        UIService.showLoading(true, 'جاري تحديث البيانات...');

        const result = await AuthService.updateProfile({ username, email, phone });

        UIService.showLoading(false);

        if (result.success) {
            UIService.showToast('تم تحديث البيانات بنجاح', 'success');
            UIService.updateAuthUI();
            UIService.closeModal('profile-modal');
        } else {
            UIService.showToast(result.error || 'فشل تحديث البيانات', 'error');
        }
    }

    static async showOrdersModal() {
        if (!AuthService.isAuthenticated()) {
            UIService.showToast('يرجى تسجيل الدخول أولاً', 'warning');
            return;
        }

        UIService.showLoading(true, 'جاري تحميل الطلبات...');

        const result = await OrderService.loadUserOrders();

        UIService.showLoading(false);

        if (!result.success) {
            UIService.showToast(result.message || 'فشل تحميل الطلبات', 'error');
            return;
        }

        const ordersHTML = AppState.orders.length > 0 
            ? AppState.orders.map(order => `
                <div class="order-card">
                    <div class="order-header">
                        <h4>طلب رقم #${order.id}</h4>
                        <span class="order-status status-${order.status}">${this.getOrderStatusText(order.status)}</span>
                    </div>
                    <div class="order-details">
                        <p><strong>التاريخ:</strong> ${new Date(order.created_at).toLocaleDateString('ar-EG')}</p>
                        <p><strong>الإجمالي:</strong> ${order.total_amount} جنيه</p>
                        <p><strong>طريقة الدفع:</strong> ${OrderService.getPaymentMethodName(order.payment_method)}</p>
                    </div>
                </div>
            `).join('')
            : '<div class="empty-state"><p>لا توجد طلبات حتى الآن</p></div>';

        const modalHTML = `
            <div id="orders-modal" class="modal" style="display: flex;">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h3><i class="fas fa-box"></i> طلباتي</h3>
                            <button class="modal-close" onclick="UIService.closeModal('orders-modal')">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                        <div class="modal-body">
                            <div class="orders-list">
                                ${ordersHTML}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        let existingModal = document.getElementById('orders-modal');
        if (existingModal) {
            existingModal.remove();
        }

        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    static getOrderStatusText(status) {
        const statuses = {
            'pending': 'قيد الانتظار',
            'processing': 'قيد المعالجة',
            'shipped': 'تم الشحن',
            'delivered': 'تم التوصيل',
            'cancelled': 'ملغي'
        };
        return statuses[status] || status;
    }
}

/* ========== 12. مدير الصفحات ========== */
class PageManager {
    constructor() {
        this.currentPage = this.detectPage();
    }

    detectPage() {
        const path = window.location.pathname;
        const pageName = path.split('/').pop() || 'index.html';
        
        if (pageName.includes('product.html')) return 'product';
        if (pageName.includes('login.html')) return 'login';
        if (pageName.includes('register.html')) return 'register';
        if (pageName.includes('car.html')) return 'cart';
        if (pageName.includes('favoret.html')) return 'wishlist';
        if (pageName.includes('checkout.html')) return 'checkout';
        
        const pageType = document.body.dataset.pageType;
        if (pageType === 'category') return 'category';
        
        return 'home';
    }

    async initialize() {
        switch (this.currentPage) {
            case 'home':
                await this.initHomePage();
                break;
            case 'category':
                await this.initCategoryPage();
                break;
            case 'product':
                await this.initProductPage();
                break;
            case 'login':
                this.initLoginPage();
                break;
            case 'register':
                this.initRegisterPage();
                break;
            case 'cart':
                this.initCartPage();
                break;
            case 'wishlist':
                this.initWishlistPage();
                break;
            case 'checkout':
                this.initCheckoutPage();
                break;
        }
    }

    async initHomePage() {
        console.log('🏠 Initializing Home Page');
        this.setupProductDisplay();
        this.setupFilters();
        this.setupSearch();
        this.setupHeroCarousel();
    }

    async initCategoryPage() {
        console.log('🛍️ Initializing Category Page');
        AppState.currentCategory = document.body.dataset.category;
        
        this.setupProductDisplay();
        this.setupFilters();
        this.setupSearch();
    }

    async initProductPage() {
        console.log('📦 Initializing Product Page');
        const urlParams = new URLSearchParams(window.location.search);
        const productId = parseInt(urlParams.get('id'));
        
        if (!productId) {
            window.location.href = 'index.html';
            return;
        }

        await this.loadProductDetails(productId);
    }

    initLoginPage() {
        console.log('👤 Initializing Login Page');
        const form = document.getElementById('login-form');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                await this.handleLogin(e);
            });
        }
    }

    initRegisterPage() {
        console.log('📝 Initializing Register Page');
        const form = document.getElementById('register-form');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                await this.handleRegister(e);
            });
        }
        this.setupPasswordValidation();
    }

    initCartPage() {
        console.log('🛒 Initializing Cart Page');
        this.renderCartPage();
    }

    initWishlistPage() {
        console.log('❤️ Initializing Wishlist Page');
        this.renderWishlistPage();
    }

    initCheckoutPage() {
        console.log('💳 Initializing Checkout Page');
        
        // إعادة تحميل بيانات المستخدم من localStorage
        const loaded = AuthService.loadUserFromStorage();
        console.log('🔑 User loaded from storage:', loaded);
        console.log('👤 Current user:', AppState.currentUser);
        console.log('✅ Is authenticated:', AuthService.isAuthenticated());
        
        // Check if user is logged in - with retry mechanism
        if (!AuthService.isAuthenticated() || !AppState.currentUser) {
            console.warn('⚠️ User not authenticated, attempting to load again...');
            // Try one more time to load user data
            AuthService.loadUserFromStorage();
            
            // If still not authenticated, redirect to login
            if (!AuthService.isAuthenticated() || !AppState.currentUser) {
                console.error('❌ User not authenticated');
                UIService.showToast('يجب تسجيل الدخول لإتمام الطلب', 'warning');
                setTimeout(() => {
                    window.location.href = 'login.html?redirect=checkout.html';
                }, 1500);
                return;
            }
        }
        
        console.log('✅ User authenticated, user ID:', AppState.currentUser.id);
        
        // Check if cart is not empty
        if (AppState.cart.length === 0) {
            console.warn('⚠️ Cart is empty');
            UIService.showToast('السلة فارغة. اضف منتجات للمتابعة', 'warning');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
            return;
        }
        
        console.log('✅ Cart has', AppState.cart.length, 'items');
        
        this.renderCheckoutSummary();
        this.prefillUserInfo();
        const form = document.getElementById('checkout-form');
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                await this.handleCheckout(e);
            });
        }
    }

    setupHeroCarousel() {
        const bottleItems = document.querySelectorAll('.bottle-item');
        const dots = document.querySelectorAll('.bottle-dots .dot');
        let currentIndex = 0;

        if (bottleItems.length === 0 || dots.length === 0) return;

        // Load random product images for hero carousel
        this.loadHeroImages();

        const showSlide = (index) => {
            bottleItems.forEach((item, i) => {
                item.classList.toggle('active', i === index);
            });
            dots.forEach((dot, i) => {
                dot.classList.toggle('active', i === index);
            });
        };

        const nextSlide = () => {
            currentIndex = (currentIndex + 1) % bottleItems.length;
            showSlide(currentIndex);
        };

        dots.forEach((dot, index) => {
            dot.addEventListener('click', () => {
                currentIndex = index;
                showSlide(currentIndex);
            });
        });

        setInterval(nextSlide, CONFIG.CAROUSEL_INTERVAL);
    }

    loadHeroImages() {
        // Get random 3 products with images
        const productsWithImages = AppState.allProducts.filter(p => p.image && p.image.trim() !== '');
        
        if (productsWithImages.length >= 3) {
            // Shuffle and get 3 random products
            const shuffled = productsWithImages.sort(() => 0.5 - Math.random());
            const randomProducts = shuffled.slice(0, 3);
            
            // Update bottle images
            const bottleItems = document.querySelectorAll('.bottle-item img');
            bottleItems.forEach((img, index) => {
                if (randomProducts[index]) {
                    img.src = randomProducts[index].image;
                    img.alt = randomProducts[index].name;
                    console.log(`✅ Hero image ${index + 1} loaded:`, randomProducts[index].name);
                }
            });
        }
    }

    setupProductDisplay() {
        this.applyFilters();
        this.setupSort();
        this.setupViewToggle();
    }

    setupFilters() {
        const filterButtons = document.querySelectorAll('.filter-btn');
        filterButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                filterButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                AppState.currentFilter = btn.dataset.filter;
                this.applyFilters();
            });
        });
    }

    setupSearch() {
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.addEventListener('input', this.debounce((e) => {
                AppState.searchTerm = e.target.value;
                this.applyFilters();
            }, CONFIG.DEBOUNCE_DELAY));
        }
    }

    setupSort() {
        const sortSelect = document.getElementById('sort-select');
        if (sortSelect) {
            sortSelect.addEventListener('change', (e) => {
                AppState.currentSort = e.target.value;
                this.applyFilters();
            });
        }
    }

    setupViewToggle() {
        const gridBtn = document.getElementById('grid-view-btn');
        const listBtn = document.getElementById('list-view-btn');
        const productList = document.getElementById('product-list');

        gridBtn?.addEventListener('click', () => {
            gridBtn.classList.add('active');
            listBtn?.classList.remove('active');
            productList?.classList.remove('list-view');
        });

        listBtn?.addEventListener('click', () => {
            listBtn.classList.add('active');
            gridBtn?.classList.remove('active');
            productList?.classList.add('list-view');
        });
    }

    setupPasswordValidation() {
        const password = document.getElementById('password');
        const confirmPassword = document.getElementById('confirm-password');
        
        password?.addEventListener('input', (e) => {
            this.updatePasswordStrength(e.target.value);
        });

        confirmPassword?.addEventListener('input', () => {
            this.validatePasswordMatch();
        });
    }

    updatePasswordStrength(password) {
        const strengthBar = document.getElementById('strength-bar-fill');
        const strengthText = document.getElementById('strength-text');
        
        if (!strengthBar || !strengthText) return;

        let strength = 0;
        if (password.length >= 6) strength++;
        if (password.length >= 8) strength++;
        if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
        if (/\d/.test(password)) strength++;
        if (/[!@#$%^&*]/.test(password)) strength++;

        const percentage = (strength / 5) * 100;
        strengthBar.style.width = `${percentage}%`;

        const levels = ['ضعيفة جداً', 'ضعيفة', 'متوسطة', 'قوية', 'قوية جداً'];
        const colors = ['#dc3545', '#fd7e14', '#ffc107', '#28a745', '#20c997'];
        
        strengthText.textContent = levels[strength - 1] || 'أدخل كلمة مرور';
        strengthBar.style.backgroundColor = colors[strength - 1] || '#e9ecef';
    }

    validatePasswordMatch() {
        const password = document.getElementById('password');
        const confirmPassword = document.getElementById('confirm-password');
        const hint = document.getElementById('password-match-hint');
        
        if (!password || !confirmPassword || !hint) return;

        if (confirmPassword.value) {
            if (password.value === confirmPassword.value) {
                hint.textContent = '✓ كلمات المرور متطابقة';
                hint.style.color = '#28a745';
            } else {
                hint.textContent = '✗ كلمات المرور غير متطابقة';
                hint.style.color = '#dc3545';
            }
        } else {
            hint.textContent = '';
        }
    }

    applyFilters() {
        UIService.showLoading(true);

        const filters = {
            category: AppState.currentCategory,
            search: AppState.searchTerm,
            note: AppState.currentFilter,
            sort: AppState.currentSort
        };

        AppState.filteredProducts = ProductService.filter(filters);
        this.renderProducts(AppState.filteredProducts);

        UIService.showLoading(false);
    }

    renderProducts(products) {
        const productList = document.getElementById('product-list');
        const noProductsMsg = document.getElementById('no-products-message');
        
        if (!productList) return;

        productList.innerHTML = '';

        if (products.length === 0) {
            if (noProductsMsg) noProductsMsg.style.display = 'block';
        } else {
            if (noProductsMsg) noProductsMsg.style.display = 'none';
            products.forEach(product => {
                productList.insertAdjacentHTML('beforeend', this.createProductCard(product));
            });
        }
    }

    createProductCard(product) {
        const isWished = WishlistService.isInWishlist(product.id);
        
        return `
            <div class="product-card fade-in" data-product-id="${product.id}">
                <a href="product.html?id=${product.id}" class="product-link">
                    <div class="product-image-wrapper">
                        <img src="${product.image}" alt="${product.name}" loading="lazy">
                        ${product.type ? `<span class="product-badge">${product.type}</span>` : ''}
                    </div>
                    <div class="product-info">
                        <h3 class="product-name">${product.name}</h3>
                        <p class="product-notes">
                            <strong>النوتات:</strong> ${this.truncate(product.topNotes || product.top_notes || 'غير محدد', 40)}
                        </p>
                        <div class="product-price">${product.price} ج.م</div>
                    </div>
                </a>
                <div class="product-footer">
                    <button class="add-cart-btn" onclick="app.addToCart(${product.id})">
                        <i class="fas fa-shopping-cart"></i> أضف للسلة
                    </button>
                    <button class="wishlist-btn ${isWished ? 'active' : ''}"
                            onclick="app.toggleWishlist(${product.id})"
                            title="${isWished ? 'إزالة من المفضلة' : 'أضف للمفضلة'}">
                        <i class="${isWished ? 'fas' : 'far'} fa-heart"></i>
                    </button>
                </div>
            </div>
        `;
    }

    async loadProductDetails(productId) {
        const container = document.getElementById('product-details-container');
        if (!container) return;

        UIService.showLoading(true, 'جاري تحميل التفاصيل...');

        let product = ProductService.findById(productId);

        if (!product) {
            const result = await ProductService.getById(productId);
            if (result.success) {
                product = result.product;
            } else {
                UIService.showLoading(false);
                container.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-exclamation-circle"></i>
                        <h3>المنتج غير موجود</h3>
                        <p>عذراً، لم نتمكن من العثور على هذا المنتج</p>
                        <a href="index.html" class="btn-primary">العودة للصفحة الرئيسية</a>
                    </div>
                `;
                return;
            }
        }

        document.title = `${product.name} - otrujjah`;
        const breadcrumb = document.getElementById('breadcrumb-product-name');
        if (breadcrumb) breadcrumb.textContent = product.name;

        container.innerHTML = this.createProductDetailsHTML(product);
        await this.loadRelatedProducts(product);
        
        UIService.showLoading(false);
    }

    createProductDetailsHTML(product) {
        const isWished = WishlistService.isInWishlist(product.id);

        return `
            <div class="product-detail-wrapper fade-in">
                <div class="product-image-large">
                    <img src="${product.image}" alt="${product.name}">
                    <button class="wishlist-btn-large ${isWished ? 'active' : ''}"
                            onclick="app.toggleWishlist(${product.id})"
                            title="${isWished ? 'إزالة من المفضلة' : 'أضف للمفضلة'}">
                        <i class="${isWished ? 'fas' : 'far'} fa-heart"></i>
                    </button>
                </div>
                <div class="product-info-detail">
                    <h1 class="product-detail-name">${product.name}</h1>
                    <div class="product-detail-price">${product.price} جنيه مصري</div>
                    <p class="product-description">${product.description || 'لا يوجد وصف متاح حالياً.'}</p>

                    ${(product.topNotes || product.middleNotes || product.baseNotes || product.top_notes || product.middle_notes || product.base_notes) ? `
                    <div class="perfume-pyramid">
                        <h3 class="pyramid-title"><i class="fas fa-layer-group"></i> الهرم العطري</h3>
                        ${(product.topNotes || product.top_notes) ? `<div class="pyramid-level"><div class="pyramid-label">قمة العطر</div><div class="pyramid-notes">${product.topNotes || product.top_notes}</div></div>` : ''}
                        ${(product.middleNotes || product.middle_notes) ? `<div class="pyramid-level"><div class="pyramid-label">قلب العطر</div><div class="pyramid-notes">${product.middleNotes || product.middle_notes}</div></div>` : ''}
                        ${(product.baseNotes || product.base_notes) ? `<div class="pyramid-level"><div class="pyramid-label">قاعدة العطر</div><div class="pyramid-notes">${product.baseNotes || product.base_notes}</div></div>` : ''}
                    </div>` : ''}

                    <div class="action-buttons">
                        <button class="btn-primary btn-large" onclick="app.addToCart(${product.id})">
                            <i class="fas fa-shopping-cart"></i> أضف إلى السلة
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    async loadRelatedProducts(product) {
        const container = document.getElementById('related-products');
        if (!container) return;

        const related = AppState.allProducts
            .filter(p => p.id !== product.id && p.categoryKeys && 
                   product.categoryKeys && 
                   p.categoryKeys.some(cat => product.categoryKeys.includes(cat)))
            .slice(0, 4);

        if (related.length > 0) {
            container.innerHTML = related.map(p => this.createProductCard(p)).join('');
        }
    }

    renderCartPage() {
        const cartItems = document.getElementById('cart-items');
        const emptyCart = document.getElementById('empty-cart');
        const itemsCount = document.getElementById('items-count');
        
        if (!cartItems) return;

        if (AppState.cart.length === 0) {
            if (cartItems) cartItems.style.display = 'none';
            if (emptyCart) emptyCart.style.display = 'flex';
            if (itemsCount) itemsCount.textContent = '0';
        } else {
            if (cartItems) cartItems.style.display = 'block';
            if (emptyCart) emptyCart.style.display = 'none';
            if (itemsCount) itemsCount.textContent = AppState.cart.length;

            cartItems.innerHTML = AppState.cart.map(item => `
                <div class="cart-item" data-product-id="${item.id}">
                    <img src="${item.image}" alt="${item.name}" class="cart-item-image">
                    <div class="cart-item-info">
                        <h3 class="cart-item-name">${item.name}</h3>
                        <p class="cart-item-price">${item.price} ج.م</p>
                    </div>
                    <div class="cart-item-quantity">
                        <button onclick="app.updateCartQuantity(${item.id}, ${item.quantity - 1})" class="qty-btn">
                            <i class="fas fa-minus"></i>
                        </button>
                        <input type="number" value="${item.quantity}" min="1" max="${CONFIG.MAX_CART_ITEMS}"
                               onchange="app.updateCartQuantity(${item.id}, parseInt(this.value))" class="qty-input">
                        <button onclick="app.updateCartQuantity(${item.id}, ${item.quantity + 1})" class="qty-btn">
                            <i class="fas fa-plus"></i>
                        </button>
                    </div>
                    <div class="cart-item-total">${item.price * item.quantity} ج.م</div>
                    <button onclick="app.removeFromCart(${item.id})" class="cart-item-remove">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `).join('');

            this.updateCartSummary();
        }
    }

    updateCartSummary() {
        const subtotal = CartService.getTotal();
        const total = subtotal + CONFIG.SHIPPING_COST;

        const subtotalEl = document.getElementById('subtotal');
        const shippingEl = document.getElementById('shipping');
        const totalEl = document.getElementById('total');

        if (subtotalEl) subtotalEl.textContent = `${subtotal} جنيه`;
        if (shippingEl) shippingEl.textContent = `${CONFIG.SHIPPING_COST} جنيه`;
        if (totalEl) totalEl.textContent = `${total} جنيه`;
    }

    renderWishlistPage() {
        const wishlistItems = document.getElementById('wishlist-items');
        const emptyWishlist = document.getElementById('empty-wishlist');
        const itemsCount = document.getElementById('wishlist-items-count');

        if (!wishlistItems) return;

        const products = WishlistService.getProducts();

        if (products.length === 0) {
            if (wishlistItems) wishlistItems.style.display = 'none';
            if (emptyWishlist) emptyWishlist.style.display = 'flex';
            if (itemsCount) itemsCount.textContent = '0';
        } else {
            if (wishlistItems) wishlistItems.style.display = 'grid';
            if (emptyWishlist) emptyWishlist.style.display = 'none';
            if (itemsCount) itemsCount.textContent = products.length;

            wishlistItems.innerHTML = products.map(p => this.createProductCard(p)).join('');
        }
    }

    renderCheckoutSummary() {
        const orderItems = document.getElementById('order-items');
        const subtotalEl = document.getElementById('checkout-subtotal');
        const shippingEl = document.getElementById('checkout-shipping');
        const totalEl = document.getElementById('checkout-total');

        if (!orderItems) return;

        if (AppState.cart.length === 0) {
            window.location.href = 'car.html';
            return;
        }

        orderItems.innerHTML = AppState.cart.map(item => `
            <div class="order-item">
                <img src="${item.image}" alt="${item.name}">
                <div class="order-item-info">
                    <h4>${item.name}</h4>
                    <p>${item.quantity} × ${item.price} ج.م</p>
                </div>
                <div class="order-item-total">${item.price * item.quantity} ج.م</div>
            </div>
        `).join('');

        const subtotal = CartService.getTotal();
        const total = subtotal + CONFIG.SHIPPING_COST;

        if (subtotalEl) subtotalEl.textContent = `${subtotal} جنيه`;
        if (shippingEl) shippingEl.textContent = `${CONFIG.SHIPPING_COST} جنيه`;
        if (totalEl) totalEl.textContent = `${total} جنيه`;
    }

    prefillUserInfo() {
        if (!AppState.currentUser) return;

        // Auto-fill name from username
        if (AppState.currentUser.username) {
            const nameParts = AppState.currentUser.username.trim().split(' ');
            const firstNameField = document.getElementById('first-name');
            const lastNameField = document.getElementById('last-name');
            
            if (firstNameField && nameParts.length > 0) {
                firstNameField.value = nameParts[0];
            }
            if (lastNameField && nameParts.length > 1) {
                lastNameField.value = nameParts.slice(1).join(' ');
            }
        }

        // Auto-fill phone
        if (AppState.currentUser.phone) {
            const phoneField = document.getElementById('phone');
            if (phoneField) {
                phoneField.value = AppState.currentUser.phone;
            }
        }

        // Auto-fill email
        if (AppState.currentUser.email) {
            const emailField = document.getElementById('email');
            if (emailField) {
                emailField.value = AppState.currentUser.email;
            }
        }

        console.log('✅ User info prefilled successfully');
    }

    async handleLogin(e) {
        UIService.showLoading(true, 'جاري تسجيل الدخول...');

        const email = document.getElementById('email')?.value;
        const password = document.getElementById('password')?.value;
        const remember = document.getElementById('remember')?.checked;
        const errorMsgEl = document.getElementById('error-message');

        if (errorMsgEl) errorMsgEl.textContent = '';

        if (!email || !password) {
            if (errorMsgEl) errorMsgEl.textContent = 'يرجى إدخال البريد الإلكتروني وكلمة المرور';
            UIService.showLoading(false);
            return;
        }

        const result = await AuthService.login({ email, password }, remember);

        UIService.showLoading(false);

        if (result.success) {
            UIService.showToast('تم تسجيل الدخول بنجاح! جاري التحويل...', 'success');
            UIService.updateAuthUI();
            
            const role = result.user.role;
            const isAdmin = role && 
                  (role.toString().toLowerCase().trim() === 'admin' || 
                   role.toString().toLowerCase().trim() === 'administrator');
            
            // Check for redirect parameter
            const urlParams = new URLSearchParams(window.location.search);
            const redirect = urlParams.get('redirect');
            
            if (isAdmin) {
                setTimeout(() => {
                    window.location.href = '/admin/index.html';
                }, CONFIG.PAGE_TRANSITION_DELAY);
            } else if (redirect) {
                setTimeout(() => {
                    window.location.href = redirect;
                }, CONFIG.PAGE_TRANSITION_DELAY);
            } else {
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, CONFIG.PAGE_TRANSITION_DELAY);
            }
        } else {
            if (errorMsgEl) errorMsgEl.textContent = result.error || 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
            UIService.showToast(result.error || 'فشل تسجيل الدخول', 'error');
        }
    }

    async handleRegister(e) {
        const username = document.getElementById('username')?.value;
        const email = document.getElementById('email')?.value;
        const phone = document.getElementById('phone')?.value;
        const password = document.getElementById('password')?.value;
        const confirmPassword = document.getElementById('confirm-password')?.value;
        const terms = document.getElementById('terms')?.checked;
        const errorMsgEl = document.getElementById('error-message');
        const successMsgEl = document.getElementById('success-message');

        if (errorMsgEl) errorMsgEl.textContent = '';
        if (successMsgEl) successMsgEl.textContent = '';

        if (!username || !email || !phone || !password) {
            if (errorMsgEl) errorMsgEl.textContent = 'يرجى ملء جميع الحقول المطلوبة';
            return;
        }

        if (password.length < 6) {
            if (errorMsgEl) errorMsgEl.textContent = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
            return;
        }

        if (password !== confirmPassword) {
            if (errorMsgEl) errorMsgEl.textContent = 'كلمات المرور غير متطابقة';
            return;
        }

        const phonePattern = /^01[0-9]{9}$/;
        if (!phonePattern.test(phone)) {
            if (errorMsgEl) errorMsgEl.textContent = 'يرجى إدخال رقم هاتف مصري صحيح';
            return;
        }

        if (!terms) {
            if (errorMsgEl) errorMsgEl.textContent = 'يجب الموافقة على الشروط والأحكام';
            return;
        }

        UIService.showLoading(true, 'جاري إنشاء الحساب...');

        const result = await AuthService.register({
            username,
            email,
            password,
            phone
        });

        UIService.showLoading(false);

        if (result.success) {
            if (successMsgEl) successMsgEl.textContent = 'تم إنشاء الحساب بنجاح! سيتم تحويلك لتسجيل الدخول...';
            UIService.showToast('تم إنشاء الحساب بنجاح! جاري التحويل...', 'success');
            
            setTimeout(() => {
                window.location.href = 'login.html';
            }, CONFIG.SUCCESS_MESSAGE_DURATION);
        } else {
            if (errorMsgEl) errorMsgEl.textContent = result.error || 'حدث خطأ أثناء التسجيل';
            UIService.showToast(result.error || 'فشل إنشاء الحساب', 'error');
        }
    }

    async handleCheckout(e) {
        // التحقق من تسجيل الدخول أولاً
        if (!AuthService.isAuthenticated() || !AppState.currentUser || !AppState.currentUser.id) {
            UIService.showToast('يجب تسجيل الدخول لإتمام الطلب', 'warning');
            setTimeout(() => {
                window.location.href = 'login.html?redirect=checkout.html';
            }, CONFIG.PAGE_TRANSITION_DELAY);
            return;
        }

        const paymentMethod = document.querySelector('input[name="payment"]:checked')?.value;
        const termsChecked = document.getElementById('terms')?.checked;
        const form = e.target;

        if (!termsChecked) {
            UIService.showToast('يرجى الموافقة على الشروط والأحكام أولاً', 'error');
            return;
        }

        if (!paymentMethod) {
            UIService.showToast('يرجى اختيار طريقة الدفع', 'error');
            return;
        }

        const requiredFields = ['first-name', 'last-name', 'phone', 'governorate', 'city', 'address'];
        let isValid = true;

        form.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));

        for (const fieldId of requiredFields) {
            const field = document.getElementById(fieldId);
            if (!field || !field.value.trim()) {
                isValid = false;
                if (field) {
                    field.classList.add('input-error');
                    field.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    break;
                }
            }
        }

        if (!isValid) {
            UIService.showToast('يرجى ملء جميع الحقول المطلوبة (*)', 'error');
            return;
        }

        const orderData = {
            paymentMethod,
            firstName: document.getElementById('first-name').value,
            lastName: document.getElementById('last-name').value,
            phone: document.getElementById('phone').value,
            governorate: document.getElementById('governorate').value,
            city: document.getElementById('city').value,
            address: document.getElementById('address').value,
            notes: document.getElementById('notes')?.value || null
        };

        if (paymentMethod === 'vodafone' || paymentMethod === 'instapay') {
            // Create order in database first
            UIService.showLoading(true, 'جاري حفظ الطلب...');
            const result = await OrderService.create(orderData);
            UIService.showLoading(false);

            if (result.success) {
                const message = OrderService.generateWhatsAppMessage(orderData);
                const whatsappLink = `https://wa.me/${CONFIG.WHATSAPP_NUMBER.replace('+', '')}?text=${encodeURIComponent(message)}`;
                
                UIService.showToast('تم حفظ الطلب بنجاح! جاري التحويل إلى واتساب...', 'success');
                UIService.updateCartBadge();
                
                setTimeout(() => {
                    window.open(whatsappLink, '_blank');
                    setTimeout(() => {
                        window.location.href = 'index.html';
                    }, 1000);
                }, CONFIG.PAGE_TRANSITION_DELAY);
            } else {
                UIService.showToast(`حدث خطأ: ${result.error}`, 'error');
            }
        } else if (paymentMethod === 'cod') {
            UIService.showLoading(true, 'جاري تأكيد طلبك...');

            const result = await OrderService.create(orderData);

            UIService.showLoading(false);

            if (result.success) {
                UIService.updateCartBadge();
                UIService.showToast('تم تأكيد طلبك بنجاح! سيتم التواصل معك قريباً. جاري التحويل...', 'success');
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, CONFIG.SUCCESS_MESSAGE_DURATION);
            } else {
                UIService.showToast(`حدث خطأ: ${result.error}`, 'error');
            }
        }
    }

    truncate(text, maxLength) {
        if (!text) return '';
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    }

    debounce(func, delay) {
        let timeoutId;
        return (...args) => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => func.apply(this, args), delay);
        };
    }
}

/* ========== 13. التطبيق الرئيسي ========== */
class OtrujjahApp {
    constructor() {
        this.pageManager = new PageManager();
        this.init();
    }

    async init() {
        console.log('🎨 Initializing otrujjah Store V5.0...');
        UIService.showLoading(true, 'جاري التحضير...');

        // إضافة أنماط CSS للقائمة المنسدلة
        injectAccountDropdownStyles();

        CartService.load();
        AuthService.loadUserFromStorage();

        await ProductService.loadAll();

        await this.pageManager.initialize();

        this.setupGlobalComponents();

        setTimeout(() => {
            UIService.updateAuthUI();
            UIService.updateCartBadge();
            UIService.updateWishlistBadge();
        }, 100);

        console.log('✅ Store Initialized Successfully');
        UIService.showLoading(false);
    }

    setupGlobalComponents() {
        this.setupMobileMenu();
        this.setupAccountDropdown();
        this.setupBackToTop();
        this.setupModalClosers();
        UIService.updateCartBadge();
        UIService.updateWishlistBadge();
        UIService.updateAuthUI();
    }

    setupMobileMenu() {
        const toggle = document.getElementById('mobile-menu-toggle');
        const menu = document.getElementById('mobile-menu');

        toggle?.addEventListener('click', () => {
            AppState.isMobileMenuOpen = !AppState.isMobileMenuOpen;
            toggle.classList.toggle('active');
            menu?.classList.toggle('active');
        });

        document.addEventListener('click', (e) => {
            if (AppState.isMobileMenuOpen && 
                !toggle?.contains(e.target) && 
                !menu?.contains(e.target)) {
                AppState.isMobileMenuOpen = false;
                toggle?.classList.remove('active');
                menu?.classList.remove('active');
            }
        });
    }

    setupAccountDropdown() {
        console.log('🔧 Setting up account dropdown...');
        
        const accountToggle = document.getElementById('account-toggle');
        const accountMenu = document.getElementById('account-menu');

        if (!accountToggle || !accountMenu) {
            console.warn('⚠️ Account elements not found');
            return;
        }

        console.log('✅ Account elements found!');

        // إخفاء القائمة عند البداية
        accountMenu.style.display = 'none';

        // إضافة event listener للزر
        accountToggle.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            const isOpen = accountMenu.style.display === 'block';
            
            console.log('🖱️ Account toggle clicked! Current state:', isOpen ? 'open' : 'closed');
            
            if (isOpen) {
                accountMenu.style.display = 'none';
                accountToggle.classList.remove('active');
                console.log('❌ Menu closed');
            } else {
                accountMenu.style.display = 'block';
                accountToggle.classList.add('active');
                console.log('✅ Menu opened');
            }
        });

        // إغلاق عند الضغط خارج القائمة
        document.addEventListener('click', function(e) {
            if (!accountToggle.contains(e.target) && !accountMenu.contains(e.target)) {
                if (accountMenu.style.display === 'block') {
                    accountMenu.style.display = 'none';
                    accountToggle.classList.remove('active');
                    console.log('❌ Menu closed by outside click');
                }
            }
        });

        // إغلاق عند الضغط على ESC
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && accountMenu.style.display === 'block') {
                accountMenu.style.display = 'none';
                accountToggle.classList.remove('active');
                console.log('❌ Menu closed by ESC key');
            }
        });

        console.log('✅ Account dropdown setup complete!');
    }

    setupBackToTop() {
        const backToTopBtn = document.getElementById('back-to-top');

        window.addEventListener('scroll', () => {
            if (window.pageYOffset > 300) {
                backToTopBtn?.classList.add('visible');
            } else {
                backToTopBtn?.classList.remove('visible');
            }
        });

        backToTopBtn?.addEventListener('click', () => {
            UIService.scrollToTop();
        });
    }

    setupModalClosers() {
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                e.target.style.display = 'none';
                document.body.style.overflow = '';
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const openModals = document.querySelectorAll('.modal[style*="display: flex"]');
                openModals.forEach(modal => {
                    modal.style.display = 'none';
                    document.body.style.overflow = '';
                });
            }
        });
    }

    addToCart(productId) {
        const result = CartService.addItem(productId);
        if (result.success) {
            UIService.showToast(result.message, 'success');
            UIService.updateCartBadge();
        } else {
            UIService.showToast(result.message, 'error');
        }
    }

    removeFromCart(productId) {
        const result = CartService.removeItem(productId);
        if (result.success) {
            UIService.showToast(result.message, 'success');
            UIService.updateCartBadge();
            this.pageManager.renderCartPage();
        }
    }

    updateCartQuantity(productId, quantity) {
        const result = CartService.updateQuantity(productId, quantity);
        if (result.success) {
            UIService.updateCartBadge();
            this.pageManager.renderCartPage();
        } else if (result.message) {
            UIService.showToast(result.message, 'error');
        }
    }

    clearCart() {
        if (confirm('هل أنت متأكد من تفريغ السلة؟')) {
            const result = CartService.clear();
            if (result.success) {
                UIService.showToast(result.message, 'success');
                UIService.updateCartBadge();
                this.pageManager.renderCartPage();
            }
        }
    }

    toggleWishlist(productId) {
        const result = WishlistService.toggle(productId);
        if (result.success) {
            UIService.showToast(result.message, result.added ? 'success' : 'info');
            UIService.updateWishlistBadge();
            
            document.querySelectorAll(`[data-product-id="${productId}"] .wishlist-btn, .wishlist-btn-large`).forEach(btn => {
                btn.classList.toggle('active', result.added);
                const icon = btn.querySelector('i');
                if (icon) {
                    icon.className = result.added ? 'fas fa-heart' : 'far fa-heart';
                }
            });
        }
    }

    clearWishlist() {
        if (confirm('هل أنت متأكد من مسح المفضلة؟')) {
            const result = WishlistService.clear();
            if (result.success) {
                UIService.showToast(result.message, 'success');
                UIService.updateWishlistBadge();
                this.pageManager.renderWishlistPage();
            }
        }
    }

    logout() {
        if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
            AuthService.logout();
            UIService.showToast('تم تسجيل الخروج بنجاح. جاري التحويل...', 'success');
            UIService.updateAuthUI();
            setTimeout(() => {
                window.location.href = 'index.html';
            }, CONFIG.PAGE_TRANSITION_DELAY);
        }
    }
}

/* ========== 14. خريطة نوتات العطور ========== */
const PERFUME_NOTES = {
    rose: ['ورد', 'rose', 'وردة'],
    citrus: ['حمضيات', 'citrus', 'lemon', 'orange', 'برتقال', 'ليمون', 'برغموت'],
    vanilla: ['فانيليا', 'vanilla', 'تونكا'],
    musk: ['مسك', 'musk', 'عنبر'],
    woody: ['خشبي', 'woody', 'oud', 'عود', 'صندل', 'أرز', 'باتشولي'],
    floral: ['زهري', 'floral', 'jasmine', 'ياسمين', 'زنبق', 'نيرولي'],
    fruity: ['فاكهي', 'fruity', 'apple', 'تفاح', 'كمثرى', 'فراولة'],
    spicy: ['توابل', 'spicy', 'فلفل', 'قرفة']
};

/* ========== 15. التهيئة العامة ========== */
window.app = null;

document.addEventListener('DOMContentLoaded', () => {
    window.app = new OtrujjahApp();
});

// Make functions globally accessible
window.showProfileModal = showProfileModal;
window.showOrdersModal = showOrdersModal;
window.loadUserOrders = loadUserOrders;
window.showPoliciesModal = showPoliciesModal;
window.showPrivacyModal = showPrivacyModal;
window.logout = logout;
window.scrollToTop = scrollToTop;
window.scrollToProducts = scrollToProducts;
window.togglePasswordVisibility = togglePasswordVisibility;
window.togglePassword = togglePassword;
window.toggleFaq = toggleFaq;
window.filterByCategory = filterByCategory;
window.resetFilters = resetFilters;
window.closeModal = closeModal;

/* ========== 25. تهيئة التطبيق ========== */
// App is already initialized in section 15

// تحميل تلقائي عند تحميل الصفحة الرئيسية
window.addEventListener('load', function() {
    setTimeout(function() {
        if (typeof AuthService !== 'undefined' && AuthService.isAuthenticated()) {
            loadProfileSection();
            loadOrdersSection();
        }
    }, 500);
});

// تسجيل الدوال في window scope
window.loadProfileSection = loadProfileSection;
window.loadOrdersSection = loadOrdersSection;

// Add missing functions for cart and wishlist modals
function showCartModal(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    
    // Check if user is logged in
    if (!AuthService.isAuthenticated()) {
        UIService.showToast('يرجى تسجيل الدخول لعرض السلة', 'warning');
        setTimeout(() => {
            window.location.href = 'login.html?redirect=car.html';
        }, 1500);
        return;
    }
    
    // Load cart data
    CartService.load();
    
    // Redirect to cart page
    window.location.href = 'car.html';
}

function showWishlistModal(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    
    // Check if user is logged in
    if (!AuthService.isAuthenticated()) {
        UIService.showToast('يرجى تسجيل الدخول لعرض المفضلة', 'warning');
        setTimeout(() => {
            window.location.href = 'login.html?redirect=favoret.html';
        }, 1500);
        return;
    }
    
    // Load wishlist data
    WishlistService.load();
    
    // Redirect to wishlist page
    window.location.href = 'favoret.html';
}

// Add missing filterByCategory function
function filterByCategory(category) {
    // Map category to the correct HTML file
    const categoryMap = {
        'gift': 'gifts.html',
        'wedding': 'aris.html',
        'bride': 'arosa.html',
        'summer': 'summer.html',
        'winter': 'winter.html',
        'women': 'women.html',
        'women-luxury': 'women.html',
        'men': 'mens.html',
        'men-luxury': 'mens.html',
        'occasions': 'monaspa.html'
    };
    
    const targetPage = categoryMap[category];
    if (targetPage) {
        window.location.href = targetPage;
    } else {
        // Default to home page if category not found
        window.location.href = 'index.html';
    }
}

// تسجيل الدوال في window scope
window.showCartModal = showCartModal;
window.showWishlistModal = showWishlistModal;
window.filterByCategory = filterByCategory;

/* ========== 25. تهيئة التطبيق ========== */
// App is already initialized in section 15

/* ========== 16. وظائف عامة للوصول من HTML ========== */
function showProfileModal(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    
    // Redirect to profile page instead of showing modal
    window.location.href = 'profile.html';
}

function showOrdersModal(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    
    // Redirect to orders page instead of showing modal
    window.location.href = 'orders.html';
}

async function loadUserOrders() {
    const container = document.getElementById('orders-list');
    if (!container) {
        console.error('❌ Orders list container not found');
        return;
    }
    
    // التأكد من وجود المستخدم
    if (!AppState.currentUser || !AppState.currentUser.id) {
        console.error('❌ User ID not found');
        container.innerHTML = `
            <div class="error-state" style="text-align: center; padding: 60px 20px;">
                <i class="fas fa-exclamation-circle fa-3x" style="color: #dc3545; margin-bottom: 20px;"></i>
                <p style="color: #666;">خطأ: معرف المستخدم غير موجود</p>
            </div>
        `;
        return;
    }
    
    try {
        console.log('📦 Loading orders for user ID:', AppState.currentUser.id);
        const result = await ApiService.get(`/orders/user/${AppState.currentUser.id}`);
        console.log('📬 Orders response:', result);
        
        if (result.success && result.data && result.data.length > 0) {
            console.log('✅ Found', result.data.length, 'orders');
            container.innerHTML = result.data.map(order => {
                let products = [];
                try {
                    products = typeof order.products === 'string' ? JSON.parse(order.products) : order.products;
                } catch (e) {
                    console.error('Error parsing products:', e);
                    products = [];
                }
                
                const productsText = products.length > 0 ? products.map(p => p.name || 'منتج').join('، ') : 'لا توجد منتجات';
                
                // ترجمة حالة الطلب
                const statusMap = {
                    'pending': 'قيد الانتظار',
                    'confirmed': 'مؤكد',
                    'shipped': 'تم الشحن',
                    'delivered': 'تم التوصيل',
                    'cancelled': 'ملغي'
                };
                
                const statusColorMap = {
                    'pending': '#ffc107',
                    'confirmed': '#17a2b8',
                    'shipped': '#007bff',
                    'delivered': '#28a745',
                    'cancelled': '#dc3545'
                };
                
                const status = order.status || 'pending';
                const statusText = statusMap[status] || 'قيح المعالجة';
                const statusColor = statusColorMap[status] || '#ffc107';
                
                return `
                <div class="order-card" style="border: 1px solid #e0e0e0; border-radius: 12px; padding: 20px; margin-bottom: 20px; background: #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.08); transition: all 0.3s ease;" onmouseover="this.style.boxShadow='0 4px 16px rgba(201,169,110,0.2)'; this.style.transform='translateY(-2px)';" onmouseout="this.style.boxShadow='0 2px 8px rgba(0,0,0,0.08)'; this.style.transform='translateY(0)';">
                    <div class="order-header" style="display: flex; justify-content: space-between; margin-bottom: 15px; align-items: center; flex-wrap: wrap; gap: 10px;">
                        <span class="order-id" style="font-weight: bold; color: #c9a96e; font-size: 1.1rem;">
                            <i class="fas fa-receipt"></i> طلب #${order.id}
                        </span>
                        <span class="order-status" style="padding: 8px 16px; border-radius: 20px; font-size: 0.9rem; font-weight: 600; background: ${statusColor}; color: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.15);">${statusText}</span>
                    </div>
                    <div class="order-details" style="color: #555; font-size: 0.95rem; background: #f8f9fa; border-radius: 8px; padding: 15px;">
                        <p style="margin: 10px 0; padding: 8px; border-bottom: 1px solid #e0e0e0;">
                            <i class="fas fa-calendar" style="width: 25px; color: #c9a96e;"></i> 
                            <strong>التاريخ:</strong> ${new Date(order.created_at).toLocaleDateString('ar-EG', {year: 'numeric', month: 'long', day: 'numeric'})}
                        </p>
                        <p style="margin: 10px 0; padding: 8px; border-bottom: 1px solid #e0e0e0;">
                            <i class="fas fa-money-bill-wave" style="width: 25px; color: #c9a96e;"></i> 
                            <strong>الإجمالي:</strong> <span style="color: #28a745; font-weight: bold;">${order.total_amount} ج.م</span>
                        </p>
                        <p style="margin: 10px 0; padding: 8px;">
                            <i class="fas fa-shopping-bag" style="width: 25px; color: #c9a96e;"></i> 
                            <strong>المنتجات:</strong> ${productsText}
                        </p>
                    </div>
                </div>
            `;
            }).join('');
        } else {
            console.log('⚠️ No orders found');
            container.innerHTML = `
                <div class="empty-state" style="text-align: center; padding: 80px 20px; animation: fadeIn 0.5s ease-in;">
                    <i class="fas fa-box-open fa-4x" style="color: #d0d0d0; margin-bottom: 30px;"></i>
                    <h4 style="color: #333; margin: 15px 0; font-size: 1.5rem;">لا توجد طلبات بعد</h4>
                    <p style="color: #666; margin: 15px 0; font-size: 1.1rem;">ابدأ التسوق الآن واطلب عطرك المفضل!</p>
                    <a href="index.html" class="btn-primary" style="display: inline-block; margin-top: 25px; padding: 14px 30px; background: linear-gradient(135deg, #c9a96e 0%, #b08d57 100%); color: white; text-decoration: none; border-radius: 25px; font-weight: 600; box-shadow: 0 4px 12px rgba(201,169,110,0.3); transition: all 0.3s ease;" onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 6px 16px rgba(201,169,110,0.4)';" onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 4px 12px rgba(201,169,110,0.3)';">
                        <i class="fas fa-shopping-cart"></i> تصفح المنتجات
                    </a>
                </div>
            `;
        }
    } catch (error) {
        console.error('❌ Error loading orders:', error);
        container.innerHTML = `
            <div class="error-state" style="text-align: center; padding: 80px 20px; animation: fadeIn 0.5s ease-in;">
                <i class="fas fa-exclamation-circle fa-4x" style="color: #dc3545; margin-bottom: 30px;"></i>
                <h4 style="color: #333; margin: 15px 0; font-size: 1.5rem;">حدث خطأ</h4>
                <p style="color: #666; margin: 15px 0; font-size: 1.1rem;">لم نتمكن من تحميل الطلبات. يرجى المحاولة مرة أخرى</p>
                <button onclick="loadUserOrders()" class="btn-primary" style="margin-top: 25px; padding: 14px 30px; background: linear-gradient(135deg, #dc3545 0%, #c82333 100%); color: white; border: none; border-radius: 25px; cursor: pointer; font-weight: 600; box-shadow: 0 4px 12px rgba(220,53,69,0.3); transition: all 0.3s ease;" onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 6px 16px rgba(220,53,69,0.4)';" onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 4px 12px rgba(220,53,69,0.3)';">
                    <i class="fas fa-redo"></i> إعادة المحاولة
                </button>
            </div>
        `;
    }
}

function showPoliciesModal() {
    const modalHTML = `
        <div id="policies-modal" class="modal" style="display: flex;">
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3><i class="fas fa-file-contract"></i> الشروط والأحكام</h3>
                        <button class="modal-close" onclick="UIService.closeModal('policies-modal')">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="policies-content">
                            <h4><i class="fas fa-handshake"></i> القبول بالشروط</h4>
                            <p>باستخدام موقع otrujjah، فإنك توافق على الالتزام بهذه الشروط والأحكام.</p>
                            
                            <h4><i class="fas fa-certificate"></i> المنتجات والخدمات</h4>
                            <p>جميع المنتجات المعروضة على otrujjah أصلية 100% ونضمن جودتها. نحتفظ بالحق في تعديل الأسعار أو توفر المنتجات في أي وقت.</p>
                            
                            <h4><i class="fas fa-credit-card"></i> الدفع والتسعير</h4>
                            <p>جميع الأسعار معروضة بالجنيه المصري وتشمل الضرائب. نقبل الدفع عند الاستلام والدفع الإلكتروني.</p>
                            
                            <h4><i class="fas fa-shipping-fast"></i> الشحن والتوصيل</h4>
                            <p>نقوم بالتوصيل لجميع محافظات مصر خلال 2-5 أيام عمل. رسوم الشحن تعتمد على الموقع.</p>
                            
                            <h4><i class="fas fa-undo"></i> سياسة الاسترجاع</h4>
                            <p>يمكنك استرجاع المنتجات غير المفتوحة خلال 14 يوم من تاريخ الاستلام.</p>
                            
                            <h4><i class="fas fa-user-lock"></i> حساب المستخدم</h4>
                            <p>أنت مسؤول عن الحفاظ على سرية معلومات حسابك وكلمة المرور الخاصة بك.</p>
                            
                            <h4><i class="fas fa-balance-scale"></i> القانون الساري</h4>
                            <p>تخضع هذه الشروط والأحكام لقوانين جمهورية مصر العربية.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    let existingModal = document.getElementById('policies-modal');
    if (existingModal) {
        existingModal.remove();
    }

    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function showPrivacyModal() {
    const modalHTML = `
        <div id="privacy-modal" class="modal" style="display: flex;">
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3><i class="fas fa-shield-alt"></i> سياسة الخصوصية</h3>
                        <button class="modal-close" onclick="UIService.closeModal('privacy-modal')">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div class="policies-content">
                            <h4><i class="fas fa-info-circle"></i> مقدمة</h4>
                            <p>نحن في otrujjah نحترم خصوصيتك ونلتزم بحماية بياناتك الشخصية. توضح هذه السياسة كيفية جمع واستخدام وحماية معلوماتك.</p>
                            
                            <h4><i class="fas fa-database"></i> البيانات التي نجمعها</h4>
                            <p>نقوم بجمع المعلومات التالية:</p>
                            <ul>
                                <li>المعلومات الشخصية (الاسم، البريد الإلكتروني، رقم الهاتف)</li>
                                <li>معلومات الحساب والدفع</li>
                                <li>سجل الطلبات والمشتريات</li>
                                <li>معلومات التصفح والاستخدام</li>
                            </ul>
                            
                            <h4><i class="fas fa-user-shield"></i> كيف نستخدم بياناتك</h4>
                            <p>نستخدم بياناتك من أجل:</p>
                            <ul>
                                <li>معالجة وإتمام طلباتك</li>
                                <li>تحسين خدماتنا وتجربة المستخدم</li>
                                <li>إرسال تحديثات وعروض خاصة (إذا وافقت)</li>
                                <li>التواصل معك بخصوص حسابك أو طلباتك</li>
                            </ul>
                            
                            <h4><i class="fas fa-lock"></i> حماية البيانات</h4>
                            <p>نستخدم أحدث تقنيات التشفير والأمان لحماية بياناتك. لا نشارك معلوماتك مع أطراف ثالثة دون موافقتك الصريحة.</p>
                            
                            <h4><i class="fas fa-cookie-bite"></i> ملفات تعريف الارتباط</h4>
                            <p>نستخدم ملفات تعريف الارتباط (Cookies) لتحسين تجربتك على موقعنا وتذكر تفضيلاتك.</p>
                            
                            <h4><i class="fas fa-envelope"></i> حقوقك</h4>
                            <p>لديك الحق في الوصول إلى بياناتك، تعديلها، أو حذفها في أي وقت. للاستفسارات، اتصل بنا على: info@otrujjah.com</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    let existingModal = document.getElementById('privacy-modal');
    if (existingModal) {
        existingModal.remove();
    }

    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function logout() {
    if (window.app) {
        window.app.logout();
    }
}

function scrollToTop() {
    UIService.scrollToTop();
}

function scrollToProducts() {
    UIService.scrollTo('products');
}

function togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    const button = input?.closest('.password-input-wrapper')?.querySelector('.toggle-password');
    const icon = button?.querySelector('i');

    if (input && icon) {
        if (input.type === 'password') {
            input.type = 'text';
            icon.classList.replace('fa-eye', 'fa-eye-slash');
        } else {
            input.type = 'password';
            icon.classList.replace('fa-eye-slash', 'fa-eye');
        }
    }
}

// Alias for compatibility
const togglePassword = togglePasswordVisibility;

function toggleFaq(btn) {
    // Toggle the active class on the FAQ item
    const faqItem = btn?.closest('.faq-item');
    if (faqItem) {
        faqItem.classList.toggle('active');
        
        // Rotate the chevron icon
        const icon = btn.querySelector('i');
        if (icon) {
            icon.style.transform = faqItem.classList.contains('active') ? 'rotate(180deg)' : 'rotate(0deg)';
            icon.style.transition = 'transform 0.3s ease';
        }
        
        // Slide toggle the answer
        const answer = faqItem.querySelector('.faq-answer');
        if (answer) {
            if (faqItem.classList.contains('active')) {
                answer.style.display = 'block';
                // Use a small delay to ensure display is set before transitioning
                setTimeout(() => {
                    answer.style.maxHeight = answer.scrollHeight + 'px';
                    answer.style.opacity = '1';
                }, 10);
            } else {
                answer.style.maxHeight = '0px';
                answer.style.opacity = '0';
                // Hide after transition completes
                setTimeout(() => {
                    if (!faqItem.classList.contains('active')) {
                        answer.style.display = 'none';
                    }
                }, 300);
            }
        }
    }
}

// Add missing filterByCategory function
function filterByCategory(category) {
    // Map category to the correct HTML file
    const categoryMap = {
        'gift': 'gifts.html',
        'wedding': 'aris.html',
        'bride': 'arosa.html',
        'summer': 'summer.html',
        'winter': 'winter.html',
        'women': 'women.html',
        'women-luxury': 'women.html',
        'men': 'mens.html',
        'men-luxury': 'mens.html',
        'occasions': 'monaspa.html'
    };
    
    const targetPage = categoryMap[category];
    if (targetPage) {
        window.location.href = targetPage;
    } else {
        // Default to home page if category not found
        window.location.href = 'index.html';
    }
}

function resetFilters() {
    AppState.currentFilter = 'all';
    AppState.searchTerm = '';
    AppState.currentSort = 'newest';
    
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = '';
    
    const sortSelect = document.getElementById('sort-select');
    if (sortSelect) sortSelect.value = 'newest';
    
    const filterButtons = document.querySelectorAll('.filter-btn');
}

// Register functions in window scope
window.showCartModal = showCartModal;
window.showWishlistModal = showWishlistModal;
window.filterByCategory = filterByCategory;

function closeModal(modalId) {
    UIService.closeModal(modalId);
}

/* ========== 17. معالجة الأخطاء العامة ========== */
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    if (!AppState.isLoading) {
        UIService.showToast('حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.', 'error');
    }
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    if (!AppState.isLoading) {
        UIService.showToast('حدث خطأ في الاتصال. يرجى التحقق من اتصالك بالإنترنت.', 'error');
    }
});

/* ========== 18. تحسينات الأداء ========== */
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then(
            (registration) => {
                console.log('✅ Service Worker registered:', registration.scope);
            },
            (err) => {
                console.log('❌ Service Worker registration failed:', err);
            }
        );
    });
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && AuthService.isAuthenticated()) {
        AuthService.loadUserFromStorage();
        UIService.updateAuthUI();
    }
});

/* ========== 19. دعم اللمس للأجهزة المحمولة ========== */
let touchStartX = 0;
let touchEndX = 0;

document.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
}, false);

document.addEventListener('touchend', (e) => {
    touchEndX = e.changedTouches[0].screenX;
    handleSwipe();
}, false);

function handleSwipe() {
    const swipeThreshold = 50;
    const diff = touchStartX - touchEndX;
    
    if (Math.abs(diff) > swipeThreshold) {
        if (diff > 0) {
            console.log('Swiped left');
        } else {
            console.log('Swiped right');
        }
    }
}

/* ========== 20. تتبع التحليلات (اختياري) ========== */
function trackEvent(category, action, label = null) {
    if (typeof gtag !== 'undefined') {
        gtag('event', action, {
            event_category: category,
            event_label: label
        });
    }
    console.log('Event tracked:', { category, action, label });
}

function trackPageView(pageName) {
    if (typeof gtag !== 'undefined') {
        gtag('config', 'GA_MEASUREMENT_ID', {
            page_path: pageName
        });
    }
    console.log('Page view tracked:', pageName);
}

/* ========== 21. دوال مساعدة إضافية ========== */
function formatPrice(price) {
    return new Intl.NumberFormat('ar-EG', {
        style: 'currency',
        currency: 'EGP',
        minimumFractionDigits: 0
    }).format(price);
}

function formatDate(date) {
    return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    }).format(new Date(date));
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function validatePhone(phone) {
    const re = /^01[0-9]{9}$/;
    return re.test(phone);
}

function copyToClipboard(text) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
            UIService.showToast('تم النسخ بنجاح', 'success');
        }).catch(() => {
            UIService.showToast('فشل النسخ', 'error');
        });
    } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            UIService.showToast('تم النسخ بنجاح', 'success');
        } catch (err) {
            UIService.showToast('فشل النسخ', 'error');
        }
        document.body.removeChild(textarea);
    }
}

/* ========== 22. دعم الوضع الليلي (اختياري) ========== */
function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('dark-mode', isDark);
    UIService.showToast(isDark ? 'تم تفعيل الوضع الليلي' : 'تم تعطيل الوضع الليلي', 'info');
}

function loadDarkModePreference() {
    const isDark = localStorage.getItem('dark-mode') === 'true';
    if (isDark) {
        document.body.classList.add('dark-mode');
    }
}

loadDarkModePreference();

/* ========== 23. إضافة CSS للقائمة المنسدلة ========== */
function injectAccountDropdownStyles() {
    const styleId = 'account-dropdown-styles';
    
    // تحقق من عدم وجود الأنماط بالفعل
    if (document.getElementById(styleId)) return;
    
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
        /* Animations */
        @keyframes fadeIn {
            from {
                opacity: 0;
            }
            to {
                opacity: 1;
            }
        }

        @keyframes slideInDown {
            from {
                transform: translateY(-20px);
                opacity: 0;
            }
            to {
                transform: translateY(0);
                opacity: 1;
            }
        }

        @keyframes slideInRight {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }

        @keyframes slideOutRight {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(100%);
                opacity: 0;
            }
        }

        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        /* User Account Dropdown */
        .user-account-dropdown {
            position: relative;
            display: inline-block;
        }

        .account-button {
            display: flex !important;
            align-items: center;
            gap: 8px;
            padding: 10px 16px;
            background: transparent;
            border: none;
            cursor: pointer;
            font-size: 15px;
            font-weight: 500;
            color: #333;
            transition: all 0.3s ease;
        }

        .account-button:hover {
            color: #c9a96e;
            transform: translateY(-1px);
        }

        .account-button .dropdown-icon {
            font-size: 12px;
            transition: transform 0.3s ease;
            margin-right: 4px;
        }

        .account-button.active .dropdown-icon {
            transform: rotate(180deg);
        }

        /* Dropdown Menu */
        .account-dropdown-menu {
            position: absolute;
            top: calc(100% + 10px);
            left: 0;
            min-width: 280px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
            z-index: 9999 !important;
            overflow: hidden;
            display: none;
            animation: slideInDown 0.3s ease-out;
        }

        .account-dropdown-menu.active {
            display: block !important;
        }

        /* Dropdown Header */
        .dropdown-header {
            padding: 20px;
            background: linear-gradient(135deg, #c9a96e 0%, #b08d57 100%);
            color: white;
            display: flex;
            align-items: center;
            gap: 12px;
        }

        .dropdown-header i {
            font-size: 40px;
        }

        .dropdown-header h4 {
            font-size: 16px;
            font-weight: 600;
            margin-bottom: 4px;
        }

        .dropdown-header p {
            font-size: 13px;
            opacity: 0.9;
        }

        .user-avatar {
            width: 50px;
            height: 50px;
            background: rgba(255, 255, 255, 0.2);
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
        }

        /* Dropdown Actions */
        .dropdown-actions {
            padding: 20px;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }

        .dropdown-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 12px 20px;
            border-radius: 8px;
            text-decoration: none;
            font-weight: 500;
            font-size: 14px;
            transition: all 0.3s ease;
        }

        .dropdown-btn.primary {
            background: #c9a96e;
            color: white;
        }

        .dropdown-btn.primary:hover {
            background: #b08d57;
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(201, 169, 110, 0.3);
        }

        .dropdown-btn.secondary {
            background: #f8f9fa;
            color: #333;
            border: 2px solid #e9ecef;
        }

        .dropdown-btn.secondary:hover {
            background: white;
            border-color: #c9a96e;
            color: #c9a96e;
        }

        /* Dropdown Items */
        .dropdown-item {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 12px 20px;
            color: #333;
            text-decoration: none;
            font-size: 14px;
            transition: all 0.3s ease;
            cursor: pointer;
        }

        .dropdown-item:hover {
            background: #f8f9fa;
            color: #c9a96e;
            transform: translateX(5px);
        }

        .dropdown-item i {
            font-size: 16px;
            width: 20px;
            text-align: center;
        }

        .dropdown-item.logout {
            color: #dc3545;
        }

        .dropdown-item.logout:hover {
            background: #fff5f5;
            color: #dc3545;
        }

        .dropdown-divider {
            height: 1px;
            background: #e9ecef;
            margin: 8px 0;
        }

        /* Guest Menu */
        .guest-menu {
            display: block;
        }

        .logged-in-menu {
            display: none;
        }

        /* Modal Animations */
        .modal {
            background: rgba(0, 0, 0, 0.5);
            backdrop-filter: blur(4px);
        }

        .modal-dialog {
            transform-origin: top center;
        }

        .modal-close {
            transition: all 0.3s ease;
        }

        .modal-close:hover {
            transform: rotate(90deg) scale(1.1);
        }

        /* Responsive */
        @media (max-width: 768px) {
            .account-dropdown-menu {
                left: auto;
                right: 0;
                min-width: 260px;
            }
        }
    `;
    
    document.head.appendChild(style);
    console.log('✅ Account dropdown styles injected');
}

/* ========== 24. تحديث setupAccountDropdown ========== */
async function requestNotificationPermission() {
    if ('Notification' in window) {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
            UIService.showToast('تم تفعيل الإشعارات', 'success');
        }
    }
}

function showBrowserNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, {
            body,
            icon: '/assets/images/logo.png',
            badge: '/assets/images/logo.png'
        });
    }
}

/* ========== 24. مشاركة المنتجات (اختياري) ========== */
async function shareProduct(productId) {
    const product = ProductService.findById(productId);
    if (!product) return;

    const shareData = {
        title: product.name,
        text: `اكتشف ${product.name} على متجر otrujjah`,
        url: `${window.location.origin}/product.html?id=${productId}`
    };

    try {
        if (navigator.share) {
            await navigator.share(shareData);
            UIService.showToast('تم المشاركة بنجاح', 'success');
        } else {
            copyToClipboard(shareData.url);
        }
    } catch (err) {
        console.error('Share failed:', err);
    }
}

console.log('🎉 OTRUJJAH STORE V5.0 - Ready and Enhanced!');

/* ========== تسجيل الدوال في window scope ========== */
window.showProfileModal = showProfileModal;
window.showOrdersModal = showOrdersModal;
window.loadUserOrders = loadUserOrders;
window.showPoliciesModal = showPoliciesModal;
window.showPrivacyModal = showPrivacyModal;

/* ========== تحميل بيانات الملف الشخصي والطلبات في الصفحة الرئيسية ========== */
function loadProfileSection() {
    const profileSection = document.getElementById('profile-section');
    if (!profileSection) return; // ليست صفحة index.html
    
    const user = AppState.currentUser;
    
    if (!user) {
        AuthService.loadUserFromStorage();
        if (!AppState.currentUser) return;
    }
    
    const userData = AppState.currentUser;
    console.log('👤 Loading profile section:', userData);
    
    // عرض القسم
    profileSection.style.display = 'block';
    
    // تحديث البيانات
    const usernameEl = document.getElementById('profile-username');
    const emailEl = document.getElementById('profile-email');
    const idEl = document.getElementById('profile-id');
    const phoneEl = document.getElementById('profile-phone');
    const phoneItem = document.getElementById('profile-phone-item');
    
    if (usernameEl) usernameEl.textContent = userData.username || 'غير محدد';
    if (emailEl) emailEl.textContent = userData.email || 'غير محدد';
    if (idEl) idEl.textContent = userData.id || 'غير محدد';
    
    // عرض الهاتف إذا كان موجود
    if (userData.phone && phoneEl && phoneItem) {
        phoneEl.textContent = userData.phone;
        phoneItem.style.display = 'block';
    }
}

async function loadOrdersSection() {
    const ordersSection = document.getElementById('orders-section');
    if (!ordersSection) return; // ليست صفحة index.html
    
    const ordersContainer = document.getElementById('orders-container');
    if (!ordersContainer) return;
    
    if (!AppState.currentUser || !AppState.currentUser.id) {
        console.warn('⚠️ No user ID found for orders');
        return;
    }
    
    // عرض القسم
    ordersSection.style.display = 'block';
    
    try {
        console.log('📦 Loading orders section for user:', AppState.currentUser.id);
        const result = await ApiService.get(`/orders/user/${AppState.currentUser.id}`);
        
        if (result.success && result.data && result.data.length > 0) {
            console.log('✅ Found', result.data.length, 'orders for section');
            
            const statusMap = {
                'pending': 'قيد الانتظار',
                'confirmed': 'مؤكد',
                'shipped': 'تم الشحن',
                'delivered': 'تم التوصيل',
                'cancelled': 'ملغي'
            };
            
            const statusColorMap = {
                'pending': '#ffc107',
                'confirmed': '#17a2b8',
                'shipped': '#007bff',
                'delivered': '#28a745',
                'cancelled': '#dc3545'
            };
            
            ordersContainer.innerHTML = result.data.map(order => {
                let products = [];
                try {
                    products = typeof order.products === 'string' ? JSON.parse(order.products) : order.products;
                } catch (e) {
                    products = [];
                }
                
                const productsText = products.length > 0 ? products.map(p => p.name || 'منتج').join('، ') : 'لا توجد منتجات';
                const status = order.status || 'pending';
                const statusText = statusMap[status] || 'قيد المعالجة';
                const statusColor = statusColorMap[status] || '#ffc107';
                
                return `
                    <div class="order-card" style="border: 1px solid #ddd; border-radius: 10px; padding: 20px; margin-bottom: 20px; background: white; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                        <div class="order-header" style="display: flex; justify-content: space-between; margin-bottom: 15px; align-items: center; flex-wrap: wrap;">
                            <h3 style="margin: 0; color: var(--primary-orange); font-size: 1.2rem;">
                                <i class="fas fa-receipt"></i> طلب #${order.id}
                            </h3>
                            <span class="order-status" style="padding: 8px 16px; border-radius: 20px; font-size: 0.9rem; font-weight: bold; background: ${statusColor}; color: #fff;">
                                ${statusText}
                            </span>
                        </div>
                        <div class="order-details" style="color: #666; font-size: 0.95rem;">
                            <p style="margin: 10px 0;"><i class="fas fa-calendar" style="width: 25px; color: var(--primary-orange);"></i> <strong>التاريخ:</strong> ${new Date(order.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                            <p style="margin: 10px 0;"><i class="fas fa-money-bill-wave" style="width: 25px; color: var(--primary-orange);"></i> <strong>الإجمالي:</strong> ${order.total_amount} ج.م</p>
                            <p style="margin: 10px 0;"><i class="fas fa-shopping-bag" style="width: 25px; color: var(--primary-orange);"></i> <strong>المنتجات:</strong> ${productsText}</p>
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            console.log('⚠️ No orders found for section');
            ordersContainer.innerHTML = `
                <div class="empty-orders" style="text-align: center; padding: 60px; background: white; border-radius: 10px;">
                    <i class="fas fa-box-open fa-4x" style="color: #ccc; margin-bottom: 20px;"></i>
                    <h3 style="color: #666; margin: 15px 0;">لا توجد طلبات بعد</h3>
                    <p style="color: #999; margin-bottom: 20px;">ابدأ التسوق الآن واطلب عطرك المفضل!</p>
                    <a href="#products" class="btn-primary" style="display: inline-block; padding: 12px 30px; background: var(--primary-orange); color: white; text-decoration: none; border-radius: 5px;">
                        <i class="fas fa-shopping-cart"></i> تصفح المنتجات
                    </a>
                </div>
            `;
        }
    } catch (error) {
        console.error('❌ Error loading orders section:', error);
        ordersContainer.innerHTML = `
            <div class="error-orders" style="text-align: center; padding: 60px; background: #fff3f3; border-radius: 10px;">
                <i class="fas fa-exclamation-circle fa-4x" style="color: #dc3545; margin-bottom: 20px;"></i>
                <p style="color: #666;">حدث خطأ أثناء تحميل الطلبات</p>
                <button onclick="loadOrdersSection()" class="btn-primary" style="margin-top: 15px; padding: 10px 25px; background: var(--primary-orange); color: white; border: none; border-radius: 5px; cursor: pointer;">
                    <i class="fas fa-redo"></i> إعادة المحاولة
                </button>
            </div>
        `;
    }
}

// تحميل تلقائي عند تحميل الصفحة الرئيسية
window.addEventListener('load', function() {
    setTimeout(function() {
        if (typeof AuthService !== 'undefined' && AuthService.isAuthenticated()) {
            loadProfileSection();
            loadOrdersSection();
        }
    }, 500);
});

// تسجيل الدوال في window scope
window.loadProfileSection = loadProfileSection;
window.loadOrdersSection = loadOrdersSection;

/* ========== 25. تهيئة التطبيق ========== */
// App is already initialized in section 15
