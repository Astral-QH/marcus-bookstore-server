import * as Product from "../models/product.model.js";
import { HttpError } from "../utils/HttpError.js";

// 1. GET /api/products
// Lấy danh sách sản phẩm
export async function getAll(req, res) {
  const result = await Product.findAll(req.valid.query);

  res.json(result);
}

// 2. GET /api/products/:id
// Lấy chi tiết sản phẩm
export async function getById(req, res) {
  const { id } = req.valid.params;

  const product = await Product.findById(id);

  if (!product) {
    throw new HttpError(404, "Không tìm thấy sản phẩm");
  }

  res.json(product);
}

// 3. POST /api/products
// Thêm sản phẩm
export async function create(req, res) {
  const product = await Product.create(req.valid.body);

  res.status(201).json(product);
}

// 4. PUT /api/products/:id
// Cập nhật thông tin sản phẩm
export async function update(req, res) {
  const { id } = req.valid.params;

  const product = await Product.update(id, req.valid.body);

  if (!product) {
    throw new HttpError(404, "Không tìm thấy sản phẩm");
  }

  res.json(product);
}

// 5. DELETE /api/products/:id
// Xóa sản phẩm
export async function remove(req, res) {
  const { id } = req.valid.params;

  const deleted = await Product.remove(id);

  if (!deleted) {
    throw new HttpError(404, "Không tìm thấy sản phẩm");
  }

  res.status(204).end();
}

// 6. PATCH /api/products/:id/stock
// Cập nhật số lượng tồn kho
export async function updateStock(req, res) {
  const { id } = req.valid.params;
  const { stock } = req.valid.body;

  const product = await Product.updateStock(id, stock);

  if (!product) {
    throw new HttpError(404, "Không tìm thấy sản phẩm");
  }

  res.json(product);
}
