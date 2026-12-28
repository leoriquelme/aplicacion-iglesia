// Novedades de la app: salen primero en el cuadro de Inicio, durante DIAS_NOVEDAD días desde su fecha.
// Para anunciar un cambio nuevo, agrega una entrada ARRIBA (la más nueva primero) con un id que no se repita.
// fecha = 'AAAA-MM-DD'. to y boton son opcionales (a dónde lleva el botón).

export const NOVEDADES = [
  {
    id: 'n-2026-12-28-asistencia-sin-senal', fecha: '2026-12-28', icono: 'hand', to: '/asistencia', boton: 'Ir a Asistencia',
    titulo: 'Toma asistencia aunque se corte internet',
    texto: 'Marca familias completas y anota visitas sin señal: queda guardado en el teléfono y se envía solo cuando vuelve la conexión.',
  },
  {
    id: 'n-2026-12-28-equipos-mi-iglesia', fecha: '2026-12-28', icono: 'users', to: '/congrega/equipos', boton: 'Ver los equipos',
    titulo: 'La banda en Adora, los demás equipos en Mi iglesia',
    texto: 'En Adora queda la banda: instrumentos, voces, sonido y proyección. Bienvenida, niños y los demás equipos están en Mi iglesia, y ahí mismo te anotas para servir.',
  },
  {
    id: 'n-2026-12-28-imprimir-cancion', fecha: '2026-12-28', icono: 'print', to: '/canciones', boton: 'Ver canciones',
    titulo: 'Imprime una canción',
    texto: 'Abre una canción, toca Opciones y luego Imprimir: sale una hoja limpia con la letra y los acordes, en el tono que elegiste.',
  },
  {
    id: 'n-2026-12-28-compartir-solas', fecha: '2026-12-28', icono: 'globe', to: '/canciones/biblioteca', boton: 'Agregar una canción',
    titulo: 'Comparte tus canciones con la comunidad',
    texto: 'Al agregar una canción aceptas ser responsable de su letra, y queda disponible en la comunidad con tu nombre. Si prefieres, la guardas solo para tu iglesia.',
  },
  {
    id: 'n-2026-12-28-agregar-buscando', fecha: '2026-12-28', icono: 'search', to: '/canciones/biblioteca', boton: 'Agregar una canción',
    titulo: 'Agregar una canción parte buscándola',
    texto: 'Escribe el título: si ya la tienes, es un himno conocido o está en la comunidad, la usas con un toque. Si no aparece, la agregas ahí mismo.',
  },
  {
    id: 'n-2026-12-24-programa-horas', fecha: '2026-12-24', icono: 'calendar', to: '/eventos', boton: 'Ver eventos',
    titulo: 'El servicio, con sus horas',
    texto: 'Al editar un evento puedes poner cuántos minutos dura cada parte y quién dirige cada canción: la app calcula a qué hora toca cada cosa. También puedes partir copiando el servicio anterior.',
  },
  {
    id: 'n-2026-12-24-buscador', fecha: '2026-12-24', icono: 'search', to: '/buscar', boton: 'Buscar',
    titulo: 'Un solo buscador para todo',
    texto: 'Toca la lupa de arriba, en cualquier app, y encuentra hermanos, canciones y eventos en el mismo lugar.',
  },
  {
    id: 'n-2026-12-24-comunidad', fecha: '2026-12-24', icono: 'globe', to: '/canciones/biblioteca', boton: 'Buscar en la comunidad',
    titulo: 'Quizás ya está escrita',
    texto: 'Al agregar una canción, escribe el título y la app te avisa si ya está en la comunidad. La copias con un toque.',
  },
  {
    id: 'n-2026-12-24-importar-canciones', fecha: '2026-12-24', icono: 'music', to: '/canciones/importar', boton: 'Importar una canción',
    titulo: 'Importar canciones sin desorden',
    texto: 'Al pegar una canción sin títulos, ahora se respeta cada estrofa tal como viene y la app reconoce mejor el pre coro, el coro, el puente y los interludios.',
  },
  {
    id: 'n-2026-12-24-mi-perfil', fecha: '2026-12-24', icono: 'user', to: '/ajustes/perfil', boton: 'Ver mi perfil',
    titulo: 'Todo lo tuyo en Mi perfil',
    texto: 'Mi ficha y Mi perfil ahora son una sola pantalla: tu foto, tu cumpleaños, tus datos de contacto y tu familia.',
  },
  {
    id: 'n-2026-12-21-diez-versos', fecha: '2026-12-21', icono: 'music',
    titulo: 'Hasta 10 versos por canción',
    texto: 'Ahora cada parte de la canción (Verso, Coro, Puente…) puede repetirse hasta 10 veces: VERSO 1 hasta VERSO 10. Antes el máximo era 5.',
  },
  {
    id: 'n-2026-11-28-proponer-buscar', fecha: '2026-11-28', icono: 'users',
    titulo: 'Buscar al proponer a alguien',
    texto: 'En un evento, al tocar Proponer a alguien ahora hay un buscador por nombre. Arriba salen sugeridos los que ya han servido o tienen un rol en sus ajustes, y abajo todos los demás.',
  },
  {
    id: 'n-2026-11-28-lapiz-izquierda', fecha: '2026-11-28', icono: 'edit',
    titulo: 'Editar canción, a la izquierda',
    texto: 'En una canción, el lápiz para editar ahora está junto a Presentar y los otros botones de la izquierda. A la derecha queda solo el tono, para no tocarlos por error.',
  },
  {
    id: 'n-2026-11-28-acordes-latinos', fecha: '2026-11-28', icono: 'music',
    titulo: 'Acordes como LA, MI, SI',
    texto: 'Ahora la app reconoce los acordes escritos en mayúsculas como LA, MI, SI, DO#m o SOL7. Al pegar la canción y tocar Autodetectar, quedan listos y también cambian de tono.',
  },
  {
    id: 'n-2026-11-28-orden-derecha', fecha: '2026-11-28', icono: 'music',
    titulo: 'Orden de la canción a la derecha',
    texto: 'Al editar el orden de una canción (lápiz junto a los círculos), el orden sale a la derecha de la letra y ya no queda tapado. Toca una parte (Verso, Coro…) para sumarla al final.',
  },
  {
    id: 'n-2026-11-27-directorio', fecha: '2026-11-27', icono: 'users', to: '/congrega/perfil', boton: 'Ir a Mi perfil',
    titulo: 'Directorio de hermanos',
    texto: 'Si quieres, en Mi perfil puedes aparecer en el directorio con tu celular, para que los hermanos te llamen o escriban. Es voluntario.',
  },
  {
    id: 'n-2026-11-27-saludar', fecha: '2026-11-27', icono: 'heart',
    titulo: 'Saludar por WhatsApp',
    texto: 'En Inicio ahora salen también los aniversarios de matrimonio, y con el botón Saludar mandas el mensaje por WhatsApp.',
  },
  {
    id: 'n-2026-11-27-oracion', fecha: '2026-11-27', icono: 'pray', to: '/congrega/oracion', boton: 'Ir a Oración',
    titulo: 'Peticiones de oración',
    texto: 'En Mi iglesia → Oración puedes pedir oración. Tú eliges si la ven solo los pastores o toda la iglesia, y los hermanos tocan "Voy a orar".',
  },
  {
    id: 'n-2026-11-27-agenda', fecha: '2026-11-27', icono: 'calendar', to: '/congrega/agenda', boton: 'Ver agenda',
    titulo: 'Agenda de la iglesia',
    texto: 'Cultos, oración, jóvenes y escuela dominical de los próximos 3 meses. Con un toque los agregas a tu calendario y te avisa antes.',
  },
  {
    id: 'n-2026-11-27-avisos', fecha: '2026-11-27', icono: 'sparkle',
    titulo: 'Avisos de la iglesia',
    texto: 'El Pastor y el Administrador pueden publicar avisos con fecha de término. Salen en el Inicio de Mi iglesia y se comparten por WhatsApp con un toque.',
  },
  {
    id: 'n-2026-11-27-musica', fecha: '2026-11-27', icono: 'music', to: '/musica', boton: 'Escuchar',
    titulo: 'Música de la iglesia',
    texto: 'Escucha durante la semana las canciones del próximo culto, las del último y las que más cantamos, en Spotify o YouTube. También hay un link para mandarlo por WhatsApp a quien no tiene la app.',
  },
  {
    id: 'n-2026-11-27-qr', fecha: '2026-11-27', icono: 'users', to: '/mi-iglesia', boton: 'Ver el QR',
    titulo: 'Invitar con un código QR',
    texto: 'El Administrador puede imprimir un afiche con un QR: los hermanos lo escanean, entran con su cuenta y quedan dentro de la iglesia.',
  },
  {
    id: 'n-2026-11-23-editar-guardar', fecha: '2026-11-23', icono: 'music', to: '/canciones', boton: 'Ver canciones',
    titulo: 'Editar canciones sin miedo',
    texto: 'Al editar una canción, los cambios solo se guardan cuando tocas Listo. Si vuelves atrás, la app te pregunta si quieres descartarlos y la canción queda como estaba.',
  },
  {
    id: 'n-2026-11-23-cumple', fecha: '2026-11-23', icono: 'user', to: '/ajustes/perfil', boton: 'Poner mi fecha',
    titulo: 'Cumpleaños de los hermanos',
    texto: 'Ahora puedes poner tu fecha de nacimiento en tu perfil, y en Inicio aparece quién está de cumpleaños esta semana.',
  },
  {
    id: 'n-2026-11-23-proponer', fecha: '2026-11-23', icono: 'hand', to: '/eventos', boton: 'Ver eventos',
    titulo: 'Te pueden proponer servir',
    texto: 'Los líderes pueden proponerte servir en un evento. Te llega aquí en Inicio y tú aceptas o dices que no puedes.',
  },
  {
    id: 'n-2026-11-23-buscar', fecha: '2026-11-23', icono: 'music', to: '/canciones', boton: 'Probar',
    titulo: 'Buscar por la letra',
    texto: 'El buscador de Canciones ahora también encuentra canciones por una frase de la letra.',
  },
  {
    id: 'n-2026-11-23-oscuro', fecha: '2026-11-23', icono: 'moon', to: '/ajustes', boton: 'Ir a Ajustes',
    titulo: 'Modo oscuro automático',
    texto: 'La app se pone oscura sola cuando tu teléfono está en modo oscuro. En Ajustes puedes elegir Siempre o Nunca.',
  },
  {
    id: 'n-2026-11-23-miembros', fecha: '2026-11-23', icono: 'users', to: '/mi-iglesia/miembros', boton: 'Ver miembros',
    titulo: 'Miembros más fáciles de ver',
    texto: 'La lista de miembros, la participación y el Top repertorio ahora se ven como tarjetas, más cómodas en el celular.',
  },
  {
    id: 'n-2026-11-23-rapida', fecha: '2026-11-23', icono: 'fast',
    titulo: 'La app abre más rápido',
    texto: 'Ahora carga más rápido y, si hay poca señal, muestra la última copia guardada de las canciones.',
  },
  {
    id: 'n-2026-11-23-nombre', fecha: '2026-11-23', icono: 'sparkle',
    titulo: 'Nuevo nombre: Adora',
    texto: 'La app ahora se llama Adora (Beta), con su logo nuevo en la entrada y en el ícono del teléfono.',
  },
];
