import express from "express";
import cors from "cors";
import { z } from "zod";

import authRoutes from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import orderRoutes from "./routes/order.routes.js";
import userRoutes from "./routes/user.routes.js";

import { notFound, errorHandler } from "./middlewares/errorHandler.js";

// Thông báo lỗi Zod bằng tiếng Việt
z.config(z.locales.vi());

const app = express();

// Cấu hình CORS
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  }),
);

app.use(express.json());

// Health API
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    time: new Date().toISOString(),
  });
});

// API xác thực
app.use("/api/auth", authRoutes);

// API sản phẩm
app.use("/api/products", productRoutes);

// API danh mục
app.use("/api/categories", categoryRoutes);

// API người dùng
app.use("/api/users", userRoutes);

// API đơn hàng
app.use("/api/orders", orderRoutes);

// Xử lý đường dẫn không tồn tại
app.use(notFound);

// Xử lý lỗi tập trung
app.use(errorHandler);

export default app;
