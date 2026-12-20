"use client";

import { useEffect, useState } from "react";
import { openStream } from "@/lib/socket";

type StockEvent = {
  productId?: string;
  name?: string;
  stock?: number;
};

type Props = {
  productId: string;
  initialStock: number;
};

export default function LiveStockBadge({ productId, initialStock }: Props) {
  const [stock, setStock] = useState(initialStock);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const stream = openStream("/products/stock/stream");

    stream.onopen = () => setLive(true);
    stream.onerror = () => setLive(false);
    stream.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as StockEvent;
        if (String(data.productId) === String(productId) && typeof data.stock === "number") {
          setStock(data.stock);
        }
      } catch {
        // ignore malformed SSE payloads
      }
    };

    return () => {
      stream.close();
    };
  }, [productId]);

  return (
    <p>
      Available stock: <strong>{stock}</strong>{" "}
      <span className={live ? "badge up" : "badge down"} style={{ marginLeft: 8 }}>
        {live ? "live stock (SSE)" : "connecting..."}
      </span>
    </p>
  );
}
