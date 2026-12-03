import { useEffect, useState } from 'react'
import { ArrowLeft, Boxes, Eye, Image, LayoutDashboard, LogOut, PackagePlus, ShoppingCart, Trash2, X } from 'lucide-react'
import './admin.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const statusOptions = {
  pendente: ['pendente', 'enviado', 'cancelado'],
  enviado: ['enviado', 'concluído', 'cancelado'],
  concluído: ['concluído'],
  cancelado: ['cancelado'],
}
const emptyProduct = {
  reference: '', name: '', category: '', description: '', price: '', image: '', featured: false,
  variants: [{ size: '', color: '', stock: 0 }],
}
const defaultHero = { eyebrow: 'Conforto para todos os momentos', title: 'Vista-se de carinho, durma com conforto.', description: 'Peças escolhidas para transformar sua rotina em momentos mais leves e especiais.', buttonText: 'Conhecer coleção', image: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1000&q=85', imageEyebrow: 'Nova coleção', imageTitle: 'Essência', imageSubtitle: 'Delicadeza em cada detalhe' }

export default function AdminPanel({ onClose }) {
  const [token, setToken] = useState(() => localStorage.getItem('giacomoni-admin-token') || '')
  const [admin, setAdmin] = useState(null)
  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [setupRequired, setSetupRequired] = useState(false)
  const [setupChecked, setSetupChecked] = useState(false)
  const [setupForm, setSetupForm] = useState({ name: '', email: '', password: '', setupCode: '' })
  const [loginError, setLoginError] = useState('')
  const [tab, setTab] = useState('dashboard')
  const [stats, setStats] = useState(null)
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [orderFilters, setOrderFilters] = useState({ search: '', status: '', date: '' })
  const [productForm, setProductForm] = useState(emptyProduct)
  const [editingId, setEditingId] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [heroForm, setHeroForm] = useState(defaultHero)

  async function api(path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
    const data = response.status === 204 ? null : await response.json()
    if (response.status === 401) {
      logout()
      throw new Error('Sua sessão expirou. Entre novamente.')
    }
    if (!response.ok) throw new Error(data?.message || 'Não foi possível concluir a operação.')
    return data
  }

  useEffect(() => {
    if (token) { setSetupChecked(true); return }
    fetch(`${API_URL}/api/auth/setup-status`)
      .then((response) => response.json().then((data) => ({ response, data })))
      .then(({ response, data }) => {
        if (!response.ok) throw new Error(data.message || 'Não foi possível verificar a configuração.')
        setSetupRequired(Boolean(data.setupRequired))
      })
      .catch((error) => setLoginError(error.message))
      .finally(() => setSetupChecked(true))
  }, [token])

  useEffect(() => {
    if (!token) return
    api('/api/auth/me')
      .then((data) => setAdmin(data.admin))
      .catch((error) => setLoginError(error.message))
  }, [token])

  useEffect(() => {
    if (!admin) return
    loadDashboard()
    loadProducts()
    loadOrders()
    loadHero()
  }, [admin])

  async function login(event) {
    event.preventDefault()
    setLoading(true)
    setLoginError('')
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Não foi possível entrar.')
      localStorage.setItem('giacomoni-admin-token', data.token)
      setToken(data.token)
      setAdmin(data.admin)
    } catch (error) {
      setLoginError(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function createFirstAdmin(event) {
    event.preventDefault()
    setLoading(true)
    setLoginError('')
    try {
      const response = await fetch(`${API_URL}/api/auth/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(setupForm),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Não foi possível criar o primeiro acesso.')
      localStorage.setItem('giacomoni-admin-token', data.token)
      setToken(data.token)
      setAdmin(data.admin)
      setSetupRequired(false)
    } catch (error) {
      setLoginError(error.message)
    } finally {
      setLoading(false)
    }
  }

  function logout() {
    localStorage.removeItem('giacomoni-admin-token')
    setToken('')
    setAdmin(null)
  }

  async function loadDashboard() {
    try { setStats(await api('/api/admin/stats')) } catch (error) { setMessage(error.message) }
  }

  async function loadProducts() {
    try {
      const data = await api('/api/products?limit=100')
      setProducts(data.products || data)
    } catch (error) { setMessage(error.message) }
  }

  async function loadOrders(filters = orderFilters) {
    try {
      const params = new URLSearchParams({ limit: '100' })
      if (filters.search.trim()) params.set('search', filters.search.trim())
      if (filters.status) params.set('status', filters.status)
      if (filters.date) params.set('date', filters.date)
      const data = await api(`/api/orders?${params}`)
      setOrders(data.orders || [])
    } catch (error) { setMessage(error.message) }
  }

  async function loadHero() {
    try { const data = await api('/api/site-content/hero'); setHeroForm({ ...defaultHero, ...data.hero }) } catch (error) { setMessage(error.message) }
  }

  function chooseHeroImage(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return setMessage('Selecione um arquivo de imagem.')
    if (file.size > 700 * 1024) return setMessage('A imagem deve ter no máximo 700 KB. Comprima a foto antes de enviar.')
    const reader = new FileReader()
    reader.onload = () => setHeroForm((current) => ({ ...current, image: reader.result }))
    reader.readAsDataURL(file)
  }

  async function saveHero(event) {
    event.preventDefault(); setLoading(true); setMessage('')
    try {
      const data = await api('/api/site-content/hero', { method: 'PUT', body: JSON.stringify(heroForm) })
      setHeroForm({ ...defaultHero, ...data.hero }); setMessage('Banner principal atualizado com sucesso.')
    } catch (error) { setMessage(error.message) } finally { setLoading(false) }
  }

  function changeProduct(event) {
    const { name, value, type, checked } = event.target
    setProductForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  function changeVariant(index, field, value) {
    setProductForm((current) => ({
      ...current,
      variants: current.variants.map((variant, currentIndex) =>
        currentIndex === index ? { ...variant, [field]: field === 'stock' ? Number(value) : value } : variant,
      ),
    }))
  }

  function editProduct(product) {
    setEditingId(product._id)
    setProductForm({
      reference: product.reference || '',
      name: product.name,
      category: product.category,
      description: product.description,
      price: product.price,
      image: product.image,
      featured: product.featured,
      variants: product.variants.length ? product.variants : [{ size: '', color: '', stock: 0 }],
    })
    setTab('productForm')
  }

  async function saveProduct(event) {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const payload = {
        ...productForm,
        price: Number(productForm.price),
        variants: productForm.variants.filter((variant) => variant.size && variant.color),
      }
      await api(editingId ? `/api/products/${editingId}` : '/api/products', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
      setMessage(editingId ? 'Produto atualizado com sucesso.' : 'Produto cadastrado com sucesso.')
      setProductForm(emptyProduct)
      setEditingId(null)
      setTab('products')
      await Promise.all([loadProducts(), loadDashboard()])
    } catch (error) {
      setMessage(error.message)
    } finally { setLoading(false) }
  }

  async function deactivateProduct(product) {
    if (!window.confirm(`Desativar ${product.name}?`)) return
    try {
      await api(`/api/products/${product._id}`, { method: 'DELETE' })
      setMessage('Produto desativado.')
      await Promise.all([loadProducts(), loadDashboard()])
    } catch (error) { setMessage(error.message) }
  }

  async function changeOrderStatus(orderId, status) {
    try {
      await api(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setMessage('Status do pedido atualizado.')
      setSelectedOrder(null)
      await Promise.all([loadOrders(), loadDashboard(), loadProducts()])
    } catch (error) { setMessage(error.message) }
  }

  function applyOrderFilters(event) {
    event.preventDefault()
    loadOrders(orderFilters)
  }

  function clearOrderFilters() {
    const emptyFilters = { search: '', status: '', date: '' }
    setOrderFilters(emptyFilters)
    loadOrders(emptyFilters)
  }

  if (!admin) {
    if (!setupChecked) return <main className="admin-login"><form><p>Verificando a configuração...</p></form></main>
    if (setupRequired) return <main className="admin-login"><form onSubmit={createFirstAdmin}><button type="button" className="admin-back" onClick={onClose}><ArrowLeft size={17} /> Voltar à loja</button><p className="eyebrow">Primeiro acesso</p><h1>Criar administrador</h1><p>Esta etapa aparece somente uma vez. Depois, apenas o login ficará disponível.</p><label>Nome<input value={setupForm.name} onChange={(event) => setSetupForm({ ...setupForm, name: event.target.value })} required /></label><label>E-mail<input type="email" value={setupForm.email} onChange={(event) => setSetupForm({ ...setupForm, email: event.target.value })} required /></label><label>Senha<input type="password" minLength="8" value={setupForm.password} onChange={(event) => setSetupForm({ ...setupForm, password: event.target.value })} required /></label><label>Código de configuração<input type="password" value={setupForm.setupCode} onChange={(event) => setSetupForm({ ...setupForm, setupCode: event.target.value })} required /></label>{loginError && <div className="admin-error">{loginError}</div>}<button className="primary-button" disabled={loading}>{loading ? 'Criando...' : 'Criar primeiro administrador'}</button></form></main>
    return <main className="admin-login"><form onSubmit={login}><button type="button" className="admin-back" onClick={onClose}><ArrowLeft size={17} /> Voltar à loja</button><p className="eyebrow">Área restrita</p><h1>Painel administrativo</h1><p>Entre com as credenciais cadastradas no servidor.</p><label>E-mail<input type="email" value={loginForm.email} onChange={(event) => setLoginForm({ ...loginForm, email: event.target.value })} required /></label><label>Senha<input type="password" value={loginForm.password} onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })} required /></label>{loginError && <div className="admin-error">{loginError}</div>}<button className="primary-button" disabled={loading}>{loading ? 'Entrando...' : 'Entrar'}</button></form></main>
  }

  return <main className="admin-shell">
    <aside className="admin-sidebar">
      <div className="admin-brand">GIACOMONI<small>Administração</small></div>
      <nav>
        <button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}><LayoutDashboard size={18} /> Visão geral</button>
        <button className={tab === 'products' || tab === 'productForm' ? 'active' : ''} onClick={() => setTab('products')}><Boxes size={18} /> Produtos</button>
        <button className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}><ShoppingCart size={18} /> Pedidos</button>
        <button className={tab === 'hero' ? 'active' : ''} onClick={() => setTab('hero')}><Image size={18} /> Banner principal</button>
      </nav>
      <button className="admin-store" onClick={onClose}><ArrowLeft size={17} /> Voltar à loja</button>
      <button className="admin-logout" onClick={logout}><LogOut size={17} /> Sair</button>
    </aside>

    <section className="admin-content">
      <header><div><small>Bem-vindo(a)</small><h1>{admin.name}</h1></div>{message && <div className="admin-message">{message}</div>}</header>

      {tab === 'dashboard' && <><div className="admin-title"><div><p className="eyebrow">Resumo</p><h2>Visão geral da loja</h2></div></div><div className="stat-grid"><article><span>Produtos ativos</span><strong>{stats?.products ?? '—'}</strong></article><article><span>Pedidos pendentes</span><strong>{stats?.pendingOrders ?? '—'}</strong></article><article><span>Pedidos de hoje</span><strong>{stats?.todayOrders ?? '—'}</strong></article><article><span>Vendas de hoje</span><strong>{currency.format(stats?.todayRevenue || 0)}</strong></article><article><span>Estoque baixo</span><strong>{stats?.lowStockProducts ?? '—'}</strong></article></div></>}

      {tab === 'products' && <><div className="admin-title"><div><p className="eyebrow">Inventário</p><h2>Produtos e estoque</h2></div><button className="primary-button" onClick={() => { setEditingId(null); setProductForm(emptyProduct); setTab('productForm') }}><PackagePlus size={18} /> Novo produto</button></div><div className="admin-table-wrap"><table><thead><tr><th>Referência</th><th>Produto</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th>Ações</th></tr></thead><tbody>{products.map((product) => <tr key={product._id}><td><strong>{product.reference || '—'}</strong></td><td><div className="product-cell"><img src={product.image} alt="" /><strong>{product.name}</strong></div></td><td>{product.category}</td><td>{currency.format(product.price)}</td><td>{product.variants.reduce((sum, variant) => sum + variant.stock, 0)}</td><td><button onClick={() => editProduct(product)}>Editar</button><button className="danger" onClick={() => deactivateProduct(product)}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div></>}

      {tab === 'productForm' && <><div className="admin-title"><div><p className="eyebrow">Inventário</p><h2>{editingId ? 'Editar produto' : 'Novo produto'}</h2></div><button className="secondary-button" onClick={() => setTab('products')}>Cancelar</button></div><form className="admin-product-form" onSubmit={saveProduct}><label>Referência<input name="reference" value={productForm.reference} onChange={changeProduct} placeholder="Ex.: PJK-001" required /></label><label>Nome<input name="name" value={productForm.name} onChange={changeProduct} required /></label><label>Categoria<input name="category" value={productForm.category} onChange={changeProduct} required /></label><label>Preço<input name="price" type="number" step="0.01" min="0" value={productForm.price} onChange={changeProduct} required /></label><label className="admin-full">URL da imagem<input name="image" type="url" value={productForm.image} onChange={changeProduct} required /></label><label className="admin-full">Descrição<textarea name="description" value={productForm.description} onChange={changeProduct} required /></label><label className="check-field"><input name="featured" type="checkbox" checked={productForm.featured} onChange={changeProduct} /> Produto em destaque</label><fieldset className="admin-full"><legend>Variações</legend>{productForm.variants.map((variant, index) => <div className="variant-row" key={index}><input placeholder="Tamanho" value={variant.size} onChange={(event) => changeVariant(index, 'size', event.target.value)} /><input placeholder="Cor" value={variant.color} onChange={(event) => changeVariant(index, 'color', event.target.value)} /><input type="number" min="0" placeholder="Estoque" value={variant.stock} onChange={(event) => changeVariant(index, 'stock', event.target.value)} /><button type="button" onClick={() => setProductForm((current) => ({ ...current, variants: current.variants.filter((_, currentIndex) => currentIndex !== index) }))}>Remover</button></div>)}<button type="button" className="secondary-button" onClick={() => setProductForm((current) => ({ ...current, variants: [...current.variants, { size: '', color: '', stock: 0 }] }))}>Adicionar variação</button></fieldset><button className="primary-button admin-save" disabled={loading}>{loading ? 'Salvando...' : 'Salvar produto'}</button></form></>}

      {tab === 'hero' && <><div className="admin-title"><div><p className="eyebrow">Página inicial</p><h2>Banner principal</h2></div></div><form className="admin-hero-form" onSubmit={saveHero}><div className="hero-editor-fields"><label>Frase pequena externa<input value={heroForm.eyebrow} onChange={(event) => setHeroForm({ ...heroForm, eyebrow: event.target.value })} required /></label><label>Título principal<textarea value={heroForm.title} onChange={(event) => setHeroForm({ ...heroForm, title: event.target.value })} required /></label><label>Descrição<textarea value={heroForm.description} onChange={(event) => setHeroForm({ ...heroForm, description: event.target.value })} required /></label><label>Texto do botão<input value={heroForm.buttonText} onChange={(event) => setHeroForm({ ...heroForm, buttonText: event.target.value })} required /></label><label>Frase pequena sobre a foto<input value={heroForm.imageEyebrow} onChange={(event) => setHeroForm({ ...heroForm, imageEyebrow: event.target.value })} required /></label><label>Título sobre a foto<input value={heroForm.imageTitle} onChange={(event) => setHeroForm({ ...heroForm, imageTitle: event.target.value })} required /></label><label>Frase inferior sobre a foto<input value={heroForm.imageSubtitle} onChange={(event) => setHeroForm({ ...heroForm, imageSubtitle: event.target.value })} required /></label><label>URL da imagem<input value={heroForm.image.startsWith('data:') ? '' : heroForm.image} placeholder="https://..." onChange={(event) => setHeroForm({ ...heroForm, image: event.target.value })} /></label><label className="file-field">Ou escolher imagem do computador<input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseHeroImage} /><small>Máximo: 700 KB</small></label><button className="primary-button" disabled={loading}>{loading ? 'Salvando...' : 'Salvar banner'}</button></div><div className="hero-admin-preview" style={{ backgroundImage: `linear-gradient(rgba(45,25,31,.2), rgba(45,25,31,.65)), url("${heroForm.image.replaceAll('"', '%22')}")` }}><span>{heroForm.imageEyebrow}</span><strong>{heroForm.imageTitle}</strong><small>{heroForm.imageSubtitle}</small></div></form></>}

      {tab === 'orders' && <>
        <div className="admin-title"><div><p className="eyebrow">Vendas</p><h2>Gestão de pedidos</h2></div></div>
        <form className="order-filters" onSubmit={applyOrderFilters}>
          <label>Buscar cliente<input value={orderFilters.search} onChange={(event) => setOrderFilters({ ...orderFilters, search: event.target.value })} placeholder="Nome, e-mail, telefone ou ID" /></label>
          <label>Status<select value={orderFilters.status} onChange={(event) => setOrderFilters({ ...orderFilters, status: event.target.value })}><option value="">Todos</option><option value="pendente">Pendente</option><option value="enviado">Enviado</option><option value="concluído">Concluído</option><option value="cancelado">Cancelado</option></select></label>
          <label>Data<input type="date" value={orderFilters.date} onChange={(event) => setOrderFilters({ ...orderFilters, date: event.target.value })} /></label>
          <button className="primary-button">Filtrar</button>
          <button type="button" className="secondary-button" onClick={clearOrderFilters}>Limpar</button>
        </form>
        <div className="admin-table-wrap">
          <table><thead><tr><th>Pedido</th><th>Cliente</th><th>Data</th><th>Itens</th><th>Total</th><th>Pagamento</th><th>Status</th><th>Detalhes</th></tr></thead>
            <tbody>{orders.map((order) => <tr key={order._id}>
              <td>#{order._id.slice(-6).toUpperCase()}</td>
              <td><strong>{order.customer.name}</strong><small>{order.customer.phone}</small><small>{order.customer.email}</small></td>
              <td>{new Date(order.createdAt).toLocaleString('pt-BR')}</td>
              <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
              <td>{currency.format(order.total)}</td>
              <td>{order.payment?.provider === 'demonstration' ? `${{ pix: 'Pix', credit_card: 'Cartão de crédito', debit_card: 'Cartão de débito', boleto: 'Boleto', cash: 'Na entrega' }[order.payment.method] || 'Pagamento'} (sem cobrança)` : order.payment?.method === 'pix' ? `Pix: ${{ pending: 'aguardando', approved: 'aprovado', rejected: 'recusado', cancelled: 'cancelado', refunded: 'estornado' }[order.payment.status] || order.payment.status}` : 'Combinado'}</td>
              <td><select value={order.status} disabled={['concluído', 'cancelado'].includes(order.status)} onChange={(event) => changeOrderStatus(order._id, event.target.value)}>{(statusOptions[order.status] || [order.status]).map((status) => <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>)}</select></td>
              <td><button onClick={() => setSelectedOrder(order)}><Eye size={15} /> Ver</button></td>
            </tr>)}</tbody>
          </table>
          {!orders.length && <p className="admin-empty">Nenhum pedido encontrado com esses filtros.</p>}
        </div>
      </>}
    </section>

    {selectedOrder && <div className="order-modal-backdrop" onClick={() => setSelectedOrder(null)}>
      <article className="order-modal" onClick={(event) => event.stopPropagation()}>
        <header><div><p className="eyebrow">Detalhes do pedido</p><h2>#{selectedOrder._id.slice(-6).toUpperCase()}</h2></div><button onClick={() => setSelectedOrder(null)} aria-label="Fechar"><X /></button></header>
        <div className="order-detail-grid">
          <section><h3>Cliente</h3><p><strong>{selectedOrder.customer.name}</strong></p><p>{selectedOrder.customer.email}</p><p>{selectedOrder.customer.phone}</p></section>
          <section><h3>Entrega</h3><p>{selectedOrder.deliveryAddress.street}, {selectedOrder.deliveryAddress.number}</p>{selectedOrder.deliveryAddress.complement && <p>{selectedOrder.deliveryAddress.complement}</p>}<p>{selectedOrder.deliveryAddress.neighborhood}</p><p>{selectedOrder.deliveryAddress.city}/{selectedOrder.deliveryAddress.state} — {selectedOrder.deliveryAddress.zipCode}</p></section>
        </div>
        <section className="order-products"><h3>Itens</h3>{selectedOrder.items.map((item, index) => <div className="order-product" key={`${item.product}-${index}`}><img src={item.image} alt="" /><div><strong>{item.name}</strong><span>{item.size} • {item.color}</span><span>{item.quantity} × {currency.format(item.unitPrice)}</span></div><b>{currency.format(item.subtotal)}</b></div>)}</section>
        <div className="order-modal-total"><span>Total</span><strong>{currency.format(selectedOrder.total)}</strong></div>
        <section className="status-history"><h3>Histórico</h3>{(selectedOrder.statusHistory || [{ status: selectedOrder.status, changedAt: selectedOrder.createdAt }]).map((entry, index) => <div key={index}><span className={`status-dot ${entry.status}`}></span><strong>{entry.status.charAt(0).toUpperCase() + entry.status.slice(1)}</strong><small>{new Date(entry.changedAt).toLocaleString('pt-BR')}</small></div>)}</section>
      </article>
    </div>}
  </main>
}
