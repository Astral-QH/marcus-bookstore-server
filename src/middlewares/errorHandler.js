import { HttpError } from "../utils/HttpError.js";

// Xử lý đường dẫn không tồn tại
export function notFound(req, res) {
  res.status(404).json({
    message: `Không tìm thấy ${req.method} ${req.originalUrl}`,
  });
}

// Middleware xử lý lỗi tập trung
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // JSON gửi lên không đúng cú pháp
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      message: "Dữ liệu JSON không hợp lệ",
    });
  }

  // Khóa ngoại không tồn tại
  if (err.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(400).json({
      message: "Dữ liệu tham chiếu không tồn tại",
    });
  }

  // Không thể xóa dữ liệu đang được tham chiếu
  if (err.code === "ER_ROW_IS_REFERENCED_2") {
    return res.status(409).json({
      message: "Không xóa được vì dữ liệu đang được sử dụng",
    });
  }

  // Dữ liệu vi phạm ràng buộc UNIQUE
  if (err.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      message: "Dữ liệu bị trùng",
    });
  }

  // Lỗi nghiệp vụ được tạo bằng HttpError
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      message: err.message,
    });
  }

  // Các lỗi HTTP khác từ Middleware
  const status = err.status || err.statusCode;

  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return res.status(status).json({
      message: "Yêu cầu không hợp lệ",
    });
  }

  // Lỗi máy chủ không xác định
  console.error(err);

  res.status(500).json({
    message: "Lỗi máy chủ, vui lòng thử lại sau",
  });
}
