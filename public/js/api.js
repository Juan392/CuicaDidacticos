const TOKEN_KEY = 'cuicalli_token';
const USER_KEY = 'cuicalli_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(token, usuario) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(usuario));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function apiRequest(path, { method = 'GET', body = null, auth = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(path, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.error || `Error HTTP ${response.status}`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  getHealth: () => apiRequest('/api/health'),

  // Auth
  login: (correo, password) =>
    apiRequest('/api/auth/login', { method: 'POST', body: { correo, password } }),
  register: (nombre, correo, password) =>
    apiRequest('/api/auth/register', { method: 'POST', body: { nombre, correo, password } }),
  me: () => apiRequest('/api/auth/me', { auth: true }),

  // Productos
  getProductos: (query = {}) => {
    const params = new URLSearchParams();
    if (query.q) params.set('q', query.q);
    if (query.id_proveedor) params.set('id_proveedor', String(query.id_proveedor));
    const qs = params.toString();
    return apiRequest(`/api/productos${qs ? `?${qs}` : ''}`);
  },
  getProductoById: (id) => apiRequest(`/api/productos/${id}`),
  createProducto: (payload) =>
    apiRequest('/api/productos', { method: 'POST', body: payload, auth: true }),
  updateProducto: (id, payload) =>
    apiRequest(`/api/productos/${id}`, { method: 'PUT', body: payload, auth: true }),
  deleteProducto: (id) =>
    apiRequest(`/api/productos/${id}`, { method: 'DELETE', auth: true }),

  // Ofertas
  getOfertas: (todas = false) =>
    apiRequest(`/api/ofertas${todas ? '?todas=true' : ''}`, { auth: true }),
  createOferta: (payload) =>
    apiRequest('/api/ofertas', { method: 'POST', body: payload, auth: true }),
  updateOferta: (id, payload) =>
    apiRequest(`/api/ofertas/${id}`, { method: 'PUT', body: payload, auth: true }),
  deleteOferta: (id) =>
    apiRequest(`/api/ofertas/${id}`, { method: 'DELETE', auth: true }),

  // Proveedores
  getProveedores: (query = {}) => {
    const params = new URLSearchParams();
    if (query.tipo) params.set('tipo', query.tipo);
    if (query.activo !== undefined && query.activo !== '') params.set('activo', String(query.activo));
    const qs = params.toString();
    return apiRequest(`/api/proveedores${qs ? `?${qs}` : ''}`, { auth: true });
  },
  createProveedor: (payload) =>
    apiRequest('/api/proveedores', { method: 'POST', body: payload, auth: true }),
  updateProveedor: (id, payload) =>
    apiRequest(`/api/proveedores/${id}`, { method: 'PUT', body: payload, auth: true }),
  deleteProveedor: (id) =>
    apiRequest(`/api/proveedores/${id}`, { method: 'DELETE', auth: true }),

  // Pedidos
  createPedido: (items) =>
    apiRequest('/api/pedidos', { method: 'POST', body: { items }, auth: true }),
  getMisPedidos: () => apiRequest('/api/pedidos/mios', { auth: true }),
  getAllPedidos: (query = {}) => {
    const params = new URLSearchParams();
    if (query.estado) params.set('estado', query.estado);
    const qs = params.toString();
    return apiRequest(`/api/pedidos${qs ? `?${qs}` : ''}`, { auth: true });
  },
  updateEstadoPedido: (id, estado) =>
    apiRequest(`/api/pedidos/${id}/estado`, { method: 'PATCH', body: { estado }, auth: true })
};
