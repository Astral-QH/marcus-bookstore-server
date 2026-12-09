import express from "express";
import cors from "cors";

import productRoutes from "./routes/product.routes.js";
import categoryRoutes from "./routes/category.routes.js";

const app = express();

// Middleware dùng chung
app.use(cors());
app.use(express.json());

// Kiểm tra trạng thái Server
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    time: new Date().toISOString(),
  });
});

// Đăng ký nhóm API sản phẩm
app.use("/api/products", productRoutes);

// Đăng ký nhóm API danh mục
app.use("/api/categories", categoryRoutes);

// Xử lý đường dẫn không tồn tại
app.use((req, res) => {
  res.status(404).json({
    message: `Không tìm thấy ${req.method} ${req.originalUrl}`,
  });
});

export default app;
