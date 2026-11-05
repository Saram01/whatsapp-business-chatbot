const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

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
const idiomas = {};

// =========================
// MENÚ PRINCIPAL
// =========================

async function mostrarSeleccionIdioma(message) {
    await message.reply(`
👋 Bienvenido(a) / Welcome to *Serra Port Services S.A.S.* ⚓

Seleccione un idioma / Please select a language:

1️⃣ Español
2️⃣ English
`);
}

async function mostrarMenuES(message) {
    await message.reply(`
👋 Bienvenido(a) a *Serra Port Services S.A.S.* ⚓

🌊 Su aliado marítimo y logístico
¿Cómo podemos ayudarle hoy?

👥 1️⃣ División de Tripulación
🚢 2️⃣ Comercio y Logística
📈 3️⃣ Atención Comercial
🤝 4️⃣ Proveedores y Aliados
📋 5️⃣ Servicio al Cliente

🌐 6️⃣ Cambiar idioma
🏠 0️⃣ Menú principal

━━━━━━━━━━━━━━━━━━
⚓ *Serra Port Services S.A.S.*
`);
}

async function mostrarMenuEN(message) {
    await message.reply(`
👋 Welcome to *Serra Port Services S.A.S.* ⚓

🌊 Your maritime and logistics partner
How can we help you today?

👥 1️⃣ Crew Division
🚢 2️⃣ Trade & Logistics
📈 3️⃣ Commercial Assistance
🤝 4️⃣ Suppliers & Partners
📋 5️⃣ Customer Service

🌐 6️⃣ Change language
🏠 0️⃣ Main menu

━━━━━━━━━━━━━━━━━━
⚓ *Serra Port Services S.A.S.*
`);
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

        const texto = message.body.toLowerCase().trim();
        const usuario = message.from;

        if (!idiomas[usuario]) {
            if (texto === '1') {
                idiomas[usuario] = 'es';
                await mostrarMenuES(message);
                return;
            }

            if (texto === '2') {
                idiomas[usuario] = 'en';
                await mostrarMenuEN(message);
                return;
            }

            await mostrarSeleccionIdioma(message);
            return;
        }

        const idioma = idiomas[usuario];

        if (texto === '6') {
            delete idiomas[usuario];
            await mostrarSeleccionIdioma(message);
            return;
        }

        if (
            texto === 'hola' ||
            texto === 'hello' ||
            texto === 'menu' ||
            texto === 'menú' ||
            texto === 'inicio' ||
            texto === 'start' ||
            texto === '0'
        ) {
            if (idioma === 'es') {
                await mostrarMenuES(message);
            } else {
                await mostrarMenuEN(message);
            }
            return;
        }

        if (!['1', '2', '3', '4', '5'].includes(texto)) {
            return;
        }

        const respuestas = {
            es: {
                1: `
👋 Gracias por su interés en nuestras *oportunidades laborales en cruceros*.

📝 Complete nuestro formulario de registro de talento:

https://forms.gle/dgmcdbqnYCGh2svN8

✅ Se requiere inglés avanzado.

⚓ *Serra Port Services | División de Tripulación*

🏠 0️⃣ Menú principal
`,
                2: `
🌎 Gracias por su interés.

🚢 Le orientamos en requerimientos de logística, gestión de carga, transporte y comercio exterior.

📩 Por favor indique:

📍 Origen
📍 Destino
📦 Tipo de servicio
✉️ Correo electrónico
📞 Número de contacto

✅ Nuestro equipo logístico se pondrá en contacto con usted a la mayor brevedad.

⚓ *Serra Port Services | División de Comercio y Logística*

🏠 0️⃣ Menú principal
`,
                3: `
📈 Gracias por contactarnos.

📝 Por favor indique:

🔧 Servicio requerido
📍 Origen
📍 Destino
📄 Descripción de su requerimiento

✅ Nuestro equipo revisará su solicitud.

⚓ *Serra Port Services | División Comercial*

🏠 0️⃣ Menú principal
`,
                4: `
🤝 Gracias por su interés en colaborar con nosotros.

📩 Por favor indique:

🏢 Nombre de la empresa
🛠️ Servicios ofrecidos
📍 Ubicación
👤 Nombre de contacto
✉️ Correo electrónico
📞 Número de contacto

📎 También puede adjuntar su portafolio empresarial.

✅ Uno de nuestros agentes revisará su propuesta y se pondrá en contacto con usted para explorar oportunidades de colaboración.

⚓ *Serra Port Services | Proveedores y Aliados*

🏠 0️⃣ Menú principal
`,
                5: `
📋 Estamos aquí para ayudarle.

📝 Por favor indique:

👤 Nombre o empresa
🔖 Número de referencia
💬 Motivo de la consulta

📞 Uno de nuestros agentes se comunicará con usted en breve.

✉️ Correo electrónico: clientservices@serraps.com

⚓ *Serra Port Services | Servicio al Cliente*

🏠 0️⃣ Menú principal
`
            },
            en: {
                1: `
👋 Thank you for your interest in our *cruise opportunities*.

📝 Please complete our Talent Registration Form:

https://forms.gle/dgmcdbqnYCGh2svN8

✅ Advanced English is required.

⚓ *Serra Port Services | Crew Division*

🏠 0️⃣ Main menu
`,
                2: `
🌎 Thank you for your interest.

🚢 We assist with logistics, cargo management, transportation, and foreign trade requirements.

📩 Please provide:

📍 Origin
📍 Destination
📦 Service type
✉️ Email address
📞 Contact phone number

✅ Our logistics team will contact you shortly.

⚓ *Serra Port Services | Trade & Logistics Division*

🏠 0️⃣ Main menu
`,
                3: `
📈 Thank you for contacting us.

📝 Please provide:

🔧 Service required
📍 Origin
📍 Destination
📄 Requirement description

✅ Our team will review your request.

⚓ *Serra Port Services | Commercial Division*

🏠 0️⃣ Main menu
`,
                4: `
🤝 Thank you for your interest in collaborating with us.

📩 Please provide:

🏢 Company name
🛠️ Services offered
📍 Location
👤 Contact name
✉️ Email address
📞 Contact phone number

📎 You may also attach your company profile.

✅ One of our agents will review your proposal and contact you to explore collaboration opportunities.

⚓ *Serra Port Services | Suppliers & Partners*

🏠 0️⃣ Main menu
`,
                5: `
📋 We are here to help.

📝 Please provide:

👤 Name or company
🔖 Reference number
💬 Reason for inquiry

📞 One of our agents will contact you shortly.

✉️ Email: clientservices@serraps.com

⚓ *Serra Port Services | Customer Service*

🏠 0️⃣ Main menu
`
            }
        };

        await message.reply(respuestas[idioma][texto]);

    } catch (error) {

        console.error('ERROR:', error);

    }

});

client.initialize();
