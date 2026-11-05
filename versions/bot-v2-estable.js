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

// =========================
// MENÚ PRINCIPAL
// =========================

async function mostrarMenu(message) {
    await message.reply(`
👋 Welcome / Bienvenido(a) a *Serra Port Services S.A.S.* ⚓

Thank you for contacting us.
Gracias por contactarnos.

Please select an option:
Seleccione una opción:

1️⃣ Crew Division
2️⃣ Trade & Logistics Division
3️⃣ Commercial Assistance / Atención Comercial
4️⃣ Suppliers & Partners / Proveedores y Aliados
5️⃣ Customer Service & Follow-up / Servicio al Cliente y Seguimiento

0️⃣ Main Menu / Menú Principal

────────────────────

*Serra Port Services S.A.S.*
Maritime • Logistics • Trade Support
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

        // SOLO RESPONDER A ESTOS COMANDOS  

        const comandosValidos = [
            'hola',
            'Hola',
            'Hello',
            'Menu',
            'Menú',
            'inicio',
            'start',
            '0',
            '1',
            '2',
            '3',
            '4',
            '5'
        ];

        if (!comandosValidos.includes(texto)) {
            return;
        }

        // MENÚ PRINCIPAL

        if (
            texto === 'hola' ||
            texto === 'hello' ||
            texto === 'menu' ||
            texto === 'menú' ||
            texto === 'inicio' ||
            texto === 'start' ||
            texto === '0'
        ) {
            await mostrarMenu(message);
            return;
        }

        // OPCIÓN 1

        if (texto === '1') {
            await message.reply(`
👋 Thank you for your interest in our *Cruise Opportunities*.

Gracias por su interés en nuestras oportunidades laborales en cruceros.

Please complete our Talent Registration Form:

https://forms.gle/dgmcdbqnYCGh2svN8

✅ Advanced English required.
✅ Se requiere inglés avanzado.

*Serra Port Services | Crew Division*

0️⃣ Back to Main Menu
0️⃣ Volver al Menú Principal
`);
            return;
        }

        // OPCIÓN 2

        if (texto === '2') {
            await message.reply(`
🌎 Thank you for your interest.

Gracias por su interés.

We assist with logistics, cargo management, transportation and foreign trade requirements.

Te orientamos en requerimientos de logística, gestión de carga, transporte y comercio exterior.

Please provide:

• Origin / Origen
• Destination / Destino
• Service Type / Tipo de Servicio

*Serra Port Services | Trade & Logistics Division*

0️⃣ Main Menu
0️⃣ Menú Principal
`);
            return;
        }

        // OPCIÓN 3

        if (texto === '3') {
            await message.reply(`
📈 Thank you for contacting us.

Gracias por contactarnos.

Please provide:

• Service Required / Servicio Requerido
• Origin / Origen
• Destination / Destino
• Requirement Description / Descripción
• Estimated Date / Fecha Estimada

Our team will review your request.

Nuestro equipo revisará su solicitud.

*Serra Port Services | Commercial Division*

0️⃣ Main Menu
0️⃣ Menú Principal
`);
            return;
        }

        // OPCIÓN 4

        if (texto === '4') {
            await message.reply(`
🤝 Thank you for your interest in collaborating with us.

Gracias por su interés en colaborar con nosotros.

Please provide:

• Company Name / Nombre de la Empresa
• Services Offered / Servicios Ofrecidos
• Location / Ubicación
• Contact Information / Datos de Contacto

You may also attach your company profile.

También puede adjuntar su portafolio empresarial.

*Serra Port Services | Suppliers & Partners*

0️⃣ Main Menu
0️⃣ Menú Principal
`);
            return;
        }

        // OPCIÓN 5

        if (texto === '5') {
            await message.reply(`
📋 We are here to help.

Estamos aquí para ayudarle.

Please provide:

• Name or Company / Nombre o Empresa
• Reference Number / Número de Referencia
• Reason for Inquiry / Motivo de la Consulta

Our team will guide you through the next steps.

Nuestro equipo le orientará sobre los siguientes pasos.

*Serra Port Services | Customer Service*

0️⃣ Main Menu
0️⃣ Menú Principal
`);
            return;
        }

    } catch (error) {

        console.error('ERROR:', error);

    }

});

client.initialize();