import app from "./app.js";

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Marcus Bookstore API đang chạy tại http://localhost:${PORT}`);
});
