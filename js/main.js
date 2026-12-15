/* ==========================================================================
   AURELIA FINE JEWELLERY — INTERACTIVE STOREFRONT LOGIC
   ========================================================================== */

(function () {
  const BAG_STORAGE_KEY = "aurelia_bag_v1";

  const state = {
    bag: loadBag(),
    activeCategory: "All",
    sortBy: "featured"
  };

  function loadBag() {
    try {
      const raw = localStorage.getItem(BAG_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveBag() {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(state.bag));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(amount);
  }

  function getProductById(id) {
    return (window.AURELIA_PRODUCTS || []).find((p) => p.id === Number(id));
  }

  /* ------------------------------------------------------------------------
     TOAST NOTIFICATIONS
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function showToast(message) {
    let toast = document.getElementById("aurelia-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "aurelia-toast";
      toast.className = "toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2600);
  }

  /* ------------------------------------------------------------------------
     SHOPPING BAG DRAWER
     ------------------------------------------------------------------------ */
  function addToBag(productId, size) {
    const product = getProductById(productId);
    if (!product) return;
    const chosenSize = size || product.sizes[0];
    const existing = state.bag.find(
      (item) => item.id === product.id && item.size === chosenSize
    );
    if (existing) {
      existing.qty += 1;
    } else {
      state.bag.push({
        id: product.id,
        size: chosenSize,
        qty: 1
      });
    }
    saveBag();
    renderBag();
    showToast(`Added ${product.name} (${chosenSize}) to your bag`);
  }

  function updateBagQty(index, delta) {
    const item = state.bag[index];
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      state.bag.splice(index, 1);
    }
    saveBag();
    renderBag();
  }

  function removeBagItem(index) {
    state.bag.splice(index, 1);
    saveBag();
    renderBag();
  }

  function openBagDrawer() {
    const drawer = document.getElementById("bag-drawer");
    const backdrop = document.getElementById("drawer-backdrop");
    if (drawer && backdrop) {
      drawer.classList.add("open");
      backdrop.classList.add("open");
      drawer.setAttribute("aria-hidden", "false");
    }
  }

  function closeBagDrawer() {
    const drawer = document.getElementById("bag-drawer");
    const backdrop = document.getElementById("drawer-backdrop");
    if (drawer && backdrop) {
      drawer.classList.remove("open");
      backdrop.classList.remove("open");
      drawer.setAttribute("aria-hidden", "true");
    }
  }

  function renderBag() {
    const totalCount = state.bag.reduce((sum, item) => sum + item.qty, 0);
    document.querySelectorAll("[data-bag-count]").forEach((el) => {
      el.textContent = String(totalCount);
    });

    const body = document.getElementById("bag-drawer-body");
    const subtotalEl = document.getElementById("bag-subtotal");
    const checkoutBtn = document.getElementById("bag-checkout-btn");
    if (!body || !subtotalEl) return;

    if (state.bag.length === 0) {
      body.innerHTML = `
        <div class="bag-empty">
          <p class="serif" style="font-size:1.35rem; margin-bottom:0.5rem;">Your bag is currently empty</p>
          <p style="font-size:0.9rem; margin-bottom:1.5rem;">Explore our collection of handcrafted rings, necklaces, earrings, and cuffs.</p>
          <a href="products.html" class="btn btn-primary btn-sm">Browse Collection</a>
        </div>
      `;
      subtotalEl.textContent = formatCurrency(0);
      if (checkoutBtn) checkoutBtn.disabled = true;
      return;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;

    let subtotal = 0;
    const rows = state.bag
      .map((entry, idx) => {
        const product = getProductById(entry.id);
        if (!product) return "";
        subtotal += product.price * entry.qty;
        return `
          <div class="bag-item">
            <img src="${product.image}" alt="${product.name}">
            <div>
              <div class="bag-item-title">${product.name}</div>
              <div class="bag-item-meta">${entry.size} &middot; ${formatCurrency(product.price)}</div>
              <div class="bag-item-controls">
                <div class="qty-control">
                  <button type="button" class="qty-btn" data-qty-delta="-1" data-idx="${idx}" aria-label="Decrease quantity">&minus;</button>
                  <span class="qty-val">${entry.qty}</span>
                  <button type="button" class="qty-btn" data-qty-delta="1" data-idx="${idx}" aria-label="Increase quantity">+</button>
                </div>
                <button type="button" class="remove-btn" data-remove-idx="${idx}">Remove</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    body.innerHTML = `<div class="bag-items">${rows}</div>`;
    subtotalEl.textContent = formatCurrency(subtotal);
  }

  /* ------------------------------------------------------------------------
     PRODUCT RENDERING & QUICK VIEW MODAL
     ------------------------------------------------------------------------ */
  function createProductCardHTML(product) {
    return `
      <article class="product-card" data-category="${product.category}">
        <div class="product-media">
          <img src="${product.image}" alt="${product.name} — ${product.metal}" loading="lazy">
          <span class="product-badge">${product.badge}</span>
          <button type="button" class="product-quick-btn" data-quickview="${product.id}">Quick View</button>
        </div>
        <div class="product-body">
          <span class="product-category">${product.category}</span>
          <h3 class="product-title">${product.name}</h3>
          <p class="product-material">${product.metal}</p>
          <div class="product-footer">
            <span class="product-price">${formatCurrency(product.price)}</span>
            <button type="button" class="btn btn-primary btn-sm" data-add-bag="${product.id}">Add to Bag</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderHomeFeatured() {
    const container = document.getElementById("featured-products-grid");
    if (!container || !window.AURELIA_PRODUCTS) return;
    const featured = window.AURELIA_PRODUCTS.filter((p) => p.featured).slice(0, 4);
    container.innerHTML = featured.map(createProductCardHTML).join("");
  }

  function renderCatalogProducts() {
    const grid = document.getElementById("catalog-products-grid");
    const countEl = document.getElementById("catalog-count");
    if (!grid || !window.AURELIA_PRODUCTS) return;

    let items = [...window.AURELIA_PRODUCTS];
    if (state.activeCategory !== "All") {
      items = items.filter((p) => p.category === state.activeCategory);
    }

    if (state.sortBy === "price-asc") {
      items.sort((a, b) => a.price - b.price);
    } else if (state.sortBy === "price-desc") {
      items.sort((a, b) => b.price - a.price);
    } else {
      items.sort((a, b) => a.id - b.id);
    }

    grid.innerHTML = items.map(createProductCardHTML).join("");
    if (countEl) {
      countEl.textContent = `Showing ${items.length} of ${window.AURELIA_PRODUCTS.length} pieces`;
    }
  }

  function openQuickView(productId) {
    const product = getProductById(productId);
    const modal = document.getElementById("quickview-modal");
    const backdrop = document.getElementById("modal-backdrop");
    const content = document.getElementById("quickview-content");
    if (!product || !modal || !backdrop || !content) return;

    const sizeOptions = product.sizes
      .map((s) => `<option value="${s}">${s}</option>`)
      .join("");

    content.innerHTML = `
      <div class="quickview-grid">
        <div class="quickview-media">
          <img src="${product.image}" alt="${product.name}">
        </div>
        <div class="quickview-details">
          <button type="button" class="drawer-close quickview-close" id="quickview-close-btn" aria-label="Close quick view">&times;</button>
          <span class="eyebrow">${product.category} &middot; ${product.badge}</span>
          <h2 style="font-size:2rem; margin-bottom:0.4rem;">${product.name}</h2>
          <p class="product-price" style="font-size:1.25rem; margin-bottom:1rem;">${formatCurrency(product.price)}</p>
          <p style="font-size:0.94rem; color:var(--text-secondary);">${product.description}</p>
          <div class="quickview-specs">
            <div class="quickview-spec-row">
              <span class="quickview-spec-label">Metal</span>
              <span>${product.metal}</span>
            </div>
            <div class="quickview-spec-row">
              <span class="quickview-spec-label">Gemstone / Craft</span>
              <span>${product.stone}</span>
            </div>
            <div class="quickview-spec-row">
              <span class="quickview-spec-label">Provenance</span>
              <span>${product.origin}</span>
            </div>
          </div>
          <div class="form-group" style="margin-bottom:1.25rem;">
            <label for="quickview-size-select">Select Size / Length</label>
            <select id="quickview-size-select" class="form-control">
              ${sizeOptions}
            </select>
          </div>
          <button type="button" class="btn btn-primary" id="quickview-add-btn" data-product-id="${product.id}">
            Add to Bag &mdash; ${formatCurrency(product.price)}
          </button>
        </div>
      </div>
    `;

    modal.classList.add("open");
    backdrop.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeQuickView() {
    const modal = document.getElementById("quickview-modal");
    const backdrop = document.getElementById("modal-backdrop");
    if (modal && backdrop) {
      modal.classList.remove("open");
      backdrop.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
  }

  /* ------------------------------------------------------------------------
     CONTACT FORM & NEWSLETTER HANDLERS
     ------------------------------------------------------------------------ */
  function initContactForm() {
    const form = document.getElementById("contact-form");
    const status = document.getElementById("contact-form-status");
    if (!form || !status) return;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = form.querySelector("#full-name")?.value.trim() || "";
      const email = form.querySelector("#email")?.value.trim() || "";
      const inquiry = form.querySelector("#inquiry-type")?.value || "Private Viewing";
      const message = form.querySelector("#message")?.value.trim() || "";

      if (name.length < 2 || !email.includes("@") || message.length < 10) {
        status.className = "form-status error";
        status.textContent =
          "Please provide your name, a valid email address, and a brief note (at least 10 characters).";
        return;
      }

      status.className = "form-status success";
      status.innerHTML = `
        <strong>Thank you, ${name}.</strong> Your <em>${inquiry}</em> inquiry has been recorded for our concierge desk. A specialist will reply to <strong>${email}</strong> within one business day.
      `;
      form.reset();
      showToast("Concierge inquiry received");
    });
  }

  function initNewsletterForms() {
    document.querySelectorAll(".newsletter-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = form.querySelector("input[type='email']");
        const msg = form.parentElement?.querySelector(".newsletter-msg");
        const val = input ? input.value.trim() : "";
        if (!val || !val.includes("@")) {
          if (msg) msg.textContent = "Please enter a valid email address.";
          return;
        }
        if (msg) {
          msg.textContent = "Welcome to the Aurelia private list. Seasonal previews await.";
        }
        if (input) input.value = "";
      });
    });
  }

  /* ------------------------------------------------------------------------
     INITIALIZATION & EVENT DELEGATION
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    renderHomeFeatured();
    renderCatalogProducts();
    renderBag();
    initContactForm();
    initNewsletterForms();

    // Check URL category param (e.g. products.html?category=Rings)
    const params = new URLSearchParams(window.location.search);
    const initialCategory = params.get("category");
    if (initialCategory) {
      const matchingTab = document.querySelector(
        `.filter-tab[data-category="${initialCategory}"]`
      );
      if (matchingTab) {
        state.activeCategory = initialCategory;
        document.querySelectorAll(".filter-tab").forEach((t) => t.classList.remove("active"));
        matchingTab.classList.add("active");
        renderCatalogProducts();
      }
    }

    // Mobile Menu Toggle
    const menuBtn = document.getElementById("mobile-menu-btn");
    const mobileNav = document.getElementById("mobile-nav");
    if (menuBtn && mobileNav) {
      menuBtn.addEventListener("click", () => {
        const isOpen = mobileNav.classList.toggle("open");
        menuBtn.setAttribute("aria-expanded", String(isOpen));
      });
    }

    // Bag Drawer open/close
    document.querySelectorAll("[data-open-bag]").forEach((btn) => {
      btn.addEventListener("click", openBagDrawer);
    });
    document.getElementById("bag-close-btn")?.addEventListener("click", closeBagDrawer);
    document.getElementById("drawer-backdrop")?.addEventListener("click", closeBagDrawer);
    document.getElementById("modal-backdrop")?.addEventListener("click", closeQuickView);

    // Checkout reservation confirmation
    document.getElementById("bag-checkout-btn")?.addEventListener("click", () => {
      if (state.bag.length === 0) return;
      const itemCount = state.bag.reduce((sum, i) => sum + i.qty, 0);
      state.bag = [];
      saveBag();
      renderBag();
      closeBagDrawer();
      showToast(`Reservation request placed for ${itemCount} piece(s). Our salon will confirm shortly.`);
    });

    // Sort select
    document.getElementById("catalog-sort")?.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderCatalogProducts();
    });

    // Global delegated clicks
    document.addEventListener("click", (e) => {
      const filterBtn = e.target.closest(".filter-tab");
      if (filterBtn) {
        state.activeCategory = filterBtn.dataset.category || "All";
        document.querySelectorAll(".filter-tab").forEach((t) => t.classList.remove("active"));
        filterBtn.classList.add("active");
        renderCatalogProducts();
        return;
      }

      const addBtn = e.target.closest("[data-add-bag]");
      if (addBtn) {
        addToBag(addBtn.dataset.addBag);
        return;
      }

      const quickBtn = e.target.closest("[data-quickview]");
      if (quickBtn) {
        openQuickView(quickBtn.dataset.quickview);
        return;
      }

      if (e.target.closest("#quickview-close-btn")) {
        closeQuickView();
        return;
      }

      const qvAddBtn = e.target.closest("#quickview-add-btn");
      if (qvAddBtn) {
        const sizeSelect = document.getElementById("quickview-size-select");
        addToBag(qvAddBtn.dataset.productId, sizeSelect ? sizeSelect.value : undefined);
        closeQuickView();
        return;
      }

      const qtyBtn = e.target.closest("[data-qty-delta]");
      if (qtyBtn) {
        updateBagQty(Number(qtyBtn.dataset.idx), Number(qtyBtn.dataset.qtyDelta));
        return;
      }

      const removeBtn = e.target.closest("[data-remove-idx]");
      if (removeBtn) {
        removeBagItem(Number(removeBtn.dataset.removeIdx));
      }
    });

    // Escape closes overlays
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeBagDrawer();
        closeQuickView();
      }
    });
  });
})();
