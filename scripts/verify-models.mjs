import assert from "node:assert/strict";

import pool from "../src/config/db.js";
import * as Product from "../src/models/product.model.js";
import * as Category from "../src/models/category.model.js";

let passed = 0;
let testProductId;

const writeTest = process.argv.includes("--write");

function pass(message) {
  passed += 1;
  console.log(`[PASS] ${message}`);
}

try {
  // 01. Kiểm tra danh mục
  const categories = await Category.findAll();

  assert.equal(categories.length, 16);
  assert.equal(new Set(categories.map((c) => c.id)).size, 16);

  pass("Lấy đầy đủ 16 danh mục");

  // 02. Kiểm tra phân trang mặc định
  const result = await Product.findAll();

  assert.equal(result.total, 80);
  assert.equal(result.items.length, 12);
  assert.equal(result.page, 1);
  assert.equal(result.totalPages, 7);
  assert.equal(result.items[0].id, 80);

  pass("Phân trang mặc định: 12/80 sách, 7 trang");

  // 03. Kiểm tra trang cuối
  const lastPage = await Product.findAll({
    page: 7,
    limit: 12,
  });

  assert.equal(lastPage.items.length, 8);
  assert.equal(lastPage.total, 80);

  pass("Trang cuối chứa 8 sản phẩm");

  // 04. Tìm kiếm có dấu
  const search = await Product.findAll({
    keyword: "Đắc Nhân Tâm",
  });

  assert.equal(search.total, 1);
  assert.equal(search.items[0].id, 1);

  pass("Tìm kiếm tiếng Việt có dấu");

  // 05. Tìm kiếm không dấu
  const searchWithoutAccent = await Product.findAll({
    keyword: "dac nhan tam",
  });

  assert.equal(searchWithoutAccent.total, 1);
  assert.equal(searchWithoutAccent.items[0].id, 1);

  pass("Tìm kiếm tiếng Việt không dấu");

  // 06. Lọc danh mục
  const category = categories.find((c) => c.name === "Kỹ năng sống");

  assert.ok(category);

  const filtered = await Product.findAll({
    categoryId: category.id,
  });

  assert.equal(filtered.total, 5);

  assert.ok(filtered.items.every((p) => p.categoryId === category.id));

  pass("Lọc danh mục theo categoryId");

  // 07. Sắp xếp giá tăng dần
  const cheapest = await Product.findAll({
    sort: "price_asc",
    page: 1,
    limit: 4,
  });

  assert.deepEqual(
    cheapest.items.map((p) => p.id),
    [12, 2, 23, 51],
  );

  assert.equal(cheapest.total, 80);
  assert.equal(cheapest.totalPages, 20);

  pass("Sắp xếp giá tăng dần và limit = 4");

  console.table(
    cheapest.items.map(({ id, name, price }) => ({
      id,
      name,
      price,
    })),
  );

  // 08. Sắp xếp giá giảm dần
  const expensive = await Product.findAll({
    sort: "price_desc",
    limit: 12,
  });

  assert.ok(
    expensive.items.every(
      (p, i, list) => i === 0 || list[i - 1].price >= p.price,
    ),
  );

  pass("Sắp xếp giá giảm dần");

  // 09. Lấy chi tiết sản phẩm
  const book = await Product.findById(1);

  assert.equal(book.name, "Đắc Nhân Tâm");
  assert.equal(book.price, 86000);

  // Tồn kho mong đợi, tùy theo trạng thái kiểm thử
  const stockArg = process.argv.find((arg) => arg.startsWith("--stock1="));

  const expectedStock = stockArg ? Number(stockArg.split("=")[1]) : 12;

  assert.ok(
    Number.isInteger(expectedStock) &&
      expectedStock >= 0 &&
      expectedStock <= 4294967295,
    "Tồn kho mong đợi không hợp lệ",
  );

  assert.equal(book.stock, expectedStock);

  assert.equal(book.category, "Kỹ năng sống");

  assert.equal(book.image, "/images/books/dac-nhan-tam.jpg");

  pass("Lấy chi tiết và ánh xạ dữ liệu sản phẩm");

  // 10. Sản phẩm không tồn tại
  const missing = await Product.findById(999);

  assert.equal(missing, undefined);

  pass("Xử lý sản phẩm không tồn tại");

  // Kiểm thử ghi dữ liệu thật khi có --write
  if (writeTest) {
    // 11. Thêm sách kiểm thử
    const created = await Product.create({
      name: `Sách kiểm thử Lab 6 ${Date.now()}`,
      price: 99000,
      stock: 10,
      categoryId: category.id,
      image: "",
      description: "Kiểm thử Product Model",
    });

    testProductId = created.id;

    assert.equal(created.price, 99000);
    assert.equal(created.stock, 10);

    pass("INSERT sản phẩm thành công");

    // 12. Cập nhật sách kiểm thử
    const updated = await Product.update(testProductId, {
      price: 89000,
      stock: 5,
    });

    assert.equal(updated.price, 89000);
    assert.equal(updated.stock, 5);
    assert.equal(updated.id, testProductId);
    assert.equal(updated.name, created.name);
    assert.equal(updated.categoryId, created.categoryId);

    pass("UPDATE một phần dữ liệu thành công");

    // 13. Cập nhật riêng tồn kho
    const stockUpdated = await Product.updateStock(testProductId, 0);

    assert.equal(stockUpdated.stock, 0);
    assert.equal(stockUpdated.price, 89000);

    pass("Cập nhật riêng tồn kho thành công");

    // 14. Xóa sách kiểm thử
    const deleted = await Product.remove(testProductId);

    assert.equal(deleted, true);
    assert.equal(await Product.findById(testProductId), undefined);

    testProductId = undefined;

    pass("DELETE sản phẩm thành công");

    // 15. Kiểm tra số lượng sau kiểm thử
    const finalResult = await Product.findAll();

    assert.equal(finalResult.total, 80);
    assert.equal((await Category.findAll()).length, 16);

    pass("Khôi phục đủ 80 sách và 16 danh mục");
  }

  console.log(`\nHoàn thành: ${passed}/${writeTest ? 15 : 10} kiểm thử`);
} catch (err) {
  console.error("\n[FAIL]", err.message);
  process.exitCode = 1;
} finally {
  // Dọn dẹp sản phẩm kiểm thử nếu xảy ra lỗi
  try {
    if (testProductId !== undefined) {
      await Product.remove(testProductId);
    }
  } finally {
    await pool.end();
  }
}
