// Base lógica de la aplicación de venta de licencias digitales

// Productos predeterminados para el primer renderizado
const defaultProducts = [
    {
        id: "1",
        name: "Netflix Premium",
        category: "Streaming",
        price: 15.0,
        duration: "1 Mes",
        description: "Calidad Ultra HD (4K) y sonido espacial.",
        image: "https://images.unsplash.com/photo-1574375927938-d5a98e8edd86?auto=format&fit=crop&q=80&w=400"
    },
    {
        id: "2",
        name: "Disney+ Standard",
        category: "Streaming",
        price: 12.0,
        duration: "1 Mes",
        description: "Hasta 4 pantallas simultáneas sin anuncios.",
        image: "https://images.unsplash.com/photo-1559570278-eb8d71d0642e?auto=format&fit=crop&q=80&w=400"
    },
    {
        id: "3",
        name: "ChatGPT Plus",
        category: "IA",
        price: 35.0,
        duration: "1 Mes",
        description: "Acceso ilimitado a GPT-4o y herramientas premium.",
        image: "https://images.unsplash.com/photo-1677442136019-21780efad99a?auto=format&fit=crop&q=80&w=400"
    },
    {
        id: "4",
        name: "Microsoft Office 2026 Pro",
        category: "Oficina",
        price: 49.0,
        duration: "Permanente",
        description: "Licencia digital original para 1 PC/Mac.",
        image: "https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&q=80&w=400"
    }
];

// Configuración de Firebase (reemplaza los valores por los de tu proyecto)
const firebaseConfig = {
    apiKey: "AIzaSyAU4Ai6nZhuztxiUOfOdbxRWvWjfT4fcEc",
    authDomain: "stream-aereoys.firebaseapp.com",
    projectId: "stream-aereoys",
    storageBucket: "stream-aereoys.appspot.com",
    messagingSenderId: "475856403284",
    appId: "1:475856403284:web:dcd45ed4d3d94de41426c1"
};

// Estado Global de la App
let products = [];
let cart = [];
let whatsappNumber = "51900000000";
let categories = [];
let selectedImageUrl = "";
let db = null;
let firebaseReady = false;

// Selectores del DOM
const productGrid = document.getElementById("product-grid");
const searchInput = document.getElementById("search-input");
const categoryFilter = document.getElementById("category-filter");
const cartSidebar = document.getElementById("cart-sidebar");
const cartCountBadge = document.getElementById("cart-count");
const cartItemsContainer = document.getElementById("cart-items");
const cartTotalSpan = document.getElementById("cart-total");
const adminModal = document.getElementById("admin-modal");
const adminWhatsappInput = document.getElementById("admin-whatsapp");
const adminProductRows = document.getElementById("admin-product-rows");
const productForm = document.getElementById("product-form");
const formTitle = document.getElementById("form-title");
const editProductId = document.getElementById("edit-product-id");
const adminCategoryTags = document.getElementById("admin-category-tags");
const adminNewCategoryInput = document.getElementById("admin-new-category");
const formCategorySelect = document.getElementById("form-category");
const formFileInput = document.getElementById("form-file");
const formImageInput = document.getElementById("form-image");
const previewContainer = document.getElementById("preview-container");
const formImagePreview = document.getElementById("form-image-preview");
const toastContainer = document.getElementById("toast-container");
const firebaseStatusEl = document.getElementById("firebase-status");

// Evento de inicio al cargar el DOM
document.addEventListener("DOMContentLoaded", async () => {
    await initData();
    setupEventListeners();
    renderCategoryControls();
    renderProducts();
    updateWhatsAppLinks();
    lucide.createIcons();
    setupAdminShortcut();
});

function setupAdminShortcut() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") === "1") {
        toggleAdminPanel();
    }

    window.addEventListener("keydown", (event) => {
        const isAdminShortcut = (event.ctrlKey || event.metaKey) && event.altKey && event.key.toLowerCase() === "a";
        if (isAdminShortcut) {
            event.preventDefault();
            toggleAdminPanel();
        }
    });
}

// Inicializar variables de almacenamiento local (LocalStorage)
async function initData() {
    const storedProducts = localStorage.getItem("sp_products");
    if (storedProducts) {
        products = JSON.parse(storedProducts);
    } else {
        products = defaultProducts;
        localStorage.setItem("sp_products", JSON.stringify(products));
    }

    const storedWA = localStorage.getItem("sp_wa_number");
    if (storedWA) {
        whatsappNumber = storedWA;
    } else {
        localStorage.setItem("sp_wa_number", whatsappNumber);
    }

    const storedCategories = localStorage.getItem("sp_categories");
    const inferredCategories = [...new Set(products.map(p => p.category).filter(Boolean))];

    if (storedCategories) {
        categories = JSON.parse(storedCategories);
    } else {
        categories = [...inferredCategories];
    }

    categories = [...new Set([...categories, ...inferredCategories])];
    if (categories.length === 0) {
        categories = [...new Set(defaultProducts.map(p => p.category))];
    }
    localStorage.setItem("sp_categories", JSON.stringify(categories));

    adminWhatsappInput.value = whatsappNumber;

    setFirebaseStatus("Firebase: revisando...", "warning");
    firebaseReady = initializeFirebase();
    if (firebaseReady) {
        try {
            await loadDataFromFirebase();
            setFirebaseStatus("Firebase: conectado", "success");
            showToast("Sincronizado con Firebase correctamente.", "success");
        } catch (error) {
            console.error("Error al cargar datos desde Firebase:", error);
            setFirebaseStatus("Firebase: local", "warning");
            showToast("No se pudo sincronizar con Firebase; se usará el almacenamiento local.", "info");
        }
    } else {
        setFirebaseStatus("Firebase: local", "warning");
        showToast("Firebase no está disponible en este momento; se usará almacenamiento local.", "info");
    }
}

function initializeFirebase() {
    if (typeof firebase === "undefined") return false;

    try {
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
        }
        db = firebase.firestore();
        return true;
    } catch (error) {
        console.warn("Firebase no pudo inicializarse:", error);
        return false;
    }
}

async function loadDataFromFirebase() {
    if (!firebaseReady || !db) return;

    const productsSnap = await db.collection("products").get();
    const categoriesSnap = await db.collection("categories").get();
    const settingsSnap = await db.collection("settings").doc("main").get();

    if (!productsSnap.empty) {
        products = productsSnap.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    }

    if (!categoriesSnap.empty) {
        categories = categoriesSnap.docs.map(doc => doc.data().name).filter(Boolean);
    } else {
        categories = [...new Set(products.map(p => p.category).filter(Boolean))];
    }

    if (settingsSnap.exists && settingsSnap.data().whatsappNumber) {
        whatsappNumber = settingsSnap.data().whatsappNumber;
    }

    categories = [...new Set(categories)];
    if (categories.length === 0) {
        categories = [...new Set(defaultProducts.map(p => p.category))];
    }

    localStorage.setItem("sp_products", JSON.stringify(products));
    localStorage.setItem("sp_categories", JSON.stringify(categories));
    localStorage.setItem("sp_wa_number", whatsappNumber);

    if (productsSnap.empty) {
        await syncProductsToFirebase();
    }
    if (categoriesSnap.empty) {
        await syncCategoriesToFirebase();
    }
    if (!settingsSnap.exists) {
        await syncSettingsToFirebase();
    }

    adminWhatsappInput.value = whatsappNumber;
    renderCategoryControls();
    renderProducts();
    renderAdminProducts();
}

async function syncProductsToFirebase() {
    if (!firebaseReady || !db) return;

    const batch = [];
    products.forEach(product => {
        batch.push(db.collection("products").doc(product.id).set({ ...product, price: Number(product.price) }));
    });
    await Promise.all(batch);
}

async function syncCategoriesToFirebase() {
    if (!firebaseReady || !db) return;

    const batch = [];
    categories.forEach(category => {
        batch.push(db.collection("categories").doc(category).set({ name: category }));
    });
    await Promise.all(batch);
}

async function syncSettingsToFirebase() {
    if (!firebaseReady || !db) return;
    await db.collection("settings").doc("main").set({ whatsappNumber });
}

// Configuración de escuchas de eventos en vivo
function setupEventListeners() {
    searchInput.addEventListener("input", renderProducts);
    categoryFilter.addEventListener("change", renderProducts);

    if (formFileInput) {
        formFileInput.addEventListener("change", handleLocalImageUpload);
    }

    if (formImageInput) {
        formImageInput.addEventListener("input", () => {
            const url = formImageInput.value.trim();
            if (url) {
                selectedImageUrl = "";
                showImagePreview(url);
            } else {
                hideImagePreview();
            }
        });
    }

    if (adminNewCategoryInput) {
        adminNewCategoryInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                addCategory();
            }
        });
    }

    // Lógica del acordeón FAQ
    const faqItems = document.querySelectorAll(".faq-item button");
    faqItems.forEach(btn => {
        btn.addEventListener("click", () => {
            const content = btn.nextElementSibling;
            const icon = btn.querySelector("i");
            content.classList.toggle("hidden");
            icon.classList.toggle("rotate-180");
        });
    });
}

function handleLocalImageUpload() {
    const file = formFileInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        const dataUrl = event.target.result;
        selectedImageUrl = dataUrl;
        formImageInput.value = dataUrl;
        showImagePreview(dataUrl);
    };
    reader.readAsDataURL(file);
}

function showImagePreview(url) {
    if (!url) {
        hideImagePreview();
        return;
    }

    previewContainer.classList.remove("hidden");
    formImagePreview.src = url;
}

function hideImagePreview() {
    previewContainer.classList.add("hidden");
    formImagePreview.removeAttribute("src");
}

function renderCategoryControls() {
    const currentFilterValue = categoryFilter.value;
    const currentFormValue = formCategorySelect.value;

    categoryFilter.innerHTML = '<option value="all">Todas las categorías</option>';
    categories.forEach(cat => {
        const option = document.createElement("option");
        option.value = cat;
        option.textContent = cat;
        categoryFilter.appendChild(option);
    });

    if (currentFilterValue && currentFilterValue !== "all" && categories.includes(currentFilterValue)) {
        categoryFilter.value = currentFilterValue;
    } else {
        categoryFilter.value = "all";
    }

    formCategorySelect.innerHTML = "";
    categories.forEach(cat => {
        const option = document.createElement("option");
        option.value = cat;
        option.textContent = cat;
        formCategorySelect.appendChild(option);
    });

    if (currentFormValue && categories.includes(currentFormValue)) {
        formCategorySelect.value = currentFormValue;
    } else if (categories.length > 0) {
        formCategorySelect.value = categories[0];
    }

    adminCategoryTags.innerHTML = "";
    if (categories.length === 0) {
        adminCategoryTags.innerHTML = '<span class="text-xs text-gray-500">No hay categorías todavía.</span>';
        return;
    }

    categories.forEach(cat => {
        const tag = document.createElement("button");
        tag.type = "button";
        tag.className = "inline-flex items-center gap-1 rounded-full border border-white/10 bg-zinc-900/80 px-2.5 py-1 text-xs text-gray-300 hover:border-neonPurple/40 hover:text-white";
        tag.innerHTML = `${cat}<span class="text-[10px] text-gray-500">×</span>`;
        tag.addEventListener("click", () => removeCategory(cat));
        adminCategoryTags.appendChild(tag);
    });
}

window.addCategory = async function() {
    const name = adminNewCategoryInput.value.trim();
    if (!name) {
        showToast("Escribe el nombre de la categoría.", "error");
        return;
    }

    const normalized = name.toLowerCase();
    if (categories.some(cat => cat.toLowerCase() === normalized)) {
        showToast("La categoría ya existe.", "error");
        return;
    }

    categories.push(name);
    localStorage.setItem("sp_categories", JSON.stringify(categories));
    adminNewCategoryInput.value = "";
    renderCategoryControls();
    formCategorySelect.value = name;
    if (firebaseReady) {
        await syncCategoriesToFirebase();
    }
    showToast(`Categoría "${name}" agregada.`, "success");
}

window.removeCategory = async function(categoryName) {
    const usedByProducts = products.some(p => p.category === categoryName);
    if (usedByProducts) {
        showToast("No puedes eliminar una categoría que está siendo usada por productos.", "error");
        return;
    }

    categories = categories.filter(cat => cat !== categoryName);
    localStorage.setItem("sp_categories", JSON.stringify(categories));
    renderCategoryControls();
    if (firebaseReady) {
        await syncCategoriesToFirebase();
        if (db) {
            await db.collection("categories").doc(categoryName).delete().catch(() => {});
        }
    }
    showToast(`Categoría "${categoryName}" eliminada.`, "success");
}

// Dibujar las tarjetas en la grilla del catálogo
function setFirebaseStatus(message, type = "warning") {
    if (!firebaseStatusEl) return;

    const colors = {
        success: "text-emerald-300 border-emerald-400/40 bg-emerald-500/10",
        error: "text-red-300 border-red-400/40 bg-red-500/10",
        warning: "text-yellow-300 border-yellow-400/40 bg-yellow-500/10"
    };

    const dots = {
        success: "bg-emerald-400",
        error: "bg-red-400",
        warning: "bg-yellow-400"
    };

    firebaseStatusEl.className = `hidden md:flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-semibold ${colors[type] || colors.warning}`;
    firebaseStatusEl.innerHTML = `<span class="w-2 h-2 rounded-full ${dots[type] || dots.warning}"></span>${message}`;
}

function showToast(message, type = "info") {
    if (!toastContainer) return;

    const toast = document.createElement("div");
    const styles = {
        success: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
        error: "border-red-500/40 bg-red-500/15 text-red-200",
        info: "border-sky-500/40 bg-sky-500/15 text-sky-200"
    };

    toast.className = `border rounded-xl px-4 py-3 text-sm shadow-lg backdrop-blur-md transition-all duration-300 opacity-0 translate-y-2 ${styles[type] || styles.info}`;
    toast.innerHTML = `<div class="font-semibold">${message}</div>`;

    toastContainer.appendChild(toast);
    requestAnimationFrame(() => toast.classList.remove("opacity-0", "translate-y-2"));

    setTimeout(() => {
        toast.classList.add("opacity-0", "translate-y-2");
        setTimeout(() => toast.remove(), 300);
    }, 2600);
}

function renderProducts() {
    const query = searchInput.value.toLowerCase();
    const selectedCat = categoryFilter.value;
    const filteredProducts = products.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(query);
        const matchesCategory = selectedCat === "all" || p.category === selectedCat;
        return matchesSearch && matchesCategory;
    });

    productGrid.innerHTML = "";

    if (filteredProducts.length === 0) {
        productGrid.innerHTML = `
            <div class="col-span-full glassmorphism rounded-2xl p-10 text-center border border-dashed border-white/10">
                <p class="text-white font-semibold">No se encontraron productos</p>
                <p class="text-gray-400 text-sm mt-2">Prueba con otra búsqueda o cambia la categoría.</p>
            </div>
        `;
        return;
    }

    filteredProducts.forEach(p => {
        const card = document.createElement("div");
        card.className = "glassmorphism rounded-2xl overflow-hidden neon-glow flex flex-col justify-between";
        card.setAttribute("data-category", p.category);
        card.setAttribute("data-name", p.name.toLowerCase());

        const imageSrc = p.image || "https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&q=80&w=400";

        card.innerHTML = `
            <div>
                <div class="relative h-44 overflow-hidden">
                    <img src="${imageSrc}" alt="${p.name}" class="w-full h-full object-cover">
                    <span class="absolute top-3 right-3 bg-neonPurple text-xs font-bold px-2.5 py-1 rounded-full text-white">${p.duration}</span>
                </div>
                <div class="p-5 space-y-2">
                    <span class="text-xs text-neonPurple font-semibold uppercase tracking-wider">${p.category}</span>
                    <h3 class="text-lg font-bold text-white leading-tight">${p.name}</h3>
                    <p class="text-gray-400 text-xs line-clamp-2">${p.description}</p>
                </div>
            </div>
            <div class="p-5 pt-0 flex items-center justify-between mt-auto">
                <span class="text-xl font-extrabold text-white">S/. ${parseFloat(p.price).toFixed(2)}</span>
                <button onclick="addToCart('${p.id}')" class="px-4 py-2 bg-gradient-to-r from-neonPurple to-neonBlue text-xs font-bold rounded-xl text-white hover:opacity-90 transition flex items-center gap-1.5">
                    <i data-lucide="plus" class="w-4 h-4"></i> Comprar
                </button>
            </div>
        `;
        productGrid.appendChild(card);
    });
    lucide.createIcons();
}

// Mostrar u ocultar el carrito
window.toggleCart = function() {
    cartSidebar.classList.toggle("hidden");
    cartSidebar.classList.toggle("translate-x-full");
    renderCart();
}

// Agregar producto al carrito
window.addToCart = function(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const existingItem = cart.find(item => item.product.id === productId);
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ product, quantity: 1 });
    }

    updateCartBadge();
    showToast(`${product.name} agregado al carrito`, "success");
    if (cartSidebar.classList.contains("hidden")) {
        toggleCart();
    } else {
        renderCart();
    }
}

// Actualizar indicador del número de items en el carrito
function updateCartBadge() {
    const totalCount = cart.reduce((acc, val) => acc + val.quantity, 0);
    if (totalCount > 0) {
        cartCountBadge.innerText = totalCount;
        cartCountBadge.classList.remove("hidden");
    } else {
        cartCountBadge.classList.add("hidden");
    }
}

// Controlar cantidades
window.changeQuantity = function(id, amount) {
    const item = cart.find(i => i.product.id === id);
    if (!item) return;

    item.quantity += amount;
    if (item.quantity <= 0) {
        cart = cart.filter(i => i.product.id !== id);
    }
    updateCartBadge();
    renderCart();
}

window.clearCart = function() {
    cart = [];
    updateCartBadge();
    renderCart();
    showToast("Carrito vaciado.", "info");
}

// Dibujar el carrito interactivo en pantalla
function renderCart() {
    cartItemsContainer.innerHTML = "";
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = `
            <div class="text-center py-12 text-gray-500">
                <i data-lucide="shopping-bag" class="w-12 h-12 mx-auto mb-3 opacity-30"></i>
                <p class="text-sm">El carrito está vacío.</p>
                <p class="text-xs mt-1">Agrega algunos productos para continuar.</p>
            </div>
        `;
        cartTotalSpan.innerText = "S/. 0.00";
        lucide.createIcons();
        return;
    }

    let total = 0;
    cart.forEach(item => {
        const subtotal = item.product.price * item.quantity;
        total += subtotal;

        const itemDiv = document.createElement("div");
        itemDiv.className = "flex items-center justify-between glassmorphism p-3 rounded-xl border border-white/5";
        itemDiv.innerHTML = `
            <div class="flex items-center gap-3">
                <img src="${item.product.image}" class="w-12 h-12 rounded-lg object-cover">
                <div>
                    <h4 class="text-sm font-bold text-white">${item.product.name}</h4>
                    <span class="text-xs text-gray-400">S/. ${parseFloat(item.product.price).toFixed(2)}</span>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button onclick="changeQuantity('${item.product.id}', -1)" class="w-6 h-6 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center text-xs text-white">-</button>
                <span class="text-sm font-bold text-white">${item.quantity}</span>
                <button onclick="changeQuantity('${item.product.id}', 1)" class="w-6 h-6 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center text-xs text-white">+</button>
            </div>
        `;
        cartItemsContainer.appendChild(itemDiv);
    });

    cartTotalSpan.innerText = `S/. ${total.toFixed(2)}`;
    lucide.createIcons();
}

// Generación de Mensaje Encriptado y Redirección a WhatsApp API
window.sendOrder = function() {
    if (cart.length === 0) return showToast("Tu carrito está vacío.", "error");

    let msg = `🛍️ *NUEVO PEDIDO DESDE LA WEB*\n`;
    msg += `-----------------------------------------\n\n`;

    let total = 0;
    cart.forEach(item => {
        const subtotal = item.product.price * item.quantity;
        total += subtotal;
        msg += `📌 *${item.product.name}*\n`;
        msg += `   • Duración: ${item.product.duration}\n`;
        msg += `   • Cantidad: ${item.quantity}\n`;
        msg += `   • Subtotal: S/. ${subtotal.toFixed(2)}\n\n`;
    });

    msg += `-----------------------------------------\n`;
    msg += `💵 *TOTAL A PAGAR: S/. ${total.toFixed(2)}*\n\n`;
    msg += `¡Hola! Me gustaría proceder con el pago e indicaciones de activación de estos servicios.`;

    const encoded = encodeURIComponent(msg);
    window.open(`https://wa.me/${whatsappNumber}?text=${encoded}`, '_blank');
}

// Controladores del Panel Administrativo
window.toggleAdminPanel = function() {
    adminModal.classList.toggle("hidden");
    if (!adminModal.classList.contains("hidden")) {
        renderCategoryControls();
        renderAdminProducts();
    }
}

// Guardar número receptor de WhatsApp
window.saveWhatsAppNumber = async function() {
    const num = adminWhatsappInput.value.trim();
    if (num) {
        whatsappNumber = num;
        localStorage.setItem("sp_wa_number", num);
        updateWhatsAppLinks();
        if (firebaseReady) {
            await syncSettingsToFirebase();
        }
        showToast("Número de WhatsApp actualizado correctamente.", "success");
    }
}

function updateWhatsAppLinks() {
    const heroBtn = document.getElementById("hero-wa-btn");
    const footerIcon = document.getElementById("footer-wa-icon");
    if (heroBtn) heroBtn.href = `https://wa.me/${whatsappNumber}`;
    if (footerIcon) footerIcon.href = `https://wa.me/${whatsappNumber}`;
}

function getNextProductId() {
    const existingIds = products
        .map(p => Number(p.id))
        .filter(value => Number.isInteger(value) && value > 0)
        .sort((a, b) => a - b);

    if (existingIds.length === 0) return "1001";

    const maxId = Math.max(...existingIds);
    return String(maxId + 1);
}

// Dibujar tabla de productos dentro de Admin
function renderAdminProducts() {
    adminProductRows.innerHTML = "";
    products.forEach(p => {
        const row = document.createElement("tr");
        row.className = "border-b border-white/5";
        row.innerHTML = `
            <td class="py-3 font-semibold text-white">${p.name}</td>
            <td class="py-3 text-gray-400">${p.category}</td>
            <td class="py-3 text-white">S/. ${parseFloat(p.price).toFixed(2)}</td>
            <td class="py-3 text-gray-400">${p.duration}</td>
            <td class="py-3 text-right space-x-2">
                <button onclick="editProduct('${p.id}')" class="px-2 py-1 bg-neonBlue/10 text-neonBlue border border-neonBlue/20 rounded hover:bg-neonBlue/20 transition">Editar</button>
                <button onclick="deleteProduct('${p.id}')" class="px-2 py-1 bg-red-500/10 text-red-500 border border-red-500/20 rounded hover:bg-red-500/20 transition">Eliminar</button>
            </td>
        `;
        adminProductRows.appendChild(row);
    });
}

// Guardar nuevo producto o guardar edición
window.saveProduct = async function(event) {
    event.preventDefault();
    const editId = editProductId.value;
    const name = document.getElementById("form-name").value.trim();
    const category = formCategorySelect.value.trim();
    const price = parseFloat(document.getElementById("form-price").value);
    const duration = document.getElementById("form-duration").value.trim();
    const image = selectedImageUrl || formImageInput.value.trim();
    const description = document.getElementById("form-description").value.trim();

    if (!name || !category || !duration || !description || Number.isNaN(price)) {
        showToast("Completa todos los campos obligatorios.", "error");
        return;
    }

    if (!categories.includes(category)) {
        categories.push(category);
        localStorage.setItem("sp_categories", JSON.stringify(categories));
    }

    if (editId) {
        // Modo Edición
        const index = products.findIndex(p => p.id === editId);
        if (index !== -1) {
            products[index] = { id: editId, name, category, price, duration, image, description };
        }
    } else {
        // Modo Creación
        const nextId = getNextProductId();
        products.push({ id: nextId, name, category, price, duration, image, description });
    }

    localStorage.setItem("sp_products", JSON.stringify(products));
    if (firebaseReady) {
        await syncProductsToFirebase();
    }
    resetForm();
    renderCategoryControls();
    renderProducts();
    renderAdminProducts();
    showToast("Producto guardado exitosamente.", "success");
}

// Cargar formulario con datos del producto para edición
window.editProduct = function(id) {
    const p = products.find(prod => prod.id === id);
    if (!p) return;

    formTitle.innerText = "Editar Producto";
    editProductId.value = p.id;
    document.getElementById("form-name").value = p.name;
    formCategorySelect.value = p.category;
    document.getElementById("form-price").value = p.price;
    document.getElementById("form-duration").value = p.duration;
    formImageInput.value = p.image || "";
    document.getElementById("form-description").value = p.description;
    selectedImageUrl = "";

    if (p.image) {
        showImagePreview(p.image);
    } else {
        hideImagePreview();
    }
}

// Eliminar producto de la base local
window.deleteProduct = async function(id) {
    if (confirm("¿Estás seguro de eliminar este producto?")) {
        products = products.filter(p => p.id !== id);
        localStorage.setItem("sp_products", JSON.stringify(products));
        renderCategoryControls();
        renderProducts();
        renderAdminProducts();
        if (firebaseReady) {
            await syncProductsToFirebase();
            if (db) {
                await db.collection("products").doc(id).delete().catch(() => {});
            }
        }
        showToast("Producto eliminado.", "success");
    }
}

// Resetear los valores del formulario
window.resetForm = function() {
    formTitle.innerText = "Crear Nuevo Producto";
    productForm.reset();
    editProductId.value = "";
    selectedImageUrl = "";
    formImageInput.value = "";
    hideImagePreview();
    if (categories.length > 0) {
        formCategorySelect.value = categories[0];
    }
}

// Manejar menú móvil
window.toggleMobileMenu = function() {
    const menu = document.getElementById("mobile-menu");
    menu.classList.toggle("hidden");
}