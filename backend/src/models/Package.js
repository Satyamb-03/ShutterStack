/**
 * Package model — a photography service offered by a photographer.
 * Clients browse packages and book one with a chosen TimeSlot.
 */
import mongoose from 'mongoose';
import { SERVICE_TYPES } from '../config/constants.js';

const packageSchema = new mongoose.Schema(
  {
    // The photographer who owns and can edit this package.
    photographerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    duration: { type: Number, required: true, min: 15 }, // minutes
    serviceType: { type: String, enum: SERVICE_TYPES, required: true },
    inclusions: { type: [String], default: [] }, // e.g. ['10 edited photos', 'Online gallery']
    imageUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Package', packageSchema);
