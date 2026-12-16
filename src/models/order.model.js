import pool from "../config/db.js";
import { HttpError } from "../utils/HttpError.js";

const MAX_UNSIGNED_INT = 4294967295;

// Gộp các dòng có cùng productId
function mergeItems(items) {
  const grouped = new Map();

  for (const { productId, quantity } of items) {
    const current = grouped.get(productId) || 0;
    const totalQuantity = current + quantity;

    if (totalQuantity > 99) {
      throw new HttpError(400, `Sản phẩm #${productId} vượt quá 99 cuốn`);
    }

    grouped.set(productId, totalQuantity);
  }

  // Sắp xếp ID để thống nhất thứ tự khóa dòng
  return [...grouped.entries()]
    .map(([productId, quantity]) => ({
      productId,
      quantity,
    }))
    .sort((a, b) => a.productId - b.productId);
}

// 1. Tạo đơn hàng có Transaction
export async function create({ userId, customerName, phone, address, items }) {
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new HttpError(400, "ID người dùng không hợp lệ");
  }
  const mergedItems = mergeItems(items);

  const conn = await pool.getConnection();

  let transactionStarted = false;
  let discarded = false;

  try {
    // Bắt đầu Transaction
    await conn.beginTransaction();
    transactionStarted = true;

    let total = 0;
    const lines = [];

    // Kiểm tra và khóa từng sản phẩm
    for (const { productId, quantity } of mergedItems) {
      const [rows] = await conn.execute(
        `SELECT id, name, price, stock
         FROM products
         WHERE id = ?
         FOR UPDATE`,
        [productId],
      );

      const product = rows[0];

      // Kiểm tra sản phẩm tồn tại
      if (!product) {
        throw new HttpError(400, `Sản phẩm #${productId} không tồn tại`);
      }

      // Kiểm tra tồn kho
      if (product.stock < quantity) {
        throw new HttpError(
          409,
          `"${product.name}" chỉ còn ${product.stock} sản phẩm`,
        );
      }

      // Tính tổng tiền từ giá trong MariaDB
      total += product.price * quantity;

      if (total > MAX_UNSIGNED_INT) {
        throw new HttpError(400, "Tổng tiền đơn hàng vượt giới hạn cho phép");
      }

      lines.push({
        ...product,
        quantity,
      });
    }

    // Tạo đơn hàng
    const [result] = await conn.execute(
      `INSERT INTO orders (
        user_id,
        customer_name,
        phone,
        address,
        total
      )
      VALUES (?, ?, ?, ?, ?)`,
      [userId, customerName, phone, address, total],
    );

    const orderId = result.insertId;

    // Tạo chi tiết đơn hàng và trừ tồn kho
    for (const line of lines) {
      await conn.execute(
        `INSERT INTO order_items (
          order_id,
          product_id,
          quantity,
          unit_price
        )
        VALUES (?, ?, ?, ?)`,
        [orderId, line.id, line.quantity, line.price],
      );

      const [updated] = await conn.execute(
        `UPDATE products
         SET stock = stock - ?
         WHERE id = ?
           AND stock >= ?`,
        [line.quantity, line.id, line.quantity],
      );

      if (updated.affectedRows !== 1) {
        throw new HttpError(409, `Sản phẩm "${line.name}" không đủ tồn kho`);
      }
    }

    // Lấy thông tin đơn vừa tạo
    // Sử dụng cùng kết nối Transaction
    const order = await findById(orderId, conn);

    // Xác nhận toàn bộ thay đổi
    await conn.commit();
    transactionStarted = false;

    return order;
  } catch (err) {
    // Hủy toàn bộ thay đổi nếu xảy ra lỗi
    if (transactionStarted) {
      try {
        await conn.rollback();
      } catch (rollbackErr) {
        console.error("Rollback thất bại:", rollbackErr.message);

        // Không tái sử dụng kết nối gặp lỗi
        conn.destroy();
        discarded = true;
      }
    }

    throw err;
  } finally {
    // Trả kết nối về Connection Pool
    if (!discarded) {
      conn.release();
    }
  }
}

// 2. Lấy chi tiết đơn hàng
export async function findById(id, executor = pool) {
  const [orders] = await executor.execute(
    `SELECT
      id,
      user_id AS userId,
      customer_name AS customerName,
      phone,
      address,
      total,
      status,
      created_at AS createdAt
     FROM orders
     WHERE id = ?`,
    [id],
  );

  const order = orders[0];

  if (!order) {
    return undefined;
  }

  const [items] = await executor.execute(
    `SELECT
      oi.product_id AS productId,
      p.name,
      oi.quantity,
      oi.unit_price AS unitPrice
     FROM order_items oi
     JOIN products p
       ON p.id = oi.product_id
     WHERE oi.order_id = ?
     ORDER BY oi.id ASC`,
    [id],
  );

  return {
    ...order,
    items,
  };
}

// 3. Lấy danh sách đơn hàng
// Hỗ trợ lọc theo trạng thái
export async function findAll({ status } = {}) {
  let sql = `
    SELECT
      id,
      user_id AS userId,
      customer_name AS customerName,
      total,
      status,
      created_at AS createdAt
    FROM orders
  `;

  const params = [];

  // Lọc theo trạng thái nếu có
  if (status !== undefined) {
    sql += " WHERE status = ?";

    params.push(status);
  }

  // Hiển thị đơn hàng mới nhất trước
  sql += " ORDER BY id DESC";

  const [rows] = await pool.execute(sql, params);

  return rows;
}

// Các trạng thái được phép chuyển tiếp
const NEXT_STATUS = {
  pending: "confirmed",
  confirmed: "shipping",
  shipping: "done",
};

// Hoàn lại tồn kho cho các sản phẩm trong đơn hàng
async function restoreStock(conn, orderId) {
  // Lấy và khóa các dòng chi tiết đơn hàng
  const [items] = await conn.execute(
    `SELECT
        product_id AS productId,
        quantity
     FROM order_items
     WHERE order_id = ?
     ORDER BY product_id ASC, id ASC
     FOR UPDATE`,
    [orderId],
  );

  // Đơn hàng phải có chi tiết sản phẩm
  if (items.length === 0) {
    throw new HttpError(409, "Đơn hàng không có chi tiết sản phẩm");
  }

  // Gộp số lượng nếu có sản phẩm trùng lặp
  const quantities = new Map();

  for (const { productId, quantity } of items) {
    const total = (quantities.get(productId) || 0) + quantity;

    if (
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      total > MAX_UNSIGNED_INT
    ) {
      throw new HttpError(409, "Số lượng hoàn kho không hợp lệ");
    }

    quantities.set(productId, total);
  }

  // Hoàn kho theo thứ tự ID sản phẩm
  const sortedItems = [...quantities.entries()].sort((a, b) => a[0] - b[0]);

  for (const [productId, quantity] of sortedItems) {
    const [result] = await conn.execute(
      `UPDATE products
       SET stock = stock + ?
       WHERE id = ?
         AND stock <= ?`,
      [quantity, productId, MAX_UNSIGNED_INT - quantity],
    );

    // Kiểm tra kết quả cập nhật tồn kho
    if (result.affectedRows !== 1) {
      throw new HttpError(409, `Không thể hoàn kho sản phẩm #${productId}`);
    }
  }
}

// 4. Cập nhật trạng thái đơn hàng
// Hỗ trợ hủy đơn và hoàn tồn kho bằng Transaction
export async function updateStatus(id, status) {
  const conn = await pool.getConnection();

  let transactionStarted = false;
  let discarded = false;

  try {
    // Bắt đầu Transaction
    await conn.beginTransaction();

    transactionStarted = true;

    // Khóa đơn hàng cần cập nhật
    const [rows] = await conn.execute(
      `SELECT id, status
       FROM orders
       WHERE id = ?
       FOR UPDATE`,
      [id],
    );

    const current = rows[0];

    // Kiểm tra đơn hàng tồn tại
    if (!current) {
      throw new HttpError(404, "Không tìm thấy đơn hàng");
    }

    // Chỉ xử lý khi trạng thái thực sự thay đổi
    if (status !== current.status) {
      // Trường hợp hủy đơn hàng
      if (status === "cancelled") {
        // Chỉ cho phép hủy đơn chưa giao hàng
        if (!["pending", "confirmed"].includes(current.status)) {
          throw new HttpError(
            409,
            `Không thể hủy đơn hàng ở trạng thái ${current.status}`,
          );
        }

        // Hoàn tồn kho trong cùng Transaction
        await restoreStock(conn, id);
      } else {
        // Kiểm tra chuyển trạng thái thông thường
        if (NEXT_STATUS[current.status] !== status) {
          throw new HttpError(
            409,
            `Không thể chuyển từ ${current.status} sang ${status}`,
          );
        }
      }

      // Cập nhật trạng thái đơn hàng
      await conn.execute(
        `UPDATE orders
         SET status = ?
         WHERE id = ?`,
        [status, id],
      );
    }

    // Lấy lại chi tiết đơn hàng
    const order = await findById(id, conn);

    // Xác nhận toàn bộ thay đổi
    await conn.commit();

    transactionStarted = false;

    return order;
  } catch (err) {
    // Hủy toàn bộ thay đổi nếu xảy ra lỗi
    if (transactionStarted) {
      try {
        await conn.rollback();
      } catch (rollbackErr) {
        console.error("Rollback thất bại:", rollbackErr.message);

        conn.destroy();

        discarded = true;
      }
    }

    throw err;
  } finally {
    // Trả kết nối về Connection Pool
    if (!discarded) {
      conn.release();
    }
  }
}

// 5. Xóa đơn hàng đã hủy
export async function remove(id) {
  const conn = await pool.getConnection();

  let transactionStarted = false;
  let discarded = false;

  try {
    await conn.beginTransaction();

    transactionStarted = true;

    // Khóa đơn hàng trước khi xóa
    const [rows] = await conn.execute(
      `SELECT id, status
       FROM orders
       WHERE id = ?
       FOR UPDATE`,
      [id],
    );

    const order = rows[0];

    if (!order) {
      throw new HttpError(404, "Không tìm thấy đơn hàng");
    }

    // Chỉ được xóa đơn đã hủy
    if (order.status !== "cancelled") {
      throw new HttpError(409, "Chỉ được xóa đơn hàng đã hủy");
    }

    // Xóa đơn hàng
    await conn.execute(
      `DELETE FROM orders
       WHERE id = ?`,
      [id],
    );

    await conn.commit();

    transactionStarted = false;
  } catch (err) {
    if (transactionStarted) {
      try {
        await conn.rollback();
      } catch (rollbackErr) {
        console.error("Rollback thất bại:", rollbackErr.message);

        conn.destroy();
        discarded = true;
      }
    }

    throw err;
  } finally {
    if (!discarded) {
      conn.release();
    }
  }
}

// 6. Lấy danh sách đơn hàng của người dùng
export async function findByUser(userId) {
  const [rows] = await pool.execute(
    `SELECT
      id,
      total,
      status,
      created_at AS createdAt
     FROM orders
     WHERE user_id = ?
     ORDER BY id DESC`,
    [userId],
  );

  return rows;
}
