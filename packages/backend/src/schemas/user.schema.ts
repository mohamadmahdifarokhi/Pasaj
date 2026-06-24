import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

@Schema({ collection: 'users', timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  username!: string;

  @Prop({ required: true })
  phone!: string;

  /** Whether the user's phone number has been verified via SMS OTP */
  @Prop({ type: Boolean, default: false })
  phoneVerified?: boolean;

  /** Whether the user's email has been verified via email OTP */
  @Prop({ type: Boolean, default: false })
  emailVerified?: boolean;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({
    type: {
      displayName: { type: String, required: true },
      avatar: { type: String },
      bio: { type: String },
      website: { type: String },
    },
    required: true,
  })
  profile!: {
    displayName: string;
    avatar?: string;
    bio?: string;
    website?: string;
  };

  @Prop({
    type: {
      username: { type: String },
      verified: { type: Boolean, default: false },
      verifiedAt: { type: Date },
    },
    default: { verified: false },
  })
  instagram!: {
    username?: string;
    verified: boolean;
    verifiedAt?: Date;
  };

  @Prop({
    type: {
      plan: { type: String, enum: ['free', 'pro', 'enterprise'], default: 'free' },
      status: { type: String, enum: ['active', 'cancelled', 'expired'], default: 'active' },
      currentPeriodEnd: { type: Date },
    },
    required: true,
  })
  subscription!: {
    plan: 'free' | 'pro' | 'enterprise';
    status: 'active' | 'cancelled' | 'expired';
    currentPeriodEnd?: Date;
  };

  @Prop({
    type: {
      language: { type: String, enum: ['fa', 'en'], default: 'fa' },
      timezone: { type: String, default: 'Asia/Tehran' },
      notifications: {
        type: {
          email: { type: Boolean, default: true },
          push: { type: Boolean, default: true },
          sms: { type: Boolean, default: false },
        },
        default: { email: true, push: true, sms: false },
      },
    },
    default: {},
  })
  settings!: {
    language: 'fa' | 'en';
    timezone: string;
    notifications: {
      email: boolean;
      push: boolean;
      sms: boolean;
    };
  };

  @Prop()
  lastLoginAt?: Date;

  /** Whether this user has platform admin privileges */
  @Prop({ type: Boolean, default: false })
  isAdmin?: boolean;

  /**
   * Whether this is an "unclaimed" preview account auto-generated from a public
   * Instagram page for the claim-your-store marketing flow. Unclaimed accounts
   * cannot log in until the real owner claims and activates them.
   * Requirement: marketing/claim flow.
   */
  @Prop({ type: Boolean, default: false })
  unclaimed?: boolean;

  /** Referral code used at signup/claim (for attribution). */
  @Prop()
  referredByCode?: string;

  @Prop({
    type: {
      token: { type: String },
      expiresAt: { type: Date },
    },
  })
  passwordReset?: {
    token?: string;
    expiresAt?: Date;
  };

  @Prop({
    type: {
      telegram: { username: String, verified: { type: Boolean, default: false } },
      whatsapp: { number: String, verified: { type: Boolean, default: false } },
      bale: { number: String, verified: { type: Boolean, default: false } },
      eitaa: { username: String, verified: { type: Boolean, default: false } },
    },
    default: {},
  })
  socialAccounts?: {
    telegram?: { username: string; verified: boolean };
    whatsapp?: { number: string; verified: boolean };
    bale?: { number: string; verified: boolean };
    eitaa?: { username: string; verified: boolean };
  };

  // Timestamps (automatically managed by Mongoose)
  createdAt?: Date;
  updatedAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Create partial unique index for verified Instagram usernames
// Requirement 2.10: Only one verified Store_Account per Instagram handle
// This index ensures that instagram.username is unique ONLY when instagram.verified is true
// Multiple users can have the same unverified Instagram username, but only one can be verified
UserSchema.index(
  { 'instagram.username': 1 },
  {
    unique: true,
    partialFilterExpression: { 'instagram.verified': true },
    name: 'instagram_username_verified_unique',
    background: true,
  }
);
