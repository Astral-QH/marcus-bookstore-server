// Middleware kiểm tra dữ liệu bằng Zod
export const validate =
  (schema, source = "body") =>
  (req, res, next) => {
    const result = schema.safeParse(req[source]);

    // Dữ liệu không hợp lệ
    if (!result.success) {
      const errors = result.error.issues.flatMap((issue) => {
        // Xử lý các thuộc tính không được phép
        if (issue.code === "unrecognized_keys") {
          return issue.keys.map((key) => ({
            field: [...issue.path, key].join("."),
            message: "Thuộc tính không được phép",
          }));
        }

        return [
          {
            field: issue.path.join(".") || source,
            message: issue.message,
          },
        ];
      });

      return res.status(400).json({
        message: "Dữ liệu không hợp lệ",
        errors,
      });
    }

    // Lưu dữ liệu đã được kiểm tra
    req.valid = {
      ...req.valid,
      [source]: result.data,
    };

    next();
  };
