// Lỗi có kèm mã trạng thái HTTP
export class HttpError extends Error {
  constructor(status, message) {
    super(message);

    this.name = "HttpError";
    this.status = status;
  }
}
