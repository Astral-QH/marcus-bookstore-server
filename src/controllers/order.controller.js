import * as Order from "../models/order.model.js";
import { HttpError } from "../utils/HttpError.js";

// POST /api/orders
// Tạo đơn hàng
export async function create(req, res) {
  const order = await Order.create(req.valid.body);

  res.status(201).json(order);
}

// GET /api/orders/:id
// Lấy chi tiết đơn hàng
export async function getById(req, res) {
  const { id } = req.valid.params;

  const order = await Order.findById(id);

  if (!order) {
    throw new HttpError(404, "Không tìm thấy đơn hàng");
  }

  res.json(order);
}

// GET /api/orders
// Lấy danh sách đơn hàng theo trạng thái
export async function getAll(req, res) {
  const orders = await Order.findAll(req.valid.query);

  res.json(orders);
}

// PATCH /api/orders/:id/status
// Cập nhật trạng thái đơn hàng
export async function updateStatus(req, res) {
  const { id } = req.valid.params;

  const { status } = req.valid.body;

  const order = await Order.updateStatus(id, status);

  res.json(order);
}

// DELETE /api/orders/:id
export async function remove(req, res) {
  const { id } = req.valid.params;

  await Order.remove(id);

  res.status(204).end();
}
