// SSG page: no data and no request info, so Next.js renders it ONCE at build time and serves the
// same HTML file to everyone. /about is about the project and the team, this one is for customers.
import Link from "next/link";

export const dynamic = "force-static";
export const metadata = { title: "About the shop · Campus Shop" };

const STEPS = [
  { title: "Find a product", text: "Browse everything, or start with what other students buy.", links: [["/products", "Products"], ["/best-sellers", "Best sellers"]] },
  { title: "Add it to your cart", text: "Log in first, so the cart is saved to your account.", links: [["/cart", "Cart"]] },
  { title: "Choose how to pay", text: "By card, by wallet or in cash. Prices are in Egyptian pounds (EGP).", links: [["/payment-methods", "Payment methods"]] },
  { title: "Follow your order", text: "See the status of every order in your account.", links: [["/orders", "My orders"]] },
];

export default function AboutShopPage() {
  return (
    <>
      <h1>About the shop</h1>
      <p>Campus Shop is the online store of the university, for students and staff.</p>

      <h2>How to buy</h2>
      <ol className="grid-2" style={{ listStyle: "none", padding: 0 }}>
        {STEPS.map((step, i) => (
          <li key={step.title} className="card">
            <b>{i + 1}. {step.title}</b>
            <p>{step.text}</p>
            {step.links.map(([href, label]) => <Link key={href} href={href} style={{ marginRight: 14 }}>{label}</Link>)}
          </li>
        ))}
      </ol>

      <h2>Reviews</h2>
      <p>
        Every customer with an account can rate a product from 1 to 5 stars, once per product, and change or delete
        the review later. <Link href="/reviews">Read the reviews</Link>
      </p>

      <h2>Need help?</h2>
      <p>
        Look at the <Link href="/faq">FAQ</Link> first, or talk to us in the <Link href="/chat">support chat</Link>.
      </p>

      <p className="muted">
        This page is static (SSG). It was built on{" "}
        {new Date().toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "long", timeStyle: "short" })}.
      </p>
    </>
  );
}
