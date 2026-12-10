import express from "express";
import cors from "cors";
import { z } from "zod";

import productRoutes from "./routes/product.routes.js";

import categoryRoutes from "./routes/category.routes.js";

import { notFound, errorHandler } from "./middlewares/errorHandler.js";

// Cấu hình thông báo lỗi Zod bằng tiếng Việt
z.config(z.locales.vi());

const app = express();

// Middleware dùng chung
app.use(cors());
app.use(express.json());

// Kiểm tra trạng thái máy chủ
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    time: new Date().toISOString(),
  });
});

// Đăng ký API sản phẩm
app.use("/api/products", productRoutes);

// Đăng ký API danh mục
app.use("/api/categories", categoryRoutes);

// Xử lý đường dẫn không tồn tại
app.use(notFound);

// Middleware xử lý lỗi luôn đặt cuối cùng
app.use(errorHandler);

export default app;
