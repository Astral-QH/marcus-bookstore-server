import { products, generateId } from "../data/products.js";

// Chuẩn hóa tiếng Việt để tìm kiếm không dấu
function normalizeText(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim()
    .replace(/\s+/g, " ");
}

// 1. GET /api/products
// Lấy danh sách và tìm kiếm sản phẩm
export function getAll(req, res) {
  const { keyword = "", category } = req.query;

  if (
    typeof keyword !== "string" ||
    (category !== undefined && typeof category !== "string")
  ) {
    return res.status(400).json({
      message: "Tham số tìm kiếm không hợp lệ",
    });
  }

  const kw = normalizeText(keyword);

  const result = products.filter(
    (p) =>
      normalizeText(p.name).includes(kw) &&
      (!category || p.category === category),
  );

  res.json(result);
}

// 2. GET /api/products/:id
// Lấy chi tiết một sản phẩm
export function getById(req, res) {
  const id = Number(req.params.id);

  const product = products.find((p) => p.id === id);

  if (!product) {
    return res.status(404).json({
      message: "Không tìm thấy sản phẩm",
    });
  }

  res.json(product);
}

// 3. POST /api/products
// Thêm sản phẩm mới
export function create(req, res) {
  const {
    name,
    price,
    category,
    stock = 0,
    image = "",
    description = "",
  } = req.body ?? {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    !Number.isSafeInteger(price) ||
    price < 0 ||
    typeof category !== "string" ||
    !category.trim()
  ) {
    return res.status(400).json({
      message: "Thiếu name, category hoặc price không hợp lệ",
    });
  }

  if (
    !Number.isSafeInteger(stock) ||
    stock < 0 ||
    typeof image !== "string" ||
    typeof description !== "string"
  ) {
    return res.status(400).json({
      message: "Thông tin sản phẩm không hợp lệ",
    });
  }

  const product = {
    id: generateId(),
    name: name.trim(),
    price,
    image,
    category: category.trim(),
    stock,
    description,
  };

  products.push(product);

  res.status(201).json(product);
}

// 4. PUT /api/products/:id
// Cập nhật thông tin sản phẩm
export function update(req, res) {
  const id = Number(req.params.id);

  const index = products.findIndex((p) => p.id === id);

  // Kiểm tra sản phẩm có tồn tại
  if (index === -1) {
    return res.status(404).json({
      message: "Không tìm thấy sản phẩm",
    });
  }

  const body = req.body;

  // Kiểm tra dữ liệu gửi lên
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length === 0
  ) {
    return res.status(400).json({
      message: "Dữ liệu cập nhật không hợp lệ",
    });
  }

  // Các thuộc tính được phép cập nhật
  const allowedFields = [
    "name",
    "price",
    "category",
    "stock",
    "image",
    "description",
  ];

  const invalidField = Object.keys(body).find(
    (field) => !allowedFields.includes(field),
  );

  if (invalidField !== undefined) {
    return res.status(400).json({
      message: "Có thuộc tính không được phép cập nhật",
    });
  }

  // Kết hợp dữ liệu cũ và dữ liệu mới
  const updatedProduct = {
    ...products[index],
    ...body,
  };

  const { name, price, category, stock, image, description } =
    updatedProduct;

  // Kiểm tra tên, giá và danh mục
  if (
    typeof name !== "string" ||
    !name.trim() ||
    !Number.isSafeInteger(price) ||
    price < 0 ||
    typeof category !== "string" ||
    !category.trim()
  ) {
    return res.status(400).json({
      message: "Thiếu name, category hoặc price không hợp lệ",
    });
  }

  // Kiểm tra tồn kho, hình ảnh và mô tả
  if (
    !Number.isSafeInteger(stock) ||
    stock < 0 ||
    typeof image !== "string" ||
    typeof description !== "string"
  ) {
    return res.status(400).json({
      message: "Thông tin sản phẩm không hợp lệ",
    });
  }

  // Chỉ cập nhật khi toàn bộ dữ liệu hợp lệ
  products[index] = {
    ...updatedProduct,
    name: name.trim(),
    category: category.trim(),
    id: products[index].id,
  };

  res.json(products[index]);
}

// 5. DELETE /api/products/:id
// Xóa sản phẩm
export function remove(req, res) {
  const id = Number(req.params.id);

  const index = products.findIndex((p) => p.id === id);

  if (index === -1) {
    return res.status(404).json({
      message: "Không tìm thấy sản phẩm",
    });
  }

  products.splice(index, 1);

  res.status(204).end();
}

// 6. PATCH /api/products/:id/stock
// Cập nhật số lượng tồn kho
export function updateStock(req, res) {
  const id = Number(req.params.id);

  const product = products.find((p) => p.id === id);

  // Kiểm tra sản phẩm có tồn tại
  if (!product) {
    return res.status(404).json({
      message: "Không tìm thấy sản phẩm",
    });
  }

  const body = req.body;

  // Chỉ chấp nhận thuộc tính stock
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !Object.hasOwn(body, "stock")
  ) {
    return res.status(400).json({
      message: "Chỉ được gửi thuộc tính stock",
    });
  }

  const { stock } = body;

  // Kiểm tra số lượng tồn kho
  if (!Number.isSafeInteger(stock) || stock < 0) {
    return res.status(400).json({
      message: "stock phải là số nguyên không âm",
    });
  }

  // Cập nhật tồn kho
  product.stock = stock;

  res.json(product);
}
