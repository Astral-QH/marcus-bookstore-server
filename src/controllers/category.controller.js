import * as Category from "../models/category.model.js";
import { HttpError } from "../utils/HttpError.js";

// GET /api/categories
export async function getAll(req, res) {
  const categories = await Category.findAll();

  res.json(categories);
}

// GET /api/categories/:id
export async function getById(req, res) {
  const { id } = req.valid.params;

  const category = await Category.findById(id);

  if (!category) {
    throw new HttpError(404, "Không tìm thấy danh mục");
  }

  res.json(category);
}

// POST /api/categories
export async function create(req, res) {
  const category = await Category.create(req.valid.body);

  res.status(201).json(category);
}

// PUT /api/categories/:id
export async function update(req, res) {
  const { id } = req.valid.params;

  const category = await Category.update(id, req.valid.body);

  if (!category) {
    throw new HttpError(404, "Không tìm thấy danh mục");
  }

  res.json(category);
}

// DELETE /api/categories/:id
export async function remove(req, res) {
  const { id } = req.valid.params;

  const deleted = await Category.remove(id);

  if (!deleted) {
    throw new HttpError(404, "Không tìm thấy danh mục");
  }

  res.status(204).end();
}
