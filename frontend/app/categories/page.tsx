import Link from "next/link";
import { api } from "@/lib/api";

// SSG page: built once at build time because store categories rarely change.
export const dynamic = "force-static";
export const metadata = { title: "Categories · Campus Shop" };

type Category = {
  _id: string;
  name: string;
};

const DEFAULT_CATEGORIES: Category[] = [
  { _id: "apparel", name: "Apparel" },
  { _id: "books", name: "Books" },
  { _id: "electronics", name: "Electronics" },
  { _id: "stationery", name: "Stationery" },
];

async function getCategories(): Promise<Category[]> {
  try {
    const list = await api<Category[]>("/categories", { cache: "force-cache" });
    return list.length > 0 ? list : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export default async function CategoriesPage() {
  const categories = await getCategories();

  return (
    <main>
      <h1>Categories</h1>
      <p className="muted">
        Browse product categories in Campus Shop (Static Site Generation — SSG).
      </p>

      <div className="product-grid">
        {categories.map((cat) => (
          <article className="card" key={cat._id}>
            <h2>{cat.name}</h2>
            <p className="muted">Explore all {cat.name.toLowerCase()} items.</p>
            <Link href="/products">View Products →</Link>
          </article>
        ))}
      </div>
    </main>
  );
}
