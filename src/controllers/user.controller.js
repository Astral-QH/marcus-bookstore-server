import * as User from "../models/user.model.js";
import { HttpError } from "../utils/HttpError.js";

// GET /api/users
export async function getAll(req, res) {
  const users = await User.findAll();

  res.json(users);
}

// GET /api/users/:id
export async function getById(req, res) {
  const { id } = req.valid.params;

  const user = await User.findCustomerById(id);

  if (!user) {
    throw new HttpError(404, "Không tìm thấy khách hàng");
  }

  res.json(user);
}

// POST /api/users
export async function create(req, res) {
  const user = await User.create(req.valid.body);

  res.status(201).json(user);
}

// PUT /api/users/:id
export async function update(req, res) {
  const { id } = req.valid.params;

  const user = await User.update(id, req.valid.body);

  if (!user) {
    throw new HttpError(404, "Không tìm thấy khách hàng");
  }

  res.json(user);
}

// DELETE /api/users/:id
export async function remove(req, res) {
  const { id } = req.valid.params;

  const deleted = await User.remove(id);

  if (!deleted) {
    throw new HttpError(404, "Không tìm thấy khách hàng");
  }

  res.status(204).end();
}
