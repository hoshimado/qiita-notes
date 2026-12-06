const net = require('node:net');

async function isAzuriteTableAvailable() {
  return new Promise((resolve) => {
    const socket = new net.Socket();

    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });

    const onError = () => {
      socket.destroy();
      resolve(false);
    };

    socket.on('error', onError);
    socket.on('timeout', onError);

    socket.setTimeout(1000);
    socket.connect(10002, '127.0.0.1');
  });
}

module.exports = {
  isAzuriteTableAvailable
};