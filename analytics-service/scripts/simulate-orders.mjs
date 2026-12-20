// DEMO DATA, for showing the live dashboard before orders-service sends its own events.
//
//   npm run simulate            5 demo orders, one every 2 seconds
//   npm run simulate -- 20      20 demo orders
//   npm run simulate -- clear   deletes every demo order again
//
// Needs analytics-service and products-service running, and the same .env as analytics-service.
// Every demo event id starts with "demo-", so clearing never touches real sales.
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import mongoose from 'mongoose';

if (existsSync('.env')) process.loadEnvFile('.env');
const { INTERNAL_API_KEY, ANALYTICS_SERVICE_SECRET } = process.env;
const analyticsUrl = `http://localhost:${process.env.PORT ?? 4012}`;
const productsUrl = process.env.PRODUCTS_SERVICE_URL || 'http://localhost:4003';
const arg = process.argv[2] ?? '5';

if (arg === 'clear') {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/campus_analytics');
  const { deletedCount } = await mongoose.connection.collection('events').deleteMany({ eventId: /^demo-/ });
  await mongoose.disconnect();
  console.log(`Deleted ${deletedCount} demo events.`);
} else {
  const count = Number(arg);
  if (!Number.isInteger(count) || count < 1 || count > 200) throw new Error('Give a number from 1 to 200, or "clear"');

  const products = await (await fetch(`${productsUrl}/products`)).json();
  if (!products.length) throw new Error('products-service has no products yet, add one first');
  const random = (max) => Math.floor(Math.random() * max);

  for (let i = 1; i <= count; i++) {
    const product = products[random(products.length)];
    const items = [{ productId: product._id, name: product.name, price: product.price, quantity: 1 + random(3) }];
    const amount = items[0].price * items[0].quantity;
    const orderId = `demo-${randomUUID().slice(0, 6)}`;
    await send({ eventId: `demo-created-${orderId}`, type: 'order.created', orderId, amount, items });
    await send({ eventId: `demo-paid-${orderId}`, type: 'order.paid', orderId, amount, items });
    console.log(`${i}/${count} demo order: ${items[0].quantity} x ${product.name}, ${amount} EGP`);
    if (i < count) await new Promise((resolve) => setTimeout(resolve, 2000));
  }
}

async function send(event) {
  const res = await fetch(`${analyticsUrl}/analytics/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': INTERNAL_API_KEY, 'x-service-secret': ANALYTICS_SERVICE_SECRET },
    body: JSON.stringify(event),
  });
  if (!res.ok) throw new Error(`analytics-service answered ${res.status}: ${await res.text()}`);
}
