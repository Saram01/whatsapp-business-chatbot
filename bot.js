const { Client, LocalAuth, Message } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');

const archivoUsuarios = path.join(__dirname, 'usuarios.json');
const archivoLeads = path.join(__dirname, 'leads.json');
const archivoMensajesProcesados = path.join(__dirname, 'mensajes-procesados.json');
const opcionesMenu = ['1', '2', '3', '4', '5', '6'];

function cargarJson(ruta, valorInicial) {
    if (!fs.existsSync(ruta)) {
        fs.writeFileSync(ruta, JSON.stringify(valorInicial, null, 2), 'utf8');
        return valorInicial;
    }

    return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

function guardarJson(ruta, datos) {
    fs.writeFileSync(ruta, JSON.stringify(datos, null, 2), 'utf8');
}

const usuarios = cargarJson(archivoUsuarios, {});
let usuariosModificados = false;
for (const [usuario, registro] of Object.entries(usuarios)) {
    if (registro && ['es', 'en'].includes(registro.idioma)) {
        const usuarioNormalizado = { idioma: registro.idioma };
        if (opcionesMenu.includes(registro.ultimoComando)) {
            usuarioNormalizado.ultimoComando = registro.ultimoComando;
        }
        if (JSON.stringify(registro) !== JSON.stringify(usuarioNormalizado)) {
            usuarios[usuario] = usuarioNormalizado;
            usuariosModificados = true;
        }
    } else {
        delete usuarios[usuario];
        usuariosModificados = true;
    }
}
if (usuariosModificados) {
    guardarJson(archivoUsuarios, usuarios);
}

const leads = cargarJson(archivoLeads, []);
const idsMensajesProcesados = cargarJson(archivoMensajesProcesados, []);
if (!Array.isArray(idsMensajesProcesados) || !idsMensajesProcesados.every((id) => typeof id === 'string')) {
    throw new TypeError(`El archivo ${archivoMensajesProcesados} debe contener un arreglo de IDs de mensajes.`);
}
const mensajesProcesados = new Set(idsMensajesProcesados);
const mensajesEnProceso = new Set();
const consentimientosPendientes = new Set();
const consentimientosAceptados = new Set();
const consentimientosRechazados = new Set();
let recuperacionEnCurso = false;
let estructuraMensajeRecuperadoRegistrada = false;

function reiniciarUltimoComando(usuario) {
    const registro = usuarios[usuario];
    if (registro && registro.ultimoComando !== undefined) {
        delete registro.ultimoComando;
        guardarJson(archivoUsuarios, usuarios);
    }
}

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: false,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox'
        ],
        protocolTimeout: 120000
    }
});

// =========================
// MENÚ PRINCIPAL
// =========================

async function mostrarPoliticaDatos(message) {
    await message.reply(`
📖 Política de Tratamiento de Datos

👋 Bienvenido(a) a Serra Port Services S.A.S.

Para brindarle una mejor atención, requerimos su autorización para el tratamiento de datos personales.

Por favor, siga las instrucciones indicadas por el chatbot y responda escribiendo únicamente el número de la opción deseada.

1 - Acepto ✅
2 - No acepto ❌

⚓ Serra Port Services S.A.S.
🌎 Maritime, Logistics and Commercial Solutions
`);
}

async function mostrarSeleccionIdioma(message) {
    await message.reply(`
🚢⚓ Bienvenido(a) / Welcome to Serra Port Services S.A.S. ⚓🚢

🌎 Connecting Maritime, Logistics & Trade Solutions
🌎 Conectando Soluciones Marítimas, Logísticas y Comerciales

Seleccione un idioma / Please select a language:

1️⃣ Español
2️⃣ English

`);
}

async function mostrarMenuES(message) {
    await message.reply(`
🚢⚓ Bienvenido(a) a Serra Port Services S.A.S. ⚓🚢

Seleccione una opción:

1️⃣ División de Tripulación (Oportunidades en Cruceros) 🚢👨‍💼
2️⃣ División de Comercio y Logística 🚢
3️⃣ Atención Comercial 📈
4️⃣ Proveedores y Aliados 🤝
5️⃣ Servicio al Cliente y Seguimiento 📋
6️⃣ Atención al Cliente 👨‍💼
7️⃣ Cambiar idioma 🌐

Gracias por confiar en Serra Port Services.
`);
}

async function mostrarMenuEN(message) {
    await message.reply(`
🚢⚓ Welcome to Serra Port Services S.A.S. ⚓🚢

Please select an option:

1️⃣ Crew Division (Cruise Opportunities) 🚢👨‍💼
2️⃣ Trade & Logistics Division 🚢
3️⃣ Commercial Assistance 📈
4️⃣ Suppliers & Partners 🤝
5️⃣ Customer Service & Follow-up 📋
6️⃣ Customer Service 👨‍💼
7️⃣ Change Language 🌐

Thank you for choosing Serra Port Services.
`);
}

function guardarLead(usuario, idioma, area) {
    const ultimoLead = leads[leads.length - 1];
    if (ultimoLead && ultimoLead.usuario === usuario && ultimoLead.area === area) {
        return;
    }

    const fecha = new Date();
    const fechaFormateada = [
        fecha.getFullYear(),
        String(fecha.getMonth() + 1).padStart(2, '0'),
        String(fecha.getDate()).padStart(2, '0')
    ].join('-') + ' ' + [
        String(fecha.getHours()).padStart(2, '0'),
        String(fecha.getMinutes()).padStart(2, '0'),
        String(fecha.getSeconds()).padStart(2, '0')
    ].join(':');

    leads.push({ fecha: fechaFormateada, usuario, idioma, area });
    guardarJson(archivoLeads, leads);
}

// =========================
// EVENTOS
// =========================

client.on('qr', (qr) => {
    console.log('QR generado');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('✅ Serra Bot conectado');
    void recuperarMensajesPendientes();
});

client.on('auth_failure', (msg) => {
    console.log('❌ Error de autenticación:', msg);
});

client.on('disconnected', (reason) => {
    console.log('❌ Desconectado:', reason);
});

// =========================
// MENSAJES
// =========================

async function procesarMensaje(message) {
    const id = message.id;
    const remoteId = typeof id?.remote === 'string'
        ? id.remote
        : id?.remote?._serialized;
    const idMensaje = typeof id === 'string'
        ? id
        : typeof id?._serialized === 'string'
            ? id._serialized
            : typeof id?.id === 'string' && remoteId && typeof id?.fromMe === 'boolean'
                ? `${id.fromMe}_${remoteId}_${id.id}`
                : null;

    if (!idMensaje) {
        console.warn('⚠️ El mensaje no tiene un identificador estable; se procesará sin deduplicación persistente.', {
            keys: Object.keys(message),
            id: message.id,
            body: message.body,
            from: message.from,
            type: message.type
        });
    }

    if (idMensaje && (mensajesProcesados.has(idMensaje) || mensajesEnProceso.has(idMensaje))) return;

    if (idMensaje) mensajesEnProceso.add(idMensaje);
    let procesamientoCorrecto = true;
    try {
        // Ignorar mensajes propios
        if (message.fromMe) return;

        // Ignorar grupos
        if (message.from.endsWith('@g.us')) return;

        // Ignorar estados
        if (message.from.includes('status')) return;

        // Ignorar mensajes vacíos
        if (!message.body || !message.body.trim()) return;

        const contacto = await message.getContact();
        if (typeof contacto.isMyContact !== 'boolean') {
            throw new Error(`No se pudo determinar si el contacto ${message.from} está guardado en WhatsApp.`);
        }
        if (contacto.isMyContact) return;

        const texto = message.body.toLowerCase().trim();
        const usuario = message.from;
        let registro = usuarios[usuario] || {};
        const palabrasInicio = ['hola', 'hello', 'inicio', 'start'];

        if (palabrasInicio.includes(texto)) {
            if (consentimientosPendientes.has(usuario)) return;
            if (consentimientosRechazados.has(usuario)) {
                consentimientosRechazados.delete(usuario);
                consentimientosPendientes.add(usuario);
                await mostrarPoliticaDatos(message);
                return;
            }
            if (consentimientosAceptados.has(usuario)) {
                reiniciarUltimoComando(usuario);
                if (registro.idioma === 'es') {
                    await mostrarMenuES(message);
                } else if (registro.idioma === 'en') {
                    await mostrarMenuEN(message);
                } else {
                    await mostrarSeleccionIdioma(message);
                }
                return;
            }
            consentimientosPendientes.add(usuario);
            await mostrarPoliticaDatos(message);
            return;
        }

        if (consentimientosPendientes.has(usuario)) {
            if (texto === '1') {
                consentimientosPendientes.delete(usuario);
                consentimientosAceptados.add(usuario);
                reiniciarUltimoComando(usuario);
                if (registro.idioma === 'es') {
                    await mostrarMenuES(message);
                } else if (registro.idioma === 'en') {
                    await mostrarMenuEN(message);
                } else {
                    await mostrarSeleccionIdioma(message);
                }
                return;
            }

            if (texto === '2') {
                consentimientosPendientes.delete(usuario);
                consentimientosAceptados.delete(usuario);
                consentimientosRechazados.add(usuario);
                await message.reply(`🔒 Gracias por contactar con Serra Port Services S.A.S.

Agradecemos su interés en nuestros servicios.

Para continuar utilizando este canal es necesario aceptar nuestra Política de Tratamiento de Datos.

Muchas gracias por su comprensión.

⚓🚢 Serra Port Services S.A.S.`);
                return;
            }

            return;
        }

        if (consentimientosRechazados.has(usuario)) return;

        if (!consentimientosAceptados.has(usuario)) {
            consentimientosPendientes.add(usuario);
            await mostrarPoliticaDatos(message);
            return;
        }

        if (registro.idioma !== 'es' && registro.idioma !== 'en') {
            if (texto === '1') {
                usuarios[usuario] = { idioma: 'es' };
                guardarJson(archivoUsuarios, usuarios);
                await mostrarMenuES(message);
                return;
            }

            if (texto === '2') {
                usuarios[usuario] = { idioma: 'en' };
                guardarJson(archivoUsuarios, usuarios);
                await mostrarMenuEN(message);
                return;
            }

            await mostrarSeleccionIdioma(message);
            return;
        }

        const idioma = registro.idioma;

        if (texto === '7') {
            delete usuarios[usuario];
            guardarJson(archivoUsuarios, usuarios);
            await mostrarSeleccionIdioma(message);
            return;
        }

        if (
            texto === 'menu' ||
            texto === 'menú' ||
            texto === '0'
        ) {
            reiniciarUltimoComando(usuario);
            if (idioma === 'es') {
                await mostrarMenuES(message);
            } else {
                await mostrarMenuEN(message);
            }
            return;
        }

        if (!opcionesMenu.includes(texto)) {
            return;
        }

        if (registro.ultimoComando === texto) return;
        registro.ultimoComando = texto;
        usuarios[usuario] = registro;
        guardarJson(archivoUsuarios, usuarios);

        const areas = {
            2: 'logistica',
            3: 'comercial',
            4: 'proveedores'
        };

        if (areas[texto]) {
            guardarLead(usuario, idioma, areas[texto]);
        }

        const respuestas = {
            es: {
                1: `
👨‍✈️ Gracias por su interés en nuestras *oportunidades laborales en cruceros*.

📋 Complete nuestro formulario de registro de talento:

https://forms.gle/dgmcdbqnYCGh2svN8

✅ Se requiere inglés avanzado.

*Serra Port Services | División de Tripulación*

0️⃣ Inicio 🏠
`,
                2: `
🚢📦 División de Comercio y Logística

Gracias por su interés en nuestros servicios logísticos.

Podemos apoyarle en:

✅ Transporte nacional e internacional
✅ Gestión de carga
✅ Coordinación logística
✅ Comercio exterior
✅ Operaciones marítimas

Para atender su solicitud indique:

📦 Tipo de servicio requerido
📍 Origen
📍 Destino
⚖️ Tipo de carga (si aplica)
📧 Correo electrónico
📱 Número de contacto

✅ Nuestro equipo logístico analizará su requerimiento y se pondrá en contacto con usted.

*Serra Port Services | División de Comercio y Logística*

0️⃣ Inicio 🏠
`,
                3: `
📈💼 División Comercial

Gracias por contactarnos.

Para preparar una propuesta comercial o brindarle información sobre nuestros servicios, por favor indique:

📦 Servicio de interés
📝 Descripción de su necesidad o requerimiento
📧 Correo electrónico
📱 Número de contacto

✅ Nuestro equipo comercial revisará la información y se pondrá en contacto con usted para brindarle la mejor solución.

*Serra Port Services | División Comercial*

0️⃣ Inicio 🏠
`,
                4: `
🤝 Gracias por su interés en colaborar con nosotros.

Por favor indique:

• Nombre de la empresa 🏢
• Servicios ofrecidos 📦
• Ubicación 📍
• Datos de contacto 📱
• Correo electrónico 📧
• Número de contacto 📱

También puede adjuntar su portafolio empresarial.

Uno de nuestros agentes se pondrá en contacto con usted para revisar su propuesta y explorar oportunidades de colaboración.

*Serra Port Services | Proveedores y Aliados*

0️⃣ Inicio 🏠
`,
                5: `
📋 Estamos aquí para ayudarle.

Por favor indique:

• Nombre o empresa 👤
• Número de referencia (opcional) 📋
• Motivo de la consulta 📝

Nuestro equipo le orientará sobre los siguientes pasos.

*Serra Port Services | Servicio al Cliente*

0️⃣ Inicio 🏠
`,
                6: `
👨‍💼 Atención al Cliente

Gracias por comunicarse con Serra Port Services S.A.S. Estamos a su disposición para ayudarle.

Por favor, indíquenos su nombre, el motivo de su consulta y, si aplica, el número de referencia relacionado. Nuestro equipo revisará su solicitud y se pondrá en contacto con usted.

*Serra Port Services | Atención al Cliente*

0️⃣ Inicio 🏠
`
            },
            en: {
                1: `
👨‍✈️ Thank you for your interest in our *cruise opportunities*.

📋 Please complete our Talent Registration Form:

https://forms.gle/dgmcdbqnYCGh2svN8

✅ Advanced English is required.

*Serra Port Services | Crew Division*

0️⃣ Inicio 🏠
`,
                2: `
🚢📦 Trade & Logistics Division

Thank you for your interest in our logistics services.

We can support you with:

✅ Domestic and international transportation
✅ Cargo management
✅ Logistics coordination
✅ Foreign trade
✅ Maritime operations

To assist with your request, please provide:

📦 Required service
📍 Origin
📍 Destination
⚖️ Cargo type (if applicable)
📧 Email address
📱 Contact phone number

✅ Our logistics team will review your request and get in touch with you.

*Serra Port Services | Trade & Logistics Division*

0️⃣ Inicio 🏠
`,
                3: `
📈💼 Commercial Division

Thank you for contacting us.

To prepare a commercial proposal or provide information about our services, please share:

📦 Service of interest
📝 Description of your needs or requirements
📧 Email address
📱 Contact phone number

✅ Our commercial team will review the information and get in touch with you to provide the best solution.

*Serra Port Services | Commercial Division*

0️⃣ Inicio 🏠
`,
                4: `
🤝 Thank you for your interest in collaborating with us.

Please provide:

• Company name 🏢
• Services offered 📦
• Location 📍
• Contact information 📱
• Email address 📧
• Contact phone number 📱

You may also attach your company profile.

One of our agents will contact you to review your proposal and explore collaboration opportunities.

*Serra Port Services | Suppliers & Partners*

0️⃣ Home 🏠
`,
                5: `
📋 We are here to help.

Please provide:

• Name or company 👤
• Reference number 📋
• Reason for inquiry 📝 

Our team will guide you through the next steps.

*Serra Port Services | Customer Service*

0️⃣ Home 🏠
`,
                6: `
👨‍💼 Customer Service

Thank you for contacting Serra Port Services S.A.S. We are here to help.

Please provide your name, the reason for your inquiry, and, if applicable, the related reference number. Our team will review your request and get in touch with you.

*Serra Port Services | Customer Service*

0️⃣ Home 🏠
`
            }
        };

        await message.reply(respuestas[idioma][texto]);

    } catch (error) {
        console.error('ERROR procesando mensaje:', error);
        procesamientoCorrecto = false;
    } finally {
        if (procesamientoCorrecto) {
            if (idMensaje) {
                try {
                    guardarJson(archivoMensajesProcesados, [...mensajesProcesados, idMensaje]);
                    mensajesProcesados.add(idMensaje);
                } catch (error) {
                    console.error(`ERROR guardando el ID procesado ${idMensaje}:`, error);
                }
            }
        }
        if (idMensaje) mensajesEnProceso.delete(idMensaje);
    }
}

async function recuperarMensajesDesdeColeccion(chatId, limite) {
    const resultado = await client.pupPage.evaluate((idChat, limiteMensajes) => {
        const coleccionChat = window.require('WAWebCollections').Chat;
        const chat = coleccionChat.getModelsArray().find(
            (elemento) => elemento.id?._serialized === idChat
        );
        if (!chat) {
            return { chat: null, mensajes: [] };
        }

        const resumirMensaje = (mensaje) => {
            if (!mensaje) return null;
            const id = mensaje.id;
            return {
                id: id ? {
                    fromMe: id.fromMe,
                    remote: typeof id.remote === 'string' ? id.remote : id.remote?._serialized,
                    id: id.id,
                    serialized: id._serialized
                } : null,
                body: mensaje.body || mensaje.caption || '',
                type: mensaje.type,
                timestamp: mensaje.t,
                from: typeof mensaje.from === 'string' ? mensaje.from : mensaje.from?._serialized
            };
        };

        const ultimaClave = chat.lastReceivedKey;
        const ultimaMensaje = ultimaClave
            ? window.require('WAWebCollections').Msg.get(ultimaClave._serialized)
            : null;
        const mensajesEntrantes = chat.msgs.getModelsArray()
            .filter((mensaje) => !mensaje.isNotification && mensaje.id?.fromMe === false)
            .sort((a, b) => a.t - b.t)
            .slice(-Math.max(1, limiteMensajes));

        return {
            chat: {
                id: chat.id?._serialized,
                unreadCount: chat.unreadCount,
                name: chat.formattedTitle || chat.name || null,
                isGroup: Boolean(chat.groupMetadata) || chat.id?._serialized?.endsWith('@g.us'),
                lastMessage: resumirMensaje(ultimaMensaje)
            },
            mensajes: mensajesEntrantes.map((mensaje) => window.WWebJS.getMessageModel(mensaje))
        };
    }, chatId, limite);

    if (!resultado.chat) return resultado;
    return {
        chat: resultado.chat,
        mensajes: resultado.mensajes.map((mensaje) => new Message(client, mensaje))
    };
}

async function recuperarMensajesPendientes() {
    if (recuperacionEnCurso) {
        console.log('⏳ La recuperación de mensajes pendientes ya está en curso.');
        return;
    }

    recuperacionEnCurso = true;
    console.log('🔎 Inicio de recuperarMensajesPendientes().');

    const registrarErrorDetallado = (contexto, error) => {
        console.error(`❌ ${contexto}`);
        console.error('error.message:', error?.message);
        console.error('error.name:', error?.name);
        console.error('error.stack:', error?.stack);
        try {
            console.error('JSON.stringify(error):', JSON.stringify(error));
        } catch (serializationError) {
            console.error('JSON.stringify(error) falló:', serializationError?.message || serializationError);
        }
    };

    try {
        const intervaloEsperaMs = 5000;
        const tiempoMaximoEsperaMs = 120000;
        const inicioEspera = Date.now();
        let estadoWhatsApp;

        while (Date.now() - inicioEspera < tiempoMaximoEsperaMs) {
            try {
                estadoWhatsApp = await client.pupPage.evaluate(() => {
                    const estado = {
                        wwebjsDisponible: typeof window.WWebJS !== 'undefined',
                        coleccionDisponible: false,
                        chatsEnColeccion: 0,
                        chatsNoLeidos: 0,
                        sincronizacionCompleta: false,
                        estadoSocket: 'desconocido'
                    };

                    try {
                        const socket = window.require('WAWebSocketModel').Socket;
                        const coleccionChat = window.require('WAWebCollections').Chat;
                        const chats = coleccionChat.getModelsArray();
                        estado.coleccionDisponible = true;
                        estado.chatsEnColeccion = chats.length;
                        estado.chatsNoLeidos = chats.filter((chat) => chat.unreadCount > 0).length;
                        estado.sincronizacionCompleta = socket.hasSynced === true;
                        estado.estadoSocket = socket.state || 'desconocido';
                    } catch (error) {
                        estado.errorInspeccion = {
                            name: error?.name,
                            message: error?.message,
                            stack: error?.stack
                        };
                    }

                    return estado;
                });
            } catch (error) {
                registrarErrorDetallado('No se pudo consultar el estado interno de WhatsApp Web.', error);
            }

            if (
                estadoWhatsApp?.wwebjsDisponible &&
                estadoWhatsApp.coleccionDisponible &&
                estadoWhatsApp.sincronizacionCompleta
            ) {
                break;
            }

            console.log('⏳ WhatsApp Web aún sincroniza o la colección de chats no está lista:', estadoWhatsApp);
            await new Promise((resolve) => setTimeout(resolve, intervaloEsperaMs));
        }

        if (
            !estadoWhatsApp?.wwebjsDisponible ||
            !estadoWhatsApp.coleccionDisponible ||
            !estadoWhatsApp.sincronizacionCompleta
        ) {
            console.error(
                `❌ WhatsApp Web no quedó listo tras ${tiempoMaximoEsperaMs / 1000} segundos; no se consultarán chats todavía.`,
                estadoWhatsApp
            );
            return;
        }

        console.log(`✅ Sincronización inicial completa: ${estadoWhatsApp.sincronizacionCompleta}.`);
        console.log(`✅ WAWebCollections.Chat disponible: ${estadoWhatsApp.coleccionDisponible}.`);
        console.log(`📊 Número de chats en la colección: ${estadoWhatsApp.chatsEnColeccion}.`);

        let chatsPendientes;
        console.log('📥 Sincronización completa y WAWebCollections.Chat disponible; antes de client.getChats().');
        try {
            const chats = await client.getChats();
            console.log(`✅ Después de client.getChats(): ${chats.length} chats encontrados.`);
            chatsPendientes = chats
                .filter((chat) => chat.unreadCount > 0)
                .map((chat) => {
                    const ultimaMensaje = chat.lastMessage;
                    return {
                        id: chat.id._serialized,
                        unreadCount: chat.unreadCount,
                        name: chat.name || null,
                        isGroup: chat.isGroup,
                        lastMessage: ultimaMensaje ? {
                            id: ultimaMensaje.id?._serialized || ultimaMensaje.id?.id || null,
                            body: ultimaMensaje.body || '',
                            type: ultimaMensaje.type,
                            timestamp: ultimaMensaje.timestamp
                        } : null
                    };
                });
        } catch (error) {
            registrarErrorDetallado('client.getChats() falló; se usará la colección interna como alternativa.', error);
            try {
                chatsPendientes = await client.pupPage.evaluate(() => {
                    const chats = window.require('WAWebCollections').Chat.getModelsArray();
                    const resumirMensaje = (mensaje) => {
                        if (!mensaje) return null;
                        return {
                            body: mensaje.body || mensaje.caption || '',
                            type: mensaje.type,
                            timestamp: mensaje.t,
                            id: mensaje.id?._serialized || mensaje.id?.id || null
                        };
                    };
                    return chats
                        .filter((chat) => chat.unreadCount > 0)
                        .map((chat) => {
                            const ultimaClave = chat.lastReceivedKey;
                            const ultimaMensaje = ultimaClave
                                ? window.require('WAWebCollections').Msg.get(ultimaClave._serialized)
                                : null;
                            return {
                                id: chat.id?._serialized,
                                unreadCount: chat.unreadCount,
                                name: chat.formattedTitle || chat.name || null,
                                isGroup: Boolean(chat.groupMetadata) || chat.id?._serialized?.endsWith('@g.us'),
                                lastMessage: resumirMensaje(ultimaMensaje)
                            };
                        })
                        .filter((chat) => typeof chat.id === 'string');
                });
                console.log('✅ Recuperación alternativa: IDs obtenidos directamente de WAWebCollections.Chat.');
            } catch (fallbackError) {
                registrarErrorDetallado('También falló la lectura directa de WAWebCollections.Chat.', fallbackError);
                return;
            }
        }

        console.log(`📊 Número de chats con mensajes no leídos: ${chatsPendientes.length}.`);
        const chatsLid = chatsPendientes.filter((chat) => chat.id.toLowerCase().endsWith('@lid'));
        const chatsNoLid = chatsPendientes.length - chatsLid.length;
        console.log(`📊 Chats no leídos con ID @lid: ${chatsLid.length}.`);
        console.log(`📊 Chats no leídos que NO son @lid: ${chatsNoLid}.`);
        if (chatsPendientes.length > 0 && chatsNoLid === 0) {
            console.warn('⚠️ Todos los chats no leídos usan IDs @lid; esta cuenta está recibiendo chats mediante identificadores LID.');
        }

        const primerChatLid = chatsPendientes.find((chat) => chat.id.toLowerCase().endsWith('@lid'));
        if (primerChatLid) {
            console.log('🔎 Resumen del primer chat @lid encontrado:', {
                id: primerChatLid.id,
                unreadCount: primerChatLid.unreadCount,
                name: primerChatLid.name ?? '(no disponible)',
                isGroup: primerChatLid.isGroup,
                lastMessage: primerChatLid.lastMessage ?? null
            });
        }

        for (const chatPendiente of chatsPendientes) {
            if (chatPendiente.isGroup) continue;

            if (chatPendiente.id.toLowerCase().endsWith('@lid')) {
                try {
                    console.log(`🧪 Probando recuperación directa desde WAWebCollections.Chat para ${chatPendiente.id}.`);
                    const resultado = await recuperarMensajesDesdeColeccion(
                        chatPendiente.id,
                        chatPendiente.unreadCount
                    );
                    if (!resultado.chat) {
                        console.warn(`⚠️ No se encontró ${chatPendiente.id} directamente en WAWebCollections.Chat.`);
                        continue;
                    }

                    console.log('✅ Datos leídos directamente del primer chat @lid:', resultado.chat);
                    console.log(`📨 Mensajes entrantes recuperados desde la colección: ${resultado.mensajes.length}.`);
                    for (const message of resultado.mensajes) {
                        if (!estructuraMensajeRecuperadoRegistrada) {
                            estructuraMensajeRecuperadoRegistrada = true;
                            console.log('🔬 Estructura de mensaje recuperado directamente:', {
                                keys: Object.keys(message),
                                id: message.id,
                                body: message.body,
                                from: message.from,
                                type: message.type
                            });
                        }
                        await procesarMensaje(message);
                    }
                } catch (error) {
                    registrarErrorDetallado(`Error recuperando directamente desde WAWebCollections.Chat el chat ${chatPendiente.id}.`, error);
                }
                continue;
            }

            try {
                const chat = await client.getChatById(chatPendiente.id);
                if (!chat) {
                    console.warn(`⚠️ No se encontró el chat ${chatPendiente.id} al intentar recuperarlo.`);
                    continue;
                }

                console.log(`📨 Recuperando hasta ${chatPendiente.unreadCount} mensajes no leídos del chat ${chatPendiente.id}.`);
                const mensajes = await chat.fetchMessages({
                    fromMe: false,
                    limit: chatPendiente.unreadCount
                });
                console.log(`📨 Mensajes recuperados del chat ${chatPendiente.id}: ${mensajes.length}.`);

                for (const message of mensajes) {
                    if (!estructuraMensajeRecuperadoRegistrada) {
                        estructuraMensajeRecuperadoRegistrada = true;
                        console.log('🔬 Estructura de la primera muestra recuperada:', {
                            keys: Object.keys(message),
                            id: message.id,
                            idKeys: message.id && typeof message.id === 'object'
                                ? Object.keys(message.id)
                                : [],
                            body: message.body,
                            from: message.from,
                            type: message.type,
                            rawId: message._data?.id
                        });
                    }
                    await procesarMensaje(message);
                }
            } catch (error) {
                registrarErrorDetallado(`Error recuperando mensajes del chat ${chatPendiente.id}.`, error);
            }
        }
    } catch (error) {
        registrarErrorDetallado('Error no controlado durante recuperarMensajesPendientes().', error);
    } finally {
        recuperacionEnCurso = false;
    }
}

client.on('message', procesarMensaje);

client.initialize();
