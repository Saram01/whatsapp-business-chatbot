const { Client, LocalAuth } = require('whatsapp-web.js');

const client = new Client({
    authStrategy: new LocalAuth()
});

client.on('qr', qr => {
    console.log('QR');
});

client.on('ready', () => {
    console.log('READY');
});

client.initialize();