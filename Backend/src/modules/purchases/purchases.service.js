import { SchoolPurchase } from "../../models/SchoolPurchase.js";
import { AssetInventory } from "../../models/AssetInventory.js";
import {
  ASSET_CATEGORIES,
  getAssetCategoryLabel,
  normalizeBranch,
  normalizeClassName,
  normalizeSection,
} from "../../constants/assetCategories.js";
import { ApiError } from "../../utils/apiError.js";

const PURCHASE_TYPES = ["BROKEN_REPLACEMENT", "NEW_EXTRA"];

const genPurchaseNo = () =>
  `PUR-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const parsePage = (query) => {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.min(Math.max(Number(query.limit || 10), 1), 500);
  return { page, limit, search: (query.search || "").trim(), skip: (page - 1) * limit };
};

const normalizePurchaseType = (value) =>
  PURCHASE_TYPES.includes(String(value || "").toUpperCase())
    ? String(value).toUpperCase()
    : "NEW_EXTRA";

const resolvePurchaseLocation = (purchase) => {
  const branch = normalizeBranch(purchase.branch);
  const className = normalizeClassName(purchase.className);
  const section = className ? normalizeSection(purchase.section || "A") : "";
  return { branch, className, section };
};

const dateRange = (from, to) => {
  const range = {};
  if (from) range.$gte = new Date(from);
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return Object.keys(range).length ? range : null;
};

const syncLocation = async (purchase, location, actorId) => {
  const quantity = Math.max(Number(purchase.quantity || 0), 0);
  if (!quantity) return;

  const purchaseType = normalizePurchaseType(purchase.purchaseType);
  const filter = {
    branch: location.branch,
    className: location.className,
    section: location.section,
    category: purchase.category,
    isDeleted: false,
  };

  let reduceBy = 0;
  if (purchaseType === "BROKEN_REPLACEMENT") {
    const existing = await AssetInventory.findOne(filter).select("broken").lean();
    reduceBy = Math.min(Number(existing?.broken || 0), quantity);
  }

  const itemName = purchase.itemName || getAssetCategoryLabel(purchase.category);
  const update = {
    $inc: {
      working: quantity,
      totalPurchased: quantity,
      ...(reduceBy > 0 ? { broken: -reduceBy, replaced: reduceBy } : {}),
    },
    $set: {
      itemName,
      lastPurchaseDate: purchase.date,
      lastPurchaseId: purchase._id,
      updatedBy: actorId,
    },
    $setOnInsert: {
      branch: filter.branch,
      className: filter.className,
      section: filter.section,
      category: filter.category,
      underMaintenance: 0,
      missing: 0,
      broken: 0,
      replaced: 0,
      createdBy: actorId,
      isDeleted: false,
    },
  };

  try {
    await AssetInventory.findOneAndUpdate(filter, update, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });
  } catch (err) {
    // Concurrent upsert race on unique key — retry once against the winning row.
    if (err?.code !== 11000) throw err;
    await AssetInventory.findOneAndUpdate(
      filter,
      {
        $inc: {
          working: quantity,
          totalPurchased: quantity,
          ...(reduceBy > 0 ? { broken: -reduceBy, replaced: reduceBy } : {}),
        },
        $set: {
          itemName,
          lastPurchaseDate: purchase.date,
          lastPurchaseId: purchase._id,
          updatedBy: actorId,
        },
      },
      { new: true }
    );
  }
};

export const syncPurchaseToAssets = async (purchase, actorId) => {
  if (purchase.syncedToAssets) return purchase;

  const quantity = Math.max(Number(purchase.quantity || 0), 0);
  if (!quantity) {
    purchase.syncedToAssets = true;
    purchase.updatedBy = actorId;
    await purchase.save();
    return purchase;
  }

  const location = resolvePurchaseLocation(purchase);
  await syncLocation(purchase, location, actorId);

  purchase.syncedToAssets = true;
  purchase.updatedBy = actorId;
  await purchase.save();
  return purchase;
};

export const listPurchases = async (query) => {
  const { page, limit, search, skip } = parsePage(query);
  const filter = { isDeleted: false };
  if (query.branch) filter.branch = normalizeBranch(query.branch);
  if (query.category) filter.category = String(query.category).trim().toUpperCase();
  if (query.className) filter.className = normalizeClassName(query.className);
  if (query.section) filter.section = normalizeSection(query.section);
  if (query.purchaseType) filter.purchaseType = normalizePurchaseType(query.purchaseType);

  const range = dateRange(query.from, query.to);
  if (range) filter.date = range;

  if (search) {
    filter.$or = [
      { purchaseNo: { $regex: search, $options: "i" } },
      { itemName: { $regex: search, $options: "i" } },
      { vendor: { $regex: search, $options: "i" } },
      { className: { $regex: search, $options: "i" } },
      { category: { $regex: search, $options: "i" } },
    ];
  }

  const [items, total] = await Promise.all([
    SchoolPurchase.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    SchoolPurchase.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
};

export const createPurchase = async (payload, actorId) => {
  const quantity = Math.max(Number(payload.quantity || 0), 0);
  const unitCost = Math.max(Number(payload.unitCost || 0), 0);
  if (!Number.isFinite(quantity) || !quantity) {
    throw new ApiError(400, "quantity is required");
  }
  if (!Number.isFinite(unitCost) || unitCost < 0) {
    throw new ApiError(400, "unitCost cannot be negative");
  }

  const category = String(payload.category || "").trim().toUpperCase();
  if (!category || !ASSET_CATEGORIES.includes(category)) {
    throw new ApiError(400, "Valid category is required");
  }

  const purchaseType = normalizePurchaseType(payload.purchaseType);
  const itemName = String(payload.itemName || "").trim() || getAssetCategoryLabel(category);
  const className = normalizeClassName(payload.className);
  const section = className ? normalizeSection(payload.section || "A") : "";

  const purchase = await SchoolPurchase.create({
    purchaseNo: genPurchaseNo(),
    date: payload.date ? new Date(payload.date) : new Date(),
    branch: normalizeBranch(payload.branch),
    className,
    section,
    category,
    purchaseType,
    itemName,
    vendor: String(payload.vendor || "").trim(),
    quantity,
    unitCost,
    totalAmount: quantity * unitCost,
    notes: String(payload.notes || "").trim(),
    status: "APPROVED",
    syncedToAssets: false,
    createdBy: actorId,
    updatedBy: actorId,
  });

  await syncPurchaseToAssets(purchase, actorId);
  return purchase;
};

export const getPurchase = async (id) => {
  const item = await SchoolPurchase.findOne({ _id: id, isDeleted: false }).lean();
  if (!item) throw new ApiError(404, "Purchase not found");
  return item;
};

export const summarizePurchases = async (query = {}) => {
  const filter = { isDeleted: false, status: "APPROVED" };
  if (query.branch) filter.branch = normalizeBranch(query.branch);
  const range = dateRange(query.from, query.to);
  if (range) filter.date = range;

  const items = await SchoolPurchase.find(filter).select("category quantity totalAmount").lean();
  return items.reduce(
    (summary, item) => {
      const qty = Number(item.quantity || 0);
      const total = Number(item.totalAmount || 0);
      if (item.category === "DESKS") summary.desks += qty;
      if (item.category === "BENCHES_CHAIRS" || item.category === "BENCHES" || item.category === "CHAIRS") {
        summary.benchesChairs += qty;
      }
      if (item.category === "BULBS") summary.bulbs += qty;
      if (item.category === "FANS") summary.fans += qty;
      summary.totalAmount += total;
      summary.totalItems += qty;
      return summary;
    },
    { desks: 0, benchesChairs: 0, bulbs: 0, fans: 0, totalAmount: 0, totalItems: 0 }
  );
};
