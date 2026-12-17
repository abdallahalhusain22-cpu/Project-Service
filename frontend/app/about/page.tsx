// SSG page: no data and no request info, so Next.js renders it ONCE at build time
// and serves the same static HTML to everyone.
export const dynamic = "force-static";
export const metadata = { title: "About · Campus Shop" };

const TEAM = [
  { name: "Abdallah", part: "API Gateway, auth-service, users-service, who is online now" },
  { name: "Tohamy", part: "products-service (with categories), orders-service (with cart), live stock" },
  { name: "Mazen", part: "payments-service, notifications-service, notifications bell" },
  { name: "Yahia", part: "chat-service, support-service, live support chat" },
  { name: "Logine", part: "reviews-service, analytics-service, live admin dashboard" },
];

export default function AboutPage() {
  return (
    <>
      <h1>About Campus Shop</h1>
      <p>
        Campus Shop is an online store for the university. Students can browse products, add them to a cart,
        pay, follow their orders and talk to support.
      </p>

      <h2>How it is built</h2>
      <ul>
        <li><b>Frontend:</b> Next.js. Every page talks only to the API Gateway.</li>
        <li><b>API Gateway:</b> NestJS. Routes <code>/api/&lt;service&gt;</code> to the right microservice, checks the login token (JWT) once, and forwards WebSocket and SSE connections.</li>
        <li><b>Microservices:</b> 10 NestJS services, each with its own MongoDB database.</li>
        <li><b>Real time:</b> WebSocket (Socket.IO) for online users, notifications and support chat; SSE for live stock and the admin dashboard.</li>
      </ul>

      <h2>Team</h2>
      <table>
        <thead><tr><th>Member</th><th>Part</th></tr></thead>
        <tbody>
          {TEAM.map((m) => (
            <tr key={m.name}><td>{m.name}</td><td>{m.part}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="muted">CS425 Service-Oriented Computing, MSA University. This page is static (SSG).</p>
    </>
  );
}
