import { readFileSync } from "node:fs";

// Lab 5: Khởi tạo dữ liệu sản phẩm trong bộ nhớ
export const products = JSON.parse(
  readFileSync(new URL("./products.json", import.meta.url), "utf8"),
);

// Tạo ID tự tăng
let nextId = Math.max(0, ...products.map((p) => p.id)) + 1;

export const generateId = () => nextId++;
