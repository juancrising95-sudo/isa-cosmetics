import { supabase } from "./supabase.js"

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
const esLaca = m => /^laca$/i.test(String(m.nombre || "").trim())

document.addEventListener("DOMContentLoaded", async () => {
  const categoriaSlug = window.location.pathname
    .split("/").pop().replace(".html", "")

  const contenedor = document.querySelector(".grid-marcas")

  // PASO 1: obtener el id de la categoría por su slug
  const { data: categoria, error: errorCat } = await supabase
    .from("categorias")
    .select("*")
    .eq("slug", categoriaSlug)
    .single()

  if (errorCat || !categoria) {
    console.error("No se encontró la categoría:", categoriaSlug)
    contenedor.innerHTML = "<p>No se encontró la categoría</p>"
    return
  }

  // PASO 2: buscar marcas a través de productos (no directamente en marcas)
  // incluye los productos cuya categoría principal es esta y los que la tienen como categoría extra
  const base = () => supabase.from("productos").select("marca_id, marcas(id, nombre, logo_url, orden)").eq("activo", true)
  let { data: productosData, error } = await base().or(`categoria_id.eq.${categoria.id},categorias_extra.cs.{${categoria.id}},en_todas_categorias.eq.true`)
  if (error) ({ data: productosData, error } = await base().eq("categoria_id", categoria.id))

  if (error) {
    console.error("Error cargando marcas:", error)
    return
  }

  // PASO 3: eliminar marcas duplicadas y contar sus productos
  const marcasUnicas = []
  const cuenta = {}

  productosData.forEach(item => {
    const marca = Array.isArray(item.marcas) ? item.marcas[0] : item.marcas
    if (!marca) return
    if (!cuenta[marca.id]) { cuenta[marca.id] = 0; marcasUnicas.push(marca) }
    cuenta[marca.id]++
  })

  // PASO 4: LACA primero, luego por orden
  marcasUnicas.sort((a, b) => (esLaca(b) - esLaca(a)) || (a.orden ?? 99) - (b.orden ?? 99))

  contenedor.innerHTML = ""

  if (!marcasUnicas.length) {
    contenedor.innerHTML = "<p style='text-align:center;opacity:.7'>Pronto agregaremos marcas a esta categoría.</p>"
    return
  }

  marcasUnicas.forEach((marca, i) => {
    const laca = esLaca(marca)
    const n = cuenta[marca.id]
    const link = document.createElement("a")
    // Todas las marcas (LACA incluida) llevan a sus productos de esta categoría
    link.href = `productos-v2?marca=${marca.id}&categoria=${categoria.id}`
    link.className = "marca" + (laca ? " marca-laca" : "")
    link.style.animationDelay = (0.05 + i * 0.07) + "s"
    link.innerHTML = `
      <span class="mlogo">${marca.logo_url ? `<img src="${esc(marca.logo_url)}" alt="">` : ""}</span>
      <span class="mtxt"><b>${esc(String(marca.nombre).trim())}</b>
        <small>${laca ? "★ Recomendada por ISA · " : ""}${n} producto${n !== 1 ? "s" : ""}</small></span>
      <span class="mflecha">›</span>`
    contenedor.appendChild(link)
    // Debajo de LACA: acceso extra a sus paletas de color
    if (laca) {
      const p = document.createElement("a")
      p.href = "laca"; p.className = "paletas-link"; p.textContent = "🎨 Ver las paletas de color de LACA →"
      contenedor.appendChild(p)
    }
  })
})
