import assert from "node:assert/strict";

import { errorHandler } from "../src/middlewares/errorHandler.js";

let statusCode;
let responseBody;

// Mô phỏng đối tượng Response của Express
const res = {
  headersSent: false,

  status(code) {
    statusCode = code;
    return this;
  },

  json(data) {
    responseBody = data;
    return this;
  },
};

// Kiểm thử lỗi ngoài dự kiến
errorHandler(new Error("Lỗi kiểm thử nội bộ"), {}, res, () => {
  throw new Error("Không mong đợi gọi next()");
});

assert.equal(statusCode, 500);

assert.deepEqual(responseBody, {
  message: "Lỗi máy chủ, vui lòng thử lại sau",
});

console.log("[PASS] Error Handler trả về 500 dạng JSON");
