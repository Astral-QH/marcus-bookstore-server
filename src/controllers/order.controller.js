
import * as Order from "../models/order.model.js";

import { HttpError } from "../utils/HttpError.js";

// 1. POST /api/orders
// Tạo đơn hàng cho người dùng đang đăng nhập
export async function create(req, res) {
  const order = await Order.create({
    ...req.valid.body,

    // Lấy ID từ tài khoản đã xác thực
    userId: req.user.id,
  });

  res.status(201).json(order);
}

// 2. GET /api/orders/my
// Lấy đơn hàng của người dùng hiện tại
export async function getMine(req, res) {
  const orders = await Order.findByUser(
    req.user.id,
  );

  res.json(orders);
}

// 3. GET /api/orders/:id
// Kiểm tra quyền sở hữu đơn hàng
export async function getById(req, res) {
  const { id } = req.valid.params;

  const order = await Order.findById(id);

  if (
    !order ||
    (
      order.userId !== req.user.id &&
      req.user.role !== "admin"
    )
  ) {
    throw new HttpError(
      404,
      "Không tìm thấy đơn hàng",
    );
  }

  res.json(order);
}

// 4. GET /api/orders
// Lấy danh sách đơn hàng - Admin
export async function getAll(req, res) {
  const orders = await Order.findAll(
    req.valid.query,
  );

  res.json(orders);
}

// 5. PATCH /api/orders/:id/status
// Cập nhật trạng thái - Admin
export async function updateStatus(req, res) {
  const { id } = req.valid.params;

  const { status } = req.valid.body;

  const order = await Order.updateStatus(
    id,
    status,
  );

  res.json(order);
}

// 6. DELETE /api/orders/:id
// Xóa đơn hàng đã hủy - Admin
export async function remove(req, res) {
  const { id } = req.valid.params;

  await Order.remove(id);

  res.status(204).end();
}
