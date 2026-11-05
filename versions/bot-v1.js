const { Client } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

const client = new Client();

client.on('qr', (qr) => {
    console.log('QR generado');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('✅ Bot conectado');
});
client.on('message', async (message) => {
    const texto = message.body.toLowerCase().trim();

    if (texto === 'hola') {
        await message.reply(
            '¡Hola! 👋 Bienvenido.\n\n1. Horarios\n2. Precios\n3. Contacto'
        );
    }
    else if (texto === '1' || texto === 'horarios') {
        await message.reply(
            '🕒 Nuestro horario es de lunes a viernes de 8:00 a 18:00.'
        );
    }
    else if (texto === '2' || texto === 'precios') {
        await message.reply(
            '💰 Consulta nuestros precios con un asesor.'
        );
    }
    else if (texto === '3' || texto === 'contacto') {
        await message.reply(
            '📞 Puedes contactarnos al +57 XXX XXX XXXX.'
        );
    }
});

client.initialize();