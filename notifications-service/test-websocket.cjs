
const { io } = require('socket.io-client');

const token = process.env.TEST_JWT_TOKEN;

if (!token) {
  console.error('TEST_JWT_TOKEN is missing');
  process.exit(1);
}

console.log('Connecting through API Gateway...');

const socket = io('http://localhost:4000/notifications', {
  path: '/ws/notifications/socket.io',

  query: {
    token: token,
  },

  transports: ['websocket'],

  reconnection: false,

  timeout: 10000,
});

socket.on('connected', (data) => {
  console.log('Connected successfully:', data);

  console.log(
    'Transport:',
    socket.io.engine.transport.name,
  );
});

socket.on('newNotification', (data) => {
  console.log('New Notification:', data);
});

socket.on('unreadCount', (data) => {
  console.log('Unread Count:', data.count);
});

socket.on('disconnect', (reason) => {
  console.log('Disconnected:', reason);
});

socket.on('connect_error', (error) => {
  console.error('Connection Error:', error.message);
  socket.close();
  process.exitCode = 1;
});
