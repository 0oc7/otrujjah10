// ========================================
// OTRUJJAH ADMIN PANEL - Professional JavaScript V1.1 (Backend Connected)
// ========================================

/* ========== 1. إعدادات النظام ========== */
const ADMIN_CONFIG = {
    // Auto-detect API URL based on environment
    API_URL: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:3000/api'
        : '/api', // Use relative path for production (Vercel)
    UPLOAD_URL: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:3000/api/upload'
        : '/api/upload', // Use relative path for production (Vercel)
    MAX_IMAGE_SIZE: 5 * 1024 * 1024, // 5MB
    ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'],
    ITEMS_PER_PAGE: 10,
    SESSION_KEY: 'otrujjah_admin_session', // لتخزين بيانات الأدمن الأساسية
    TOKEN_KEY: 'otrujjah_admin_token' // لتخزين توكن المصادقة
};

/* ========== 2. حالة التطبيق ========== */
const AdminState = {
    products: [],
    orders: [],
    customers: [], // سيحتوي على UserDto (فقط العملاء)
    stats: {},
    currentPage: 1,
    totalPages: 1,
    selectedProducts: [],
    filters: {
        search: '',
        category: '', // فلتر النوع للمنتجات
        status: ''   // فلتر الحالة للطلبات
    },
    currentAdmin: null, // سيحتوي على { username, email, role }
    isLoggedIn: false
};

/* ========== 3. تهيئة التطبيق ========== */
document.addEventListener('DOMContentLoaded', () => {
    initializeAdmin();
});

async function initializeAdmin() {
    console.log('🚀 Initializing Admin Panel (Backend Connected)...');

    const path = window.location.pathname;

    // التحقق من تسجيل الدخول (ما عدا صفحة تسجيل الدخول)
    if (!path.includes('login.html')) {
        if (!checkAdminAuth()) { // تم تبسيط checkAdminAuth
            return; // سيتم إعادة التوجيه بواسطة checkAdminAuth
        }
    }

    // تهيئة الصفحة الحالية
    if (path.includes('index.html')) {
        await initDashboard();
    } else if (path.includes('products.html')) {
        await initProducts();
    } else if (path.includes('categories.html')) {
        await initCategories(); // ستحتاج لإضافة API للفئات إذا أردت إدارتها
    } else if (path.includes('orders.html')) {
        await initOrders();
    } else if (path.includes('customers.html')) {
        await initCustomers();
    } else if (path.includes('login.html')) {
        initLogin();
    }

    // إعداد العناصر المشتركة (إذا لم يكن في صفحة تسجيل الدخول)
    if (!path.includes('login.html')) {
        setupSidebar();
        updateAdminProfile(); // تحديث اسم الأدمن في الهيدر
    }
    setupEventListeners(); // عامة مثل إغلاق المودال

    console.log('✅ Admin Panel Initialized.');
}

/* ========== 4. إدارة المصادقة ========== */
function initLogin() {
    const form = document.getElementById('admin-login-form');
    if (!form) return;

    form.addEventListener('submit', handleAdminLogin);

    // إعادة توجيه إذا كان مسجل دخول بالفعل
    if (checkAdminAuth(false)) { // لا تقم بإعادة التوجيه إذا كان بالفعل في صفحة الدخول
        window.location.href = 'index.html';
    }
}

async function handleAdminLogin(e) {
    e.preventDefault();

    const email = document.getElementById('admin-email')?.value;
    const password = document.getElementById('admin-password')?.value;
    const remember = document.getElementById('remember-me')?.checked;
    const errorMsg = document.getElementById('login-error');

    if (errorMsg) errorMsg.style.display = 'none';

    if (!email || !password) {
        showError(errorMsg, 'يرجى إدخال البريد الإلكتروني وكلمة المرور.');
        return;
    }

    try {
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/auth/admin/login`, { // <--- Endpoint الصحيح للإدارة
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const responseBodyText = await response.text(); // قراءة الرد كنص

        if (!response.ok) {
            let errorMessage = 'بيانات الدخول غير صحيحة أو ليس لديك صلاحيات الإدارة.';
            try {
                const errorData = JSON.parse(responseBodyText);
                errorMessage = errorData.message || responseBodyText || errorMessage;
            } catch (e) { errorMessage = responseBodyText || errorMessage;}
            throw new Error(errorMessage);
        }

        const data = JSON.parse(responseBodyText); // data هي JwtResponse

        // !!! التحقق من دور الأدمن !!!
        if (!data.token || !data.roles || !data.roles.includes('ROLE_ADMIN')) {
             throw new Error('ليس لديك صلاحيات الوصول للوحة التحكم.');
        }

        // حفظ الجلسة
        const storage = remember ? localStorage : sessionStorage;
        storage.setItem(ADMIN_CONFIG.TOKEN_KEY, data.token);
        // تخزين بيانات المستخدم الأساسية فقط
        storage.setItem(ADMIN_CONFIG.SESSION_KEY, JSON.stringify({
            username: data.username,
            email: data.email,
            role: data.roles.includes('ROLE_ADMIN') ? 'admin' : 'user' // استخدام role بسيط للتخزين
        }));

        AdminState.isLoggedIn = true;
        AdminState.currentAdmin = JSON.parse(storage.getItem(ADMIN_CONFIG.SESSION_KEY)); // تحميل البيانات المخزنة

        showToast('تم تسجيل الدخول بنجاح', 'success');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);

    } catch (error) {
        console.error('Login error:', error);
        showError(errorMsg, error.message);
    }
}

// تبسيط checkAdminAuth للاكتفاء بوجود التوكن والبيانات المخزنة
function checkAdminAuth(redirect = true) {
    const token = getAuthToken();
    const sessionData = localStorage.getItem(ADMIN_CONFIG.SESSION_KEY) || sessionStorage.getItem(ADMIN_CONFIG.SESSION_KEY);

    if (token && sessionData) {
        try {
            AdminState.currentAdmin = JSON.parse(sessionData);
            // تحقق بسيط من الدور المخزن
            if (AdminState.currentAdmin && AdminState.currentAdmin.role === 'admin') {
                AdminState.isLoggedIn = true;
                return true;
            }
        } catch(e) {
             console.error("Error parsing stored admin data", e);
             // مسح البيانات غير الصالحة
             clearAdminSession();
        }
    }

    // إذا لم يكن هناك توكن أو بيانات أو الدور غير صحيح
    AdminState.isLoggedIn = false;
    AdminState.currentAdmin = null;
    clearAdminSession(); // مسح أي بقايا
    if (redirect) {
        window.location.href = 'login.html';
    }
    return false;
}

function clearAdminSession() {
    localStorage.removeItem(ADMIN_CONFIG.TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_CONFIG.TOKEN_KEY);
    localStorage.removeItem(ADMIN_CONFIG.SESSION_KEY);
    sessionStorage.removeItem(ADMIN_CONFIG.SESSION_KEY);
}

function adminLogout() {
    if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
        clearAdminSession();
        AdminState.isLoggedIn = false;
        AdminState.currentAdmin = null;
        window.location.href = 'login.html';
    }
}

/* ========== 5. لوحة التحكم الرئيسية ========== */
async function initDashboard() {
    console.log('📊 Loading Dashboard...');
    try {
        await Promise.all([
            loadDashboardStats(),
            loadRecentOrders(true), // جلب أول 5 فقط
            loadTopProducts(true) // جلب أفضل 5 فقط
        ]);
    } catch (error) {
        console.error('Dashboard init error:', error);
        showToast('حدث خطأ أثناء تحميل لوحة التحكم', 'error');
    }
}

async function loadDashboardStats() {
    try {
        const token = getAuthToken();
        if (!token) throw new Error("No auth token found");

        // استخدام الـ Endpoints الصحيحة للـ API
        const ordersResponse = await fetch(`${ADMIN_CONFIG.API_URL}/orders/admin/all`, { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        const productsResponse = await fetch(`${ADMIN_CONFIG.API_URL}/products`, { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        const customersResponse = await fetch(`${ADMIN_CONFIG.API_URL}/users`, { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });

        if (!ordersResponse.ok || !productsResponse.ok || !customersResponse.ok) {
            throw new Error("Failed to fetch dashboard stats");
        }

        const orders = await ordersResponse.json(); // OrderResponseDto[]
        const products = await productsResponse.json(); // ProductDto[]
        const users = await customersResponse.json(); // UserDto[]

        const totalOrders = orders.length;
        // تعديل اسم الحقل لـ totalPrice
        const totalRevenue = orders.reduce((sum, order) => sum + (parseFloat(order.total_amount) || 0), 0);
        const totalProducts = products.length;
        // تعديل اسم الحقل لـ roles
        const totalCustomers = users.filter(u => u.role === 'client').length;

        updateElement('total-orders', totalOrders);
        updateElement('total-revenue', `${totalRevenue.toFixed(2)} ج.م`);
        updateElement('total-products', totalProducts);
        updateElement('total-customers', totalCustomers);

        AdminState.stats = { totalOrders, totalRevenue, totalProducts, totalCustomers };

    } catch (error) {
        console.error('Stats loading error:', error);
        showToast('فشل تحميل الإحصائيات', 'error');
        // عرض قيم افتراضية
        updateElement('total-orders', '0'); 
        updateElement('total-revenue', '0.00 ج.م'); 
        updateElement('total-products', '0'); 
        updateElement('total-customers', '0');
    }
}

async function loadRecentOrders(limit = false) {
    const tbody = document.getElementById('recent-orders-table'); // تأكد من وجود ID في index.html
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" class="text-center">جاري تحميل الطلبات...</td></tr>`; // تعديل colspan

    try {
        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/orders/admin/all`, { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        if (!response.ok) throw new Error("Failed to load orders");

        let orders = await response.json(); // OrderResponseDto[]

        // ترتيب حسب التاريخ (استخدم createdAt) وأخذ الأحدث
        orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

        if (limit) {
            orders = orders.slice(0, 5);
        }

        if (orders.length > 0) {
            tbody.innerHTML = orders.map(order => `
                <tr>
                    <td><strong>#${order.id}</strong></td>
                    <td>${order.username || 'عميل'}</td> {/* استخدام username من DTO */}
                    <td><strong>${(parseFloat(order.total_amount) || 0).toFixed(2)} ج.م</strong></td> {/* استخدام total_amount */}
                    <td><span class="status-badge status-${order.status}">${getStatusText(order.status)}</span></td> {/* استخدام status */}
                    <td>${formatDate(order.created_at)}</td> {/* استخدام created_at */}
                     {/* إضافة زر العرض لـ Dashboard أيضاً */}
                     <td>
                        <button class="action-btn" onclick="viewOrderDetails(${order.id})" title="عرض">
                            <i class="fas fa-eye"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        } else {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center">لا توجد طلبات حديثة.</td></tr>`; // تعديل colspan
        }

        // تخزين جميع الطلبات في الحالة إذا لم يكن محدوداً (مثلاً في صفحة الطلبات)
        if (!limit) {
            AdminState.orders = orders;
        }

    } catch (error) {
        console.error('Recent orders loading error:', error);
        tbody.innerHTML = `<tr><td colspan="6" class="text-center">حدث خطأ أثناء تحميل الطلبات.</td></tr>`; // تعديل colspan
    }
}

async function loadTopProducts(limit = false) {
    const container = document.getElementById('top-products-list');
    if (!container) return;
    container.innerHTML = `<p class="text-center">جاري تحميل المنتجات...</p>`;

    try {
        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/products`, { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        if (!response.ok) throw new Error("Failed to load products");

        let products = await response.json(); // ProductDto[]

        // الترتيب بناءً على بيانات وهمية أو ID مؤقتاً (لأن DTO لا يحتوي تقييمات)
        products.sort((a, b) => b.id - a.id); // افتراض أن الأحدث هو الأكثر مبيعاً مؤقتاً

        if (limit) {
            products = products.slice(0, 5);
        }

        if (products.length > 0) {
            container.innerHTML = products.map(product => `
                <div class="product-item">
                     {/* استخدام image */}
                    <img src="${product.image || '../client/assets/images/placeholder.png'}"
                         alt="${product.name}"
                         onerror="this.src='../client/assets/images/placeholder.png'">
                    <div class="product-item-info">
                        <h5>${product.name}</h5>
                         {/* إزالة التقييم مؤقتاً */}
                        {/* <p>التقييم: ${parseFloat(product.rating || 0).toFixed(1)}/5</p> */}
                    </div>
                     {/* إزالة عدد التقييمات مؤقتاً */}
                    {/* <div class="product-item-sales">${product.reviews || 0} تقييم</div> */}
                </div>
            `).join('');
        } else {
            container.innerHTML = '<p class="text-center">لا توجد منتجات.</p>';
        }

         // تخزين جميع المنتجات في الحالة إذا لم يكن محدوداً
        if (!limit) {
            AdminState.products = products;
        }

    } catch (error) {
        console.error('Top products loading error:', error);
        container.innerHTML = '<p class="text-center">حدث خطأ أثناء تحميل المنتجات.</p>';
    }
}


/* ========== 6. إدارة المنتجات ========== */
async function initProducts() {
    console.log('📦 Loading Products...');
    await loadTopProducts(false); // تحميل جميع المنتجات باستخدام الدالة المعدلة
    setupProductFilters();
    setupProductEventListeners();
    renderProductsTable(); // عرض الجدول بعد التحميل
    updateProductsCount();
}

// loadProducts الآن يعتمد على loadTopProducts(false)

function renderProductsTable() {
    const tbody = document.getElementById('products-table-body');
    if (!tbody) return;

    let filteredProducts = [...AdminState.products]; // استخدام المنتجات المحملة

    if (AdminState.filters.search) {
        const search = AdminState.filters.search.toLowerCase();
        filteredProducts = filteredProducts.filter(p =>
            p.name.toLowerCase().includes(search) ||
            (p.description && p.description.toLowerCase().includes(search))
        );
    }

    if (AdminState.filters.category) { // فلتر النوع (رجالي/نسائي..)
        filteredProducts = filteredProducts.filter(p => p.type === AdminState.filters.category);
    }

    // --- منطق التصفح (Pagination) إذا لزم الأمر ---
    // AdminState.totalPages = Math.ceil(filteredProducts.length / ADMIN_CONFIG.ITEMS_PER_PAGE);
    // const startIndex = (AdminState.currentPage - 1) * ADMIN_CONFIG.ITEMS_PER_PAGE;
    // const endIndex = startIndex + ADMIN_CONFIG.ITEMS_PER_PAGE;
    // const pageProducts = filteredProducts.slice(startIndex, endIndex);
    const pageProducts = filteredProducts; // عرض الكل حالياً

    if (pageProducts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center">لا توجد منتجات تطابق البحث.</td></tr>';
        return;
    }

    tbody.innerHTML = pageProducts.map(product => `
        <tr>
            <td>
                <img src="${product.image || '../client/assets/images/placeholder.png'}" {/* image */}
                     alt="${product.name}"
                     class="product-img-small"
                     onerror="this.src='../client/assets/images/placeholder.png'">
            </td>
            <td><strong>${product.name}</strong></td>
            <td>${product.type || 'غير محدد'}</td>
            <td>${(parseFloat(product.price) || 0).toFixed(2)} ج.م</td>
             {/* إزالة التقييم */}
            <td>-</td>
            <td>
                <button class="action-btn" onclick="editProduct(${product.id})" title="تعديل">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn delete" onclick="deleteProduct(${product.id})" title="حذف">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

function setupProductFilters() {
    const searchInput = document.getElementById('product-search');
    // لا يوجد فلتر category في HTML الحالي, يمكن إضافته إذا لزم الأمر
    // const categoryFilter = document.getElementById('category-filter');

    if (searchInput) {
        searchInput.addEventListener('input', debounce(() => {
            AdminState.filters.search = searchInput.value;
            // AdminState.currentPage = 1; // إذا كان هناك تصفح
            renderProductsTable();
        }, 300));
    }
    // if (categoryFilter) { ... }
}

function setupProductEventListeners() {
    const addBtn = document.querySelector('.page-content .actions-left .btn-primary'); // تحديد أدق للزر
    if (addBtn) addBtn.onclick = openAddProductModal;

    const exportBtn = document.querySelector('.page-content .actions-right .btn-secondary'); // تحديد أدق للزر
    if (exportBtn) exportBtn.onclick = exportProducts;

    const productForm = document.getElementById('product-form');
    if (productForm) productForm.onsubmit = saveProduct; // استخدام onsubmit لمنع السلوك الافتراضي

    const imageUpload = document.getElementById('product-image-upload');
    if (imageUpload) imageUpload.onchange = handleImageUpload; // استخدام onchange
}

function openAddProductModal() {
    const modal = document.getElementById('product-modal');
    const title = document.getElementById('modal-title');
    const form = document.getElementById('product-form');
    if (!modal || !form || !title) return;

    title.textContent = 'إضافة منتج جديد';
    form.reset();
    document.getElementById('product-id').value = '';

    // مسح checkbox الفئات
    form.querySelectorAll('input[name="categories"]').forEach(cb => cb.checked = false);

    const preview = document.getElementById('image-preview');
    if (preview) { preview.innerHTML = ''; preview.style.display = 'none'; }

    modal.classList.add('active');
}

async function editProduct(productId) {
    console.log('Editing product:', productId);
    // جلب المنتج المحدد من الـ API للحصول على أحدث البيانات والتفاصيل كاملة
    try {
        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/admin/products/${productId}`, {
             headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!response.ok) throw new Error("Product not found");
        const product = await response.json(); // ProductDto

        const modal = document.getElementById('product-modal');
        const title = document.getElementById('modal-title');
        if (!modal || !title) return;

        title.textContent = `تعديل المنتج: ${product.name}`;

        document.getElementById('product-id').value = product.id;
        document.getElementById('product-name').value = product.name || '';
        document.getElementById('product-price').value = product.price || '';
        document.getElementById('product-type').value = product.type || 'رجالي';
        document.getElementById('product-description').value = product.description || '';
        // استخدام الأسماء الصحيحة
        document.getElementById('top-notes').value = product.topNotes || '';
        document.getElementById('middle-notes').value = product.middleNotes || '';
        document.getElementById('base-notes').value = product.baseNotes || '';
        document.getElementById('product-image').value = product.imageUrl || ''; // imageUrl

        // تحديد الفئات
        const checkboxes = document.querySelectorAll('input[name="categories"]');
        checkboxes.forEach(cb => cb.checked = false); // مسح الكل أولاً
        if (product.categoryKeys && Array.isArray(product.categoryKeys)) {
             product.categoryKeys.forEach(key => {
                 const checkbox = document.querySelector(`input[name="categories"][value="${key}"]`);
                 if (checkbox) checkbox.checked = true;
             });
        }


        const preview = document.getElementById('image-preview');
        if (preview && product.imageUrl) {
            preview.innerHTML = `<img src="${product.imageUrl}" alt="${product.name}" onerror="this.src='../client/assets/images/placeholder.png'">`;
            preview.style.display = 'block';
        } else if (preview) {
             preview.innerHTML = ''; preview.style.display = 'none';
        }

        modal.classList.add('active');

    } catch (error) {
        console.error('Edit product error:', error);
        showToast('حدث خطأ أثناء تحميل بيانات المنتج للتعديل', 'error');
    }
}

async function handleImageUpload(event) {
    const file = event.target.files[0];
    const preview = document.getElementById('image-preview');
    const imageInput = document.getElementById('product-image'); // حقل رابط الصورة
    if (!file || !preview || !imageInput) return;

    if (!ADMIN_CONFIG.ALLOWED_IMAGE_TYPES.includes(file.type)) { /* ... التحقق من النوع ... */ return; }
    if (file.size > ADMIN_CONFIG.MAX_IMAGE_SIZE) { /* ... التحقق من الحجم ... */ return; }

    // عرض معاينة محلية فوراً
    const reader = new FileReader();
    reader.onload = (e) => {
        preview.innerHTML = `<img src="${e.target.result}" alt="Preview">`;
        preview.style.display = 'block';
    };
    reader.readAsDataURL(file);

    // رفع الصورة إلى السيرفر
    try {
        showToast('جاري رفع الصورة...', 'info');
        const formData = new FormData();
        formData.append('image', file); // اسم الحقل يجب أن يطابق ما يتوقعه الـ Backend

        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.UPLOAD_URL}`, { // <-- تأكد من أن هذا الـ Endpoint موجود
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }, // لا تضع Content-Type هنا، المتصفح سيحدده
            body: formData
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Upload failed: ${errorText}`);
        }

        const data = await response.json(); // افترض أن الرد يحتوي على { imageUrl: '...' }

        if (data.imageUrl) {
            imageInput.value = data.imageUrl; // تحديث حقل رابط الصورة بالرابط المرجع
            showToast('تم رفع الصورة بنجاح', 'success');
        } else {
             throw new Error("Image URL not found in response");
        }

    } catch (error) {
        console.error('Image upload error:', error);
        showToast(`حدث خطأ أثناء رفع الصورة: ${error.message}`, 'error');
        // يمكن إزالة المعاينة أو عرض رسالة خطأ عندها
        preview.innerHTML = '<p style="color:red;">فشل الرفع</p>';
        imageInput.value = ''; // مسح الرابط إذا فشل الرفع
    }
}


async function saveProduct(e) {
    e.preventDefault(); // منع الإرسال الافتراضي للفورم

    const productId = document.getElementById('product-id').value;
    const isEdit = productId !== '';

    // جمع الفئات المحددة
    const selectedCategories = [];
    document.querySelectorAll('input[name="categories"]:checked').forEach(cb => {
        selectedCategories.push(cb.value); // يجب أن تكون value هي الـ categoryKey
    });

    const productData = { // بناء ProductDto
        name: document.getElementById('product-name').value.trim(),
        price: parseFloat(document.getElementById('product-price').value),
        type: document.getElementById('product-type').value,
        description: document.getElementById('product-description').value.trim(),
        // استخدام الأسماء الصحيحة
        topNotes: document.getElementById('top-notes').value.trim(),
        middleNotes: document.getElementById('middle-notes').value.trim(),
        baseNotes: document.getElementById('base-notes').value.trim(),
        imageUrl: document.getElementById('product-image').value || '../client/assets/images/placeholder.png', // imageUrl
        categoryKeys: selectedCategories // إرسال مصفوفة الـ keys
    };

    if (!productData.name || isNaN(productData.price) || productData.price < 0) {
        showToast('يرجى ملء اسم المنتج والسعر بشكل صحيح', 'error');
        return;
    }

    try {
        const token = getAuthToken();
        const url = isEdit
            ? `${ADMIN_CONFIG.API_URL}/admin/products/${productId}` // endpoint التعديل
            : `${ADMIN_CONFIG.API_URL}/admin/products`; // endpoint الإنشاء

        const response = await fetch(url, {
            method: isEdit ? 'PUT' : 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(productData)
        });

        if (!response.ok) {
             const errorText = await response.text();
             throw new Error(`Save failed: ${errorText}`);
        }

        const savedProductDto = await response.json(); // ProductDto المرجع

        // تحويل DTO إلى شكل يتوقعه UI إذا لزم الأمر
         const savedProduct = {...savedProductDto, image: savedProductDto.imageUrl};


        if (isEdit) {
            // تحديث المنتج في الحالة المحلية
            const index = AdminState.products.findIndex(p => p.id === parseInt(productId));
            if (index !== -1) AdminState.products[index] = savedProduct;
            showToast('تم تحديث المنتج بنجاح', 'success');
        } else {
            AdminState.products.unshift(savedProduct); // إضافة المنتج الجديد في البداية
            showToast('تم إضافة المنتج بنجاح', 'success');
        }

        closeProductModal();
        renderProductsTable(); // إعادة عرض الجدول
        updateProductsCount(); // تحديث العدد

    } catch (error) {
        console.error('Save product error:', error);
        showToast(`حدث خطأ أثناء حفظ المنتج: ${error.message}`, 'error');
    }
}


async function deleteProduct(productId) {
    const product = AdminState.products.find(p => p.id === productId);
    if (!product) return;
    if (!confirm(`هل أنت متأكد من حذف المنتج "${product.name}"؟`)) return;

    try {
        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/admin/products/${productId}`, { // Endpoint الصحيح
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) { // التحقق من نجاح الحذف (قد يرجع 204 No Content)
             if (response.status === 204) {
                 // نجاح
             } else {
                 const errorText = await response.text();
                 throw new Error(`Delete failed: ${errorText}`);
             }
        }

        // إزالة المنتج من الحالة المحلية
        AdminState.products = AdminState.products.filter(p => p.id !== productId);

        showToast('تم حذف المنتج بنجاح', 'success');
        renderProductsTable();
        updateProductsCount();

    } catch (error) {
        console.error('Delete product error:', error);
        showToast(`حدث خطأ أثناء حذف المنتج: ${error.message}`, 'error');
    }
}

// --- باقي الدوال (closeProductModal, updateProductsCount, exportProducts) كما ها ---


/* ========== 7. إدارة الطلبات ========== */
async function initOrders() {
    console.log('📋 Loading Orders...');
    await loadOrders();
    setupOrderFilters();
    renderOrdersTable(); // عرض الجدول
}

async function loadOrders() {
    const tbody = document.getElementById('orders-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="7" class="text-center">جاري تحميل الطلبات...</td></tr>`;

    try {
        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/orders/admin/all`, { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        if (!response.ok) throw new Error("Failed to load orders");

        const orders = await response.json();

        if (orders.length > 0) {
            tbody.innerHTML = orders.map(order => `
                <tr>
                    <td><strong>#${order.id}</strong></td>
                    <td>${order.username || 'عميل'}</td>
                    <td>${(parseFloat(order.total_amount) || 0).toFixed(2)} ج.م</td>
                    <td><span class="status-badge status-${order.status}">${getStatusText(order.status)}</span></td>
                    <td>${formatDate(order.created_at)}</td>
                    <td>${order.payment_method || 'غير محدد'}</td>
                    <td>
                        <button class="action-btn" onclick="viewOrderDetails(${order.id})" title="عرض">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="action-btn" onclick="editOrder(${order.id})" title="تعديل">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="action-btn delete" onclick="deleteOrder(${order.id})" title="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        } else {
            tbody.innerHTML = `<tr><td colspan="7" class="text-center">لا توجد طلبات.</td></tr>`;
        }

        AdminState.orders = orders;

    } catch (error) {
        console.error('Orders loading error:', error);
        tbody.innerHTML = `<tr><td colspan="7" class="text-center">حدث خطأ أثناء تحميل الطلبات.</td></tr>`;
    }
}

function renderOrdersTable() {
    const tbody = document.getElementById('orders-table-body');
    if (!tbody) return;

    let filteredOrders = [...AdminState.orders]; // استخدام الطلبات المحملة

    if (AdminState.filters.search) {
        const search = AdminState.filters.search.toLowerCase();
        filteredOrders = filteredOrders.filter(o =>
            o.id.toString().includes(search) ||
            (o.username && o.username.toLowerCase().includes(search)) // username from DTO
        );
    }

    if (AdminState.filters.status) {
        filteredOrders = filteredOrders.filter(o => o.orderStatus === AdminState.filters.status); // orderStatus from DTO
    }

     // ترتيب حسب التاريخ الأحدث
    filteredOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); // createdAt from DTO

    if (filteredOrders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">لا توجد طلبات تطابق البحث.</td></tr>'; // زيادة colspan
        return;
    }

    tbody.innerHTML = filteredOrders.map(order => `
        <tr>
            <td><strong>#${order.id}</strong></td>
            <td>${order.username || 'عميل'}</td> {/* username */}
            <td>${order.items ? order.items.length : 0} منتجات</td> {/* items from DTO */}
            <td><strong>${(parseFloat(order.totalPrice) || 0).toFixed(2)} ج.م</strong></td> {/* totalPrice */}
            <td><span class="status-badge status-${order.orderStatus}">${getStatusText(order.orderStatus)}</span> {/* orderStatus */}
            <td>${formatDate(order.createdAt)}</td> {/* createdAt */}
            <td>
                <button class="action-btn" onclick="viewOrderDetails(${order.id})" title="عرض">
                    <i class="fas fa-eye"></i>
                </button>
                 {/* يمكن إضافة أزرار أخرى مثل طباعة الفاتورة */}
            </td>
        </tr>
    `).join('');
}


function setupOrderFilters() {
    const searchInput = document.getElementById('order-search');
    const statusFilter = document.getElementById('status-filter');
    const exportBtn = document.querySelector('.page-content .actions-right .btn-secondary'); // زر التصدير في صفحة الطلبات

    if (searchInput) {
        searchInput.oninput = debounce(() => { // استخدام oninput
            AdminState.filters.search = searchInput.value;
            renderOrdersTable();
        }, 300);
    }

    if (statusFilter) {
        statusFilter.onchange = () => { // استخدام onchange
            AdminState.filters.status = statusFilter.value;
            renderOrdersTable();
        };
    }
     if (exportBtn) exportBtn.onclick = exportOrders; // ربط زر التصدير
}


async function viewOrderDetails(orderId) {
    try {
        const token = getAuthToken();
        // جلب تفاصيل الطلب المحددة من الـ API
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/admin/orders/${orderId}`, { // Endpoint الصحيح
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Failed to load order details');

        const order = await response.json(); // OrderResponseDto

        const modal = document.getElementById('order-details-modal');
        if (!modal) return;

        document.getElementById('modal-order-id').textContent = order.id;
        document.getElementById('order-status').value = order.orderStatus; // orderStatus
        document.getElementById('order-date').value = formatDate(order.createdAt); // createdAt

        const customerInfo = document.getElementById('customer-info');
        if (customerInfo) {
            customerInfo.innerHTML = `
                <div class="form-row">
                    <div class="form-group"> <label>اسم العميل</label> <input type="text" value="${order.username || 'عميل'}" readonly class="form-control"> </div>
                    <div class="form-group"> <label>الهاتف</label> <input type="text" value="${order.customerPhone || ''}" readonly class="form-control"> </div>
                </div>`;
        }

        const orderItems = document.getElementById('order-items');
        if (orderItems && order.items) { // items from DTO
            orderItems.innerHTML = `
                <div class="order-items-list">
                    ${order.items.map(item => `
                        <div class="order-item">
                            <div class="order-item-info">
                                <h5>${item.productName}</h5> {/* productName */}
                                <p>الكمية: ${item.quantity} × ${(parseFloat(item.priceAtPurchase) || 0).toFixed(2)} ج.م</p> {/* priceAtPurchase */}
                            </div>
                            <div class="order-item-total">
                                ${(item.quantity * (parseFloat(item.priceAtPurchase) || 0)).toFixed(2)} ج.م
                            </div>
                        </div>
                    `).join('')}
                </div>`;
        } else if (orderItems) {
            orderItems.innerHTML = '<p>لا توجد تفاصيل للمنتجات.</p>';
        }

        const orderSummary = document.getElementById('order-summary');
        if (orderSummary) {
            // حساب المجموع الفرعي (إجمالي السعر - الشحن)
            const subtotal = (parseFloat(order.totalPrice) || 0) - CONFIG.SHIPPING_COST;
            orderSummary.innerHTML = `
                <div class="summary-row"> <span>المجموع الفرعي:</span> <strong>${subtotal.toFixed(2)} ج.م</strong> </div>
                <div class="summary-row"> <span>الشحن:</span> <strong>${CONFIG.SHIPPING_COST.toFixed(2)} ج.م</strong> </div>
                <div class="summary-row total"> <span>الإجمالي:</span> <strong>${(parseFloat(order.totalPrice) || 0).toFixed(2)} ج.م</strong> </div>
                <div class="form-group" style="margin-top: 15px;">
                    <label>عنوان التوصيل</label>
                    <textarea readonly class="form-control">${order.address || ''}, ${order.city || ''}, ${order.governorate || ''}</textarea> {/* استخدام الحقول من DTO */}
                </div>
                 <div class="form-group">
                     <label>ملاحظات العميل</label>
                     <textarea readonly class="form-control">${order.notes || 'لا يوجد'}</textarea> {/* حقل الملاحظات */}
                 </div>
                  <div class="form-group">
                     <label>طريقة الدفع</label>
                     <input type="text" value="${order.paymentMethod || 'غير محدد'}" readonly class="form-control"> {/* paymentMethod */}
                 </div>
            `;
        }

        modal.classList.add('active');

    } catch (error) {
        console.error('Order details error:', error);
        showToast('حدث خطأ أثناء تحميل تفاصيل الطلب', 'error');
    }
}

async function updateOrderStatus() {
    const orderId = document.getElementById('modal-order-id')?.textContent;
    const status = document.getElementById('order-status')?.value;
    if (!orderId || !status) return;

    try {
        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/admin/orders/${orderId}/status`, { // Endpoint الصحيح
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: status }) // إرسال الحالة في body
        });

         if (!response.ok) {
             const errorText = await response.text();
             throw new Error(`Update failed: ${errorText}`);
         }

        // تحديث الحالة في الحالة المحلية
        const orderIndex = AdminState.orders.findIndex(o => o.id == orderId); // استخدم == للمقارنة (قد يكون أحدهما نص والآخر رقم)
        if (orderIndex !== -1) {
            AdminState.orders[orderIndex].orderStatus = status; // orderStatus
        }

        showToast('تم تحديث حالة الطلب بنجاح', 'success');
        closeOrderModal();
        renderOrdersTable(); // إعادة عرض الجدول

    } catch (error) {
        console.error('Update status error:', error);
        showToast(`حدث خطأ أثناء تحديث حالة الطلب: ${error.message}`, 'error');
    }
}

// --- باقي الدوال (closeOrderModal, exportOrders) كما ها ---


/* ========== 8. إدارة العملاء ========== */
async function initCustomers() {
    console.log('👥 Loading Customers...');
    await loadCustomers();
    setupCustomerFilters();
}

async function loadCustomers() {
    const tbody = document.getElementById('customers-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="5" class="text-center">جاري تحميل العملاء...</td></tr>`;

    try {
        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/users`, { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        if (!response.ok) throw new Error("Failed to load customers");

        const customers = await response.json();
        
        // Filter only clients, not admins
        const clients = customers.filter(user => user.role === 'client');

        if (clients.length > 0) {
            tbody.innerHTML = clients.map(customer => `
                <tr>
                    <td><strong>#${customer.id}</strong></td>
                    <td>${customer.username || 'غير محدد'}</td>
                    <td>${customer.email || 'غير محدد'}</td>
                    <td>${formatDate(customer.created_at)}</td>
                    <td>
                        <button class="action-btn" onclick="viewCustomerDetails(${customer.id})" title="عرض">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="action-btn" onclick="editCustomer(${customer.id})" title="تعديل">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="action-btn delete" onclick="deleteCustomer(${customer.id})" title="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        } else {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center">لا يوجد عملاء.</td></tr>`;
        }

        AdminState.customers = clients;

    } catch (error) {
        console.error('Customers loading error:', error);
        tbody.innerHTML = `<tr><td colspan="5" class="text-center">حدث خطأ أثناء تحميل العملاء.</td></tr>`;
    }
}

function renderCustomersTable() {
    const tbody = document.getElementById('customers-table-body');
    if (!tbody) return;

    let filteredCustomers = [...AdminState.customers];

    if (AdminState.filters.search) {
        const search = AdminState.filters.search.toLowerCase();
        filteredCustomers = filteredCustomers.filter(c =>
            (c.username && c.username.toLowerCase().includes(search)) ||
            (c.email && c.email.toLowerCase().includes(search))
        );
    }

    // ترتيب حسب تاريخ الإنشاء الأحدث
    filteredCustomers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); // createdAt

    if (filteredCustomers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center">لا يوجد عملاء يطابقون البحث.</td></tr>'; // 5 أعمدة
        return;
    }

    tbody.innerHTML = filteredCustomers.map(customer => `
        <tr>
            <td><strong>${customer.username || 'عميل'}</strong></td>
            <td>${customer.email}</td>
             {/* عرض "عميل" فقط */}
            <td><span class="status-badge status-info">عميل</span></td>
            <td>${formatDate(customer.createdAt)}</td> {/* createdAt */}
            <td>
                <button class="action-btn" onclick="viewCustomer(${customer.id})" title="عرض">
                    <i class="fas fa-eye"></i>
                </button>
                 {/* زر الحذف */}
                <button class="action-btn delete" onclick="deleteCustomer(${customer.id})" title="حذف">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

function setupCustomerFilters() {
    const searchInput = document.getElementById('customer-search');
    const exportBtn = document.querySelector('.page-content .actions-right .btn-secondary'); // زر التصدير في صفحة العملاء

    if (searchInput) {
        searchInput.oninput = debounce(() => { // استخدام oninput
            AdminState.filters.search = searchInput.value;
            renderCustomersTable();
        }, 300);
    }
    if (exportBtn) exportBtn.onclick = exportCustomers; // ربط زر التصدير
}


async function deleteCustomer(customerId) {
    const customer = AdminState.customers.find(c => c.id === customerId);
    if (!customer) return;
    if (!confirm(`هل أنت متأكد من حذف العميل "${customer.username || customer.email}"؟`)) return;

    try {
        const token = getAuthToken();
        const response = await fetch(`${ADMIN_CONFIG.API_URL}/admin/users/${customerId}`, { // Endpoint الصحيح
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) {
             if (response.status === 204) {
                 // نجاح
             } else {
                 const errorText = await response.text();
                 throw new Error(`Delete failed: ${errorText}`);
             }
        }

        // إزالة العميل من الحالة المحلية
        AdminState.customers = AdminState.customers.filter(c => c.id !== customerId);

        showToast('تم حذف العميل بنجاح', 'success');
        renderCustomersTable(); // إعادة عرض الجدول

    } catch (error) {
        console.error('Delete customer error:', error);
        showToast(`حدث خطأ أثناء حذف العميل: ${error.message}`, 'error');
    }
}

// --- باقي الدوال (viewCustomer, exportCustomers) كما ها ---


/* ========== 9. إدارة الفئات ========== */
// --- الدوال المتعلقة بالفئات (initCategories, loadCategoriesData, ...) تحتاج إلى API Endpoints مقابلة في Backend إذا أردت إدارة الفئات ---
// حالياً، الكود يحسب فقط عدد المنتجات لكل فئة موجودة مسبقاً

async function initCategories() {
    console.log('🏷️ Loading Categories Data...');
    await loadCategoriesData(); // تحميل عدد المنتجات لكل فئة
    setupCategoryFilters();
    // ربط الأزرار (إضافة/تعديل) بالوظائف
    const addBtn = document.querySelector('.page-content .actions-left .btn-primary');
    if (addBtn) addBtn.onclick = openAddCategoryModal;
}

// --- باقي دوال الفئات (loadCategoriesData, setupCategoryFilters, openAddCategoryModal, editCategory, closeCategoryModal, saveCategory) تحتاج لتعديل إذا كان هناك API ---
// حالياً saveCategory تعرض فقط رسالة
async function saveCategory() {
     // !!! تحتاج لإضافة API Endpoint لحفظ الفئات في Backend !!!
     showToast('ميزة حفظ الفئات تحتاج لتنفيذ API في الواجهة الخلفية', 'warning');
     // ... (الكود الحالي لجمع البيانات) ...
     closeCategoryModal();
}


/* ========== 10. الوظائف المساعدة ========== */
// --- الدوال المساعدة (getAuthToken, updateElement, formatDate, getStatusText, showError, showToast, debounce, convertToCSV, downloadCSV) كما ها ---

/* ========== 11. إعداد الشريط الجانبي والعناصر العامة ========== */
// --- الدوال (setupSidebar, setupEventListeners, updateAdminProfile, toggleNotifications, togglePasswordVisibility) كما ها ---

/* ========== 12. تصدير الوظائف للاستخدام العالمي ========== */
// --- أبقِ على تصدير الدوال المستخدمة في HTML ---


console.log('✅ Admin Panel JavaScript Loaded Successfully! (Backend Connected)');