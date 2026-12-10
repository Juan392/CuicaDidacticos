import { api, clearSession, getStoredUser, getToken, saveSession } from './api.js';

const LOGO_SRC = '/assets/cuicalli-logo.webp';

const PRODUCT_PALETTES = ['#E8EFFD', '#EBF9F4', '#F5EFFE', '#FFF2E8', '#E9F7F9', '#FFF6DC'];
const PRODUCT_IMAGES = [
  { label: 'Set de escritura', url: '/assets/products/writing-set.webp' },
  { label: 'Cuaderno institucional', url: '/assets/products/notebook.webp' },
  { label: 'Calculadora científica', url: '/assets/products/calculator.webp' },
  { label: 'Kit de laboratorio', url: '/assets/products/laboratory-kit.webp' },
  { label: 'Kit de dibujo técnico', url: '/assets/products/drawing-kit.webp' },
  { label: 'Mochila escolar', url: '/assets/products/backpack.webp' }
];

const DEMO_CREDENTIALS = {
  ESTUDIANTE: { correo: 'estudiante@cuicalli.edu.mx', password: 'Estudiante123!' },
  DOCENTE: { correo: 'docente@cuicalli.edu.mx', password: 'Docente123!' },
  ADMIN: { correo: 'admin@cuicalli.edu.mx', password: 'Admin123!' }
};

const state = {
  view: 'catalog',
  user: getStoredUser(),
  docenteDiscountPercent: 15,
  productos: [],
  ofertas: [],
  proveedores: [],
  misPedidos: [],
  allPedidos: [],
  cart: [],
  searchQuery: '',
  catalogFilter: 'ALL',
  catalogSort: 'default',
  adminSearch: '',
  adminFilter: 'ALL',
  authMode: 'login',
  selectedDemoRole: 'ESTUDIANTE',
  mobileMenuOpen: false,
  loading: false,
  modal: null,
  toast: null
};

let toastTimer = null;

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(amount) {
  return `$${Number(amount || 0).toFixed(2)}`;
}

function roundMoney(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

function formatDate(isoOrDate) {
  if (!isoOrDate) return '—';
  const raw = String(isoOrDate);
  const date = raw.length === 10 ? new Date(`${raw}T12:00:00Z`) : new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatFolio(pedido) {
  return `PED-${String(pedido.id_pedido || '').toUpperCase()}`;
}

function hexHashIndex(id, modulo) {
  const parsed = parseInt(String(id || '1'), 16);
  const safe = Number.isFinite(parsed) ? Math.abs(parsed) : 0;
  return safe % modulo;
}

function resolveProductImage(product) {
  const url = product?.imagen_url || '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/assets/products/')) {
    return url;
  }
  return PRODUCT_IMAGES[hexHashIndex(product?.id_producto, PRODUCT_IMAGES.length)].url;
}

function resolveProductColor(product) {
  return PRODUCT_PALETTES[hexHashIndex(product?.id_producto, PRODUCT_PALETTES.length)];
}

function getBestStudentOffer(idProducto) {
  let best = null;
  for (const o of state.ofertas) {
    if (String(o.id_producto) === String(idProducto) && o.vigente !== false && o.activa !== false) {
      if (!best || Number(o.porcentaje_descuento) > Number(best.porcentaje_descuento)) {
        best = o;
      }
    }
  }
  return best;
}

function icon(name, size = 20) {
  const paths = {
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    cart: '<path d="M3 4h2l2 12h10l2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="17" cy="20" r="1"/>',
    package: '<path d="m4 7 8-4 8 4-8 4zM4 7v10l8 4 8-4V7M12 11v10"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    tag: '<path d="M20 13 13 20l-9-9V4h7z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    arrow: '<path d="M5 12h14M14 7l5 5-5 5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    logout: '<path d="M10 17l5-5-5-5M15 12H3M21 19V5a2 2 0 0 0-2-2h-6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    check: '<path d="m5 12 4 4L19 6"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
}

function showToast(title, detail = '') {
  state.toast = { title, detail };
  render();
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toast = null;
    render();
  }, 2800);
}

function cartCount() {
  return state.cart.reduce((sum, item) => sum + item.cantidad, 0);
}

function addToCart(productId) {
  const product = state.productos.find((p) => String(p.id_producto) === String(productId));
  if (!product || product.stock <= 0) {
    showToast('Sin existencias', 'Este material no tiene stock disponible.');
    return;
  }
  const existing = state.cart.find((item) => String(item.id_producto) === String(product.id_producto));
  if (existing) {
    if (existing.cantidad >= product.stock) {
      showToast('Límite de stock', `Solo hay ${product.stock} piezas disponibles.`);
      return;
    }
    existing.cantidad += 1;
  } else {
    state.cart.push({ id_producto: product.id_producto, cantidad: 1 });
  }
  showToast('Agregado al carrito', product.nombre);
}

function updateCartQty(productId, delta) {
  const item = state.cart.find((i) => String(i.id_producto) === String(productId));
  if (!item) return;
  const product = state.productos.find((p) => String(p.id_producto) === String(productId));
  const nextQty = item.cantidad + delta;
  if (nextQty <= 0) {
    state.cart = state.cart.filter((i) => String(i.id_producto) !== String(productId));
  } else if (product && nextQty <= product.stock) {
    item.cantidad = nextQty;
  }
  render();
}

function computeCartSummary() {
  const rol = state.user?.rol || '';
  let subtotal = 0;
  let total = 0;
  const lines = [];

  for (const item of state.cart) {
    const product = state.productos.find((p) => p.id_producto === item.id_producto);
    if (!product) continue;
    const precioBase = roundMoney(product.precio_base);
    const baseLine = roundMoney(precioBase * item.cantidad);
    subtotal = roundMoney(subtotal + baseLine);

    let precioUnitario = precioBase;
    let ofertaPct = 0;
    if (rol === 'ESTUDIANTE') {
      const offer = getBestStudentOffer(product.id_producto);
      if (offer) {
        ofertaPct = Number(offer.porcentaje_descuento);
        precioUnitario = roundMoney(precioBase * (1 - ofertaPct / 100));
      }
      total = roundMoney(total + roundMoney(precioUnitario * item.cantidad));
    }

    lines.push({
      product,
      cantidad: item.cantidad,
      precioBase,
      precioUnitario,
      ofertaPct
    });
  }

  let descuento = 0;
  if (rol === 'DOCENTE') {
    descuento = roundMoney(subtotal * (state.docenteDiscountPercent / 100));
    total = roundMoney(subtotal - descuento);
  } else {
    descuento = roundMoney(subtotal - total);
  }

  return { lines, subtotal, descuento, total };
}

function roleLabel(rol) {
  if (rol === 'ESTUDIANTE') return 'Estudiante';
  if (rol === 'DOCENTE') return 'Docente';
  if (rol === 'ADMIN') return 'Administrador';
  return '';
}

function defaultViewForUser(user) {
  if (!user) return 'catalog';
  if (user.rol === 'ADMIN') return 'admin-products';
  if (user.rol === 'DOCENTE') return 'teacher';
  return 'student';
}

async function navigate(view) {
  state.view = view;
  state.mobileMenuOpen = false;
  state.modal = null;
  state.adminSearch = '';
  state.adminFilter = 'ALL';
  render();
  await loadViewData(view);
}

async function loadViewData(view) {
  state.loading = true;
  render();
  try {
    if (view === 'catalog' || view === 'student' || view === 'teacher') {
      const prodRes = await api.getProductos();
      state.productos = prodRes.productos || [];
      if (view === 'student' && state.user?.rol === 'ESTUDIANTE') {
        const offRes = await api.getOfertas(false);
        state.ofertas = offRes.ofertas || [];
      } else {
        state.ofertas = [];
      }
    } else if (view === 'history' && state.user) {
      const histRes = await api.getMisPedidos();
      state.misPedidos = histRes.pedidos || [];
    } else if (view === 'admin-products' && state.user?.rol === 'ADMIN') {
      const [prodRes, provRes] = await Promise.all([api.getProductos(), api.getProveedores()]);
      state.productos = prodRes.productos || [];
      state.proveedores = provRes.proveedores || [];
    } else if (view === 'admin-suppliers' && state.user?.rol === 'ADMIN') {
      const [provRes, prodRes] = await Promise.all([api.getProveedores(), api.getProductos()]);
      state.proveedores = provRes.proveedores || [];
      state.productos = prodRes.productos || [];
    } else if (view === 'admin-offers' && state.user?.rol === 'ADMIN') {
      const [offRes, prodRes] = await Promise.all([api.getOfertas(true), api.getProductos()]);
      state.ofertas = offRes.ofertas || [];
      state.productos = prodRes.productos || [];
    } else if (view === 'admin-orders' && state.user?.rol === 'ADMIN') {
      const ordRes = await api.getAllPedidos();
      state.allPedidos = ordRes.pedidos || [];
    }
  } catch (err) {
    if (err.status === 401) {
      logout(false);
      showToast('Sesión expirada', 'Inicia sesión nuevamente.');
    } else {
      showToast('Error al cargar datos', err.message);
    }
  } finally {
    state.loading = false;
    render();
  }
}

function logout(notify = true) {
  clearSession();
  state.user = null;
  state.cart = [];
  state.ofertas = [];
  state.misPedidos = [];
  state.allPedidos = [];
  state.modal = null;
  state.view = 'catalog';
  if (notify) showToast('Sesión cerrada', 'Volviste al catálogo público.');
  loadViewData('catalog');
}

/* ==================== RENDER COMPONENTS ==================== */

function renderLogo(compact = false) {
  return `<div class="${compact ? 'logo compact' : 'logo'}"><img src="${LOGO_SRC}" alt="Tecnológico Cuicalli Huixquilucan" /></div>`;
}

function renderHeader() {
  const user = state.user;
  const count = cartCount();
  const isPortal = user && (user.rol === 'ESTUDIANTE' || user.rol === 'DOCENTE');
  const homeView = isPortal ? defaultViewForUser(user) : 'catalog';

  return `
    <header class="topbar">
      <div class="container header-inner">
        <button class="brand-button" data-action="nav" data-view="${homeView}" aria-label="Ir al inicio">${renderLogo()}</button>
        <button class="mobile-menu" data-action="toggle-menu" aria-label="Abrir navegación">
          ${icon(state.mobileMenuOpen ? 'close' : 'menu')}
        </button>
        <nav class="${state.mobileMenuOpen ? 'nav open' : 'nav'}">
          ${
            isPortal
              ? `
                <span class="role-badge"><span></span>${esc(roleLabel(user.rol))}</span>
                <button class="nav-link ${state.view === homeView ? 'active' : ''}" data-action="nav" data-view="${homeView}">
                  ${icon('package', 17)} Catálogo
                </button>
                <button class="nav-link ${state.view === 'history' ? 'active' : ''}" data-action="nav" data-view="history">
                  ${icon('history', 18)} Mis pedidos
                </button>
                <button class="cart-button" data-action="open-cart">
                  ${icon('cart')}<span>Carrito</span>${count > 0 ? `<b>${count}</b>` : ''}
                </button>
                <button class="icon-button" data-action="logout" title="Cerrar sesión">
                  ${icon('logout')}
                </button>
              `
              : `
                <button class="nav-link ${state.view === 'catalog' ? 'active' : ''}" data-action="nav" data-view="catalog">Catálogo</button>
                <button class="login-button" data-action="nav" data-view="login">
                  ${icon('user', 18)} Iniciar sesión
                </button>
              `
          }
        </nav>
      </div>
    </header>
  `;
}

function renderFooter() {
  return `
    <footer>
      <div class="container">
        ${renderLogo()}
        <span>© 2026 Tecnológico Cuicalli Huixquilucan</span>
        <div>
          <a href="#privacidad" data-action="noop">Privacidad</a>
          <a href="#soporte" data-action="noop">Soporte</a>
        </div>
      </div>
    </footer>
  `;
}

function getFilteredProducts() {
  const q = state.searchQuery.trim().toLowerCase();
  let list = state.productos.filter((p) => {
    const matchesSearch =
      !q ||
      p.nombre.toLowerCase().includes(q) ||
      (p.descripcion || '').toLowerCase().includes(q) ||
      (p.proveedor_nombre || '').toLowerCase().includes(q);
    const matchesSupplier =
      state.catalogFilter === 'ALL' || p.proveedor_tipo === state.catalogFilter;
    return matchesSearch && matchesSupplier;
  });

  if (state.catalogSort === 'price-asc') {
    list = [...list].sort((a, b) => Number(a.precio_base) - Number(b.precio_base));
  } else if (state.catalogSort === 'price-desc') {
    list = [...list].sort((a, b) => Number(b.precio_base) - Number(a.precio_base));
  }
  return list;
}

function renderProductCard(product, mode) {
  const basePrice = Number(product.precio_base);
  const imgSrc = resolveProductImage(product);
  const bg = resolveProductColor(product);
  const supplierType = (product.proveedor_tipo || 'ESCUELA').toUpperCase();
  const outOfStock = product.stock <= 0;
  const lowStock = product.stock > 0 && product.stock < 10;

  let priceHtml = `<strong>${money(basePrice)}</strong>`;
  if (mode === 'teacher') {
    const discounted = roundMoney(basePrice * (1 - state.docenteDiscountPercent / 100));
    priceHtml = `
      <div><span class="old-price">${money(basePrice)}</span><strong>${money(discounted)}</strong></div>
      <span class="discount-badge">−${state.docenteDiscountPercent}% Docente</span>
    `;
  } else if (mode === 'student') {
    const offer = getBestStudentOffer(product.id_producto);
    if (offer) {
      const pct = Number(offer.porcentaje_descuento);
      const offerPrice = roundMoney(basePrice * (1 - pct / 100));
      priceHtml = `
        <div><span class="old-price">${money(basePrice)}</span><strong>${money(offerPrice)}</strong></div>
        <span class="discount-badge">−${pct}% Oferta</span>
      `;
    }
  }

  const stockLabel = outOfStock
    ? 'Agotado'
    : lowStock
      ? `Solo ${product.stock} disponibles`
      : `${product.stock} en existencia`;

  return `
    <article class="product-card">
      <div class="product-art" style="background:${bg}; cursor:pointer;" data-action="open-detail" data-id="${product.id_producto}">
        <img src="${esc(imgSrc)}" alt="${esc(product.nombre)}" loading="lazy" />
      </div>
      <div class="product-body">
        <div class="product-meta">
          <span>${esc(product.proveedor_nombre || 'Material didáctico')}</span>
          <span class="supplier ${supplierType.toLowerCase()}">${esc(supplierType)}</span>
        </div>
        <h3>${esc(product.nombre)}</h3>
        <p class="product-desc">${esc(product.descripcion || 'Material didáctico oficial del Tecnológico Cuicalli.')}</p>
        <div class="price-row">${priceHtml}</div>
        <div class="stock">
          <span class="${outOfStock ? 'out' : lowStock ? 'low' : ''}"></span>${stockLabel}
        </div>
        ${
          mode === 'public'
            ? `<button class="outline-button full" data-action="open-detail" data-id="${product.id_producto}">Ver detalle ${icon('arrow', 17)}</button>`
            : `<button class="primary-button full" data-action="add-cart" data-id="${product.id_producto}" ${outOfStock ? 'disabled' : ''}>${icon('cart', 18)} ${outOfStock ? 'Sin existencias' : 'Agregar al carrito'}</button>`
        }
      </div>
    </article>
  `;
}

function renderCatalogView() {
  const list = getFilteredProducts();
  return `
    ${renderHeader()}
    <main>
      <section class="hero">
        <div class="container">
          <div class="eyebrow">Materiales para tu formación</div>
          <h1>Todo lo que necesitas<br />para seguir aprendiendo.</h1>
          <p>Explora materiales didácticos seleccionados para nuestra comunidad tecnológica.</p>
          <form class="search-box" id="catalog-search-form">
            ${icon('search')}
            <input id="catalog-search-input" value="${esc(state.searchQuery)}" placeholder="Buscar cuadernos, manuales, kits, batas..." />
            <button type="submit">Buscar</button>
          </form>
        </div>
      </section>
      <div class="container content">
        <div class="login-notice">
          ${icon('lock', 19)}
          <span><strong>¿Quieres comprar o ver ofertas?</strong> Inicia sesión con tu cuenta institucional.</span>
          <button data-action="nav" data-view="login">Ingresar ${icon('arrow', 16)}</button>
        </div>
        <div class="section-heading">
          <div>
            <span class="endpoint">GET /api/productos</span>
            <h2>Catálogo de materiales</h2>
            <p>${list.length} producto${list.length === 1 ? '' : 's'} disponible${list.length === 1 ? '' : 's'}</p>
          </div>
          <select id="catalog-filter-select" aria-label="Filtrar proveedor">
            <option value="ALL" ${state.catalogFilter === 'ALL' ? 'selected' : ''}>Todos los proveedores</option>
            <option value="ESCUELA" ${state.catalogFilter === 'ESCUELA' ? 'selected' : ''}>Proveedores ESCUELA</option>
            <option value="EXTERNO" ${state.catalogFilter === 'EXTERNO' ? 'selected' : ''}>Proveedores EXTERNO</option>
          </select>
        </div>
        ${
          state.loading && state.productos.length === 0
            ? '<div class="empty-state"><strong>Cargando catálogo...</strong>Consultando materiales desde la API.</div>'
            : list.length === 0
              ? '<div class="empty-state"><strong>Sin resultados</strong>Prueba con otro término de búsqueda o filtro.</div>'
              : `<div class="product-grid">${list.map((p) => renderProductCard(p, 'public')).join('')}</div>`
        }
      </div>
    </main>
    ${renderFooter()}
  `;
}

function renderLoginView() {
  const isRegister = state.authMode === 'register';
  const preset = DEMO_CREDENTIALS[state.selectedDemoRole] || DEMO_CREDENTIALS.ESTUDIANTE;

  return `
    <main class="login-page">
      <button class="back-link" data-action="nav" data-view="catalog">← Volver al catálogo</button>
      <div class="login-card">
        <div class="login-logo">${renderLogo()}<span>Portal de acceso</span></div>
        <span class="endpoint">${isRegister ? 'POST /api/auth/register' : 'POST /api/auth/login'}</span>
        <h1>${isRegister ? 'Crea tu cuenta' : 'Bienvenido de nuevo'}</h1>
        <p>${isRegister ? 'Regístrate como estudiante para ver ofertas vigentes y comprar.' : 'Ingresa con tus credenciales institucionales.'}</p>
        <div id="auth-error-box"></div>
        <form id="auth-form">
          ${
            isRegister
              ? `<label>Nombre completo<input type="text" name="nombre" required minlength="2" placeholder="Ej. Ana Sofía Morales" /></label>`
              : ''
          }
          <label>Correo electrónico
            <input type="email" name="correo" required placeholder="nombre@cuicalli.edu.mx" value="${isRegister ? '' : esc(preset.correo)}" />
          </label>
          <label>Contraseña
            <div class="password-wrap">
              <input type="password" name="password" required minlength="6" placeholder="••••••••" value="${isRegister ? '' : esc(preset.password)}" />
              ${icon('lock', 18)}
            </div>
          </label>
          ${
            !isRegister
              ? `
                <fieldset>
                  <legend>Acceso rápido de prueba (rellena credenciales del seed)</legend>
                  <div class="role-selector">
                    ${[
                      ['ESTUDIANTE', 'Estudiante', 'user'],
                      ['DOCENTE', 'Docente', 'user'],
                      ['ADMIN', 'Admin', 'users']
                    ]
                      .map(
                        ([roleKey, label, ic]) => `
                          <button type="button" class="${state.selectedDemoRole === roleKey ? 'selected' : ''}" data-action="pick-demo-role" data-role="${roleKey}">
                            ${icon(ic, 18)} ${label}
                            <span>${state.selectedDemoRole === roleKey ? icon('check', 12) : ''}</span>
                          </button>
                        `
                      )
                      .join('')}
                  </div>
                </fieldset>
              `
              : ''
          }
          <button type="submit" class="primary-button full login-submit">
            ${isRegister ? 'Registrarme como estudiante' : 'Iniciar sesión'} ${icon('arrow', 18)}
          </button>
        </form>
        <div class="auth-switch">
          ${
            isRegister
              ? '¿Ya tienes cuenta? <button type="button" class="text-link" data-action="switch-auth" data-mode="login">Inicia sesión aquí</button>'
              : '¿Eres estudiante nuevo? <button type="button" class="text-link" data-action="switch-auth" data-mode="register">Crear cuenta</button>'
          }
        </div>
        <small class="secure-note">${icon('lock', 14)} Autenticación segura con JWT y bcrypt</small>
      </div>
    </main>
  `;
}

function renderPortalView(role) {
  const isTeacher = role === 'DOCENTE';
  const list = getFilteredProducts();

  let bannerHtml = '';
  if (isTeacher) {
    bannerHtml = `
      <section class="teacher-benefit">
        <div class="offer-icon">${icon('tag', 27)}</div>
        <div>
          <strong>Beneficio docente activo</strong>
          <p>${state.docenteDiscountPercent}% de descuento institucional en todos los materiales participantes.</p>
        </div>
        <span>Aplicación automática</span>
      </section>
    `;
  } else if (state.ofertas.length > 0) {
    bannerHtml = `
      <div class="offer-banners-stack">
        ${state.ofertas
          .map(
            (o) => `
              <section class="offer-banner">
                <div class="offer-icon">${icon('tag', 28)}</div>
                <div>
                  <span>Oferta de temporada vigente</span>
                  <h2>${esc(o.producto_nombre)}: ${Number(o.porcentaje_descuento)}% de descuento</h2>
                  <p>Precio especial ${money(o.precio_oferta)} (antes ${money(o.precio_base)}) · Vigente hasta el ${formatDate(o.fecha_fin)}</p>
                </div>
                <b>−${Number(o.porcentaje_descuento)}%</b>
              </section>
            `
          )
          .join('')}
      </div>
    `;
  } else {
    bannerHtml = `
      <div class="info-banner">
        ${icon('tag', 18)}
        <span>No hay ofertas de temporada activas en este momento. Revisa el catálogo completo abajo.</span>
      </div>
    `;
  }

  return `
    ${renderHeader()}
    <main>
      <section class="portal-hero">
        <div class="container portal-title">
          <div>
            <span class="greeting">Hola, ${esc(state.user?.nombre || roleLabel(role))}</span>
            <h1>${isTeacher ? 'Materiales con beneficio docente' : 'Encuentra tus materiales'}</h1>
            <p>${isTeacher ? 'Tu descuento institucional se aplica automáticamente en el servidor al confirmar tu pedido.' : 'Aprovecha las ofertas de temporada vigentes y compra de forma segura.'}</p>
          </div>
          <div class="endpoint-stack">
            <span class="endpoint">${isTeacher ? 'POST /api/pedidos' : 'GET /api/ofertas'}</span>
          </div>
        </div>
      </section>
      <div class="container content">
        ${bannerHtml}
        <div class="section-heading">
          <div>
            <h2>Catálogo para ti</h2>
            <p>Precios y existencias en tiempo real desde Supabase</p>
          </div>
          <select id="portal-sort-select" aria-label="Ordenar productos">
            <option value="default" ${state.catalogSort === 'default' ? 'selected' : ''}>Ordenar: Recomendados</option>
            <option value="price-asc" ${state.catalogSort === 'price-asc' ? 'selected' : ''}>Menor precio</option>
            <option value="price-desc" ${state.catalogSort === 'price-desc' ? 'selected' : ''}>Mayor precio</option>
          </select>
        </div>
        ${
          state.loading && state.productos.length === 0
            ? '<div class="empty-state"><strong>Cargando materiales...</strong></div>'
            : `<div class="product-grid">${list.map((p) => renderProductCard(p, isTeacher ? 'teacher' : 'student')).join('')}</div>`
        }
      </div>
    </main>
    ${renderFooter()}
  `;
}

function statusPill(estado) {
  const upper = String(estado || '').toUpperCase();
  if (upper === 'ENTREGADO') return '<span class="status done"><span></span>Entregado</span>';
  if (upper === 'CONFIRMADO') return '<span class="status shipping"><span></span>Confirmado</span>';
  if (upper === 'CANCELADO') return '<span class="status cancelled"><span></span>Cancelado</span>';
  return `<span class="status warning"><span></span>${esc(upper || 'Pendiente')}</span>`;
}

function renderHistoryView() {
  const orders = state.misPedidos;
  return `
    ${renderHeader()}
    <main class="page-bg">
      <div class="container narrow-content">
        <div class="page-title">
          <div>
            <span class="endpoint">GET /api/pedidos/mios</span>
            <h1>Mis pedidos</h1>
            <p>Consulta el estado, descuentos aplicados y detalle de tus compras.</p>
          </div>
          <div class="summary-chip">
            ${icon('package')}
            <span><strong>${orders.length} pedido${orders.length === 1 ? '' : 's'}</strong><small>Historial registrado</small></span>
          </div>
        </div>
        <div class="table-card">
          ${
            state.loading
              ? '<div class="empty-state"><strong>Cargando tus pedidos...</strong></div>'
              : orders.length === 0
                ? `<div class="empty-state"><strong>Aún no tienes pedidos</strong>Agrega materiales a tu carrito desde el catálogo para realizar tu primera compra.<div style="margin-top:16px;"><button class="primary-button" data-action="nav" data-view="${defaultViewForUser(state.user)}">Ir al catálogo</button></div></div>`
                : `
                  <table>
                    <thead>
                      <tr>
                        <th>Folio</th>
                        <th>Fecha</th>
                        <th>Materiales</th>
                        <th>Descuento</th>
                        <th>Total</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${orders
                        .map((o) => {
                          const itemsText = (o.detalles || [])
                            .map((d) => `${d.producto_nombre} × ${d.cantidad}`)
                            .join(', ');
                          return `
                            <tr>
                              <td data-label="Folio"><strong>${esc(formatFolio(o))}</strong></td>
                              <td data-label="Fecha">${esc(formatDate(o.fecha))}</td>
                              <td data-label="Materiales" class="items-cell">${esc(itemsText || '—')}</td>
                              <td data-label="Descuento" class="discount-text">−${money(o.descuento_aplicado)}</td>
                              <td data-label="Total"><strong>${money(o.total)}</strong></td>
                              <td data-label="Estado">${statusPill(o.estado)}</td>
                            </tr>
                          `;
                        })
                        .join('')}
                    </tbody>
                  </table>
                `
          }
        </div>
        <div class="help-card">
          <div>
            <strong>¿Necesitas ayuda con un pedido?</strong>
            <p>Contacta al área de materiales didácticos en materiales@cuicalli.edu.mx</p>
          </div>
          <button class="outline-button" data-action="nav" data-view="${defaultViewForUser(state.user)}">Seguir comprando</button>
        </div>
      </div>
    </main>
  `;
}

/* ==================== ADMIN VIEWS ==================== */

function renderAdminShell(activeView, bodyHtml) {
  const navItems = [
    { id: 'admin-products', label: 'Productos', icon: 'package', endpoint: 'POST · PUT' },
    { id: 'admin-suppliers', label: 'Proveedores', icon: 'users', endpoint: 'GET · POST' },
    { id: 'admin-offers', label: 'Ofertas', icon: 'tag', endpoint: 'GET · POST' },
    { id: 'admin-orders', label: 'Pedidos', icon: 'history', endpoint: 'GET · PATCH' }
  ];

  const initials = (state.user?.nombre || 'AD')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return `
    <div class="admin-layout">
      <aside class="sidebar">
        ${renderLogo()}
        <div class="admin-label">Administración</div>
        <nav>
          ${navItems
            .map(
              (item) => `
                <button class="${activeView === item.id ? 'active' : ''}" data-action="nav" data-view="${item.id}">
                  ${icon(item.icon)}
                  <span>${item.label}<small>${item.endpoint}</small></span>
                </button>
              `
            )
            .join('')}
        </nav>
        <div class="admin-profile">
          <div>${esc(initials)}</div>
          <span><strong>${esc(state.user?.nombre || 'Administrador')}</strong><small>Administrador</small></span>
          <button data-action="logout" title="Cerrar sesión">${icon('logout', 18)}</button>
        </div>
      </aside>
      <div class="admin-main">
        <div class="admin-mobile-bar">
          ${renderLogo(true)}
          <strong>Panel Admin</strong>
          <button data-action="logout" title="Cerrar sesión">${icon('logout')}</button>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;
}

function renderAdminProducts() {
  const q = state.adminSearch.trim().toLowerCase();
  const filtered = state.productos.filter(
    (p) =>
      !q ||
      p.nombre.toLowerCase().includes(q) ||
      (p.proveedor_nombre || '').toLowerCase().includes(q)
  );
  const totalStock = state.productos.reduce((s, p) => s + Number(p.stock || 0), 0);
  const lowCount = state.productos.filter((p) => Number(p.stock) < 10).length;

  const content = `
    <div class="admin-header">
      <div>
        <span class="endpoint">POST /api/productos · PUT /api/productos/:id</span>
        <h1>Productos</h1>
        <p>Gestiona el catálogo de materiales didácticos y sus existencias.</p>
      </div>
      <button class="primary-button" data-action="open-product-form">${icon('plus', 19)} Nuevo material</button>
    </div>
    <div class="admin-stats">
      <div><span>${icon('package')}</span><div><strong>${state.productos.length}</strong><small>Productos registrados</small></div></div>
      <div><span>${icon('cart')}</span><div><strong>${totalStock}</strong><small>Unidades en stock</small></div></div>
      <div><span>${icon('tag')}</span><div><strong>${lowCount}</strong><small>Stock bajo (&lt;10)</small></div></div>
    </div>
    <div class="admin-table-wrap">
      <div class="table-tools">
        <div class="table-search">
          ${icon('search', 18)}
          <input id="admin-search-input" value="${esc(state.adminSearch)}" placeholder="Buscar material o proveedor..." />
        </div>
      </div>
      <table class="admin-table">
        <thead>
          <tr><th>Material</th><th>Proveedor</th><th>Precio</th><th>Stock</th><th>Estado</th><th>Acciones</th></tr>
        </thead>
        <tbody>
          ${
            filtered.length === 0
              ? '<tr><td colspan="6" class="empty-state">No se encontraron materiales.</td></tr>'
              : filtered
                  .map(
                    (p) => `
                      <tr>
                        <td data-label="Material">
                          <div class="material-cell">
                            <span style="background:${resolveProductColor(p)}"><img src="${esc(resolveProductImage(p))}" alt="" /></span>
                            <div><strong>${esc(p.nombre)}</strong><small>ID #${esc(String(p.id_producto).toUpperCase())} · ${esc(p.proveedor_nombre || '')}</small></div>
                          </div>
                        </td>
                        <td data-label="Proveedor"><span class="supplier ${(p.proveedor_tipo || 'escuela').toLowerCase()}">${esc(p.proveedor_tipo || 'ESCUELA')}</span></td>
                        <td data-label="Precio"><strong>${money(p.precio_base)}</strong></td>
                        <td data-label="Stock">${p.stock} pzas.</td>
                        <td data-label="Estado">
                          <span class="status ${p.stock === 0 ? 'cancelled' : p.stock < 10 ? 'warning' : 'done'}">
                            <span></span>${p.stock === 0 ? 'Agotado' : p.stock < 10 ? 'Stock bajo' : 'Activo'}
                          </span>
                        </td>
                        <td data-label="Acciones">
                          <div class="row-actions">
                            <button class="edit-button" data-action="open-product-form" data-id="${p.id_producto}">${icon('edit', 16)} Editar</button>
                            <button class="edit-button danger" data-action="delete-product" data-id="${p.id_producto}">${icon('trash', 15)}</button>
                          </div>
                        </td>
                      </tr>
                    `
                  )
                  .join('')
          }
        </tbody>
      </table>
      <div class="pagination"><span>Mostrando ${filtered.length} de ${state.productos.length} materiales</span></div>
    </div>
  `;

  return renderAdminShell('admin-products', content);
}

function renderAdminSuppliers() {
  const q = state.adminSearch.trim().toLowerCase();
  const filtered = state.proveedores.filter((pr) => {
    const matchesQ = !q || pr.nombre.toLowerCase().includes(q) || pr.contacto.toLowerCase().includes(q);
    const matchesTipo = state.adminFilter === 'ALL' || pr.tipo === state.adminFilter;
    return matchesQ && matchesTipo;
  });

  const internos = state.proveedores.filter((p) => p.tipo === 'ESCUELA').length;
  const externos = state.proveedores.filter((p) => p.tipo === 'EXTERNO').length;

  const content = `
    <div class="admin-header">
      <div>
        <span class="endpoint">GET /api/proveedores · POST /api/proveedores</span>
        <h1>Proveedores</h1>
        <p>Administra proveedores internos de la escuela y externos.</p>
      </div>
      <button class="primary-button" data-action="open-supplier-form">${icon('plus', 19)} Registrar proveedor</button>
    </div>
    <div class="admin-stats">
      <div><span>${icon('users')}</span><div><strong>${state.proveedores.length}</strong><small>Total proveedores</small></div></div>
      <div><span>${icon('package')}</span><div><strong>${internos}</strong><small>Internos (ESCUELA)</small></div></div>
      <div><span>${icon('arrow')}</span><div><strong>${externos}</strong><small>Externos (EXTERNO)</small></div></div>
    </div>
    <div class="admin-table-wrap">
      <div class="table-tools">
        <div class="table-search">
          ${icon('search', 18)}
          <input id="admin-search-input" value="${esc(state.adminSearch)}" placeholder="Buscar proveedor o contacto..." />
        </div>
        <select id="admin-filter-select" class="table-filter-select">
          <option value="ALL" ${state.adminFilter === 'ALL' ? 'selected' : ''}>Todos los tipos</option>
          <option value="ESCUELA" ${state.adminFilter === 'ESCUELA' ? 'selected' : ''}>ESCUELA</option>
          <option value="EXTERNO" ${state.adminFilter === 'EXTERNO' ? 'selected' : ''}>EXTERNO</option>
        </select>
      </div>
      <table class="admin-table">
        <thead>
          <tr><th>Proveedor</th><th>Tipo</th><th>Catálogo</th><th>Contacto</th><th>Estado</th><th>Acciones</th></tr>
        </thead>
        <tbody>
          ${
            filtered.length === 0
              ? '<tr><td colspan="6" class="empty-state">No se encontraron proveedores.</td></tr>'
              : filtered
                  .map((pr) => {
                    const count = state.productos.filter((p) => p.id_proveedor === pr.id_proveedor).length;
                    return `
                      <tr>
                        <td data-label="Proveedor">
                          <div class="supplier-name"><span>${esc(pr.nombre[0] || 'P')}</span><div><strong>${esc(pr.nombre)}</strong><small style="display:block;font-size:10px;color:var(--muted);">ID #${esc(String(pr.id_proveedor).toUpperCase())}</small></div></div>
                        </td>
                        <td data-label="Tipo"><span class="supplier ${pr.tipo.toLowerCase()}">${esc(pr.tipo)}</span></td>
                        <td data-label="Catálogo">${count} material${count === 1 ? '' : 'es'}</td>
                        <td data-label="Contacto">${esc(pr.contacto)}</td>
                        <td data-label="Estado">
                          <span class="status ${pr.activo ? 'done' : 'cancelled'}"><span></span>${pr.activo ? 'Activo' : 'Inactivo'}</span>
                        </td>
                        <td data-label="Acciones">
                          <div class="row-actions">
                            <button class="edit-button" data-action="open-supplier-form" data-id="${pr.id_proveedor}">${icon('edit', 16)} Editar</button>
                            <button class="edit-button danger" data-action="delete-supplier" data-id="${pr.id_proveedor}" title="Desactivar / Eliminar">${icon('trash', 15)}</button>
                          </div>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')
          }
        </tbody>
      </table>
      <div class="pagination"><span>Mostrando ${filtered.length} de ${state.proveedores.length} proveedores</span></div>
    </div>
  `;

  return renderAdminShell('admin-suppliers', content);
}

function renderAdminOffers() {
  const q = state.adminSearch.trim().toLowerCase();
  const filtered = state.ofertas.filter(
    (o) => !q || (o.producto_nombre || '').toLowerCase().includes(q)
  );
  const vigentes = state.ofertas.filter((o) => o.vigente).length;
  const inactivas = state.ofertas.length - vigentes;
  const avgDiscount =
    state.ofertas.length > 0
      ? (state.ofertas.reduce((s, o) => s + Number(o.porcentaje_descuento), 0) / state.ofertas.length).toFixed(1)
      : '0';

  const content = `
    <div class="admin-header">
      <div>
        <span class="endpoint">GET /api/ofertas · POST /api/ofertas</span>
        <h1>Ofertas de temporada</h1>
        <p>Crea y programa descuentos visibles exclusivamente para estudiantes autenticados.</p>
      </div>
      <button class="primary-button" data-action="open-offer-form">${icon('plus', 19)} Nueva oferta</button>
    </div>
    <div class="admin-stats">
      <div><span>${icon('tag')}</span><div><strong>${vigentes}</strong><small>Ofertas vigentes</small></div></div>
      <div><span>${icon('calendar')}</span><div><strong>${inactivas}</strong><small>Inactivas / vencidas</small></div></div>
      <div><span>${icon('arrow')}</span><div><strong>${avgDiscount}%</strong><small>Descuento promedio</small></div></div>
    </div>
    <div class="admin-table-wrap">
      <div class="table-tools">
        <div class="table-search">
          ${icon('search', 18)}
          <input id="admin-search-input" value="${esc(state.adminSearch)}" placeholder="Buscar por material..." />
        </div>
      </div>
      <table class="admin-table">
        <thead>
          <tr><th>Material</th><th>Descuento</th><th>Precio oferta</th><th>Vigencia</th><th>Estado</th><th>Acciones</th></tr>
        </thead>
        <tbody>
          ${
            filtered.length === 0
              ? '<tr><td colspan="6" class="empty-state">No hay ofertas registradas.</td></tr>'
              : filtered
                  .map(
                    (o) => `
                      <tr>
                        <td data-label="Material"><strong>${esc(o.producto_nombre)}</strong><br /><small style="font-size:10px;color:var(--muted);">ID #${esc(String(o.id_oferta).toUpperCase())}</small></td>
                        <td data-label="Descuento"><span class="offer-percent">${Number(o.porcentaje_descuento)}%</span></td>
                        <td data-label="Precio oferta"><strong>${money(o.precio_oferta)}</strong> <span class="old-price">${money(o.precio_base)}</span></td>
                        <td data-label="Vigencia"><span class="date-cell">${icon('calendar', 16)} ${esc(o.fecha_inicio)} — ${esc(o.fecha_fin)}</span></td>
                        <td data-label="Estado">
                          <span class="status ${o.vigente ? 'done' : o.activa ? 'shipping' : 'cancelled'}">
                            <span></span>${o.vigente ? 'Vigente' : o.activa ? 'Fuera de fecha' : 'Inactiva'}
                          </span>
                        </td>
                        <td data-label="Acciones">
                          <div class="row-actions">
                            <button class="edit-button" data-action="open-offer-form" data-id="${o.id_oferta}">${icon('edit', 16)} Editar</button>
                            <button class="edit-button danger" data-action="delete-offer" data-id="${o.id_oferta}">${icon('trash', 15)}</button>
                          </div>
                        </td>
                      </tr>
                    `
                  )
                  .join('')
          }
        </tbody>
      </table>
      <div class="pagination"><span>Mostrando ${filtered.length} de ${state.ofertas.length} ofertas</span></div>
    </div>
  `;

  return renderAdminShell('admin-offers', content);
}

function renderAdminOrders() {
  const q = state.adminSearch.trim().toLowerCase();
  const filtered = state.allPedidos.filter((pe) => {
    const matchesQ =
      !q ||
      formatFolio(pe).toLowerCase().includes(q) ||
      (pe.usuario_nombre || '').toLowerCase().includes(q) ||
      (pe.usuario_correo || '').toLowerCase().includes(q);
    const matchesEstado = state.adminFilter === 'ALL' || pe.estado === state.adminFilter;
    return matchesQ && matchesEstado;
  });

  const totalVentas = state.allPedidos
    .filter((p) => p.estado !== 'CANCELADO')
    .reduce((sum, p) => sum + Number(p.total || 0), 0);

  const content = `
    <div class="admin-header">
      <div>
        <span class="endpoint">GET /api/pedidos · PATCH /api/pedidos/:id/estado</span>
        <h1>Pedidos</h1>
        <p>Supervisa las compras de estudiantes y docentes. Cancelar un pedido restaura el inventario.</p>
      </div>
    </div>
    <div class="admin-stats">
      <div><span>${icon('package')}</span><div><strong>${state.allPedidos.length}</strong><small>Total pedidos</small></div></div>
      <div><span>${icon('check')}</span><div><strong>${state.allPedidos.filter((p) => p.estado === 'ENTREGADO').length}</strong><small>Entregados</small></div></div>
      <div><span>${icon('cart')}</span><div><strong>${money(totalVentas)}</strong><small>Ventas activas</small></div></div>
    </div>
    <div class="admin-table-wrap">
      <div class="table-tools">
        <div class="table-search">
          ${icon('search', 18)}
          <input id="admin-search-input" value="${esc(state.adminSearch)}" placeholder="Buscar folio o comprador..." />
        </div>
        <select id="admin-filter-select" class="table-filter-select">
          <option value="ALL" ${state.adminFilter === 'ALL' ? 'selected' : ''}>Todos los estados</option>
          <option value="CONFIRMADO" ${state.adminFilter === 'CONFIRMADO' ? 'selected' : ''}>CONFIRMADO</option>
          <option value="PENDIENTE" ${state.adminFilter === 'PENDIENTE' ? 'selected' : ''}>PENDIENTE</option>
          <option value="ENTREGADO" ${state.adminFilter === 'ENTREGADO' ? 'selected' : ''}>ENTREGADO</option>
          <option value="CANCELADO" ${state.adminFilter === 'CANCELADO' ? 'selected' : ''}>CANCELADO</option>
        </select>
      </div>
      <table class="admin-table">
        <thead>
          <tr><th>Folio</th><th>Usuario</th><th>Fecha</th><th>Descuento</th><th>Total</th><th>Estado</th></tr>
        </thead>
        <tbody>
          ${
            filtered.length === 0
              ? '<tr><td colspan="6" class="empty-state">No hay pedidos registrados todavía.</td></tr>'
              : filtered
                  .map(
                    (pe) => `
                      <tr>
                        <td data-label="Folio"><strong>${esc(formatFolio(pe))}</strong></td>
                        <td data-label="Usuario">
                          <strong>${esc(pe.usuario_nombre)}</strong><br />
                          <small>${esc(pe.usuario_rol)} · ${esc(pe.usuario_correo)}</small>
                        </td>
                        <td data-label="Fecha">${esc(formatDate(pe.fecha))}</td>
                        <td data-label="Descuento" class="discount-text">−${money(pe.descuento_aplicado)}</td>
                        <td data-label="Total"><strong>${money(pe.total)}</strong></td>
                        <td data-label="Estado">
                          <select class="state-select" data-action="change-order-state" data-id="${pe.id_pedido}" ${pe.estado === 'CANCELADO' ? 'disabled' : ''}>
                            ${['PENDIENTE', 'CONFIRMADO', 'ENTREGADO', 'CANCELADO']
                              .map((st) => `<option value="${st}" ${pe.estado === st ? 'selected' : ''}>${st}</option>`)
                              .join('')}
                          </select>
                        </td>
                      </tr>
                    `
                  )
                  .join('')
          }
        </tbody>
      </table>
      <div class="pagination"><span>Mostrando ${filtered.length} de ${state.allPedidos.length} pedidos</span></div>
    </div>
  `;

  return renderAdminShell('admin-orders', content);
}

/* ==================== MODALS ==================== */

function renderModal() {
  if (!state.modal) return '';

  if (state.modal.type === 'detail') {
    const p = state.modal.product;
    const isBuyer = state.user && (state.user.rol === 'ESTUDIANTE' || state.user.rol === 'DOCENTE');
    return `
      <div class="modal-backdrop" data-action="close-modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <button class="modal-close" data-action="close-modal" aria-label="Cerrar">${icon('close')}</button>
          <div class="product-art" style="background:${resolveProductColor(p)}">
            <img src="${esc(resolveProductImage(p))}" alt="${esc(p.nombre)}" />
          </div>
          <div class="modal-content">
            <span class="supplier ${(p.proveedor_tipo || 'escuela').toLowerCase()}">${esc(p.proveedor_tipo || 'ESCUELA')}</span>
            <h2>${esc(p.nombre)}</h2>
            <p class="modal-category">${esc(p.proveedor_nombre || 'Tec. Cuicalli')} · Clave MAT-${esc(String(p.id_producto).toUpperCase())}</p>
            <p>${esc(p.descripcion || 'Material seleccionado por el Tecnológico Cuicalli para apoyar tus actividades académicas.')}</p>
            <div class="modal-specs">
              <div><small>Precio base</small><strong>${money(p.precio_base)} MXN</strong></div>
              <div><small>Disponibilidad</small><strong>${p.stock} piezas</strong></div>
            </div>
            ${
              isBuyer
                ? `<button class="primary-button full" data-action="add-cart-from-modal" data-id="${p.id_producto}" ${p.stock <= 0 ? 'disabled' : ''}>${icon('cart', 18)} Agregar al carrito</button>`
                : `
                  <div class="info-banner">${icon('lock', 18)}<span>Inicia sesión para comprar y consultar ofertas de temporada.</span></div>
                  <button class="primary-button full" data-action="nav" data-view="login">Iniciar sesión ${icon('arrow', 17)}</button>
                `
            }
          </div>
        </div>
      </div>
    `;
  }

  if (state.modal.type === 'cart') {
    const { lines, subtotal, descuento, total } = computeCartSummary();
    const rol = state.user?.rol;
    return `
      <div class="modal-backdrop" data-action="close-modal-backdrop">
        <div class="modal modal-single" role="dialog" aria-modal="true">
          <button class="modal-close" data-action="close-modal" aria-label="Cerrar">${icon('close')}</button>
          <div class="modal-content">
            <span class="endpoint">POST /api/pedidos</span>
            <h2>Tu carrito</h2>
            <p class="modal-category">${rol === 'DOCENTE' ? `Descuento institucional automático del ${state.docenteDiscountPercent}%` : 'Ofertas de temporada vigentes aplicadas automáticamente'}</p>
            <div id="modal-error-box"></div>
            ${
              lines.length === 0
                ? '<div class="empty-state"><strong>Tu carrito está vacío</strong>Agrega materiales desde el catálogo para confirmar tu pedido.</div>'
                : `
                  <div class="cart-items">
                    ${lines
                      .map(
                        (line) => `
                          <div class="cart-item">
                            <img src="${esc(resolveProductImage(line.product))}" alt="" />
                            <div class="cart-item-info">
                              <strong>${esc(line.product.nombre)}</strong>
                              <small>
                                ${line.ofertaPct > 0 ? `${money(line.precioUnitario)} (−${line.ofertaPct}%)` : money(line.precioBase)} c/u
                              </small>
                            </div>
                            <div class="qty-controls">
                              <button type="button" data-action="cart-dec" data-id="${line.product.id_producto}">−</button>
                              <span>${line.cantidad}</span>
                              <button type="button" data-action="cart-inc" data-id="${line.product.id_producto}">+</button>
                            </div>
                          </div>
                        `
                      )
                      .join('')}
                  </div>
                  <div class="cart-summary">
                    <div><span>Subtotal</span><span>${money(subtotal)}</span></div>
                    <div class="discount-text">
                      <span>${rol === 'DOCENTE' ? `Descuento docente (${state.docenteDiscountPercent}%)` : 'Descuento por ofertas'}</span>
                      <span>−${money(descuento)}</span>
                    </div>
                    <div class="cart-total"><span>Total a pagar</span><span>${money(total)} MXN</span></div>
                  </div>
                  <div class="modal-actions">
                    <button type="button" class="outline-button" data-action="close-modal">Seguir viendo</button>
                    <button type="button" class="primary-button" id="confirm-order-btn" data-action="submit-order">
                      ${icon('check', 17)} Confirmar compra
                    </button>
                  </div>
                `
            }
          </div>
        </div>
      </div>
    `;
  }

  if (state.modal.type === 'product-form') {
    const p = state.modal.product || null;
    const isEdit = Boolean(p);
    return `
      <div class="modal-backdrop" data-action="close-modal-backdrop">
        <div class="modal modal-single" role="dialog" aria-modal="true">
          <button class="modal-close" data-action="close-modal" aria-label="Cerrar">${icon('close')}</button>
          <div class="modal-content">
            <span class="endpoint">${isEdit ? `PUT /api/productos/${p.id_producto}` : 'POST /api/productos'}</span>
            <h2>${isEdit ? 'Editar material' : 'Nuevo material'}</h2>
            <div id="modal-error-box"></div>
            <form id="product-crud-form" class="form-stack" data-id="${p ? p.id_producto : ''}">
              <label class="form-field">Nombre
                <input name="nombre" required value="${esc(p?.nombre || '')}" placeholder="Ej. Cuaderno de prácticas" />
              </label>
              <label class="form-field">Descripción
                <textarea name="descripcion" rows="2" placeholder="Descripción breve del material">${esc(p?.descripcion || '')}</textarea>
              </label>
              <div class="form-grid-2">
                <label class="form-field">Precio base (MXN)
                  <input type="number" step="0.01" min="0" name="precio_base" required value="${p ? Number(p.precio_base) : ''}" />
                </label>
                <label class="form-field">Stock
                  <input type="number" step="1" min="0" name="stock" required value="${p ? p.stock : 10}" />
                </label>
              </div>
              <label class="form-field">Proveedor
                <select name="id_proveedor" required>
                  ${state.proveedores
                    .filter((pr) => pr.activo || (p && pr.id_proveedor === p.id_proveedor))
                    .map(
                      (pr) =>
                        `<option value="${pr.id_proveedor}" ${p && p.id_proveedor === pr.id_proveedor ? 'selected' : ''}>${esc(pr.nombre)} (${pr.tipo})</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label class="form-field">Imagen del catálogo
                <select name="imagen_url">
                  ${PRODUCT_IMAGES.map(
                    (img) => `<option value="${img.url}" ${resolveProductImage(p) === img.url ? 'selected' : ''}>${img.label}</option>`
                  ).join('')}
                </select>
              </label>
              <div class="modal-actions">
                <button type="button" class="outline-button" data-action="close-modal">Cancelar</button>
                <button type="submit" class="primary-button">${isEdit ? 'Guardar cambios' : 'Crear material'}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  if (state.modal.type === 'supplier-form') {
    const pr = state.modal.supplier || null;
    const isEdit = Boolean(pr);
    return `
      <div class="modal-backdrop" data-action="close-modal-backdrop">
        <div class="modal modal-single" role="dialog" aria-modal="true">
          <button class="modal-close" data-action="close-modal" aria-label="Cerrar">${icon('close')}</button>
          <div class="modal-content">
            <span class="endpoint">${isEdit ? `PUT /api/proveedores/${pr.id_proveedor}` : 'POST /api/proveedores'}</span>
            <h2>${isEdit ? 'Editar proveedor' : 'Registrar proveedor'}</h2>
            <div id="modal-error-box"></div>
            <form id="supplier-crud-form" class="form-stack" data-id="${pr ? pr.id_proveedor : ''}">
              <label class="form-field">Nombre del proveedor
                <input name="nombre" required value="${esc(pr?.nombre || '')}" placeholder="Ej. Papelería Institucional" />
              </label>
              <label class="form-field">Contacto (correo / teléfono)
                <input name="contacto" required value="${esc(pr?.contacto || '')}" placeholder="contacto@ejemplo.mx | 55-0000-0000" />
              </label>
              <div class="form-grid-2">
                <label class="form-field">Tipo
                  <select name="tipo" required>
                    <option value="ESCUELA" ${!pr || pr.tipo === 'ESCUELA' ? 'selected' : ''}>ESCUELA</option>
                    <option value="EXTERNO" ${pr?.tipo === 'EXTERNO' ? 'selected' : ''}>EXTERNO</option>
                  </select>
                </label>
                <label class="form-field">Estado
                  <select name="activo">
                    <option value="true" ${!pr || pr.activo ? 'selected' : ''}>Activo</option>
                    <option value="false" ${pr && !pr.activo ? 'selected' : ''}>Inactivo</option>
                  </select>
                </label>
              </div>
              <div class="modal-actions">
                <button type="button" class="outline-button" data-action="close-modal">Cancelar</button>
                <button type="submit" class="primary-button">${isEdit ? 'Guardar cambios' : 'Registrar'}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  if (state.modal.type === 'offer-form') {
    const o = state.modal.offer || null;
    const isEdit = Boolean(o);
    const today = new Date().toISOString().slice(0, 10);
    const plus30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

    return `
      <div class="modal-backdrop" data-action="close-modal-backdrop">
        <div class="modal modal-single" role="dialog" aria-modal="true">
          <button class="modal-close" data-action="close-modal" aria-label="Cerrar">${icon('close')}</button>
          <div class="modal-content">
            <span class="endpoint">${isEdit ? `PUT /api/ofertas/${o.id_oferta}` : 'POST /api/ofertas'}</span>
            <h2>${isEdit ? 'Editar oferta' : 'Nueva oferta de temporada'}</h2>
            <div id="modal-error-box"></div>
            <form id="offer-crud-form" class="form-stack" data-id="${o ? o.id_oferta : ''}">
              ${
                !isEdit
                  ? `
                    <label class="form-field">Material didáctico
                      <select name="id_producto" required>
                        ${state.productos
                          .map((p) => `<option value="${p.id_producto}">${esc(p.nombre)} (${money(p.precio_base)})</option>`)
                          .join('')}
                      </select>
                    </label>
                  `
                  : `<p class="modal-category">Material: <strong>${esc(o.producto_nombre)}</strong></p>`
              }
              <div class="form-grid-2">
                <label class="form-field">Descuento (%)
                  <input type="number" step="0.5" min="1" max="100" name="porcentaje_descuento" required value="${o ? Number(o.porcentaje_descuento) : 15}" />
                </label>
                <label class="form-field">Estado
                  <select name="activa">
                    <option value="true" ${!o || o.activa ? 'selected' : ''}>Activa</option>
                    <option value="false" ${o && !o.activa ? 'selected' : ''}>Inactiva</option>
                  </select>
                </label>
              </div>
              <div class="form-grid-2">
                <label class="form-field">Fecha inicio
                  <input type="date" name="fecha_inicio" required value="${esc(o?.fecha_inicio || today)}" />
                </label>
                <label class="form-field">Fecha fin
                  <input type="date" name="fecha_fin" required value="${esc(o?.fecha_fin || plus30)}" />
                </label>
              </div>
              <div class="modal-actions">
                <button type="button" class="outline-button" data-action="close-modal">Cancelar</button>
                <button type="submit" class="primary-button">${isEdit ? 'Guardar cambios' : 'Publicar oferta'}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  return '';
}

function renderToast() {
  if (!state.toast) return '';
  return `
    <div class="toast" role="status">
      <span>${icon('check', 15)}</span>
      <div>
        <strong>${esc(state.toast.title)}</strong>
        ${state.toast.detail ? `<small>${esc(state.toast.detail)}</small>` : ''}
      </div>
    </div>
  `;
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;

  let pageHtml = '';
  if (state.view === 'login') pageHtml = renderLoginView();
  else if (state.view === 'student') pageHtml = renderPortalView('ESTUDIANTE');
  else if (state.view === 'teacher') pageHtml = renderPortalView('DOCENTE');
  else if (state.view === 'history') pageHtml = renderHistoryView();
  else if (state.view === 'admin-products') pageHtml = renderAdminProducts();
  else if (state.view === 'admin-suppliers') pageHtml = renderAdminSuppliers();
  else if (state.view === 'admin-offers') pageHtml = renderAdminOffers();
  else if (state.view === 'admin-orders') pageHtml = renderAdminOrders();
  else pageHtml = renderCatalogView();

  root.innerHTML = `${pageHtml}${renderModal()}${renderToast()}`;
  bindDynamicInputs();
}

function bindDynamicInputs() {
  const searchForm = document.getElementById('catalog-search-form');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('catalog-search-input');
      state.searchQuery = input ? input.value : '';
      render();
    });
  }

  const searchInput = document.getElementById('catalog-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const nextInput = document.getElementById('catalog-search-input');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(pos, pos);
      }
    });
  }

  const filterSelect = document.getElementById('catalog-filter-select');
  if (filterSelect) {
    filterSelect.addEventListener('change', (e) => {
      state.catalogFilter = e.target.value;
      render();
    });
  }

  const sortSelect = document.getElementById('portal-sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.catalogSort = e.target.value;
      render();
    });
  }

  const adminSearch = document.getElementById('admin-search-input');
  if (adminSearch) {
    adminSearch.addEventListener('input', (e) => {
      state.adminSearch = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const nextInput = document.getElementById('admin-search-input');
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(pos, pos);
      }
    });
  }

  const adminFilter = document.getElementById('admin-filter-select');
  if (adminFilter) {
    adminFilter.addEventListener('change', (e) => {
      state.adminFilter = e.target.value;
      render();
    });
  }

  const authForm = document.getElementById('auth-form');
  if (authForm) {
    authForm.addEventListener('submit', handleAuthSubmit);
  }

  const prodForm = document.getElementById('product-crud-form');
  if (prodForm) {
    prodForm.addEventListener('submit', handleProductSubmit);
  }

  const suppForm = document.getElementById('supplier-crud-form');
  if (suppForm) {
    suppForm.addEventListener('submit', handleSupplierSubmit);
  }

  const offerForm = document.getElementById('offer-crud-form');
  if (offerForm) {
    offerForm.addEventListener('submit', handleOfferSubmit);
  }
}

/* ==================== FORM & ACTION HANDLERS ==================== */

async function handleAuthSubmit(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const errorBox = document.getElementById('auth-error-box');
  if (errorBox) errorBox.innerHTML = '';

  try {
    let res;
    if (state.authMode === 'register') {
      res = await api.register(fd.get('nombre'), fd.get('correo'), fd.get('password'));
    } else {
      res = await api.login(fd.get('correo'), fd.get('password'));
    }
    saveSession(res.token, res.usuario);
    state.user = res.usuario;
    state.authMode = 'login';
    showToast(`Bienvenido, ${res.usuario.nombre}`, `Sesión iniciada como ${roleLabel(res.usuario.rol)}`);
    await navigate(defaultViewForUser(res.usuario));
  } catch (err) {
    if (errorBox) {
      errorBox.innerHTML = `<div class="alert-error">${esc(err.message)}</div>`;
    }
  }
}

async function handleProductSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const id = form.dataset.id;
  const fd = new FormData(form);
  const errorBox = document.getElementById('modal-error-box');
  if (errorBox) errorBox.innerHTML = '';

  const payload = {
    nombre: fd.get('nombre'),
    descripcion: fd.get('descripcion'),
    precio_base: Number(fd.get('precio_base')),
    stock: Number(fd.get('stock')),
    id_proveedor: String(fd.get('id_proveedor')),
    imagen_url: fd.get('imagen_url')
  };

  try {
    if (id) {
      await api.updateProducto(id, payload);
      showToast('Material actualizado', payload.nombre);
    } else {
      await api.createProducto(payload);
      showToast('Material creado', payload.nombre);
    }
    state.modal = null;
    await loadViewData('admin-products');
  } catch (err) {
    if (errorBox) errorBox.innerHTML = `<div class="alert-error">${esc(err.message)}</div>`;
  }
}

async function handleSupplierSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const id = form.dataset.id;
  const fd = new FormData(form);
  const errorBox = document.getElementById('modal-error-box');
  if (errorBox) errorBox.innerHTML = '';

  const payload = {
    nombre: fd.get('nombre'),
    contacto: fd.get('contacto'),
    tipo: fd.get('tipo'),
    activo: fd.get('activo') === 'true'
  };

  try {
    if (id) {
      await api.updateProveedor(id, payload);
      showToast('Proveedor actualizado', payload.nombre);
    } else {
      await api.createProveedor(payload);
      showToast('Proveedor registrado', payload.nombre);
    }
    state.modal = null;
    await loadViewData('admin-suppliers');
  } catch (err) {
    if (errorBox) errorBox.innerHTML = `<div class="alert-error">${esc(err.message)}</div>`;
  }
}

async function handleOfferSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const id = form.dataset.id;
  const fd = new FormData(form);
  const errorBox = document.getElementById('modal-error-box');
  if (errorBox) errorBox.innerHTML = '';

  const payload = {
    porcentaje_descuento: Number(fd.get('porcentaje_descuento')),
    fecha_inicio: fd.get('fecha_inicio'),
    fecha_fin: fd.get('fecha_fin'),
    activa: fd.get('activa') === 'true'
  };
  if (!id) {
    payload.id_producto = String(fd.get('id_producto'));
  }

  try {
    if (id) {
      await api.updateOferta(id, payload);
      showToast('Oferta actualizada', `${payload.porcentaje_descuento}% de descuento`);
    } else {
      await api.createOferta(payload);
      showToast('Oferta publicada', `${payload.porcentaje_descuento}% de descuento`);
    }
    state.modal = null;
    await loadViewData('admin-offers');
  } catch (err) {
    if (errorBox) errorBox.innerHTML = `<div class="alert-error">${esc(err.message)}</div>`;
  }
}

async function handleCheckout() {
  const errorBox = document.getElementById('modal-error-box');
  const btn = document.getElementById('confirm-order-btn');
  if (errorBox) errorBox.innerHTML = '';
  if (btn) btn.disabled = true;

  try {
    const res = await api.createPedido(state.cart);
    state.cart = [];
    state.modal = null;
    showToast(
      `Pedido ${formatFolio(res.pedido)} confirmado`,
      `Total: ${money(res.pedido.total)} (ahorro: ${money(res.pedido.descuento_aplicado)})`
    );
    await navigate('history');
  } catch (err) {
    if (errorBox) errorBox.innerHTML = `<div class="alert-error">${esc(err.message)}</div>`;
    if (btn) btn.disabled = false;
  }
}

document.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;

  if (action === 'noop') {
    e.preventDefault();
    return;
  }
  if (action === 'nav') {
    await navigate(target.dataset.view);
    return;
  }
  if (action === 'toggle-menu') {
    state.mobileMenuOpen = !state.mobileMenuOpen;
    render();
    return;
  }
  if (action === 'logout') {
    logout(true);
    return;
  }
  if (action === 'pick-demo-role') {
    state.selectedDemoRole = target.dataset.role;
    render();
    return;
  }
  if (action === 'switch-auth') {
    state.authMode = target.dataset.mode;
    render();
    return;
  }
  if (action === 'close-modal') {
    state.modal = null;
    render();
    return;
  }
  if (action === 'close-modal-backdrop' && e.target === target) {
    state.modal = null;
    render();
    return;
  }
  if (action === 'open-detail') {
    const id = target.dataset.id;
    try {
      const res = await api.getProductoById(id);
      state.modal = { type: 'detail', product: res.producto };
      render();
    } catch (err) {
      showToast('Error', err.message);
    }
    return;
  }
  if (action === 'add-cart') {
    addToCart(target.dataset.id);
    return;
  }
  if (action === 'add-cart-from-modal') {
    state.modal = null;
    addToCart(target.dataset.id);
    return;
  }
  if (action === 'open-cart') {
    state.modal = { type: 'cart' };
    render();
    return;
  }
  if (action === 'cart-inc') {
    updateCartQty(target.dataset.id, 1);
    return;
  }
  if (action === 'cart-dec') {
    updateCartQty(target.dataset.id, -1);
    return;
  }
  if (action === 'submit-order') {
    await handleCheckout();
    return;
  }
  if (action === 'open-product-form') {
    const id = target.dataset.id || null;
    const product = id ? state.productos.find((p) => String(p.id_producto) === String(id)) : null;
    state.modal = { type: 'product-form', product };
    render();
    return;
  }
  if (action === 'delete-product') {
    const id = target.dataset.id;
    if (!confirm('¿Eliminar este material didáctico?')) return;
    try {
      await api.deleteProducto(id);
      showToast('Material eliminado');
      await loadViewData('admin-products');
    } catch (err) {
      showToast('No se pudo eliminar', err.message);
    }
    return;
  }
  if (action === 'open-supplier-form') {
    const id = target.dataset.id || null;
    const supplier = id ? state.proveedores.find((p) => String(p.id_proveedor) === String(id)) : null;
    state.modal = { type: 'supplier-form', supplier };
    render();
    return;
  }
  if (action === 'delete-supplier') {
    const id = target.dataset.id;
    if (!confirm('¿Eliminar o desactivar este proveedor?')) return;
    try {
      const res = await api.deleteProveedor(id);
      showToast(res.desactivado ? 'Proveedor desactivado' : 'Proveedor eliminado', res.mensaje);
      await loadViewData('admin-suppliers');
    } catch (err) {
      showToast('Error', err.message);
    }
    return;
  }
  if (action === 'open-offer-form') {
    const id = target.dataset.id || null;
    const offer = id ? state.ofertas.find((o) => String(o.id_oferta) === String(id)) : null;
    state.modal = { type: 'offer-form', offer };
    render();
    return;
  }
  if (action === 'delete-offer') {
    const id = target.dataset.id;
    if (!confirm('¿Eliminar esta oferta de temporada?')) return;
    try {
      await api.deleteOferta(id);
      showToast('Oferta eliminada');
      await loadViewData('admin-offers');
    } catch (err) {
      showToast('Error', err.message);
    }
  }
});

document.addEventListener('change', async (e) => {
  const select = e.target.closest('[data-action="change-order-state"]');
  if (!select) return;
  const id = select.dataset.id;
  const estado = select.value;
  try {
    await api.updateEstadoPedido(id, estado);
    showToast('Estado actualizado', `Pedido #${String(id).toUpperCase()} → ${estado}`);
    await loadViewData('admin-orders');
  } catch (err) {
    showToast('Error al actualizar', err.message);
    await loadViewData('admin-orders');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.modal) {
    state.modal = null;
    render();
  }
});

/* ==================== BOOTSTRAP ==================== */

async function bootstrap() {
  try {
    const health = await api.getHealth();
    if (typeof health.descuento_docente_porcentaje === 'number') {
      state.docenteDiscountPercent = health.descuento_docente_porcentaje;
    }
  } catch {
    // Usar porcentaje por defecto (15%)
  }

  if (getToken()) {
    try {
      const meRes = await api.me();
      state.user = meRes.usuario;
      saveSession(getToken(), meRes.usuario);
      await navigate(defaultViewForUser(state.user));
      return;
    } catch {
      clearSession();
      state.user = null;
    }
  }

  await navigate('catalog');
}

bootstrap();
