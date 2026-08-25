/* =====================================================================
   app.js — Planeador EF · Nueva Escuela Mexicana
   ---------------------------------------------------------------------
   Aquí vive toda la lógica de la app:
     · Cálculo automático de la Fase NEM
     · Menús dependientes de Contenido y PDA (catálogo oficial SEP)
     · Generación de la planeación (con IA de Google o con plantilla local)
     · Guardado en el propio dispositivo
     · Exportar a PDF
   ===================================================================== */


/* =====================================================================
   BLOQUE 1 · CONFIGURACIÓN DE LA INTELIGENCIA ARTIFICIAL
   =====================================================================

   CÓMO CONSEGUIR TU LLAVE GRATIS (te toma 2 minutos):

     1. Entra a  https://aistudio.google.com/apikey
     2. Inicia sesión con tu cuenta de Google (la misma del correo).
     3. Presiona el botón azul  "Create API key"  /  "Crear clave de API".
     4. Si te pide elegir un proyecto, deja el que aparece por defecto.
     5. Copia el texto largo que aparece (empieza con  AIza… ).
     6. Pégalo abajo, entre las comillas, en lugar de TU_API_KEY_AQUI.

   OPCIÓN MÁS SEGURA Y RECOMENDADA:
     No toques esta línea y mejor pega tu llave dentro de la app,
     en el botón ⚙ (Ajustes). Se guarda solo en tu teléfono y así
     tu llave nunca queda escrita dentro del archivo.
   --------------------------------------------------------------------- */

const API_KEY = 'TU_API_KEY_AQUI';

// Modelo gratuito de Google. Si en el futuro cambia el nombre,
// solo modifica el texto de esta línea.
const MODELO_IA = 'gemini-1.5-flash';

const URL_IA = 'https://generativelanguage.googleapis.com/v1beta/models/'
             + MODELO_IA + ':generateContent';


/* =====================================================================
   BLOQUE 2 · CATÁLOGOS FIJOS DE LA NEM
   (Los Contenidos y PDA de la SEP están en el archivo catalogo.js)
   ===================================================================== */

/* Los 7 ejes articuladores del Plan de Estudio 2022 */
const EJES_ARTICULADORES = [
  'Inclusión',
  'Pensamiento crítico',
  'Interculturalidad crítica',
  'Igualdad de género',
  'Vida saludable',
  'Apropiación de las culturas a través de la lectura y la escritura',
  'Artes y experiencias estéticas'
];

/* Elementos centrales de la Educación Física (Anexo EF de la NEM) */
const ELEMENTOS_EF = ['Motricidad', 'Corporeidad', 'Creatividad motriz'];

/* Capacidades, habilidades y destrezas (Anexo EF de la NEM) */
const CAPACIDADES_EF = [
  'Capacidades perceptivo-motrices',
  'Capacidades socio-motrices',
  'Capacidades físico-motrices',
  'Habilidades y destrezas motrices'
];

/* Metodologías sociocríticas sugeridas por la NEM, con sus momentos */
const METODOLOGIAS = [
  {
    nombre: 'Aprendizaje Basado en Proyectos Comunitarios (ABPC)',
    corto:  'ABPC',
    momentos: ['Planeación: identificación, recuperación y planificación',
               'Acción: acercamiento, comprensión y producción',
               'Intervención: integración, difusión y avances'],
    nota: 'Ideal cuando la clase se convierte en un proyecto que transforma algo de la comunidad.'
  },
  {
    nombre: 'Aprendizaje Servicio (AS)',
    corto:  'AS',
    momentos: ['Punto de partida', 'Lo que sé y lo que quiero saber',
               'Organicemos las actividades', 'Creatividad en marcha',
               'Compartimos y evaluamos lo aprendido'],
    nota: 'El grupo aprende mientras presta un servicio real a otras personas de la escuela o la colonia.'
  },
  {
    nombre: 'Aprendizaje Basado en Problemas (ABP)',
    corto:  'ABP',
    momentos: ['Presentemos', 'Recolectemos', 'Formulemos el problema',
               'Organicemos la experiencia', 'Vivamos la experiencia',
               'Resultados y análisis'],
    nota: 'Se parte de un problema concreto que el grupo debe resolver con sus propias soluciones motrices.'
  },
  {
    nombre: 'Aprendizaje Basado en Indagación (STEAM)',
    corto:  'STEAM',
    momentos: ['Introducción', 'Diseño de la investigación',
               'Organización de la experiencia', 'Resultados y análisis'],
    nota: 'El grupo investiga, mide y comprueba (por ejemplo, pulsaciones, distancias o tiempos).'
  }
];

/* Estrategias didácticas propias de Educación Física */
const ESTRATEGIAS_EF = [
  'Juego motor', 'Formas jugadas', 'Circuito de acción motriz',
  'Juegos cooperativos', 'Juegos modificados', 'Expresión corporal',
  'Iniciación deportiva', 'Deporte educativo', 'Actividades rítmicas',
  'Retos y desafíos motores', 'Juegos tradicionales y autóctonos'
];

/* Instrumentos de evaluación formativa */
const INSTRUMENTOS_EVAL = [
  'Registro anecdótico', 'Lista de cotejo', 'Rúbrica',
  'Escala de valoración', 'Diario del docente', 'Portafolio de evidencias',
  'Ficha de autoevaluación', 'Ficha de coevaluación', 'Observación directa'
];

/* Relación grado → fase (regla oficial de la NEM) */
const GRADOS = {
  primaria:   [ {v:'1', t:'1.º de primaria', fase:3}, {v:'2', t:'2.º de primaria', fase:3},
                {v:'3', t:'3.º de primaria', fase:4}, {v:'4', t:'4.º de primaria', fase:4},
                {v:'5', t:'5.º de primaria', fase:5}, {v:'6', t:'6.º de primaria', fase:5} ],
  secundaria: [ {v:'1', t:'1.º de secundaria', fase:6}, {v:'2', t:'2.º de secundaria', fase:6},
                {v:'3', t:'3.º de secundaria', fase:6} ]
};


/* =====================================================================
   BLOQUE 3 · ATAJOS Y AVISOS
   ===================================================================== */

const $  = (id) => document.getElementById(id);
const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

let temporizadorAviso = null;

function aviso(texto, tipo='ok'){
  const caja = $('aviso');
  caja.textContent = texto;
  caja.className = 'aviso no-print ' + tipo;
  caja.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { caja.hidden = true; }, 3800);
}

function cargando(mostrar, texto='Generando tu planeación…'){
  $('cargandoTexto').textContent = texto;
  $('cargando').hidden = !mostrar;
}

/* Convierte texto peligroso en texto seguro para mostrar en pantalla */
function limpio(t){
  return String(t ?? '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

/* Convierte una lista en <li> */
function comoLista(arr){
  if (!Array.isArray(arr) || arr.length === 0) return '—';
  return '<ul>' + arr.map(x => '<li>' + limpio(x) + '</li>').join('') + '</ul>';
}

/* Pone la primera letra en mayúscula */
function mayus(t){
  t = String(t ?? '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/* Quita el punto final para poder encadenar frases */
function sinPunto(t){
  return String(t ?? '').trim().replace(/[.;]+$/, '');
}


/* =====================================================================
   BLOQUE 4 · PINTAR LAS OPCIONES DEL FORMULARIO
   ===================================================================== */

function casilla(grupo, valor, etiqueta, tipo='checkbox'){
  return '<label class="opcion">'
       +   '<input type="' + tipo + '" name="' + grupo + '" value="' + limpio(valor) + '">'
       +   '<span>' + limpio(etiqueta) + '</span>'
       + '</label>';
}

function pintarOpcionesFijas(){
  $('listaEjes').innerHTML         = EJES_ARTICULADORES.map(e => casilla('eje', e, e)).join('');
  $('listaElementos').innerHTML    = ELEMENTOS_EF.map(e => casilla('elemento', e, e)).join('');
  $('listaCapacidades').innerHTML  = CAPACIDADES_EF.map(c => casilla('capacidad', c, c)).join('');
  $('listaEstrategias').innerHTML  = ESTRATEGIAS_EF.map(e => casilla('estrategia', e, e)).join('');
  $('listaInstrumentos').innerHTML = INSTRUMENTOS_EVAL.map(i => casilla('instrumento', i, i)).join('');

  $('metodologia').innerHTML = METODOLOGIAS
    .map((m,i) => '<option value="' + i + '">' + limpio(m.nombre) + '</option>').join('');

  mostrarNotaMetodologia();
}

function mostrarNotaMetodologia(){
  const m = METODOLOGIAS[$('metodologia').value || 0];
  $('notaMetodologia').innerHTML =
    '<b>Momentos:</b> ' + m.momentos.map(limpio).join(' → ') + '<br>' + limpio(m.nota);
}


/* =====================================================================
   BLOQUE 5 · NIVEL → GRADO → FASE → CONTENIDO → PDA
   ===================================================================== */

function faseDe(nivel, grado){
  const lista = GRADOS[nivel] || [];
  const g = lista.find(x => x.v === grado);
  return g ? g.fase : null;
}

function alCambiarNivel(){
  const nivel = $('nivel').value;
  const sel   = $('grado');

  if (!nivel){
    sel.innerHTML = '<option value="">Elige nivel primero</option>';
    sel.disabled = true;
  } else {
    sel.innerHTML = '<option value="">Elige…</option>'
      + GRADOS[nivel].map(g => '<option value="' + g.v + '">' + g.t + '</option>').join('');
    sel.disabled = false;
  }
  alCambiarGrado();
}

function alCambiarGrado(){
  const nivel = $('nivel').value;
  const grado = $('grado').value;
  const fase  = faseDe(nivel, grado);

  if (fase){
    $('faseBox').hidden = false;
    const info  = CATALOGO_SEP[String(fase)];
    const gs    = info.grados.map(g => g + '.º');
    const texto = gs.slice(0, -1).join(', ') + ' y ' + gs[gs.length - 1];
    $('faseTexto').textContent =
      'Fase ' + fase + ' · ' + info.nivel + ' · grados ' + texto
      + ' · Campo formativo De lo Humano y lo Comunitario';
  } else {
    $('faseBox').hidden = true;
  }

  llenarContenidos();
}

function llenarContenidos(){
  const nivel  = $('nivel').value;
  const grado  = $('grado').value;
  const fase   = faseDe(nivel, grado);
  const sel    = $('contenido');
  const soloEF = $('soloEF').checked;

  if (!fase){
    sel.innerHTML = '<option value="">Elige nivel y grado primero</option>';
    sel.disabled = true;
    llenarPDA();
    return;
  }

  const lista = CATALOGO_SEP[String(fase)].contenidos
    .map((c, i) => ({ ...c, i }))
    .filter(c => (soloEF ? c.ef : true))
    .filter(c => (c.pda[grado] || []).length > 0);

  sel.innerHTML = '<option value="">Elige un contenido…</option>'
    + lista.map(c =>
        '<option value="' + c.i + '">' + (c.ef ? '● ' : '') + limpio(c.contenido) + '</option>'
      ).join('');
  sel.disabled = false;

  llenarPDA();
}

function llenarPDA(){
  const nivel = $('nivel').value;
  const grado = $('grado').value;
  const fase  = faseDe(nivel, grado);
  const idx   = $('contenido').value;
  const caja  = $('listaPDA');

  if (!fase || idx === ''){
    caja.innerHTML = '<p class="vacio">Selecciona un contenido para ver sus PDA.</p>';
    return;
  }

  const pdas = CATALOGO_SEP[String(fase)].contenidos[Number(idx)].pda[grado] || [];

  if (pdas.length === 0){
    caja.innerHTML = '<p class="vacio">Este contenido no tiene PDA para el grado elegido.</p>';
    return;
  }

  caja.innerHTML = pdas.map(p => casilla('pda', p, p)).join('');
  // Si solo hay uno, se marca automáticamente
  if (pdas.length === 1) caja.querySelector('input').checked = true;
}


/* =====================================================================
   BLOQUE 6 · LEER TODO LO QUE ESCRIBIÓ EL DOCENTE
   ===================================================================== */

function marcados(grupo){
  return $$('input[name="' + grupo + '"]:checked').map(i => i.value);
}

function leerFormulario(){
  const nivel = $('nivel').value;
  const grado = $('grado').value;
  const fase  = faseDe(nivel, grado);
  const idx   = $('contenido').value;

  const contenido = (fase && idx !== '')
    ? CATALOGO_SEP[String(fase)].contenidos[Number(idx)].contenido
    : '';

  return {
    // Datos generales
    escuela:   $('escuela').value.trim(),
    cct:       $('cct').value.trim(),
    docente:   $('docente').value.trim(),
    ciclo:     $('ciclo').value.trim(),
    nivel, grado, grupo: $('grupo').value.trim(),
    fase,
    sesiones:  Number($('sesiones').value) || 1,
    duracion:  $('duracion').value,
    periodo:   $('periodo').value.trim(),

    // Elementos curriculares
    campo: 'De lo Humano y lo Comunitario',
    contenido,
    pda:          marcados('pda'),
    ejes:         marcados('eje'),
    elementos:    marcados('elemento'),
    capacidades:  marcados('capacidad'),
    vinculacion:  $('vinculacion').value.trim(),

    // Contexto
    problema:    $('problema').value.trim(),
    diagnostico: $('diagnostico').value.trim(),
    espacio:     $('espacio').value,
    materiales:  $('materiales').value.trim(),

    // Enfoque
    metodologia:  METODOLOGIAS[$('metodologia').value || 0],
    estrategias:  marcados('estrategia'),
    instrumentos: marcados('instrumento'),
    ajustes:      $('ajustes').value.trim(),

    // Control
    creada: new Date().toISOString()
  };
}

function validar(d){
  if (!d.nivel || !d.grado) return 'Elige el nivel y el grado.';
  if (!d.contenido)         return 'Elige un contenido del catálogo SEP.';
  if (d.pda.length === 0)   return 'Marca al menos un PDA.';
  if (!d.problema)          return 'Describe el problema o situación de la comunidad.';
  if (!d.materiales)        return 'Escribe con qué materiales cuentas.';
  return null;
}


/* =====================================================================
   BLOQUE 7 · EL TEXTO (PROMPT) QUE SE LE MANDA A LA IA
   ===================================================================== */

function construirPrompt(d){
  return `Eres un asesor técnico pedagógico mexicano, especialista en Educación Física y en el
Plan de Estudio 2022 de la Nueva Escuela Mexicana (NEM). Diseña una planeación didáctica
COMPLETA, realista y lista para aplicarse.

INSTRUCCIÓN DE SISTEMA — CUMPLIMIENTO OBLIGATORIO PARA EL "DESARROLLO" DE CADA SESIÓN:
Tienes terminantemente PROHIBIDO responder el "desarrollo" de cada sesión con conceptos
abstractos, teóricos o generalidades pedagógicas. Cada una de las 6 actividades motrices del
"desarrollo" debe ser una SECUENCIA MOTRIZ 100% práctica y ejecutable de inmediato en el patio
o la cancha, coherente con la Fase NEM seleccionada y con los materiales y el espacio elegidos.
Ignora cualquier tentación de resumir o generalizar: escribe como si le estuvieras dando al
docente la instrucción exacta que va a leer en voz alta frente al grupo. Más adelante, en
"=== FORMATO DE SALIDA ===", se detalla la estructura EXACTA (título, estrategia, descripción,
variantes, vinculación y duración) que debes respetar para cada una de las 6 actividades.

=== DATOS DEL GRUPO ===
Nivel: ${d.nivel} · Grado: ${d.grado}.º · Grupo: ${d.grupo || 'único'} · Fase NEM: ${d.fase}
Sesiones a planear: ${d.sesiones} · Duración de cada sesión: ${d.duracion}
Espacio disponible: ${d.espacio}
Materiales disponibles (NO uses ningún otro material): ${d.materiales}
Diagnóstico del grupo: ${d.diagnostico || 'sin información adicional'}
Ajustes razonables requeridos: ${d.ajustes || 'ninguno señalado'}

=== ELEMENTOS CURRICULARES OFICIALES (respétalos literalmente) ===
Campo formativo: ${d.campo}
Contenido: ${d.contenido}
Procesos de Desarrollo de Aprendizaje (PDA):
${d.pda.map(p => '  - ' + p).join('\n')}
Ejes articuladores seleccionados: ${d.ejes.join(', ') || 'no señalados'}
Elementos centrales de la EF a favorecer: ${d.elementos.join(', ') || 'motricidad, corporeidad y creatividad motriz'}
Capacidades a estimular: ${d.capacidades.join(', ') || 'las que correspondan a la fase'}
Vinculación con otros campos: ${d.vinculacion || 'no señalada'}

=== CONTEXTO COMUNITARIO ===
Problema o situación de la comunidad: ${d.problema}

=== ENFOQUE DIDÁCTICO ===
Metodología: ${d.metodologia.nombre}
Momentos de la metodología: ${d.metodologia.momentos.join(' → ')}
Estrategias didácticas de EF a emplear: ${d.estrategias.join(', ') || 'juego motor y formas jugadas'}
Instrumentos de evaluación: ${d.instrumentos.join(', ') || 'registro anecdótico y lista de cotejo'}

=== REGLAS OBLIGATORIAS ===
1. Enfoque sistémico e integral de la motricidad. NADA de enfoque mecanicista, ni ejercicios
   aislados, ni pruebas de rendimiento, ni eliminación de participantes.
2. Todas las actividades deben poder realizarse en el espacio y con los materiales indicados.
3. Cada sesión incluye variabilidad de la práctica: modificar regla, espacio, tiempo, rol,
   móvil o implemento.
4. El cierre de cada sesión debe llevar preguntas de reflexión dirigidas al alumnado
   (por ejemplo: ¿qué fue lo más difícil?, ¿de qué otra forma lo harías?, ¿cómo puedes mejorar?).
5. La evaluación es formativa: trabaja con el error, incluye autoevaluación, coevaluación y
   heteroevaluación, y se enfoca en el proceso, no en la calificación.
6. Lenguaje incluyente y adecuado a la edad de ${d.grado}.º de ${d.nivel}.
7. Escribe todo en español de México.
8. PROHIBIDO usar frases abstractas, vagas o genéricas dentro del campo "descripcion" de cada
   actividad del "desarrollo" (por ejemplo, están PROHIBIDAS frases como "se realiza un juego
   para trabajar la motricidad", "los alumnos practican la habilidad correspondiente" o "se
   hace una dinámica grupal"). Cada "descripcion" debe leerse como una instrucción real que
   cualquier docente podría ejecutar HOY MISMO en el patio o la cancha: quién se organiza y
   cómo (equipos, parejas, filas, estaciones, círculo, número de integrantes), qué movimiento o
   acción motriz concreta realiza cada alumno, con qué material EXACTO de los seleccionados, en
   qué parte del espacio disponible, bajo qué regla o consigna, y cómo se adapta puntualmente a
   la Fase NEM indicada. Si un docente pudiera leer la descripción y no supiera exactamente qué
   mandar hacer al grupo, la descripción está mal escrita y debes corregirla.
9. Las 6 actividades del "desarrollo" deben ser progresivas (de menor a mayor complejidad) y
   variadas entre sí: NO repitas la misma estrategia didáctica en las 6 actividades de una
   misma sesión. Deben ser coherentes con la Fase NEM, ejecutables en el espacio disponible y
   usar ÚNICAMENTE los materiales indicados en "Materiales disponibles" (no inventes materiales
   que el docente no señaló).

=== FORMATO DE SALIDA ===
Responde ÚNICAMENTE con un objeto JSON válido, sin texto antes ni después, sin bloques de
código, con exactamente esta forma:

{
  "tituloSituacion": "nombre atractivo de la situación de aprendizaje",
  "propositoGeneral": "un párrafo con el propósito de la secuencia",
  "problematizacion": "pregunta detonadora que conecta el contenido con el problema comunitario",
  "productoFinal": "producto o evidencia final que entrega el grupo",
  "sesiones": [
    {
      "numero": 1,
      "titulo": "nombre de la sesión",
      "momentoMetodologia": "momento de la metodología que corresponde",
      "intencion": "qué se busca lograr en esta sesión",
      "inicio": ["actividad de activación 1", "actividad 2"],
      "desarrollo": [
        {
          "numero": 1,
          "nombre": "Nombre atractivo e innovador de la actividad (NUNCA genérico, ej. NO 'Actividad de pases')",
          "estrategia": "Etiqueta corta de la estrategia didáctica utilizada, por ejemplo: Juegos Modificados, Circuito de Acción Motriz, Reto Motor, Juegos Cooperativos, Formas Jugadas, Actividades Rítmicas, Iniciación Deportiva, Juegos Tradicionales y Autóctonos o Expresión Corporal",
          "descripcion": "Párrafo narrativo 100% práctico y ejecutable en el patio/cancha: describe paso a paso la dinámica, cómo se organiza el grupo (equipos, parejas, filas, estaciones, círculo y número de integrantes), la adecuación explícita a la Fase NEM indicada, e integra de forma explícita el espacio disponible y los materiales exactos seleccionados. Sin generalidades ni conceptos abstractos.",
          "variantes": [
            "Variante 1: modificación concreta de complejidad, regla o espacio, alineada a la estrategia motriz de esta actividad",
            "Variante 2: otra modificación concreta y distinta a la variante 1"
          ],
          "campoVinculado": "Campo formativo con el que se vincula esta actividad (puede ser De lo Humano y lo Comunitario u otro campo del Plan de Estudio 2022 si aplica de forma natural)",
          "justificacionVinculacion": "justificación pedagógica breve, en una sola frase, de por qué esta actividad se vincula con ese campo formativo",
          "duracion": "duración estimada de la actividad, formato 'X–Y min' (por ejemplo 10–12 min)"
        }
      ],
      "cierre": ["vuelta a la calma y reflexión"],
      "variantes": ["cómo hacerla más fácil", "cómo hacerla más retadora"],
      "preguntasReflexion": ["pregunta 1", "pregunta 2"],
      "materialesSesion": "materiales exactos de esta sesión"
    }
  ],
  "criteriosEvaluacion": ["criterio 1", "criterio 2", "criterio 3"],
  "indicadoresLogro": [
    { "indicador": "lo observable en el alumnado", "nivelEsperado": "cómo se ve el logro" }
  ],
  "evidencias": ["evidencia 1", "evidencia 2"],
  "retroalimentacion": "cómo se dará la retroalimentación y cómo se trabajará con el error",
  "adecuaciones": ["ajuste razonable 1", "ajuste razonable 2"],
  "vinculacionComunidad": "cómo se involucra a las familias o a la comunidad"
}

Genera exactamente ${d.sesiones} objetos dentro de "sesiones".
Genera EXACTAMENTE 6 objetos dentro de "desarrollo" en CADA una de esas sesiones, numerados
del 1 al 6 en el campo "numero", cada uno con la estructura completa indicada arriba
(nombre, estrategia, descripcion, variantes, campoVinculado, justificacionVinculacion y
duracion). No entregues menos ni más de 6 actividades por sesión.`;
}


/* =====================================================================
   BLOQUE 8 · LLAMADA A LA API DE GOOGLE GEMINI
   ===================================================================== */

function llaveActiva(){
  const guardada = localStorage.getItem('pef_apikey');
  if (guardada && guardada.trim()) return guardada.trim();
  if (API_KEY && API_KEY !== 'TU_API_KEY_AQUI') return API_KEY;
  return null;
}

async function generarConIA(d){
  const llave = llaveActiva();
  if (!llave) throw new Error('sin-llave');

  const cuerpo = {
    contents: [{ parts: [{ text: construirPrompt(d) }] }],
    generationConfig: {
      temperature: 0.75,
      maxOutputTokens: 8192,
      responseMimeType: 'application/json'
    }
  };

  const respuesta = await fetch(URL_IA + '?key=' + encodeURIComponent(llave), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo)
  });

  if (!respuesta.ok){
    const detalle = await respuesta.text();
    console.error('Respuesta de Google:', detalle);
    if (respuesta.status === 400 || respuesta.status === 403)
      throw new Error('La llave (API Key) no es válida o no tiene permisos.');
    if (respuesta.status === 429)
      throw new Error('Se alcanzó el límite gratuito por hoy. Intenta más tarde.');
    throw new Error('Google respondió con un error ' + respuesta.status + '.');
  }

  const datos = await respuesta.json();
  const texto = datos?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!texto) throw new Error('La IA no devolvió contenido.');

  // Por si acaso viniera envuelto en ```json … ```
  const limpiado = texto.replace(/^```(?:json)?/i,'').replace(/```$/,'').trim();

  try {
    return JSON.parse(limpiado);
  } catch (e) {
    console.error('JSON recibido:', limpiado);
    throw new Error('La respuesta de la IA llegó incompleta. Vuelve a intentarlo.');
  }
}


/* =====================================================================
   BLOQUE 9 · PLANTILLA LOCAL (funciona SIN internet y SIN llave)
   ===================================================================== */

/* Arma las 6 actividades motrices del DESARROLLO con la estructura NEM
   (encabezado + estrategia, descripción práctica, 2 variantes, vinculación y duración),
   usada por la plantilla local cuando no hay IA disponible. */
function construirActividadesLocal(d){
  const estrategiasBase = [
    'Juegos Modificados', 'Circuito de Acción Motriz', 'Reto Motor',
    'Juegos Cooperativos', 'Formas Jugadas', 'Juegos Tradicionales y Autóctonos'
  ];
  const listaEstrategias = d.estrategias.length
    ? d.estrategias.map(mayus)
    : estrategiasBase;

  const nombres = [
    'Exploradores en acción', 'La ruta del reto', 'Equipo que suma, equipo que gana',
    'El desafío en cadena', 'Constructores de movimiento', 'La misión final del equipo'
  ];

  const actividades = [];
  for (let i = 0; i < 6; i++){
    const estrategia = listaEstrategias[i % listaEstrategias.length];
    actividades.push({
      numero: i + 1,
      nombre: nombres[i] + ' (' + sinPunto(d.contenido) + ')',
      estrategia: estrategia,
      descripcion:
        'En el ' + d.espacio.toLowerCase() + ', el grupo se organiza en ' +
        (i % 2 === 0 ? 'equipos de 4 a 6 integrantes' : 'parejas que rotan cada dos rondas') +
        ' para resolver, mediante ' + estrategia.toLowerCase() + ', una consigna motriz ligada a "' +
        sinPunto(d.contenido) + '", adecuada a la Fase ' + d.fase + '. Se utilizan exactamente los ' +
        'materiales disponibles (' + d.materiales + '): el docente delimita ' + (i + 2) +
        ' zonas o estaciones dentro del ' + d.espacio.toLowerCase() + ' y explica la regla antes de ' +
        'iniciar; cada equipo ejecuta la acción motriz indicada, rota de estación al escuchar la señal ' +
        'y el docente observa el desempeño para ajustar la dificultad sobre la marcha.',
      variantes: [
        'Más accesible: se amplía el espacio de cada estación, se reduce la distancia entre marcas o se otorgan intentos adicionales antes de rotar.',
        'Más retador: se reduce el tiempo por estación, se agrega un implemento extra o se pide una forma distinta de resolver la misma consigna.'
      ],
      campoVinculado: d.campo,
      justificacionVinculacion:
        'Favorece ' + (d.elementos[0] || 'la motricidad') + ' a partir de un reto con sentido para el grupo.',
      duracion: (7 + i) + '–' + (9 + i) + ' min'
    });
  }
  return actividades;
}

function generarLocal(d){
  const pdaTexto  = d.pda[0] || d.contenido;
  const momentos   = d.metodologia.momentos;

  const sesiones = [];
  for (let n = 1; n <= d.sesiones; n++){
    const momento = momentos[Math.min(n - 1, momentos.length - 1)];
    sesiones.push({
      numero: n,
      titulo: n === 1 ? 'Exploramos y nos ponemos de acuerdo'
            : n === d.sesiones ? 'Compartimos lo aprendido con la comunidad'
            : 'Ponemos a prueba nuestras soluciones (' + n + ')',
      momentoMetodologia: momento,
      intencion: 'Avanzar en el PDA: ' + sinPunto(pdaTexto) + '.',
      inicio: [
        'Bienvenida y recuperación de saberes previos: se plantea la pregunta detonadora al grupo.',
        'Activación general con desplazamientos libres en el ' + d.espacio.toLowerCase() +
          ', variando velocidad, dirección y niveles.',
        'Acuerdos de convivencia y cuidado: se recuerdan reglas de seguridad y respeto.'
      ],
      desarrollo: construirActividadesLocal(d),
      cierre: [
        'Vuelta a la calma con respiración y movilidad articular suave.',
        'Círculo de reflexión: el grupo comparte hallazgos y dificultades.',
        'Registro breve del docente en el instrumento de evaluación elegido.'
      ],
      variantes: [
        'Para hacerlo más accesible: ampliar el espacio, reducir la distancia o permitir más intentos.',
        'Para hacerlo más retador: reducir el tiempo, añadir un implemento o pedir una solución distinta a la anterior.'
      ],
      preguntasReflexion: [
        '¿Qué fue lo más fácil y lo más difícil de realizar?',
        '¿De qué otra forma podrías resolverlo?',
        '¿Cómo puedes mejorar tu desempeño la próxima sesión?',
        '¿Qué hicimos para que todas y todos participaran?'
      ],
      materialesSesion: d.materiales
    });
  }

  return {
    tituloSituacion: 'Nos movemos para transformar nuestra comunidad',
    propositoGeneral:
      'Que el alumnado de ' + d.grado + '.º de ' + d.nivel + ' avance en el contenido "' +
      d.contenido + '" del campo formativo ' + d.campo + ', a partir de situaciones lúdicas ' +
      'y motrices vinculadas con una situación real de su comunidad, favoreciendo ' +
      (d.elementos.join(', ') || 'la motricidad, la corporeidad y la creatividad motriz') + '.',
    problematizacion:
      '¿Cómo podemos usar el juego y el movimiento para responder a esta situación de nuestra comunidad: ' +
      sinPunto(d.problema) + '?',
    productoFinal:
      'Propuesta colectiva de actividades físicas diseñada por el grupo y compartida con la comunidad escolar.',
    sesiones,
    criteriosEvaluacion: [
      'Participa de manera activa y respetuosa en las situaciones motrices propuestas.',
      'Propone y pone a prueba soluciones distintas ante el reto planteado.',
      'Reconoce sus posibilidades y límites, y los de sus compañeras y compañeros.',
      'Colabora en la construcción y el cumplimiento de los acuerdos de convivencia.'
    ],
    indicadoresLogro: d.pda.map(p => ({
      indicador: p,
      nivelEsperado: 'Lo realiza de manera autónoma y lo explica con sus propias palabras.'
    })),
    evidencias: [
      'Registro fotográfico o en video de las sesiones (con autorización).',
      'Ficha de autoevaluación y coevaluación del alumnado.',
      'Producto final elaborado por los equipos.'
    ],
    retroalimentacion:
      'La retroalimentación se da durante la propia sesión, mediante preguntas que ayuden al ' +
      'alumnado a darse cuenta de lo que hizo y de lo que puede mejorar. El error se trata como ' +
      'punto de partida para acordar una nueva estrategia, nunca como una falta.',
    adecuaciones: d.ajustes
      ? [d.ajustes,
         'Se ajustan distancias, tiempos y reglas para garantizar la participación de todas y todos.']
      : ['Se ajustan distancias, tiempos y reglas para garantizar la participación de todas y todos.',
         'Se ofrecen apoyos entre pares y roles alternativos dentro de la misma actividad.'],
    vinculacionComunidad:
      'Se invita a las familias a la sesión de cierre y se difunde la propuesta del grupo en los ' +
      'espacios de la escuela y de la colonia.',
    _origen: 'plantilla'
  };
}


/* =====================================================================
   BLOQUE 10 · DIBUJAR EL DOCUMENTO EN PANTALLA
   ===================================================================== */

function fila(titulo, contenido){
  return '<tr><th>' + limpio(titulo) + '</th><td>' + contenido + '</td></tr>';
}

/* Dibuja las actividades del DESARROLLO con el formato exigido por la NEM:
   encabezado (Actividad X: nombre + etiqueta de estrategia a la derecha),
   descripción práctica, 2 variantes y pie con vinculación + duración.
   Si la planeación viene de un formato anterior (desarrollo como lista de
   textos simples), se conserva compatibilidad usando comoLista(). */
function renderDesarrollo(desarrollo, materialesSesion){
  if (!Array.isArray(desarrollo) || desarrollo.length === 0) return '—';

  if (typeof desarrollo[0] === 'string') return comoLista(desarrollo);

  return desarrollo.map(a => {
    const variantesHtml = (Array.isArray(a.variantes) && a.variantes.length)
      ? '<ul style="margin:6px 0 0 18px;padding:0;">'
          + a.variantes.map(v => '<li>' + limpio(v) + '</li>').join('')
        + '</ul>'
      : '';

    return '<div class="actividad-card" '
        + 'style="border:1px solid #ddd;border-radius:10px;padding:12px 14px;'
        + 'margin-bottom:10px;background:#fafafa;">'

      +   '<div style="display:flex;justify-content:space-between;align-items:flex-start;'
      +     'gap:8px;flex-wrap:wrap;margin-bottom:6px;">'
      +     '<h4 style="margin:0;font-size:14.5px;color:#7a1f2b;">'
      +       'Actividad ' + limpio(a.numero) + ': ' + limpio(a.nombre)
      +     '</h4>'
      +     '<span style="background:#7a1f2b;color:#fff;font-size:11px;padding:3px 10px;'
      +       'border-radius:999px;white-space:nowrap;">' + limpio(a.estrategia || '—') + '</span>'
      +   '</div>'

      +   '<p style="margin:0 0 8px 0;font-size:13.5px;line-height:1.5;">'
      +     limpio(a.descripcion)
      +   '</p>'

      +   (variantesHtml
            ? '<div style="font-size:13.5px;margin-bottom:8px;"><b>Variantes:</b>' + variantesHtml + '</div>'
            : '')

      +   '<p style="margin:0;font-size:12.5px;color:#555;border-top:1px dashed #ccc;padding-top:6px;">'
      +     '🔗 Vinculación: ' + limpio(a.campoVinculado || '—')
      +     (a.justificacionVinculacion ? ' (' + limpio(a.justificacionVinculacion) + ')' : '')
      +     ' · ⏱ ' + limpio(a.duracion || '—')
      +   '</p>'
      + '</div>';
  }).join('');
}

function renderDocumento(d, p){
  const fecha = new Date().toLocaleDateString('es-MX',
    { day:'2-digit', month:'long', year:'numeric' });

  let html = '';

  /* --- Encabezado --- */
  html += '<div class="doc-encabezado">'
       +   '<h2>Planeación didáctica de Educación Física</h2>'
       +   '<p>Nueva Escuela Mexicana · Plan de Estudio 2022 · Fase ' + d.fase + '</p>'
       +   (d.escuela ? '<p><b>' + limpio(d.escuela) + '</b>' + (d.cct ? ' · CCT ' + limpio(d.cct) : '') + '</p>' : '')
       + '</div>';

  /* --- 1. Datos generales --- */
  html += '<section class="doc-seccion"><h3>1. Datos generales</h3>'
       +  '<table class="doc-tabla">'
       +    fila('Docente', limpio(d.docente || '—'))
       +    fila('Nivel y grado', mayus(limpio(d.nivel)) + ' · ' + limpio(d.grado) + '.º ' +
                 (d.grupo ? 'grupo ' + limpio(d.grupo) : ''))
       +    fila('Fase NEM', 'Fase ' + d.fase)
       +    fila('Ciclo escolar', limpio(d.ciclo || '—'))
       +    fila('Periodo de aplicación', limpio(d.periodo || '—'))
       +    fila('Número de sesiones', d.sesiones + ' sesiones de ' + limpio(d.duracion))
       +    fila('Espacio', limpio(d.espacio))
       +  '</table></section>';

  /* --- 2. Situación de aprendizaje --- */
  html += '<section class="doc-seccion"><h3>2. Situación de aprendizaje</h3>'
       +  '<table class="doc-tabla">'
       +    fila('Título', '<b>' + limpio(p.tituloSituacion) + '</b>')
       +    fila('Problema o situación de la comunidad', limpio(d.problema))
       +    fila('Pregunta problematizadora', limpio(p.problematizacion))
       +    fila('Propósito', limpio(p.propositoGeneral))
       +    fila('Producto o evidencia final', limpio(p.productoFinal))
       +  '</table></section>';

  /* --- 3. Elementos curriculares --- */
  html += '<section class="doc-seccion"><h3>3. Elementos curriculares</h3>'
       +  '<table class="doc-tabla">'
       +    fila('Campo formativo', limpio(d.campo))
       +    fila('Contenido', limpio(d.contenido))
       +    fila('Procesos de Desarrollo de Aprendizaje (PDA)', comoLista(d.pda))
       +    fila('Ejes articuladores', comoLista(d.ejes))
       +    fila('Elementos centrales de la EF', comoLista(d.elementos))
       +    fila('Capacidades a estimular', comoLista(d.capacidades))
       +    fila('Vinculación con otros campos', limpio(d.vinculacion || '—'))
       +  '</table></section>';

  /* --- 4. Enfoque didáctico --- */
  html += '<section class="doc-seccion"><h3>4. Enfoque didáctico</h3>'
       +  '<table class="doc-tabla">'
       +    fila('Metodología', limpio(d.metodologia.nombre))
       +    fila('Momentos de la metodología', comoLista(d.metodologia.momentos))
       +    fila('Estrategias didácticas de EF', comoLista(d.estrategias))
       +    fila('Materiales', limpio(d.materiales))
       +    fila('Diagnóstico del grupo', limpio(d.diagnostico || '—'))
       +  '</table></section>';

  /* --- 5. Secuencia didáctica --- */
  html += '<section class="doc-seccion"><h3>5. Secuencia didáctica</h3>';

  (p.sesiones || []).forEach(s => {
    html += '<div class="tabla-scroll"><table class="doc-tabla" style="margin-bottom:14px">'
         +  '<thead><tr><th colspan="2">Sesión ' + limpio(s.numero) + ' · ' + limpio(s.titulo) + '</th></tr></thead>'
         +  fila('Momento de la metodología', limpio(s.momentoMetodologia || '—'))
         +  fila('Intención didáctica', limpio(s.intencion))
         +  '<tr><th><span class="momento">Inicio</span></th><td>' + comoLista(s.inicio) + '</td></tr>'
         +  '<tr><th><span class="momento">Desarrollo</span></th><td>' + renderDesarrollo(s.desarrollo, s.materialesSesion || d.materiales) + '</td></tr>'
         +  '<tr><th><span class="momento">Cierre</span></th><td>' + comoLista(s.cierre) + '</td></tr>'
         +  fila('Variantes (variabilidad de la práctica)', comoLista(s.variantes))
         +  fila('Preguntas de reflexión', comoLista(s.preguntasReflexion))
         +  fila('Materiales de la sesión', limpio(s.materialesSesion || d.materiales))
         +  '</table></div>';
  });

  html += '</section>';

  /* --- 6. Evaluación formativa --- */
  let filasInd = '';
  (p.indicadoresLogro || []).forEach(i => {
    filasInd += '<tr><td>' + limpio(i.indicador) + '</td><td>' + limpio(i.nivelEsperado) + '</td></tr>';
  });

  html += '<section class="doc-seccion"><h3>6. Evaluación formativa</h3>'
       +  '<table class="doc-tabla">'
       +    fila('Criterios de evaluación', comoLista(p.criteriosEvaluacion))
       +    fila('Instrumentos', comoLista(d.instrumentos.length ? d.instrumentos
                                            : ['Registro anecdótico','Lista de cotejo']))
       +    fila('Momentos', comoLista(['Diagnóstica: al inicio de la secuencia',
                                        'Formativa: durante cada sesión',
                                        'Final: al presentar el producto']))
       +    fila('Agentes', comoLista(['Autoevaluación','Coevaluación','Heteroevaluación']))
       +    fila('Retroalimentación y trabajo con el error', limpio(p.retroalimentacion))
       +    fila('Evidencias', comoLista(p.evidencias))
       +  '</table>';

  if (filasInd){
    html += '<div class="tabla-scroll"><table class="doc-tabla" style="margin-top:12px">'
         +  '<thead><tr><th>Indicador de logro</th><th>Nivel esperado</th></tr></thead>'
         +  '<tbody>' + filasInd + '</tbody></table></div>';
  }
  html += '</section>';

  /* --- 7. Inclusión y comunidad --- */
  html += '<section class="doc-seccion"><h3>7. Inclusión y vínculo con la comunidad</h3>'
       +  '<table class="doc-tabla">'
       +    fila('Ajustes razonables', comoLista(p.adecuaciones))
       +    fila('Vinculación con familias y comunidad', limpio(p.vinculacionComunidad))
       +  '</table></section>';

  /* --- Firmas y pie --- */
  html += '<div class="doc-firmas">'
       +   '<div class="firma">' + limpio(d.docente || 'Docente de Educación Física') + '<br>Docente</div>'
       +   '<div class="firma">Dirección escolar</div>'
       + '</div>';

  html += '<p class="doc-pie">Elaborada el ' + fecha
       +  ' · Generada con Planeador EF · '
       +  (p._origen === 'plantilla' ? 'Plantilla interna (sin conexión)' : 'Asistida con IA')
       +  ' · Contenidos y PDA tomados del Programa Sintético de la Fase ' + d.fase + ' (SEP, 2024)</p>';

  $('documento').innerHTML = html;
}


/* =====================================================================
   BLOQUE 11 · GUARDAR EN EL DISPOSITIVO
   ===================================================================== */

const CLAVE = 'pef_planeaciones';

function leerGuardadas(){
  try { return JSON.parse(localStorage.getItem(CLAVE)) || []; }
  catch(e){ return []; }
}

function escribirGuardadas(lista){
  localStorage.setItem(CLAVE, JSON.stringify(lista));
  $('contadorGuardadas').textContent = lista.length;
}

function guardarActual(){
  if (!estado.datos || !estado.plan){ aviso('Primero genera una planeación.', 'info'); return; }

  const lista = leerGuardadas();
  const registro = {
    id: estado.id || ('p' + Date.now()),
    titulo: estado.plan.tituloSituacion,
    resumen: estado.datos.nivel + ' · ' + estado.datos.grado + '.º · Fase ' + estado.datos.fase,
    fecha: new Date().toISOString(),
    datos: estado.datos,
    plan: estado.plan
  };

  const i = lista.findIndex(x => x.id === registro.id);
  if (i >= 0) lista[i] = registro; else lista.unshift(registro);

  escribirGuardadas(lista);
  estado.id = registro.id;
  pintarGuardadas();
  aviso('Planeación guardada en este dispositivo.', 'ok');
}

function pintarGuardadas(){
  const lista = leerGuardadas();
  escribirGuardadas(lista);
  const caja = $('listaGuardadas');

  if (lista.length === 0){
    caja.innerHTML = '<p class="vacio">Todavía no has guardado ninguna planeación.</p>';
    return;
  }

  caja.innerHTML = lista.map(r =>
      '<div class="guardada">'
    +   '<div class="guardada-info">'
    +     '<strong>' + limpio(r.titulo) + '</strong>'
    +     '<small>' + limpio(r.resumen) + ' · '
    +       new Date(r.fecha).toLocaleDateString('es-MX') + '</small>'
    +   '</div>'
    +   '<button class="btn btn-mini" data-abrir="' + r.id + '">Abrir</button>'
    +   '<button class="btn btn-mini btn-peligro" data-borrar="' + r.id + '">Borrar</button>'
    + '</div>'
  ).join('');
}

function abrirGuardada(id){
  const r = leerGuardadas().find(x => x.id === id);
  if (!r) return;
  estado.id = r.id; estado.datos = r.datos; estado.plan = r.plan;
  renderDocumento(r.datos, r.plan);
  cambiarVista('documento');
}

function borrarGuardada(id){
  if (!confirm('¿Borrar esta planeación? No se puede recuperar.')) return;
  escribirGuardadas(leerGuardadas().filter(x => x.id !== id));
  pintarGuardadas();
  aviso('Planeación borrada.', 'info');
}


/* =====================================================================
   BLOQUE 12 · NAVEGACIÓN Y ESTADO
   ===================================================================== */

const estado = { datos:null, plan:null, id:null };

function cambiarVista(nombre){
  $$('.vista').forEach(v => v.classList.remove('is-active'));
  $('vista-' + nombre).classList.add('is-active');
  $$('.tab').forEach(t => t.classList.toggle('is-active', t.dataset.vista === nombre));
  window.scrollTo({ top:0, behavior:'smooth' });
}


/* =====================================================================
   BLOQUE 13 · GENERAR LA PLANEACIÓN
   ===================================================================== */

async function generar(evento){
  evento.preventDefault();

  const d = leerFormulario();
  const error = validar(d);
  if (error){ aviso(error, 'error'); return; }

  const quiereIA = $('usarIA').checked && llaveActiva() && navigator.onLine;
  let plan;

  cargando(true, quiereIA ? 'La IA está diseñando tu planeación…' : 'Armando tu planeación…');

  try {
    if (quiereIA){
      plan = await generarConIA(d);
      plan._origen = 'ia';
    } else {
      await new Promise(r => setTimeout(r, 350));   // pequeña pausa visual
      plan = generarLocal(d);
    }
  } catch (e){
    console.error(e);
    plan = generarLocal(d);
    aviso(e.message === 'sin-llave'
      ? 'Sin llave de IA: se usó la plantilla interna.'
      : e.message + ' Se usó la plantilla interna.', 'info');
  } finally {
    cargando(false);
  }

  estado.datos = d;
  estado.plan  = plan;
  estado.id    = null;

  renderDocumento(d, plan);
  cambiarVista('documento');
  if (plan._origen !== 'plantilla') aviso('Planeación generada con IA.', 'ok');
}


/* =====================================================================
   BLOQUE 14 · ARRANQUE DE LA APP
   ===================================================================== */

function actualizarNotaModo(){
  const hayLlave = !!llaveActiva();
  const usar = $('usarIA').checked;
  $('notaModo').textContent = (hayLlave && usar)
    ? 'Modo Inteligencia Artificial activado (necesita internet).'
    : 'Modo sin conexión: la planeación se arma con la plantilla interna. Agrega tu llave en ⚙ Ajustes para usar la IA.';
}

function actualizarConexion(){
  const p = $('estadoConexion');
  p.textContent = navigator.onLine ? 'En línea' : 'Sin conexión';
  p.className = 'pill ' + (navigator.onLine ? 'pill-on' : 'pill-off');
}

function iniciar(){
  pintarOpcionesFijas();
  pintarGuardadas();

  // Ajustes guardados
  $('apiKeyInput').value = localStorage.getItem('pef_apikey') || '';
  $('usarIA').checked    = localStorage.getItem('pef_usarIA') === '1';
  actualizarNotaModo();
  actualizarConexion();

  // --- Menús dependientes ---
  $('nivel').addEventListener('change', alCambiarNivel);
  $('grado').addEventListener('change', alCambiarGrado);
  $('soloEF').addEventListener('change', llenarContenidos);
  $('contenido').addEventListener('change', llenarPDA);
  $('metodologia').addEventListener('change', mostrarNotaMetodologia);

  // --- Formulario ---
  $('formPlaneacion').addEventListener('submit', generar);
  $('btnLimpiar').addEventListener('click', () => {
    if (!confirm('¿Borrar todo lo que escribiste en el formulario?')) return;
    $('formPlaneacion').reset();
    alCambiarNivel();
    pintarOpcionesFijas();
    aviso('Formulario limpio.', 'info');
  });

  // --- Documento ---
  $('btnPDF').addEventListener('click', () => {
    if (!estado.plan){ aviso('Primero genera una planeación.', 'info'); return; }
    window.print();
  });
  $('btnGuardar').addEventListener('click', guardarActual);
  $('btnRegenerar').addEventListener('click', () => cambiarVista('formulario'));

  // --- Guardadas ---
  $('listaGuardadas').addEventListener('click', (e) => {
    const abrir  = e.target.dataset.abrir;
    const borrar = e.target.dataset.borrar;
    if (abrir)  abrirGuardada(abrir);
    if (borrar) borrarGuardada(borrar);
  });

  // --- Pestañas ---
  $$('.tab').forEach(t => t.addEventListener('click', () => cambiarVista(t.dataset.vista)));

  // --- Ajustes ---
  $('btnAjustes').addEventListener('click', () => { $('modalAjustes').hidden = false; });
  $('btnCerrarAjustes').addEventListener('click', () => { $('modalAjustes').hidden = true; });
  $('btnGuardarAjustes').addEventListener('click', () => {
    localStorage.setItem('pef_apikey', $('apiKeyInput').value.trim());
    localStorage.setItem('pef_usarIA', $('usarIA').checked ? '1' : '0');
    actualizarNotaModo();
    $('modalAjustes').hidden = true;
    aviso('Ajustes guardados.', 'ok');
  });
  $('usarIA').addEventListener('change', actualizarNotaModo);

  // --- Conexión ---
  window.addEventListener('online',  actualizarConexion);
  window.addEventListener('offline', actualizarConexion);
}

document.addEventListener('DOMContentLoaded', iniciar);


/* =====================================================================
   BLOQUE 15 · PWA: SERVICE WORKER Y BOTÓN DE INSTALAR
   ===================================================================== */

if ('serviceWorker' in navigator){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then(()  => console.log('Modo sin conexión listo.'))
      .catch(e  => console.log('No se pudo activar el modo sin conexión:', e));
  });
}

let eventoInstalar = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  eventoInstalar = e;
  $('btnInstalar').hidden = false;
});

document.addEventListener('DOMContentLoaded', () => {
  $('btnInstalar').addEventListener('click', async () => {
    if (!eventoInstalar) return;
    eventoInstalar.prompt();
    await eventoInstalar.userChoice;
    eventoInstalar = null;
    $('btnInstalar').hidden = true;
  });
});

window.addEventListener('appinstalled', () => {
  $('btnInstalar').hidden = true;
  aviso('¡App instalada en tu pantalla de inicio!', 'ok');
});
