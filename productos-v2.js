import { supabase } from "./supabase.js"

const WSP = "59168807598"
const $ = i => document.getElementById(i)
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
const num = s => parseFloat(String(s || "").replace(/[^\d.,]/g, "").replace(",", ".")) || 0
const bs = p => String(p).replace(/^Bs\s*/i, "")
// precio visible solo si hay precio y no está oculto; la promoción reemplaza al precio normal
const oculto = p => p.mostrar_precio === false || !p.precio
const efectivo = p => oculto(p) ? "" : (p.precio_promo || p.precio)
const precioHtml = p => oculto(p) ? `<span class="cp">Consultar precio</span>`
  : p.precio_promo ? `<span><s class="tach">Bs ${esc(bs(p.precio))}</s> Bs ${esc(bs(p.precio_promo))}</span>` : `<span>Bs ${esc(bs(p.precio))}</span>`
// texto "real": tiene al menos una letra o número (descarta "-", ".", "•")
const real = s => /[\p{L}\p{N}]/u.test(s || "")
// ordena descripciones tipo "Uso y beneficios: ... Para quiénes: ..." en secciones con título
const fmt = d => {
  const p = d.split(/(Uso y beneficios|Para qui[eé]nes|Cantidad|Valor)\s*:/i)
  if (p.length < 3) return `<p class="ds">${esc(d)}</p>`
  let h = ""
  for (let k = 1; k < p.length; k += 2) h += `<dt>${esc(p[k])}</dt><dd>${esc(p[k + 1].trim())}</dd>`
  return `<dl class="ds">${h}</dl>`
}

const q = new URLSearchParams(location.search)
const marcaId = q.get("marca"), categoriaId = q.get("categoria")

// ── CARRITO (se guarda en el navegador para que siga al cambiar de marca) ──
const KEY = "isa_cart_v2"
let cart = []
try { cart = JSON.parse(localStorage.getItem(KEY)) || [] } catch (e) {}
const saveCart = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)) } catch (e) {} badge() }
const badge = () => {
  const n = cart.reduce((a, x) => a + x.q, 0)
  $("bdg").textContent = n
  $("bdg").style.display = n ? "block" : "none"
}
const total = () => cart.reduce((a, x) => a + num(x.p) * x.q, 0)
const toast = t => {
  const e = $("toast"); e.textContent = t; e.classList.add("s")
  clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("s"), 2200)
}

// ── DATOS ──
// Un producto aparece en su categoría principal y en las categorías extra que se le hayan marcado
const prodsQ = extras => {
  let q = supabase.from("productos").select("*").eq("marca_id", marcaId)
  q = extras ? q.or(`categoria_id.eq.${categoriaId},categorias_extra.cs.{${categoriaId}},en_todas_categorias.eq.true`) : q.eq("categoria_id", categoriaId)
  return q.eq("activo", true).order("orden", { ascending: true })
}
const brandsQ = extras => {
  let q = supabase.from("productos").select("marcas(id, nombre, orden, logo_url)")
  q = extras ? q.or(`categoria_id.eq.${categoriaId},categorias_extra.cs.{${categoriaId}},en_todas_categorias.eq.true`) : q.eq("categoria_id", categoriaId)
  return q.eq("activo", true)
}
const conExtras = async build => { const r = await build(true); return r.error ? build(false) : r }

const [rM, rC, rP, rB, rPo] = await Promise.all([
  supabase.from("marcas").select("nombre, logo_url").eq("id", marcaId).single(),
  supabase.from("categorias").select("nombre").eq("id", categoriaId).single(),
  conExtras(prodsQ),
  conExtras(brandsQ),
  supabase.from("portadas").select("imagen_url").eq("marca_id", marcaId).eq("categoria_id", categoriaId).eq("activo", true).limit(1)
])
if (rM.error || rP.error) {
  $("stage").innerHTML = "<p style='padding:40px'>No se pudo cargar esta marca.</p>"
  throw rM.error || rP.error
}
const marca = rM.data, catNombre = rC.data?.nombre || "", prods = rP.data || []
document.title = `${marca.nombre} · ISA Cosmetics`

// marcas de la categoría (para el menú y la última hoja)
const vistos = new Set(), marcas = []
;(rB.data || []).forEach(it => {
  const m = Array.isArray(it.marcas) ? it.marcas[0] : it.marcas
  if (m && !vistos.has(m.id)) { vistos.add(m.id); marcas.push(m) }
})
marcas.sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99))

// ── PÁGINAS (todas llevan su número) ──
const pages = []
const add = (html, cls) => { const s = document.createElement("section"); s.className = "page " + cls; s.innerHTML = `<span class="tab">${pages.length + 1}</span>` + html; pages.push(s) }

// Hoja 1: portada. Usa la imagen propia de la marca en esta categoría (panel admin → LACA → Portadas de marca);
// si no hay, queda un fondo verde limpio de ISA. Nunca se usan fotos genéricas con otras marcas.
const portada = rPo?.data?.[0]?.imagen_url
add(`<div class="hero${portada ? "" : " sin"}"${portada ? ` style="background-image:url('${esc(portada)}')"` : ""}></div>
     <div class="lg">${marca.logo_url ? `<img src="${esc(marca.logo_url)}" alt="${esc(marca.nombre)}">` : `<b>${esc(marca.nombre)}</b>`}</div>
     <p class="kic">${esc(catNombre)}</p><h1>${esc(marca.nombre)}</h1>
     <p class="cnt">${prods.length} producto${prods.length !== 1 ? "s" : ""} seleccionados</p>`, "cov")

// Hojas de producto
prods.forEach((p, i) => {
  const nombre = (p.nombre || "").trim(), desc = (p.descripcion || "").trim()
  add(`<div class="fig">${p.imagen_url ? `<img src="${esc(p.imagen_url)}" alt="${esc(nombre)}" onerror="this.remove()">` : ""}</div>
    <div class="info">
      <div class="br">${esc(marca.nombre)}</div>
      ${real(nombre) ? `<div class="nm">${esc(nombre)}</div>` : ""}
      ${real(desc) ? fmt(desc) : ""}
      <div class="pz">
        ${precioHtml(p)}
        <button class="bag" data-a="add" data-i="${i}" aria-label="Agregar al carrito"><svg viewBox="0 0 24 24"><path d="M6 8h12l1 12H5zM9 8a3 3 0 016 0"/></svg></button>
        <a class="wa" target="_blank" rel="noopener" href="https://wa.me/${WSP}?text=${encodeURIComponent("Hola, quiero consultar sobre: " + nombre)}">Consultar</a>
      </div>
    </div>`, "prod")
})

// Hojas finales, sin hojas en blanco: 1 o 2 según haga falta para que cada hoja doble salga completa
const otras = marcas.filter(m => m.id !== marcaId)
const explorar = `<p class="kic">Sigue explorando</p><h2>${esc(catNombre)}</h2>
  <div class="otras">${otras.map(m => `<a class="ob" href="productos-v2?marca=${m.id}&categoria=${categoriaId}">${m.logo_url ? `<span class="lg"><img src="${esc(m.logo_url)}" alt=""></span>` : ""}${esc(m.nombre)}</a>`).join("")}</div>`
const ayuda = `<a href="https://wa.me/${WSP}" target="_blank" rel="noopener">Pedir asesoría por WhatsApp</a>
  <a class="cta2" href="index.html" onclick="sessionStorage.setItem('volverCatalogo','si')">Ver otras categorías</a>`
if (pages.length % 2 === 0) {
  add(explorar, "fin")
  add(`<h2>¿Te ayudamos a elegir?</h2><p>Escríbenos y te asesoramos por WhatsApp.</p>${ayuda}`, "fin")
} else add(explorar + ayuda, "fin")
const N = pages.length
$("stage").append(...pages)

// ── VISOR ──
let cur = 0, pv = 2
function show(i) {
  pv = innerWidth < 800 ? 1 : 2
  document.documentElement.style.setProperty("--pv", pv)
  cur = Math.max(0, Math.min(i, N - 1)); cur -= cur % pv
  pages.forEach((p, k) => p.classList.toggle("on", k >= cur && k < cur + pv))
  const s = $("stage"); s.style.animation = "none"; s.offsetHeight; s.style.animation = ""
  $("cnt").textContent = pv === 2 ? `${cur + 1}-${Math.min(cur + 2, N)} / ${N}` : `${cur + 1} / ${N}`
  $("pv_").disabled = cur === 0; $("nx").disabled = cur + pv >= N
}
$("pv_").onclick = () => show(cur - pv)
$("nx").onclick = () => show(cur + pv)
addEventListener("keydown", e => {
  if (e.key === "ArrowRight") show(cur + pv)
  if (e.key === "ArrowLeft") show(cur - pv)
  if (e.key === "Escape") drawer(0)
})
addEventListener("resize", () => show(cur))
let x0 = 0
$("stage").addEventListener("touchstart", e => x0 = e.touches[0].clientX, { passive: true })
$("stage").addEventListener("touchend", e => {
  const dx = e.changedTouches[0].clientX - x0
  if (Math.abs(dx) > 50) show(cur + (dx < 0 ? pv : -pv))
})

// ── MENÚ / CARRITO ──
function drawer(mode) {
  const D = $("dr")
  if (!mode) { D.classList.remove("open"); return }
  $("dt").textContent = mode === "menu" ? `Marcas · ${catNombre}` : "Tu carrito"
  $("db").innerHTML = mode === "menu"
    ? marcas.map(m => `<a class="mi ${m.id === marcaId ? "on" : ""}" href="productos-v2?marca=${m.id}&categoria=${categoriaId}">${esc(m.nombre)}</a>`).join("")
      + `<a class="mi" href="index.html" onclick="sessionStorage.setItem('volverCatalogo','si')">← Todas las categorías</a>`
    : cart.length
      ? cart.map((x, k) => `<div class="ci"><div><b>${esc(x.n)}</b><small>${esc(x.b)}</small><div class="q"><button data-a="dec" data-k="${k}">−</button>${x.q}<button data-a="inc" data-k="${k}">+</button></div></div><div>${x.p ? "Bs " + num(x.p) * x.q : "A consultar"}</div></div>`).join("")
        + `<div class="tot"><span>Total</span><span>Bs ${total()}</span></div><button class="go" data-a="send">Enviar pedido por WhatsApp</button>`
      : "<p style='padding:20px 0'>Tu carrito está vacío. Toca la bolsa en un producto para agregarlo.</p>"
  D.classList.add("open")
}
$("mn").onclick = () => drawer("menu")
$("ct").onclick = () => drawer("cart")
$("dl").onclick = () => { toast("En el cuadro de impresión elige «Guardar como PDF»"); setTimeout(print, 1000) }
$("sh").onclick = async () => {
  try {
    if (navigator.share) await navigator.share({ title: `${marca.nombre} · ISA Cosmetics`, url: location.href })
    else { await navigator.clipboard.writeText(location.href); toast("Enlace copiado") }
  } catch (e) {}
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-a]"); if (!t) return
  const a = t.dataset.a
  if (a === "x") drawer(0)
  else if (a === "add") {
    const p = prods[+t.dataset.i], ex = cart.find(x => x.id === p.id)
    if (ex) ex.q++; else cart.push({ id: p.id, n: p.nombre, b: marca.nombre, p: efectivo(p), q: 1 })
    saveCart(); toast("Agregado al carrito")
  } else if (a === "inc" || a === "dec") {
    const x = cart[+t.dataset.k]; x.q += a === "inc" ? 1 : -1
    if (x.q < 1) cart.splice(+t.dataset.k, 1)
    saveCart(); drawer("cart")
  } else if (a === "send") {
    const l = cart.map(x => `• ${x.q}x ${x.n} (${x.b})`).join("\n")
    open(`https://wa.me/${WSP}?text=${encodeURIComponent("Hola, quiero hacer este pedido:\n" + l + "\nTotal: Bs " + total())}`, "_blank")
  }
})
// zoom de la foto del producto
document.addEventListener("click", e => {
  const im = e.target.closest(".fig img"); if (!im) return
  const z = document.createElement("div"); z.id = "zoom"; z.innerHTML = `<img src="${im.src}" alt="">`
  z.onclick = () => z.remove(); document.body.append(z)
})
badge()
show(0)
