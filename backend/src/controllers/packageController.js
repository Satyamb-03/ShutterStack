/**
 * Package controller — CRUD for the services a photographer offers.
 * Reads are public (anyone can browse). Writes require auth + photographer
 * role + ownership of the package being modified.
 */
import Package from '../models/Package.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ensureFields } from '../utils/validation.js';
import { SERVICE_TYPES } from '../config/constants.js';

// POST /api/packages — photographer creates a new offering.
export const createPackage = asyncHandler(async (req, res) => {
  const { name, description, price, duration, serviceType, inclusions, imageUrl } = req.body;
  const missing = ensureFields(req.body, ['name', 'price', 'duration', 'serviceType']);
  if (missing) return res.status(400).json({ error: missing });
  if (!SERVICE_TYPES.includes(serviceType))
    return res.status(400).json({ error: 'Invalid serviceType' });

  const pkg = await Package.create({
    photographerId: req.user.id, // ownership pinned from the JWT, never the body
    name,
    description,
    price,
    duration,
    serviceType,
    inclusions,
    imageUrl,
  });
  res.status(201).json(pkg);
});

// GET /api/packages — public list with optional photographer/service filters.
export const getAllPackages = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.photographerId) filter.photographerId = req.query.photographerId;
  if (req.query.serviceType) filter.serviceType = req.query.serviceType;

  const packages = await Package.find(filter)
    .populate('photographerId', 'fullName bio portfolioUrl')
    .sort({ createdAt: -1 });

  res.json(packages);
});

// GET /api/packages/:id — public detail.
export const getPackageById = asyncHandler(async (req, res) => {
  const pkg = await Package.findById(req.params.id).populate(
    'photographerId',
    'fullName bio portfolioUrl'
  );
  if (!pkg) return res.status(404).json({ error: 'Package not found' });
  res.json(pkg);
});

// PUT /api/packages/:id — only the owning photographer may edit.
export const updatePackage = asyncHandler(async (req, res) => {
  const pkg = await Package.findById(req.params.id);
  if (!pkg) return res.status(404).json({ error: 'Package not found' });
  if (pkg.photographerId.toString() !== req.user.id)
    return res.status(403).json({ error: 'Not authorized' });

  // Allowlist of editable fields — prevents mass-assignment of photographerId etc.
  const allowed = ['name', 'description', 'price', 'duration', 'serviceType', 'inclusions', 'imageUrl'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) pkg[key] = req.body[key];
  }
  await pkg.save();
  res.json(pkg);
});

// DELETE /api/packages/:id — owner-only.
export const deletePackage = asyncHandler(async (req, res) => {
  const pkg = await Package.findById(req.params.id);
  if (!pkg) return res.status(404).json({ error: 'Package not found' });
  if (pkg.photographerId.toString() !== req.user.id)
    return res.status(403).json({ error: 'Not authorized' });
  await pkg.deleteOne();
  res.json({ message: 'Package deleted' });
});
