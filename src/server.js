import app from "./app.js";
import pool from "./config/db.js";

const PORT = process.env.PORT || 4000;

// Kiểm tra kết nối CSDL trước khi mở cổng
try {
  await pool.query("SELECT 1");

  console.log(`Đã kết nối MySQL: ${process.env.DB_NAME}`);
} catch (err) {
  console.error("Không kết nối được MySQL:", err.message);

  process.exit(1);
}

// Khởi động Express Server
app.listen(PORT, "127.0.0.1", () => {
  console.log(`Marcus Bookstore API đang chạy tại http://127.0.0.1:${PORT}`);
});
