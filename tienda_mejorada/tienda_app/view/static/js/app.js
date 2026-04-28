/* ================================================
   Sistema de Tienda 
   ================================================ */

function api(path) { return path; }

async function jsonFetch(url, opts = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { detail: text }; }
  if (!res.ok) throw new Error(data.detail || res.statusText);
  return data;
}

/* ── Toast ───────────────────────────────────── */
function toast(msg, type = "ok") {
  let c = document.getElementById("toast-container");
  if (!c) { c = document.createElement("div"); c.id = "toast-container"; document.body.appendChild(c); }
  const t = document.createElement("div");
  t.className = "toast" + (type === "error" ? " error" : type === "warning" ? " warning" : "");
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

/* ── Utils ───────────────────────────────────── */
function escapeHtml(s) {
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function escapeAttr(s) { return escapeHtml(s); }

/* ── Tabs ────────────────────────────────────── */
function initTabs(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      container.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      container.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });
}

/* ================================================
   INVENTARIO PAGE
   ================================================ */
const InventarioPage = {
  _datos: [],

  async init() {
    initTabs("inv-tabs-wrapper");
    document.getElementById("btnRecargar").addEventListener("click", () => this.cargar());
    document.getElementById("filtro").addEventListener("input", e => this.filtrar(e.target.value));
    document.getElementById("btnBuscarCodigo").addEventListener("click", () => this.buscarCodigo());
    document.getElementById("btnBuscarCategoria").addEventListener("click", () => this.buscarCategoria());
    document.getElementById("btnVerAlertas").addEventListener("click", () => this.verAlertas());
    document.getElementById("btnLimpiarAlertas").addEventListener("click", () => this.limpiarAlertas());
    await this.cargar();
  },

  async cargar() {
    try {
      const data = await jsonFetch(api("inventario"));
      this._datos = data.productos || [];
      this.render(this._datos);
      this.actualizarStats(this._datos);
    } catch (e) {
      document.getElementById("tbody").innerHTML =
        `<tr><td colspan="9" class="msg error" style="text-align:center">${e.message}</td></tr>`;
    }
  },

  actualizarStats(productos) {
    const total = productos.length;
    const bajos = productos.filter(p => p.stock < 5).length;
    const cats  = new Set(productos.map(p => p.categoria)).size;
    document.getElementById("stat-total").textContent  = total;
    document.getElementById("stat-bajos").textContent  = bajos;
    document.getElementById("stat-cats").textContent   = cats;
  },

  filtrar(q) {
    q = q.toLowerCase();
    const filtrados = this._datos.filter(p =>
      p.nombre.toLowerCase().includes(q) ||
      (p.categoria || "").toLowerCase().includes(q)
    );
    this.render(filtrados);
  },

  async buscarCodigo() {
    const codigo = document.getElementById("inputCodigo").value.trim();
    if (!codigo) return;
    try {
      const r = await jsonFetch(api("inventario/buscar_codigo/" + codigo));
      this.render(Array.isArray(r) ? r : [r]);
    } catch (e) { toast(e.message, "error"); }
  },

  async buscarCategoria() {
    const cat = document.getElementById("selCategoria").value.trim();
    if (!cat) return;
    try {
      const r = await jsonFetch(api("inventario/buscar_categoria/" + encodeURIComponent(cat)));
      this.render(r.productos || []);
    } catch (e) { toast(e.message, "error"); }
  },

  render(productos) {
    const tbody = document.getElementById("tbody");
    if (!productos.length) {
      tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state">Sin productos que mostrar</div></td></tr>`;
      return;
    }
    tbody.innerHTML = productos.map(p => {
      const stockBadge = p.stock < 5
        ? `${p.stock} <span class="badge low">bajo</span>`
        : `${p.stock} <span class="badge ok">ok</span>`;
      return `
      <tr>
        <td>${p.id_producto}</td>
        <td><strong>${escapeHtml(p.nombre)}</strong></td>
        <td>${escapeHtml(p.categoria || "")}</td>
        <td><code>${p.codigo_barras ?? ""}</code></td>
        <td>$${Number(p.precio_venta).toFixed(2)}</td>
        <td>${stockBadge}</td>
        <td>
          <div class="btn-group">
            <button class="sm info"    data-id="${p.id_producto}" data-act="editPrecio"    title="Cambiar precio">$</button>
            <button class="sm secondary" data-id="${p.id_producto}" data-nombre="${escapeAttr(p.nombre)}" data-act="editNombre" title="Renombrar">R</button>
            <button class="sm secondary" data-id="${p.id_producto}" data-cat="${escapeAttr(p.categoria||'')}" data-act="editCat"    title="Cambiar categoría">C_C</button>
            <button class="sm warning"  data-id="${p.id_producto}" data-act="stock"        title="Agregar stock">A_S</button>
            <button class="sm danger"   data-id="${p.id_producto}" data-act="del"          title="Eliminar">X</button>
          </div>
        </td>
      </tr>`;
    }).join("");

    tbody.querySelectorAll("button[data-act]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        switch (btn.dataset.act) {
          case "del":       this.eliminar(id); break;
          case "editPrecio": this.modalEditarPrecio(id); break;
          case "editNombre": this.modalEditarNombre(id, btn.dataset.nombre); break;
          case "editCat":    this.modalEditarCategoria(id, btn.dataset.cat); break;
          case "stock":      this.modalAgregarStock(id); break;
        }
      });
    });
  },

  async eliminar(id) {
    if (!confirm("¿Eliminar producto " + id + "?")) return;
    try {
      await jsonFetch(api("inventario/" + id), { method: "DELETE" });
      toast("Producto eliminado");
      this.cargar();
    } catch (e) { toast(e.message, "error"); }
  },

  /* ── Modales de edición ── */
  _showModal(titulo, campos, onConfirm) {
    const ov = document.getElementById("modalOverlay");
    document.getElementById("modalTitle").textContent = titulo;
    const body = document.getElementById("modalBody");
    body.innerHTML = campos;
    ov.classList.add("open");

    document.getElementById("modalCancel").onclick = () => ov.classList.remove("open");
    document.getElementById("modalConfirm").onclick = async () => {
      try {
        await onConfirm();
        ov.classList.remove("open");
        this.cargar();
      } catch(e) { toast(e.message, "error"); }
    };
  },

  modalEditarPrecio(id) {
    this._showModal("Actualizar precio de venta",
      `<label>Nuevo precio ($)<input id="mInput" type="number" step="0.01" placeholder="0.00" /></label>`,
      async () => {
        const v = parseFloat(document.getElementById("mInput").value);
        if (!v || v <= 0) throw new Error("Precio inválido");
        await jsonFetch(api("inventario/" + id + "/precio"), {
          method: "PUT", body: JSON.stringify({ precio: v })
        });
        toast("Precio actualizado a $" + v.toFixed(2));
      }
    );
  },

  modalEditarNombre(id, actual) {
    this._showModal("Renombrar producto",
      `<label>Nuevo nombre<input id="mInput" type="text" value="${escapeAttr(actual)}" /></label>`,
      async () => {
        const v = document.getElementById("mInput").value.trim();
        if (!v) throw new Error("Nombre vacío");
        await jsonFetch(api("inventario/" + id + "/nombre"), {
          method: "PUT", body: JSON.stringify({ valor: v })
        });
        toast("Nombre actualizado");
      }
    );
  },

  modalEditarCategoria(id, actual) {
    const opts = ["Abarrotes","Lacteos","Bebidas","Limpieza","Granos"].map(c =>
      `<option value="${c}" ${c===actual?"selected":""}>${c}</option>`).join("");
    this._showModal("Cambiar categoría",
      `<label>Categoría<select id="mInput">${opts}</select></label>`,
      async () => {
        const v = document.getElementById("mInput").value;
        await jsonFetch(api("inventario/" + id + "/categoria"), {
          method: "PUT", body: JSON.stringify({ valor: v })
        });
        toast("Categoría actualizada");
      }
    );
  },

  modalAgregarStock(id) {
    this._showModal("Agregar stock",
      `<label>Cantidad a agregar<input id="mInput" type="number" step="0.01" placeholder="0" /></label>`,
      async () => {
        const v = parseFloat(document.getElementById("mInput").value);
        if (!v || v <= 0) throw new Error("Cantidad inválida");
        await jsonFetch(api("inventario/" + id + "/stock"), {
          method: "PUT", body: JSON.stringify({ cantidad: v })
        });
        toast("Stock actualizado (+"+v+")");
      }
    );
  },

  /* ── Alertas ── */
  async verAlertas() {
    try {
      const data = await jsonFetch(api("alertas"));
      const alertas = data.alertas || [];
      const cont = document.getElementById("alertas-container");
      if (!alertas.length) {
        cont.innerHTML = `<div class="empty-state">No hay alertas de bajo stock </div>`;
      } else {
        cont.innerHTML = alertas.map(a =>
          `<div class="alerta-item">
            <span class="alerta-nombre">${escapeHtml(a)}</span>
            <span class="alerta-stock badge low">⚠ bajo stock</span>
          </div>`
        ).join("");
      }
    } catch(e) { toast(e.message, "error"); }
  },

  async limpiarAlertas() {
    try {
      await jsonFetch(api("alertas"), { method: "DELETE" });
      document.getElementById("alertas-container").innerHTML =
        `<div class="empty-state">Alertas limpiadas ✓</div>`;
      toast("Alertas limpiadas");
    } catch(e) { toast(e.message, "error"); }
  },
};

/* ================================================
   AGREGAR PAGE
   ================================================ */
const AgregarPage = {
  init() {
    document.getElementById("form").addEventListener("submit", e => this.submit(e));
  },
  async submit(e) {
    e.preventDefault();
    const msg = document.getElementById("msg");
    msg.className = "msg"; msg.textContent = "";
    const data = {
      tipo:          document.getElementById("tipo").value,
      id:            parseInt(document.getElementById("id").value),
      nombre:        document.getElementById("nombre").value.trim(),
      categoria:     document.getElementById("categoria").value,
      codigo_barras: parseInt(document.getElementById("codigo").value),
      precio_compra: parseFloat(document.getElementById("compra").value),
      precio_venta:  parseFloat(document.getElementById("venta").value),
      stock:         parseFloat(document.getElementById("stock").value),
    };
    try {
      const r = await jsonFetch(api("inventario/agregar"), {
        method: "POST", body: JSON.stringify(data),
      });
      msg.textContent = `✔ ${r.mensaje} (id: ${r.id_producto})`;
      toast("Producto agregado: " + r.nombre);
      e.target.reset();
    } catch (err) {
      msg.className = "msg error";
      msg.textContent = "X " + err.message;
      toast(err.message, "error");
    }
  },
};

/* ================================================
   VENTA PAGE
   ================================================ */
const VentaPage = {
  carrito: [],

  async init() {
    await this.cargarProductos();
    document.getElementById("btnAdd").addEventListener("click", () => this.add());
    document.getElementById("btnCobrar").addEventListener("click", () => this.cobrar());
    document.getElementById("btnLimpiarCarrito").addEventListener("click", () => {
      this.carrito = []; this.render(); toast("Carrito limpiado", "warning");
    });
    document.getElementById("btnBuscarProducto").addEventListener("click", () => this.buscarProducto());
    document.getElementById("descTipo").addEventListener("change", () => this.toggleDescuento());
    this.toggleDescuento();
  },

  toggleDescuento() {
    const visible = document.getElementById("descTipo").value !== "";
    document.getElementById("descValWrapper").style.display = visible ? "block" : "none";
  },

  async cargarProductos() {
    const data = await jsonFetch(api("inventario"));
    const sel = document.getElementById("selProducto");
    sel.innerHTML = data.productos.map(p =>
      `<option value="${p.id_producto}" data-nombre="${escapeAttr(p.nombre)}"
               data-precio="${p.precio_venta}" data-stock="${p.stock}">
         [${p.id_producto}] ${p.nombre} — $${Number(p.precio_venta).toFixed(2)} (stock: ${p.stock})
       </option>`).join("");
  },

  async buscarProducto() {
    const q = document.getElementById("buscarProductoInput").value.trim();
    if (!q) return;
    try {
      const data = await jsonFetch(api("inventario/buscar_nombre/" + encodeURIComponent(q)));
      const productos = data.productos || [];
      const sel = document.getElementById("selProducto");
      if (!productos.length) { toast("Sin resultados", "warning"); return; }
      sel.innerHTML = productos.map(p =>
        `<option value="${p.id_producto}" data-nombre="${escapeAttr(p.nombre)}"
                 data-precio="${p.precio_venta}" data-stock="${p.stock}">
           [${p.id_producto}] ${p.nombre} — $${Number(p.precio_venta).toFixed(2)} (stock: ${p.stock})
         </option>`).join("");
      toast(productos.length + " producto(s) encontrado(s)");
    } catch(e) { toast(e.message, "error"); }
  },

  add() {
    const sel = document.getElementById("selProducto");
    const opt = sel.options[sel.selectedIndex];
    if (!opt) return;
    const cant = parseFloat(document.getElementById("cant").value);
    if (!cant || cant <= 0) return toast("Cantidad inválida", "error");
    const stock = parseFloat(opt.dataset.stock);
    if (cant > stock) return toast(`Stock insuficiente (disponible: ${stock})`, "error");

    const existing = this.carrito.find(i => i.id === parseInt(sel.value));
    if (existing) { existing.cantidad += cant; }
    else {
      this.carrito.push({
        id: parseInt(sel.value),
        nombre: opt.dataset.nombre,
        precio: parseFloat(opt.dataset.precio),
        cantidad: cant,
      });
    }
    this.render();
    toast(opt.dataset.nombre + " agregado al carrito");
  },

  render() {
    const tb = document.getElementById("carrito");
    if (!this.carrito.length) {
      tb.innerHTML = `<tr><td colspan="6"><div class="empty-state">El carrito está vacío</div></td></tr>`;
      document.getElementById("cartTotal").style.display = "none";
      return;
    }
    tb.innerHTML = this.carrito.map((it, i) => `
      <tr>
        <td>${it.id}</td>
        <td>${escapeHtml(it.nombre)}</td>
        <td>${it.cantidad}</td>
        <td>$${it.precio.toFixed(2)}</td>
        <td>$${(it.precio * it.cantidad).toFixed(2)}</td>
        <td><button class="sm danger" data-i="${i}">✕</button></td>
      </tr>
    `).join("");
    tb.querySelectorAll("button[data-i]").forEach(b =>
      b.addEventListener("click", () => {
        this.carrito.splice(parseInt(b.dataset.i), 1);
        this.render();
      })
    );
    // Totals
    const subtotal = this.carrito.reduce((s, it) => s + it.precio * it.cantidad, 0);
    document.getElementById("cartSubtotal").textContent = "$" + subtotal.toFixed(2);
    document.getElementById("cartTotal").style.display = "flex";
  },

  async cobrar() {
    if (!this.carrito.length) return toast("El carrito está vacío", "warning");

    const body = {
      items: this.carrito.map(it => ({ id_producto: it.id, cantidad: it.cantidad })),
    };

    const cliId  = document.getElementById("cliId").value;
    const cliNom = document.getElementById("cliNombre").value.trim();
    const cliTel = document.getElementById("cliTel").value.trim();
    if (cliId && cliNom) {
      body.cliente = { id: parseInt(cliId), nombre: cliNom, telefono: cliTel };
    }

    const dt = document.getElementById("descTipo").value;
    const dv = parseFloat(document.getElementById("descVal").value);
    if (dt && dv > 0) {
      body.descuentos = [{ tipo: dt, valor: dv }];
    }

    document.getElementById("btnCobrar").disabled = true;
    try {
      const r = await jsonFetch(api("venta"), { method: "POST", body: JSON.stringify(body) });
      document.getElementById("ticket").textContent = r.ticket;
      document.getElementById("resumen").innerHTML = `
        <div class="stats-bar" style="margin-top:12px">
          <div class="stat-card"><div class="label">Subtotal</div><div class="value">$${r.subtotal}</div></div>
          <div class="stat-card"><div class="label">IVA</div><div class="value">$${r.iva}</div></div>
          <div class="stat-card"><div class="label">Descuento</div><div class="value">$${r.descuento}</div></div>
          <div class="stat-card"><div class="label">Total</div><div class="value" style="color:var(--accent)">$${r.total}</div></div>
          ${r.puntos != null ? `<div class="stat-card"><div class="label">Puntos cliente</div><div class="value">${r.puntos}</div></div>` : ""}
        </div>`;
      this.carrito = [];
      this.render();
      this.cargarProductos();
      toast("Venta procesada — Total: $" + r.total);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      document.getElementById("btnCobrar").disabled = false;
    }
  },
};
