# Mongoose TypeScript Patterns & Best Practices

Based on official Mongoose documentation v8.x - Reference guide for this project.

## Table of Contents
1. [TypeScript Setup & Patterns](#typescript-setup--patterns)
2. [Schema Definition Best Practices](#schema-definition-best-practices)
3. [Type Safety & Enforcement](#type-safety--enforcement)
4. [Validation Patterns](#validation-patterns)
5. [Query Patterns](#query-patterns)
6. [Common Pitfalls](#common-pitfalls)

---

## TypeScript Setup & Patterns

### Official Recommended Pattern

Mongoose has officially supported TypeScript bindings since v5.11.0. The recommended approach:

```typescript
import { Schema, model, Types, Document } from 'mongoose';

// 1. Define the Document Interface (raw MongoDB structure)
interface IUser {
  name: string;
  email: string;
  role: 'admin' | 'user';
  organization: Types.ObjectId;  // Use Types.ObjectId in interfaces
  createdAt: Date;
  updatedAt: Date;
}

// 2. Define Methods Interface (for instance methods)
interface IUserMethods {
  fullName(): string;
}

// 3. Combine for Model type
interface UserModel extends Model<IUser, {}, IUserMethods> {
  findByEmail(email: string): Promise<HydratedDocument<IUser, IUserMethods>>;
}

// 4. Create Schema with explicit types
const userSchema = new Schema<IUser, UserModel, IUserMethods>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  role: { type: String, enum: ['admin', 'user'], default: 'user' },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true }
}, {
  timestamps: true,  // Auto-add createdAt and updatedAt
  strict: true,      // Prevent saving fields not in schema
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// 5. Instance methods - DO NOT use arrow functions
userSchema.methods.fullName = function(): string {
  return this.name; // 'this' binding works correctly
};

// 6. Static methods
userSchema.statics.findByEmail = function(email: string) {
  return this.findOne({ email });
};

// 7. Create and export model
export const User = model<IUser, UserModel>('User', userSchema);

// Type for hydrated documents (returned from queries)
export type IUserDocument = HydratedDocument<IUser, IUserMethods>;
```

### Key TypeScript Types

| Use Case | Type | Import |
|----------|------|--------|
| Document Interface Fields | `Types.ObjectId` | `mongoose` |
| Schema Definition | `Schema.Types.ObjectId` | `mongoose` |
| Hydrated Document | `HydratedDocument<T>` | `mongoose` |
| Model Type | `Model<T>` | `mongoose` |
| Lean Document | `T` (interface itself) | N/A |
| Document Reference | `PopulatedDoc<T>` | `mongoose` |

---

## Schema Definition Best Practices

### Naming Conventions

```typescript
// Interfaces: I-prefix
interface IBooking { ... }
interface IBookingDocument extends HydratedDocument<IBooking> { ... }

// Schemas: camelCaseSchema
const bookingSchema = new Schema<IBooking>({ ... });

// Models: PascalCase
const Booking = model<IBooking>('Booking', bookingSchema);

// Types exports: T-suffix or Document suffix
export type BookingDocument = HydratedDocument<IBooking>;
export type BookingModel = Model<IBooking>;
```

### Schema Options to Always Use

```typescript
const schema = new Schema({
  // fields
}, {
  // Essential options
  timestamps: true,           // createdAt, updatedAt
  strict: true,               // Reject unknown fields
  strictQuery: true,          // Reject unknown query fields

  // For virtuals in JSON output
  toJSON: {
    virtuals: true,
    transform: (doc, ret) => {
      delete ret.__v;         // Remove version key
      return ret;
    }
  },

  // Index management
  autoIndex: process.env.NODE_ENV === 'development', // Disable in production

  // Concurrency control
  optimisticConcurrency: true  // Prevent concurrent overwrites
});
```

### Index Definition

```typescript
// Single field index
const schema = new Schema({
  email: {
    type: String,
    required: true,
    unique: true,  // Creates index + enforces uniqueness
    index: true    // For non-unique indexes
  }
});

// Compound indexes
schema.index({ organization: 1, status: 1, createdAt: -1 });

// Text index for search
schema.index({ name: 'text', description: 'text' });

// Index options
schema.index(
  { email: 1 },
  {
    unique: true,
    sparse: true,      // Index only documents with this field
    partialFilterExpression: { email: { $exists: true } }
  }
);
```

---

## Type Safety & Enforcement

### Strict Type Enforcement

```typescript
// Enable strict mode (recommended)
const schema = new Schema({
  name: String,
  count: Number
}, { strict: true });

// Attempting to save unknown fields will be ignored
const doc = new Model({ name: 'Test', unknownField: 'ignored' });
doc.save(); // unknownField won't be saved

// Throw error on strict violations (development)
const schema = new Schema({ ... }, {
  strict: 'throw'  // Throws error instead of ignoring
});

// Strict query validation
const schema = new Schema({ ... }, {
  strictQuery: true  // Reject query filters not in schema
});
```

### Custom Type Casting

```typescript
// Decimal128 for monetary values
import mongoose from 'mongoose';

const schema = new Schema({
  amount: {
    type: mongoose.Schema.Types.Decimal128,
    required: true,
    default: 0
  }
});

// Convert Decimal128 to number for calculations
schema.methods.getAmountNumber = function(): number {
  return parseFloat(this.amount.toString());
};
```

### Subdocument Arrays with Types

```typescript
interface ILineItem {
  name: string;
  quantity: number;
  unitPrice: Types.Decimal128;
}

interface IInvoice {
  lineItems: ILineItem[];
  total: Types.Decimal128;
}

const lineItemSchema = new Schema<ILineItem>({
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Schema.Types.Decimal128, required: true }
}, { _id: false });  // Disable _id for subdocuments if not needed

const invoiceSchema = new Schema<IInvoice>({
  lineItems: { type: [lineItemSchema], required: true },
  total: { type: Schema.Types.Decimal128, required: true }
});
```

---

## Validation Patterns

### Built-in Validators

```typescript
const schema = new Schema({
  // String validators
  email: {
    type: String,
    required: [true, 'Email is required'],  // Custom message
    match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    minlength: [5, 'Email too short'],
    maxlength: [100, 'Email too long']
  },

  // Enum validation
  status: {
    type: String,
    enum: {
      values: ['pending', 'active', 'archived'],
      message: '{VALUE} is not a valid status'
    },
    default: 'pending'
  },

  // Number validators
  age: {
    type: Number,
    min: [0, 'Age cannot be negative'],
    max: [150, 'Age too high']
  },

  // Required with function (conditional)
  reason: {
    type: String,
    required: function() {
      return this.status === 'archived';  // Required only when archived
    }
  }
});
```

### Custom Validators

```typescript
// Sync validator
const schema = new Schema({
  phone: {
    type: String,
    validate: {
      validator: function(v: string): boolean {
        return /^\d{10}$/.test(v);
      },
      message: (props: ValidatorProps) =>
        `${props.value} is not a valid 10-digit phone number`
    }
  }
});

// Async validator (returns Promise)
const schema = new Schema({
  email: {
    type: String,
    validate: {
      validator: async function(v: string): Promise<boolean> {
        const existing = await this.constructor.findOne({ email: v });
        return !existing;
      },
      message: 'Email already exists'
    }
  }
});

// Reusable validator functions
export const isValidObjectId = (value: string): boolean =>
  Types.ObjectId.isValid(value);

// Usage
const schema = new Schema({
  parentId: {
    type: String,
    validate: {
      validator: isValidObjectId,
      message: 'Invalid ObjectId format'
    }
  }
});
```

### Update Validators

```typescript
// Validators only run on save() by default
// Enable for update operations:

// findOneAndUpdate with validation
await Model.findOneAndUpdate(
  { _id: id },
  { $set: { email: 'invalid' } },
  { runValidators: true, new: true }  // Enable validation
);

// updateOne/updateMany with validation
await Model.updateOne(
  { _id: id },
  { status: 'invalid-status' },
  { runValidators: true }
);

// Note: Update validators only run on paths specified in update
```

---

## Query Patterns

### Type-Safe Queries

```typescript
// Strongly typed query results
const user: IUserDocument | null = await User.findById(id);

// Array results
const users: IUserDocument[] = await User.find({ status: 'active' });

// Projection with types
const leanUser = await User.findById(id).lean<IUser>().exec();
// Returns plain IUser object instead of hydrated document

// Select specific fields
const partial = await User.findById(id).select('name email').exec();
```

### Query Helpers (Extension Methods)

```typescript
interface IBookingQueryHelpers {
  byStatus(status: string): Query<
    IBookingDocument[],
    IBookingDocument,
    IBookingQueryHelpers
  >;
  active(): Query<
    IBookingDocument[],
    IBookingDocument,
    IBookingQueryHelpers
  >;
}

const bookingSchema = new Schema<
  IBooking,
  Model<IBooking, IBookingQueryHelpers>,
  {},
  IBookingQueryHelpers
>({ ... });

// Add query helpers
bookingSchema.query.byStatus = function(status: string) {
  return this.where({ status });
};

bookingSchema.query.active = function() {
  return this.where({ status: { $in: ['confirmed', 'pending'] } });
};

// Usage
const activeBookings = await Booking.find().active().exec();
const pending = await Booking.find().byStatus('pending').exec();
```

### Population Patterns

```typescript
// Basic population
const booking = await Booking.findById(id)
  .populate('customer', 'name email')  // Select specific fields
  .populate('hall', 'name capacity')
  .exec();

// Deep population
const booking = await Booking.findById(id)
  .populate({
    path: 'hall',
    populate: {
      path: 'amenities',
      model: 'Amenity'
    }
  })
  .exec();

// Type-safe population with virtuals
schema.virtual('fullDetails', {
  ref: 'Detail',
  localField: '_id',
  foreignField: 'bookingId',
  justOne: true
});
```

### Transaction Patterns

```typescript
import mongoose from 'mongoose';

async function transferFunds(fromId: string, toId: string, amount: number) {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      await Account.findByIdAndUpdate(
        fromId,
        { $inc: { balance: -amount } },
        { session }
      );

      await Account.findByIdAndUpdate(
        toId,
        { $inc: { balance: amount } },
        { session }
      );
    });

    return { success: true };
  } catch (error) {
    return { success: false, error };
  } finally {
    await session.endSession();
  }
}
```

---

## Common Pitfalls

### Arrow Functions in Methods

```typescript
// WRONG - Arrow function breaks 'this' binding
schema.methods.getName = () => {
  return this.name; // 'this' is not the document!
};

// CORRECT - Regular function
schema.methods.getName = function() {
  return this.name; // 'this' is the document
};
```

### Interface-Schema Mismatch

```typescript
// WRONG - Interface says optional, schema says required
interface IUser {
  email?: string;  // Optional in interface
}

const schema = new Schema({
  email: { type: String, required: true }  // Required in schema
});

// CORRECT - Keep them aligned
interface IUser {
  email: string;  // Required in both
}

const schema = new Schema({
  email: { type: String, required: true }
});
```

### ObjectId Type Confusion

```typescript
// In Interfaces - Use Types.ObjectId
import { Types } from 'mongoose';

interface IUser {
  organization: Types.ObjectId;
}

// In Schemas - Use Schema.Types.ObjectId
const schema = new Schema({
  organization: { type: Schema.Types.ObjectId, ref: 'Organization' }
});
```

### Unique is Not a Validator

```typescript
// WRONG assumption - unique is an index, not validation
const schema = new Schema({
  email: { type: String, unique: true }  // Creates index only
});

// CORRECT - Add validation separately
const schema = new Schema({
  email: {
    type: String,
    required: true,
    unique: true  // Index for uniqueness
  }
});

// Handle duplicate key errors in application logic
try {
  await user.save();
} catch (error) {
  if (error.code === 11000) {
    // Duplicate key error
    throw new Error('Email already exists');
  }
}
```

### Query Casting Issues

```typescript
// WRONG - String passed where ObjectId expected
await Model.find({ userId: 'invalid-id' });  // Silent failure

// CORRECT - Validate before querying
import { Types } from 'mongoose';

if (!Types.ObjectId.isValid(userId)) {
  throw new Error('Invalid user ID');
}

await Model.find({ userId: new Types.ObjectId(userId) });
```

### Decimal128 Arithmetic

```typescript
// WRONG - Direct arithmetic on Decimal128
const total = item.price * item.quantity;  // Won't work

// CORRECT - Convert to number first
const priceNum = parseFloat(item.price.toString());
const total = priceNum * item.quantity;

// Or use a library like decimal.js for precision
```

---

## Advanced Patterns

### Discriminators (Single Table Inheritance)

```typescript
const baseSchema = new Schema({
  createdAt: Date,
  type: { type: String, required: true }
}, { discriminatorKey: 'type' });

const BaseModel = model('Base', baseSchema);

// Child schemas
const ChildModel = BaseModel.discriminator(
  'ChildType',
  new Schema({ childField: String })
);
```

### Middleware (Hooks)

```typescript
// Pre-save hook
schema.pre('save', async function(next) {
  if (this.isModified('password')) {
    this.password = await hash(this.password, 12);
  }
  next();
});

// Post-save hook
schema.post('save', function(doc) {
  console.log('Document saved:', doc._id);
});

// Pre-find hook
schema.pre(/^find/, function(next) {
  // this is the Query object
  this.select('-__v');  // Exclude version key from all finds
  next();
});
```

### Virtual Populate

```typescript
// Virtual for reverse reference (parent -> children)
parentSchema.virtual('children', {
  ref: 'Child',
  localField: '_id',
  foreignField: 'parentId'
});

// Usage
const parent = await Parent.findById(id).populate('children');
```

---

## References

- [Mongoose TypeScript Docs](https://mongoosejs.com/docs/typescript.html)
- [Schema Guide](https://mongoosejs.com/docs/guide.html)
- [Validation](https://mongoosejs.com/docs/validation.html)
- [Middleware](https://mongoosejs.com/docs/middleware.html)
- [Populate](https://mongoosejs.com/docs/populate.html)

---

*Last Updated: 2026-02-12*
*Mongoose Version: 8.x*
