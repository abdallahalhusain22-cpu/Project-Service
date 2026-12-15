require('dotenv').config();

const { io } = require('socket.io-client');

console.log('Connecting to Notifications Service...');

const socket = io('http://localhost:4008/notifications', {
  auth: {
    apiKey: process.env.INTERNAL_API_KEY,
    userId: 'user-001',
  },
  transports: ['websocket'],
});

socket.on('connected', (data) => {
  console.log('Connected successfully:', data);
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
  console.log('Connection Error:', error.message);
});