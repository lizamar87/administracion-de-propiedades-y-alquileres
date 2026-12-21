// Plan de contenido: enero 2027 · Lizamar Rivera Real Estate
const TEL = '787-530-7414 · 787-671-7343', MAIL = 'info@propertysolutionspr.net', WEB = 'www.LizamarRealEstate.com';
const POSTS = [
 {n:1, fecha:'2027-01-04', dia:'Lunes 4 de enero', pub:'Todos', tema:'Feliz 2027: ¿compras, vendes o alquilas?', img:'01-feliz-ano.png',
  texto:`¡Feliz 2027 de parte de Lizamar Rivera Real Estate! 🏠✨

¿Este es el año de…
🔑 comprar tu primera casa?
🏡 vender tu propiedad?
📦 mudarte a un lugar nuevo?

Cualquiera que sea tu meta, te acompaño en cada paso. Escríbeme y cuéntame qué buscas.

📞 ${TEL}
✉️ ${MAIL}
🌐 ${WEB}`,
  tags:'#LizamarRiveraRealEstate #BienesRaícesPR #RealEstatePR #PuertoRico #FelizAñoNuevo'},
 {n:2, fecha:'2027-01-06', dia:'Miércoles 6 de enero', pub:'Todos', tema:'Día de Reyes', img:null,
  texto:`¡Feliz Día de Reyes! 👑👑👑

Hoy muchos dejan la cajita con yerba esperando un regalo… 🌿

¿Y si este año el regalo son las llaves de tu propio hogar? 🔑

Si estás pensando en comprar, el primer paso es conversar. Te oriento sin compromiso.

📞 ${TEL}`,
  tags:'#DíaDeReyes #PuertoRico #CasaPropia #BienesRaícesPR #LizamarRiveraRealEstate'},
 {n:3, fecha:'2027-01-08', dia:'Viernes 8 de enero', pub:'Compradores', tema:'5 pasos para comprar tu primera casa', img:'03-pasos-comprar.png',
  texto:`🏡 ¿Quieres comprar tu primera casa? Estos son los 5 pasos:

1️⃣ Revisa tu crédito y tu presupuesto.
2️⃣ Precualifícate con un banco o una cooperativa para saber cuánto te prestan.
3️⃣ Busca propiedades con un profesional de bienes raíces.
4️⃣ Haz tu oferta y firma la opción de compra.
5️⃣ Inspección, tasación y cierre: ¡recibe tus llaves! 🔑

Pregunta también por los programas de ayuda para primeros compradores disponibles en Puerto Rico.

¿Tienes dudas sobre algún paso? Escríbeme: ${TEL}`,
  tags:'#PrimeraCasa #CompraTuCasa #BienesRaícesPR #PuertoRico #LizamarRiveraRealEstate'},
 {n:4, fecha:'2027-01-11', dia:'Lunes 11 de enero', pub:'Vendedores', tema:'¿Cuánto vale tu propiedad?', img:'04-cuanto-vale.png',
  texto:`💭 ¿Te has preguntado cuánto vale hoy tu propiedad?

Ponerle el precio correcto es la decisión más importante al vender:
📉 Si es muy alto, la propiedad se queda meses en el mercado.
📈 Si es muy bajo, dejas dinero sobre la mesa.

Comparo tu propiedad con ventas recientes de la zona para recomendarte un precio realista.

📩 Pide tu evaluación por mensaje o llama al ${TEL}`,
  tags:'#VendeTuCasa #BienesRaícesPR #RealEstatePR #PuertoRico #LizamarRiveraRealEstate'},
 {n:5, fecha:'2027-01-13', dia:'Miércoles 13 de enero', pub:'Compradores', tema:'¿Comprar o seguir alquilando?', img:null,
  texto:`🤔 ¿Comprar o seguir alquilando? Hazte estas preguntas:

🏡 ¿Planeas quedarte en la misma zona por varios años?
💼 ¿Tu trabajo y tus ingresos son estables?
💰 ¿Tienes ahorros para el pronto y los gastos de cierre?
📊 ¿Tu crédito está en buen estado?

Si respondiste "sí" a la mayoría, puede ser un buen momento para empezar a buscar tu casa.

Cada caso es distinto. Escríbeme y lo evaluamos juntos: ${TEL}`,
  tags:'#CompraTuCasa #PrimeraCasa #BienesRaícesPR #PuertoRico #LizamarRiveraRealEstate'},
 {n:6, fecha:'2027-01-15', dia:'Viernes 15 de enero', pub:'Compradores', tema:'Propiedad en venta (plantilla)', img:'06-en-venta.png',
  nota:'Plantilla: cambia el pueblo, el precio y los detalles por los de una propiedad real. Si me das los datos y fotos, te preparo la imagen.',
  texto:`🏡 ¡EN VENTA! [Pueblo]

💲 Precio: $[precio]
🛏️ [#] cuartos · 🛁 [#] baños
📐 [área o tamaño del solar]
✨ [2 o 3 detalles: marquesina, patio, cerca de…]

📞 Coordina tu visita: ${TEL}
✉️ ${MAIL}
🌐 ${WEB}`,
  tags:'#EnVenta #CasaEnVenta #BienesRaícesPR #PuertoRico #LizamarRiveraRealEstate'},
 {n:7, fecha:'2027-01-18', dia:'Lunes 18 de enero', pub:'Vendedores', tema:'Prepara tu casa para vender', img:'07-preparar.png',
  texto:`🧹 ¿Vas a vender? Prepara tu casa para causar una buena primera impresión:

1. Saca lo que no uses: los espacios se ven más grandes.
2. Repara lo pequeño: llaves que gotean, bombillas, puertas que no cierran.
3. Pinta con colores claros y neutros.
4. Limpia a fondo, sobre todo la cocina y los baños.
5. Cuida la entrada: es lo primero que ve el comprador.
6. Abre cortinas y enciende las luces para las fotos y las visitas.

Pequeños cambios pueden ayudarte a vender más rápido. ¿Te ayudo? ${TEL}`,
  tags:'#VendeTuCasa #ConsejosDeBienesRaíces #PuertoRico #LizamarRiveraRealEstate'},
 {n:8, fecha:'2027-01-20', dia:'Miércoles 20 de enero', pub:'Compradores', tema:'Documentos para tu préstamo hipotecario', img:null,
  texto:`📂 ¿Vas a solicitar un préstamo hipotecario? Ten a mano:

🪪 Identificación con foto
💼 Talonarios recientes y carta de empleo
🧾 Planillas de contribución sobre ingresos de los últimos años
🏦 Estados bancarios recientes
📄 Si trabajas por cuenta propia: estados financieros del negocio

Cada banco o cooperativa puede pedir documentos adicionales. Tenerlos listos acelera el proceso.

¿Listo para empezar tu búsqueda? ${TEL}`,
  tags:'#Hipoteca #CompraTuCasa #PrimeraCasa #PuertoRico #LizamarRiveraRealEstate'},
 {n:9, fecha:'2027-01-22', dia:'Viernes 22 de enero', pub:'Alquiler', tema:'Requisitos para alquilar', img:null,
  texto:`🔑 ¿Buscas un lugar para alquilar? Ten listos estos documentos:

✔️ Identificación con foto
✔️ Prueba de ingresos (talonarios recientes o planilla)
✔️ Carta de empleo
✔️ Estados bancarios recientes
✔️ Referencia de tu arrendador anterior (si aplica)

Con tus documentos listos, puedes separar la propiedad que te gusta antes que otros.

📩 Cuéntame qué buscas (pueblo, presupuesto y cuartos): ${TEL}`,
  tags:'#SeAlquila #ApartamentoEnAlquiler #CasaEnAlquiler #PuertoRico #LizamarRiveraRealEstate'},
 {n:10, fecha:'2027-01-25', dia:'Lunes 25 de enero', pub:'Vendedores', tema:'Por qué las fotos importan', img:null,
  texto:`📸 La primera visita a tu casa ocurre en un celular.

La mayoría de los compradores empiezan su búsqueda en internet. Si las fotos no llaman la atención, pasan a la siguiente propiedad.

Buenas fotos son:
☀️ Tomadas con luz natural
🧹 De espacios limpios y ordenados
📐 Desde ángulos que muestran todo el espacio
🏡 Con una foto de la fachada que invite a entrar

Al publicar tu propiedad cuido cada detalle de su presentación. Llámame: ${TEL}`,
  tags:'#VendeTuCasa #RealEstatePR #BienesRaícesPR #LizamarRiveraRealEstate'},
 {n:11, fecha:'2027-01-27', dia:'Miércoles 27 de enero', pub:'Compradores', tema:'Gastos además del pronto', img:null,
  texto:`💰 Comprar casa es más que el pronto pago. Prepárate también para:

🔎 Inspección de la propiedad
📊 Tasación (la pide el banco)
📝 Gastos de cierre: notaría, sellos, originación del préstamo y otros
🛡️ Seguro de la propiedad
🔧 Pequeños arreglos o la mudanza

Pide a tu banco o cooperativa un estimado de gastos de cierre desde el principio para que no haya sorpresas.

¿Dudas? Te oriento: ${TEL}`,
  tags:'#CompraTuCasa #PrimeraCasa #FinanzasPersonales #PuertoRico #LizamarRiveraRealEstate'},
 {n:12, fecha:'2027-01-29', dia:'Viernes 29 de enero', pub:'Todos', tema:'Cuéntame qué buscas', img:'12-que-buscas.png',
  texto:`🏡 ¿Buscas casa o apartamento? Te ayudo a encontrarlo.

Envíame un mensaje con:
📍 El pueblo o la zona que prefieres
💲 Tu presupuesto
🛏️ Cuántos cuartos necesitas
🔑 Si quieres comprar o alquilar

Te contacto con opciones que se ajusten a lo que necesitas.

📞 ${TEL}
✉️ ${MAIL}
🌐 ${WEB}`,
  tags:'#BienesRaícesPR #CasaEnVenta #SeAlquila #PuertoRico #LizamarRiveraRealEstate'}
];
if (typeof module !== 'undefined') module.exports = {POSTS, TEL, MAIL, WEB};
