// The site menu. Every page in the plan is already here, so nobody needs to edit this file.
// A link shows "404" until its owner creates the page.
export const NAV = [
  { owner: "Abdallah", links: [
    { href: "/login", label: "Login" },
    { href: "/register", label: "Register" },
    { href: "/profile", label: "Profile" },
    { href: "/users", label: "Users" },
    { href: "/about", label: "About" },
  ]},
  { owner: "Tohamy", links: [
    { href: "/categories", label: "Categories" },
    { href: "/search", label: "Search" },
    { href: "/admin/products/new", label: "Add product" },
  ]},
  { owner: "Hala", links: [
    { href: "/cart", label: "Cart" },
    { href: "/orders", label: "My orders" },
    { href: "/shipping-policy", label: "Shipping policy" },
  ]},
  { owner: "Mazen", links: [
    { href: "/checkout", label: "Checkout" },
    { href: "/notifications", label: "Notifications" },
    { href: "/payment-methods", label: "Payment methods" },
    { href: "/payments/history", label: "Payment history" },
  ]},
  { owner: "Yahia", links: [
    { href: "/chat", label: "Support chat" },
    { href: "/tickets", label: "My tickets" },
    { href: "/faq", label: "FAQ" },
    { href: "/tickets/solved", label: "Solved tickets" },
  ]},
  { owner: "Logine", links: [
    { href: "/admin/dashboard", label: "Dashboard" },
    { href: "/reviews", label: "Reviews" },
    { href: "/best-sellers", label: "Best sellers" },
    { href: "/about-shop", label: "About the shop" },
  ]},
];
