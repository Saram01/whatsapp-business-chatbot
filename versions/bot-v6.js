const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');

const archivoUsuarios = path.join(__dirname, 'usuarios.json');
const archivoLeads = path.join(__dirname, 'leads.json');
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
const consentimientosPendientes = new Set();
const consentimientosAceptados = new Set();
const consentimientosRechazados = new Set();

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

client.on('message', async (message) => {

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

        console.error('ERROR:', error);

    }

});

client.initialize();
