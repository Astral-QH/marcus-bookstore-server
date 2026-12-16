import express from "express";
import cors from "cors";
import helmet from "helmet";
import { z } from "zod";

import authRoutes from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import orderRoutes from "./routes/order.routes.js";
import userRoutes from "./routes/user.routes.js";

import { notFound, errorHandler } from "./middlewares/errorHandler.js";

// 1. Kiểm tra cấu hình JWT
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("Thiếu JWT_SECRET trong .env (cần ít nhất 32 ký tự)");
}

// Thông báo lỗi Zod bằng tiếng Việt
z.config(z.locales.vi());

const app = express();

// 2. Thiết lập HTTP Header bảo mật
app.use(helmet());

// 3. Cấu hình CORS
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",

    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],

    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// 4. Giới hạn kích thước JSON Request Body
app.use(
  express.json({
    limit: "100kb",
  }),
);

// 5. Health API
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    time: new Date().toISOString(),
  });
});

// 6. API xác thực
app.use("/api/auth", authRoutes);

// 7. API sản phẩm
app.use("/api/products", productRoutes);

// 8. API danh mục
app.use("/api/categories", categoryRoutes);

// 9. API người dùng
app.use("/api/users", userRoutes);

// 10. API đơn hàng
app.use("/api/orders", orderRoutes);

// 11. Xử lý đường dẫn không tồn tại
app.use(notFound);

// 12. Xử lý lỗi tập trung
app.use(errorHandler);

export default app;
