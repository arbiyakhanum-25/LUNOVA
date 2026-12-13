
const API_PRODUCTS = "/api/products";
const API_ORDERS = "/api/orders";

let products = [];
let cart = JSON.parse(localStorage.getItem("lunovaCart") || "[]");

const $ = (id) => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;",
        '"': "&quot;", "'": "&#039;"
    })[char]);
}

function money(value) {
    return "₹" + Number(value || 0).toFixed(2);
}

async function api(url, options = {}) {
    const response = await fetch(url, {
        headers: { "Content-Type": "application/json" },
        ...options
    });

    if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Request failed (${response.status})`);
    }

    if (response.status === 204) return null;
    return response.json();
}

// PRODUCTS

async function loadProducts() {
    try {
        products = await api(API_PRODUCTS);
        renderProducts();
        renderCart();
    } catch (error) {
        $("productGrid").innerHTML =
            `<p class="muted">Could not load products. Check that the Spring Boot server is running.</p>`;
        console.error(error);
    }
}

function renderProducts() {
    const search = $("searchInput").value.trim().toLowerCase();

    const filtered = products.filter(product =>
        `${product.name} ${product.category} ${product.description || ""}`
            .toLowerCase().includes(search)
    );

    if (!filtered.length) {
        $("productGrid").innerHTML =
            `<p class="muted">No products found. Try another search.</p>`;
        return;
    }

    $("productGrid").innerHTML = filtered.map(product => {
        const imageUrl = /^https?:\/\//i.test(product.imageUrl || "")
            ? escapeHTML(product.imageUrl)
            : "";

        return `
            <article class="product-card">
                <div class="product-image">
                    ${imageUrl
                        ? `<img src="${imageUrl}" alt="${escapeHTML(product.name)}" onerror="this.style.display='none'">`
                        : `<span>LUNOVA</span>`}
                </div>
                <div class="product-info">
                    <p class="product-category">${escapeHTML(product.category)}</p>
                    <h3>${escapeHTML(product.name)}</h3>
                    <p class="product-description">${escapeHTML(product.description || "A lovely addition to your collection.")}</p>
                    <p class="product-price">${money(product.price)}</p>
                    <p class="stock-text">${Number(product.stock)} available</p>
                    <button class="primary-btn" type="button"
                        onclick="addToCart(${Number(product.id)})"
                        ${Number(product.stock) <= 0 ? "disabled" : ""}>
                        ${Number(product.stock) <= 0 ? "Out of stock" : "Add to cart"}
                    </button>
                </div>
            </article>
        `;
    }).join("");
}

$("searchInput").addEventListener("input", renderProducts);

// CART

function saveCart() {
    localStorage.setItem("lunovaCart", JSON.stringify(cart));
    renderCart();
}

function addToCart(id) {
    const product = products.find(item => Number(item.id) === id);
    if (!product) return;

    const existing = cart.find(item => Number(item.id) === id);
    const currentQuantity = existing ? Number(existing.quantity) : 0;

    if (currentQuantity >= Number(product.stock)) {
        alert("Sorry, there is not enough stock available.");
        return;
    }

    if (existing) {
        existing.quantity++;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: Number(product.price),
            quantity: 1
        });
    }

    saveCart();
}

function changeQuantity(id, change) {
    const item = cart.find(product => Number(product.id) === id);
    const product = products.find(product => Number(product.id) === id);

    if (!item) return;

    const newQuantity = Number(item.quantity) + change;

    if (newQuantity <= 0) {
        removeFromCart(id);
        return;
    }

    if (product && newQuantity > Number(product.stock)) {
        alert("You cannot add more than the available stock.");
        return;
    }

    item.quantity = newQuantity;
    saveCart();
}

function removeFromCart(id) {
    cart = cart.filter(item => Number(item.id) !== id);
    saveCart();
}

function cartTotal() {
    return cart.reduce((sum, item) =>
        sum + Number(item.price) * Number(item.quantity), 0);
}

function renderCart() {
    const count = cart.reduce((sum, item) => sum + Number(item.quantity), 0);
    $("cartCount").textContent = count;

    if (!cart.length) {
        $("cartItems").innerHTML = `<p class="muted">Your cart is empty. Explore the collection to add products.</p>`;
        $("checkoutSummary").innerHTML = `<p class="muted">Your cart is empty.</p>`;
    } else {
        $("cartItems").innerHTML = cart.map(item => `
            <div class="cart-item">
                <div>
                    <h3>${escapeHTML(item.name)}</h3>
                    <p>${money(item.price)} each</p>
                </div>
                <strong>${money(Number(item.price) * Number(item.quantity))}</strong>
                <div class="quantity-controls">
                    <button type="button" onclick="changeQuantity(${Number(item.id)}, -1)">−</button>
                    <span>${Number(item.quantity)}</span>
                    <button type="button" onclick="changeQuantity(${Number(item.id)}, 1)">+</button>
                </div>
                <button class="remove-btn" type="button"
                    onclick="removeFromCart(${Number(item.id)})">Remove</button>
            </div>
        `).join("");

        $("checkoutSummary").innerHTML = cart.map(item => `
            <div class="summary-line">
                <span>${escapeHTML(item.name)} × ${Number(item.quantity)}</span>
                <strong>${money(Number(item.price) * Number(item.quantity))}</strong>
            </div>
        `).join("");
    }

    $("cartTotal").textContent = money(cartTotal());
    $("checkoutTotal").textContent = money(cartTotal());
}

// CHECKOUT

$("checkoutForm").addEventListener("submit", async event => {
    event.preventDefault();

    const message = $("checkoutMessage");
    message.classList.remove("error");
    message.textContent = "";

    if (!cart.length) {
        message.textContent = "Please add products to your cart first.";
        message.classList.add("error");
        return;
    }

    const order = {
        customerName: $("customerName").value.trim(),
        email: $("customerEmail").value.trim(),
        phone: $("customerPhone").value.trim(),
        address: $("customerAddress").value.trim(),
        itemsSummary: cart.map(item =>
            `${item.name} x ${item.quantity} @ ${money(item.price)}`
        ).join(", "),
        totalAmount: Number(cartTotal().toFixed(2))
    };

    try {
        const savedOrder = await api(API_ORDERS, {
            method: "POST",
            body: JSON.stringify(order)
        });

        cart = [];
        saveCart();
        $("checkoutForm").reset();

        message.textContent =
            `Your demo order was placed successfully! Order ID: ${savedOrder.id}`;

        await loadOrders();
    } catch (error) {
        message.textContent =
            "Could not place the order. Please check your details and try again.";
        message.classList.add("error");
        console.error(error);
    }
});

// ORDER MANAGEMENT

async function loadOrders() {
    try {
        const orders = await api(API_ORDERS);

        if (!orders.length) {
            $("ordersList").innerHTML =
                `<p class="muted">No orders yet. Place a demo order to see it here.</p>`;
            return;
        }

        $("ordersList").innerHTML = orders.map(order => `
            <article class="order-card">
                <div class="order-top">
                    <div>
                        <h3>Order #${Number(order.id)}</h3>
                        <p class="order-meta">${escapeHTML(order.customerName)} · ${escapeHTML(order.email)}</p>
                        <p class="order-meta">Phone: ${escapeHTML(order.phone)}</p>
                        <p class="order-meta">Address: ${escapeHTML(order.address)}</p>
                        <p class="order-meta">Date: ${escapeHTML(
                            order.orderDate ? new Date(order.orderDate).toLocaleString() : "Not available"
                        )}</p>
                    </div>
                    <span class="status">${escapeHTML(order.status)}</span>
                </div>

                <p class="order-items"><strong>Items:</strong> ${escapeHTML(order.itemsSummary)}</p>
                <p class="order-total">Total: ${money(order.totalAmount)}</p>

                <div class="order-actions">
                    <select id="status-${Number(order.id)}" aria-label="Update order status">
                        ${["PLACED", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"]
                            .map(status => `
                                <option value="${status}" ${order.status === status ? "selected" : ""}>
                                    ${status}
                                </option>
                            `).join("")}
                    </select>
                    <button class="outline-btn" type="button"
                        onclick="updateOrderStatus(${Number(order.id)})">Update status</button>
                    <button class="danger-btn" type="button"
                        onclick="deleteOrder(${Number(order.id)})">Delete order</button>
                </div>
            </article>
        `).join("");
    } catch (error) {
        $("ordersList").innerHTML =
            `<p class="muted">Could not load orders. Check the server and try refreshing.</p>`;
        console.error(error);
    }
}

async function updateOrderStatus(id) {
    const status = $(`status-${id}`).value;

    try {
        await api(`${API_ORDERS}/${id}/status`, {
            method: "PUT",
            body: JSON.stringify({ status })
        });
        await loadOrders();
        alert("Order status updated.");
    } catch (error) {
        alert("Could not update order status.");
        console.error(error);
    }
}

async function deleteOrder(id) {
    if (!confirm(`Delete order #${id}?`)) return;

    try {
        await api(`${API_ORDERS}/${id}`, { method: "DELETE" });
        await loadOrders();
    } catch (error) {
        alert("Could not delete this order.");
        console.error(error);
    }
}

$("refreshOrders").addEventListener("click", loadOrders);

// PRODUCT ADMINISTRATION

$("productForm").addEventListener("submit", async event => {
    event.preventDefault();

    const id = $("productId").value;

    const product = {
        name: $("productName").value.trim(),
        category: $("productCategory").value.trim(),
        price: Number($("productPrice").value),
        stock: Number($("productStock").value),
        description: $("productDescription").value.trim(),
        imageUrl: $("productImage").value.trim()
    };

    const message = $("productMessage");
    message.classList.remove("error");

    try {
        await api(id ? `${API_PRODUCTS}/${id}` : API_PRODUCTS, {
            method: id ? "PUT" : "POST",
            body: JSON.stringify(product)
        });

        message.textContent = id ? "Product updated successfully." : "Product added successfully.";
        resetProductForm();
        await loadProducts();
    } catch (error) {
        message.textContent = "Could not save product. Please check the details.";
        message.classList.add("error");
        console.error(error);
    }
});

function resetProductForm() {
    $("productForm").reset();
    $("productId").value = "";
    $("saveProductBtn").textContent = "Save product";
}

$("cancelEditBtn").addEventListener("click", () => {
    resetProductForm();
    $("productMessage").textContent = "";
});

function editProduct(id) {
    const product = products.find(item => Number(item.id) === id);
    if (!product) return;

    $("productId").value = product.id;
    $("productName").value = product.name || "";
    $("productCategory").value = product.category || "";
    $("productPrice").value = product.price;
    $("productStock").value = product.stock;
    $("productDescription").value = product.description || "";
    $("productImage").value = product.imageUrl || "";
    $("saveProductBtn").textContent = "Update product";

    document.getElementById("manage").scrollIntoView({ behavior: "smooth" });
}

async function deleteProduct(id) {
    if (!confirm("Are you sure you want to delete this product?")) return;

    try {
        await api(`${API_PRODUCTS}/${id}`, { method: "DELETE" });
        await loadProducts();
        alert("Product deleted successfully.");
    } catch (error) {
        alert("Could not delete product.");
        console.error(error);
    }
}

// Add admin edit/delete controls to product cards
const originalRenderProducts = renderProducts;
renderProducts = function () {
    originalRenderProducts();

    document.querySelectorAll(".product-card").forEach(card => {
        const title = card.querySelector("h3")?.textContent;
        const product = products.find(item => item.name === title);
        if (!product) return;

        const controls = document.createElement("div");
        controls.className = "form-actions";
        controls.style.padding = "0 18px 18px";

        const editButton = document.createElement("button");
        editButton.className = "outline-btn";
        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => editProduct(Number(product.id)));

        const deleteButton = document.createElement("button");
        deleteButton.className = "danger-btn";
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => deleteProduct(Number(product.id)));

        controls.append(editButton, deleteButton);
        card.appendChild(controls);
    });
};

// STARTUP

renderCart();
loadProducts();
loadOrders();



