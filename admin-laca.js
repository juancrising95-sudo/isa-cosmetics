import { supabase } from "./supabase.js"

const $ = (s, r = document) => r.querySelector(s)
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
const bs = p => String(p ?? "").replace(/^Bs\s*/i, "")

document.head.insertAdjacentHTML("beforeend", `<style>
.lc-sub{display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap}
.lc-sub button{padding:8px 16px;background:#222;color:#aaa;border:1px solid #444;border-radius:8px;cursor:pointer}
.lc-sub button.on{background:#adc15d;color:#1a1a1a;border-color:#adc15d;font-weight:bold}
.lc-sw{width:60px;height:60px;border-radius:8px;flex:none;background-size:cover;background-position:center;border:1px solid #444}
.lc-err{color:#ff6b6b;font-size:.85rem;min-height:16px}
.lc-hint{color:#aaa;font-size:.8rem;margin:0 0 12px}
.modal-box{box-sizing:border-box}
.modal-box input[type=color]{height:46px;padding:5px;cursor:pointer;box-sizing:border-box}
#lc-donde{display:flex;flex-direction:column;gap:10px}
.modal-box .imagen-preview-box{flex:none}
@media(max-width:700px){
body.admin-body{align-items:stretch}
#panel-admin{width:100%;box-sizing:border-box}
.admin-header{flex-wrap:wrap;gap:8px;padding:14px 16px}
.admin-user{width:100%;justify-content:space-between}
.admin-tabs{flex-wrap:wrap;padding:12px 16px}
.admin-tabs .tab-btn{flex:1 1 40%}
.tab-contenido{padding:16px}
.filtros select{flex:1;min-width:0}
.barra-busqueda{flex-wrap:wrap}
.barra-busqueda input{flex-basis:100%;min-width:0;box-sizing:border-box}
.seccion-header{gap:10px}
.item-admin{padding:10px;gap:10px}
.item-info{min-width:0}
}
.lc-manual{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 24px;background:#20260f;border-bottom:1px solid #3d4a1c;font-size:.85rem;color:#dfe6c3}
.lc-manual span{margin-right:auto}
.lc-manual a{padding:9px 16px;border-radius:8px;border:1px solid #adc15d;color:#dfe6c3;text-decoration:none;font-weight:bold;white-space:nowrap}
.lc-manual a.ver{background:#adc15d;color:#1d2410}
@media(max-width:560px){.lc-manual{padding:10px 16px}.lc-manual span{flex-basis:100%}.lc-manual a{flex:1;text-align:center}}
.item-info .lc-donde-tag{color:#adc15d;font-size:.75rem}
.lc-checks{display:flex;flex-direction:column;gap:0;flex:none;border:1px solid #444;border-radius:8px;padding:4px 12px;background:#111}
.modal-box .check-label{align-items:center;gap:10px;cursor:pointer;line-height:1.35}
.modal-box .check-label input[type=checkbox]{width:20px;height:20px;min-width:20px;flex:none;margin:0;padding:0;accent-color:#adc15d}
.lc-checks .check-label{padding:10px 2px;border-bottom:1px solid #222}
.lc-checks .check-label:last-child{border-bottom:0}
</style>`)

// ── Manual del sistema: barra con «Ver manual» y «Descargar PDF» ──
$(".admin-header")?.insertAdjacentHTML("afterend", `<div class="lc-manual"><span>📖 ¿Dudas sobre cómo usar el panel?</span>
  <a class="ver" href="manual" target="_blank" rel="noopener">Ver manual</a>
  <a href="manual-isa-cosmetics.pdf" download="Manual ISA Cosmetics.pdf">⬇ Descargar PDF</a></div>`)

// ── Pestaña "LACA" (se inyecta sola en el panel) ──
const tabBtn = document.createElement("button")
tabBtn.className = "tab-btn"; tabBtn.textContent = "🎨 LACA"
$(".admin-tabs").append(tabBtn)
const root = document.createElement("div")
root.id = "tab-laca"; root.className = "tab-contenido"; root.style.display = "none"
root.innerHTML = `<div class="lc-sub"></div><div id="lc-body"></div>`
$("#panel-admin").append(root)
const body = $("#lc-body")

// ── Utilidades ──
async function subir(file, carpeta) {
  const ext = file.name.split(".").pop().toLowerCase()
  const path = `${carpeta}/${carpeta}_${Date.now()}.${ext}`
  const { error } = await supabase.storage.from("catalogo").upload(path, file, { upsert: true })
  if (error) throw error
  return supabase.storage.from("catalogo").getPublicUrl(path).data.publicUrl
}
async function marcaLaca() {
  const { data } = await supabase.from("marcas").select("id").ilike("nombre", "laca").limit(1)
  return data?.[0]?.id
}
const opciones = (lista, sel, vacio) =>
  (vacio ? `<option value="">${vacio}</option>` : "") + lista.map(o => `<option value="${o.v}" ${String(o.v) === String(sel) ? "selected" : ""}>${esc(o.t)}</option>`).join("")

function campo(f, v) {
  if (f.t === "check") return `<label class="check-label"><input type="checkbox" data-k="${f.k}" ${v ? "checked" : ""}>${f.l}</label>`
  let h = `<label>${f.l}</label>`
  if (f.t === "checks") return h + `<div class="lc-checks" data-k="${f.k}">${f.o.map(o => `<label class="check-label"><input type="checkbox" value="${esc(o.v)}" ${(v || []).map(String).includes(String(o.v)) ? "checked" : ""}>${esc(o.t)}</label>`).join("")}</div>`
  if (f.t === "img") return h + `<div class="imagen-preview-box"><img src="${esc(v || "")}" style="display:${v ? "block" : "none"}" alt=""></div>
    <input type="file" accept="image/*" data-c="${f.c}" data-fk="${f.k}"><p class="lc-hint"></p><input type="hidden" data-k="${f.k}" value="${esc(v || "")}">`
  if (f.t === "textarea") return h + `<textarea data-k="${f.k}" rows="3" placeholder="${esc(f.ph || "")}">${esc(v || "")}</textarea>`
  if (f.t === "select") return h + `<select data-k="${f.k}">${opciones(f.o, v, f.vacio)}</select>`
  return h + `<input type="${f.t}" data-k="${f.k}" value="${esc(v ?? "")}" placeholder="${esc(f.ph || "")}">`
}

// ── Configuración de las 3 secciones ──
const thumb = (url, color) => `<div class="lc-sw" style="${url ? `background-image:url('${esc(url)}')` : `background:${esc(color || "#333")}`}"></div>`

const CFG = {
  lineas: {
    t: "lineas", titulo: "Líneas (paletas de color)", nuevo: "+ Nueva línea",
    hint: "Cada línea es una paleta del catálogo de LACA (por ejemplo, Protección Solar). Los clientes la reconocen por su color.",
    del: "¿Eliminar esta línea?\nTambién se eliminarán sus láminas. Los productos quedarán sin lámina.",
    base: { color: "#adc15d", color_texto: "#ffffff", orden: 99, activo: true },
    q: () => supabase.from("lineas").select("*").order("orden"),
    campos: async () => [
      { k: "imagen_marca", l: "Imagen de la ficha (la portada de la paleta)", t: "img", c: "lineas" },
      { k: "imagen_hero", l: "Foto de la portada (va en medio círculo)", t: "img", c: "lineas" },
      { k: "nombre", l: "Nombre de la línea", t: "text", req: 1, ph: "Ej: Protección Solar" },
      { k: "color", l: "Color de la línea", t: "color" },
      { k: "color_texto", l: "Color del texto sobre ese fondo", t: "color" },
      { k: "palabras", l: "Palabras en arco (separadas por coma)", t: "text", ph: "Prevención, Defensa, Antioxidación" },
      { k: "descripcion", l: "Descripción de la línea", t: "textarea" },
      { k: "orden", l: "Orden (número)", t: "number" },
      { k: "activo", l: "Línea activa (visible en el catálogo)", t: "check" }],
    item: r => ({ th: thumb(r.imagen_marca, r.color), info: `<strong>${esc(r.nombre)}</strong><span>Orden: ${r.orden ?? "S/N"}</span>` })
  },
  laminas: {
    t: "laminas", titulo: "Láminas (páginas de productos)", nuevo: "+ Nueva lámina",
    hint: "Una lámina es una página de productos dentro de una línea, como las páginas 10 y 11 del catálogo. Si apagas una lámina, deja de verse con todos sus productos.",
    del: "¿Eliminar esta lámina?\nLos productos quedarán sin lámina (no se borran).",
    base: { fondo_color: "#ffffff", orden: 99, activo: true },
    q: () => supabase.from("laminas").select("*, lineas(nombre)").order("orden"),
    campos: async () => {
      const { data } = await supabase.from("lineas").select("id,nombre").order("orden")
      return [
        { k: "linea_id", l: "Línea", t: "select", req: 1, o: (data || []).map(x => ({ v: x.id, t: x.nombre })) },
        { k: "titulo", l: "Título de la lámina (referencia)", t: "text", req: 1, ph: "Ej: Protectores faciales" },
        { k: "fondo_imagen", l: "Imagen de fondo (opcional)", t: "img", c: "laminas" },
        { k: "fondo_color", l: "Color de fondo (si no hay imagen)", t: "color" },
        { k: "orden", l: "Orden (número)", t: "number" },
        { k: "activo", l: "Lámina activa (visible en el catálogo)", t: "check" }]
    },
    item: r => ({ th: thumb(r.fondo_imagen, r.fondo_color), info: `<strong>${esc(r.titulo)}</strong><span>${esc(r.lineas?.nombre || "Sin línea")} · Orden: ${r.orden ?? "S/N"}</span>` })
  },
  extras: {
    t: "productos", titulo: "Dónde aparece cada producto (todas las marcas)", nuevo: null, solo: true,
    hint: "Elige en qué categorías (y, si es de LACA, en qué láminas) aparece un producto además de la principal. Con la casilla «todas» aparece en todas, incluso en las que agregues después. La marca de un producto es una sola.",
    del: "",
    q: () => supabase.from("productos").select("id,nombre,activo,imagen_url,lamina_id,categorias_extra,laminas_extra,en_todas_categorias,en_todas_laminas,marcas(nombre),categorias(nombre)").order("nombre"),
    campos: async r => {
      const [c, l] = await Promise.all([supabase.from("categorias").select("id,nombre").order("orden"), supabase.from("laminas").select("id,titulo,lineas(nombre)").order("orden")])
      const lamOpts = (l.data || []).map(x => ({ v: x.id, t: `${x.lineas?.nombre || "?"} › ${x.titulo}` }))
      const f = [
        { k: "en_todas_categorias", l: "Aparece en TODAS las categorías (también en las que agregues después)", t: "check" },
        { k: "categorias_extra", l: "O solo en estas categorías (además de la principal)", t: "checks", o: (c.data || []).map(x => ({ v: x.id, t: x.nombre })) }]
      if (/laca/i.test(r?.marcas?.nombre || "")) f.push(
        { k: "lamina_id", l: "Lámina principal de LACA", t: "select", vacio: "— Sin lámina —", o: lamOpts },
        { k: "en_todas_laminas", l: "Aparece en TODAS las paletas de LACA", t: "check" },
        { k: "laminas_extra", l: "O solo en estas láminas (además de la principal)", t: "checks", o: lamOpts })
      return f
    },
    item: r => {
      const cat = r.en_todas_categorias ? "Todas las categorías" : (r.categorias_extra || []).length ? "+" + r.categorias_extra.length + " categoría(s) extra" : "Solo su categoría principal"
      const lam = r.en_todas_laminas ? " · Todas las paletas" : (r.laminas_extra || []).length ? " · +" + r.laminas_extra.length + " lámina(s) extra" : ""
      return { th: thumb(r.imagen_url), info: `<strong>${esc(r.nombre)}</strong><span>${esc(r.marcas?.nombre || "")} · principal: ${esc(r.categorias?.nombre || "?")}</span><span class="precio-tag">${esc(cat + lam)}</span>` }
    }
  },
  portadas: {
    t: "portadas", titulo: "Portadas de marca", nuevo: "+ Nueva portada",
    hint: "Imagen de fondo de la primera hoja de una marca dentro de una categoría (por ejemplo, NIVEA en Facial). Si no hay portada, se usa un fondo verde limpio de ISA.",
    del: "¿Eliminar esta portada?",
    base: { activo: true },
    q: async () => {
      const [p, m, c] = await Promise.all([supabase.from("portadas").select("*").order("created_at"), supabase.from("marcas").select("id,nombre"), supabase.from("categorias").select("id,nombre")])
      if (p.error) return p
      const mm = Object.fromEntries((m.data || []).map(x => [String(x.id), x.nombre])), cc = Object.fromEntries((c.data || []).map(x => [String(x.id), x.nombre]))
      return { data: (p.data || []).map(r => ({ ...r, _m: mm[r.marca_id] || "?", _c: cc[r.categoria_id] || "?" })), error: null }
    },
    campos: async () => {
      const [m, c] = await Promise.all([supabase.from("marcas").select("id,nombre").order("nombre"), supabase.from("categorias").select("id,nombre").order("orden")])
      return [
        { k: "imagen_url", l: "Imagen de fondo de la portada", t: "img", c: "portadas" },
        { k: "marca_id", l: "Marca", t: "select", req: 1, o: (m.data || []).map(x => ({ v: x.id, t: x.nombre })) },
        { k: "categoria_id", l: "Categoría", t: "select", req: 1, o: (c.data || []).map(x => ({ v: x.id, t: x.nombre })) },
        { k: "activo", l: "Portada activa", t: "check" }]
    },
    item: r => ({ th: thumb(r.imagen_url), info: `<strong>${esc(r._m)} › ${esc(r._c)}</strong><span>Portada de la marca en esa categoría</span>` })
  },
  productos: {
    t: "productos", titulo: "Productos LACA", nuevo: "+ Agregar producto",
    hint: "Aquí editas los productos de la marca LACA: datos, foto, precio, promoción y en qué lámina aparecen.",
    del: "¿Eliminar este producto?\nEsta acción no se puede deshacer.",
    base: { mostrar_precio: true, orden: 99, activo: true },
    q: async () => {
      const id = await marcaLaca()
      if (!id) return { data: null, error: { message: "No encuentro la marca LACA en la pestaña Marcas" } }
      return supabase.from("productos").select("*, laminas(titulo, lineas(nombre))").eq("marca_id", id).order("orden")
    },
    pre: async (d, r) => { if (!r) { d.marca_id = await marcaLaca(); if (!d.marca_id) return "No encuentro la marca LACA" } },
    campos: async () => {
      const [l, c] = await Promise.all([
        supabase.from("laminas").select("id,titulo,lineas(nombre)").order("orden"),
        supabase.from("categorias").select("id,nombre").order("orden")])
      return [
        { k: "imagen_url", l: "Foto del producto", t: "img", c: "productos" },
        { k: "nombre", l: "Nombre", t: "text", req: 1 },
        { k: "presentacion", l: "Presentación", t: "text", ph: "Ej: 60 ml" },
        { k: "etiqueta", l: "Etiqueta", t: "text", ph: "Ej: Todo tipo de piel" },
        { k: "descripcion", l: "Descripción", t: "textarea" },
        { k: "beneficios", l: "Beneficios (uno por línea)", t: "textarea", ph: "Resistente al agua" },
        { k: "variantes", l: "Variantes (una por línea: Nombre | código)", t: "textarea", ph: "Incoloro | 513310004" },
        { k: "codigo", l: "Código", t: "text" },
        { k: "precio", l: "Precio (Bs)", t: "text", ph: "Ej: 85" },
        { k: "mostrar_precio", l: "Mostrar el precio (si lo apagas, dirá «Consultar precio»)", t: "check" },
        { k: "precio_promo", l: "Precio promocional (déjalo vacío si no hay)", t: "text" },
        { k: "promo_etiqueta", l: "Etiqueta de la promoción", t: "text", ph: "Ej: Oferta de Navidad" },
        { k: "lamina_id", l: "Lámina donde aparece", t: "select", vacio: "— Sin lámina —", o: (l.data || []).map(x => ({ v: x.id, t: `${x.lineas?.nombre || "?"} › ${x.titulo}` })) },
        { k: "categoria_id", l: "Categoría", t: "select", req: 1, o: (c.data || []).map(x => ({ v: x.id, t: x.nombre })) },
        { k: "en_todas_categorias", l: "Aparece en TODAS las categorías (también en las que agregues después)", t: "check" },
        { k: "categorias_extra", l: "O solo en estas categorías (además de la principal)", t: "checks", o: (c.data || []).map(x => ({ v: x.id, t: x.nombre })) },
        { k: "en_todas_laminas", l: "Aparece en TODAS las paletas de LACA", t: "check" },
        { k: "laminas_extra", l: "O solo en estas láminas (además de la principal)", t: "checks", o: (l.data || []).map(x => ({ v: x.id, t: `${x.lineas?.nombre || "?"} › ${x.titulo}` })) },
        { k: "orden", l: "Orden (número)", t: "number" },
        { k: "activo", l: "Producto activo (visible en el catálogo)", t: "check" }]
    },
    item: r => {
      const oculto = r.mostrar_precio === false
      const pr = oculto ? "Precio oculto" : r.precio_promo ? `PROMO Bs ${bs(r.precio_promo)} (antes Bs ${bs(r.precio)})` : r.precio ? `Bs ${bs(r.precio)}` : "S/P"
      return {
        th: thumb(r.imagen_url),
        info: `<strong>${esc(r.nombre)}</strong><span>${esc(r.laminas?.lineas?.nombre || "Sin línea")} › ${esc(r.laminas?.titulo || "Sin lámina")}</span><span class="precio-tag">${esc(pr)}</span>`,
        extra: `<button data-a="mp" data-id="${r.id}">${oculto ? "👁 Mostrar precio" : "🙈 Ocultar precio"}</button>`
      }
    }
  }
}

// ── Pantallas ──
let cur = "lineas", rows = []
$(".lc-sub", root).innerHTML = [["lineas", "Líneas"], ["laminas", "Láminas"], ["productos", "Productos LACA"], ["portadas", "Portadas de marca"], ["extras", "Dónde aparece"]]
  .map(([k, t]) => `<button data-s="${k}">${t}</button>`).join("")

async function render() {
  const c = CFG[cur]
  $(".lc-sub", root).querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.s === cur))
  body.innerHTML = "<p class='lc-hint'>Cargando…</p>"
  const { data, error } = await c.q()
  if (error) { body.innerHTML = `<p class="lc-err">${esc(error.message)}. Si dice que no existe la tabla, falta ejecutar el script de Supabase.</p>`; return }
  rows = data || []
  body.innerHTML = `<div class="seccion-header"><h2>${c.titulo}</h2>${c.nuevo ? `<button class="btn-agregar" data-a="new">${c.nuevo}</button>` : ""}</div>
    <p class="lc-hint">${c.hint}</p>
    ${cur === "productos" || cur === "extras" ? '<div class="barra-busqueda"><input id="lc-q" placeholder="🔍 Buscar producto por nombre..."></div>' : ""}
    <div class="lista-admin" id="lc-lista"></div>`
  pintar()
  const q = $("#lc-q"); if (q) q.oninput = pintar
}
function pintar() {
  const c = CFG[cur], q = ($("#lc-q")?.value || "").toLowerCase()
  const fil = rows.filter(r => !q || String(r.nombre || r.titulo || "").toLowerCase().includes(q))
  $("#lc-lista").innerHTML = fil.map((r, i) => {
    const x = c.item(r)
    return `<div class="item-admin"><span class="item-numero">${i + 1}</span>${x.th}
      <div class="item-info">${x.info}<span class="estado-tag ${r.activo ? "activo" : "inactivo"}">${r.activo ? "Activo" : "Inactivo"}</span></div>
      <div class="item-acciones"><button data-a="edit" data-id="${r.id}">✏️ Editar</button>${c.solo ? "" : `${x.extra || ""}
      <button data-a="tog" data-id="${r.id}">${r.activo ? "🔴 Desactivar" : "🟢 Activar"}</button>
      <button class="btn-eliminar" data-a="del" data-id="${r.id}">🗑️ Eliminar</button>`}</div></div>`
  }).join("") || "<p class='lc-hint'>Aún no hay registros. Usa el botón de arriba para agregar.</p>"
}

async function abrir(c, r) {
  const campos = await c.campos(r), v = r || { ...c.base }
  const m = document.createElement("div"); m.className = "modal"; m.style.display = "flex"
  m.innerHTML = `<div class="modal-box"><h3>${r ? "Editar" : "Nuevo"} · ${c.titulo}</h3>${campos.map(f => campo(f, v[f.k])).join("")}
    <p class="lc-err"></p><div class="modal-botones"><button class="btn-guardar">Guardar</button><button class="btn-cancelar">Cancelar</button></div></div>`
  document.body.append(m)
  const err = $(".lc-err", m)
  m.querySelectorAll("input[type=file]").forEach(inp => inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return
    const st = inp.nextElementSibling; st.textContent = "⏳ Subiendo imagen..."
    try {
      const url = await subir(f, inp.dataset.c)
      m.querySelector(`[data-k="${inp.dataset.fk}"]`).value = url
      const im = inp.previousElementSibling.querySelector("img"); im.src = url; im.style.display = "block"
      st.textContent = "✅ Imagen subida"
    } catch (x) { st.textContent = "❌ No se pudo subir la imagen" }
  })
  $(".btn-cancelar", m).onclick = () => m.remove()
  $(".btn-guardar", m).onclick = async () => {
    const d = {}
    for (const f of campos) {
      const el = m.querySelector(`[data-k="${f.k}"]`)
      if (f.t === "checks") { d[f.k] = [...el.querySelectorAll("input:checked")].map(i => i.value); continue }
      d[f.k] = f.t === "check" ? el.checked : f.t === "number" ? (isNaN(parseInt(el.value)) ? 99 : parseInt(el.value)) : (el.value.trim() || null)
    }
    const falta = campos.find(f => f.req && !d[f.k]); if (falta) { err.textContent = "Falta completar: " + falta.l; return }
    if (c.pre) { const e = await c.pre(d, r); if (e) { err.textContent = e; return } }
    const { error } = r ? await supabase.from(c.t).update(d).eq("id", r.id) : await supabase.from(c.t).insert(d)
    if (error) { err.textContent = "Error al guardar: " + error.message; return }
    m.remove(); render()
  }
}

root.addEventListener("click", async e => {
  const s = e.target.closest("[data-s]"); if (s) { cur = s.dataset.s; render(); return }
  const b = e.target.closest("[data-a]"); if (!b) return
  const a = b.dataset.a, c = CFG[cur], r = rows.find(x => x.id === b.dataset.id)
  if (a === "new") abrir(c, null)
  else if (a === "edit") abrir(c, r)
  else if (a === "tog") { await supabase.from(c.t).update({ activo: !r.activo }).eq("id", r.id); render() }
  else if (a === "mp") { await supabase.from("productos").update({ mostrar_precio: r.mostrar_precio === false }).eq("id", r.id); render() }
  else if (a === "del" && confirm(c.del)) { await supabase.from(c.t).delete().eq("id", r.id); render() }
})

tabBtn.onclick = () => {
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("activo"))
  document.querySelectorAll(".tab-contenido").forEach(t => t.style.display = "none")
  tabBtn.classList.add("activo"); root.style.display = "block"; render()
}

// ═══ PRODUCTOS DEL PANEL CLÁSICO: dónde aparece (categorías extra, botón LACA y paletas) ═══
// Se agrega solo al formulario y a la lista de la pestaña «Productos», sin tocar admin.html.
let armed = false, listo = false, COLS = null, CATS = [], LAMS = []
const _from = supabase.from.bind(supabase)
const COLUMNAS = "categorias_extra,en_todas_categorias,lamina_id,laminas_extra,en_todas_laminas"

function leerDonde() {
  const b = $("#lc-donde"), ck = s => [...b.querySelectorAll(s + " input:checked")].map(i => i.value)
  return { en_todas_categorias: $("#dd-todas-cat", b).checked, categorias_extra: ck("#dd-cats"), lamina_id: $("#dd-lam", b).value || null,
    en_todas_laminas: $("#dd-todas-lam", b).checked, laminas_extra: ck("#dd-lams") }
}
const fusionar = d => (armed && listo && d && !Array.isArray(d)) ? (armed = false, { ...d, ...leerDonde() }) : d
supabase.from = t => {
  const q = _from(t)
  if (t === "productos") { const i = q.insert.bind(q), u = q.update.bind(q); q.insert = d => i(fusionar(d)); q.update = d => u(fusionar(d)) }
  return q
}
// al pulsar «Guardar» en el formulario clásico, los datos nuevos viajan junto con los de siempre
document.addEventListener("click", e => { if (e.target.closest("#btn-guardar-producto")) { armed = true; setTimeout(() => armed = false, 0) } }, true)

async function cargarRefs() {
  if (COLS === null) { const { error } = await _from("productos").select(COLUMNAS).limit(1); COLS = !error }
  if (!COLS) return false
  const [c, l] = await Promise.all([_from("categorias").select("id,nombre").order("orden"), _from("laminas").select("id,titulo,lineas(nombre)").order("orden")])
  CATS = c.data || []; LAMS = (l.data || []).map(x => ({ v: x.id, t: `${x.lineas?.nombre || "?"} › ${x.titulo}` }))
  return true
}
const checks = (lista, sel) => lista.map(o => `<label class="check-label"><input type="checkbox" value="${esc(o.v)}" ${(sel || []).map(String).includes(String(o.v)) ? "checked" : ""}>${esc(o.t)}</label>`).join("")

const modalProd = $("#modal-producto")
async function montar() {
  listo = false; $("#lc-donde")?.remove()
  if (!(await cargarRefs())) return
  let v = { en_todas_categorias: false, categorias_extra: [], lamina_id: null, en_todas_laminas: false, laminas_extra: [] }
  const id = $("#prod-id").value
  if (id) { const { data } = await _from("productos").select(COLUMNAS).eq("id", id).single(); if (data) v = { ...v, ...data } }
  const b = document.createElement("div"); b.id = "lc-donde"
  b.innerHTML = `<label style="margin-top:12px;color:#adc15d">📍 Dónde más aparece este producto</label>
    <label class="check-label"><input type="checkbox" id="dd-todas-cat" ${v.en_todas_categorias ? "checked" : ""}>Aparece en TODAS las categorías (también en las que agregues después)</label>
    <label>O solo en estas categorías (además de la principal)</label>
    <div class="lc-checks" id="dd-cats">${checks(CATS.map(x => ({ v: x.id, t: x.nombre })), v.categorias_extra)}</div>
    <label style="margin-top:12px;color:#adc15d">🎨 Botón LACA y paletas</label>
    <select id="dd-lam"><option value="">— No aparece en las paletas de LACA —</option>${opciones(LAMS, v.lamina_id)}</select>
    <label class="check-label"><input type="checkbox" id="dd-todas-lam" ${v.en_todas_laminas ? "checked" : ""}>Aparece en TODAS las paletas de LACA</label>
    <label>O también en estas láminas</label>
    <div class="lc-checks" id="dd-lams">${checks(LAMS, v.laminas_extra)}</div>`
  $(".modal-botones", modalProd).before(b)
  listo = true
}
if (modalProd) new MutationObserver(() => { if (modalProd.style.display !== "none") montar(); else listo = false }).observe(modalProd, { attributes: true, attributeFilter: ["style"] })

// en la lista de productos se muestra dónde aparece cada uno
async function decorar() {
  const lista = $("#lista-productos"); if (!lista || !(await cargarRefs())) return
  const { data } = await _from("productos").select("id," + COLUMNAS)
  const m = Object.fromEntries((data || []).map(x => [String(x.id), x]))
  const cn = Object.fromEntries(CATS.map(c => [String(c.id), c.nombre])), ln = Object.fromEntries(LAMS.map(l => [String(l.v), l.t]))
  lista.querySelectorAll(".item-admin").forEach(it => {
    const mt = /editarProducto\('([^']+)'\)/.exec(it.innerHTML), x = mt && m[mt[1]]; if (!x || $(".lc-donde-tag", it)) return
    const p = []
    if (x.en_todas_categorias) p.push("todas las categorías")
    else if ((x.categorias_extra || []).length) p.push("también en " + x.categorias_extra.map(i => cn[i] || "?").join(", "))
    if (x.en_todas_laminas) p.push("🎨 todas las paletas LACA")
    else { const ls = [x.lamina_id, ...(x.laminas_extra || [])].filter(Boolean); if (ls.length) p.push("🎨 " + ls.map(i => ln[i] || "?").join(", ")) }
    if (p.length) $(".item-info", it)?.insertAdjacentHTML("beforeend", `<span class="lc-donde-tag">📍 ${esc(p.join(" · "))}</span>`)
  })
}
let tDec; const lp = $("#lista-productos")
if (lp) new MutationObserver(() => { clearTimeout(tDec); tDec = setTimeout(decorar, 300) }).observe(lp, { childList: true })
if (lp && lp.children.length) decorar() // por si la lista cargó antes que este archivo
