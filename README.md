# Shine Banquet Backend

A production-ready REST API for banquet hall and hotel management. This system handles complete booking workflows from initial customer enquiries through final invoicing, with support for multi-hall availability, dynamic pricing, payment tracking, and comprehensive admin configuration.

## Features

### Core Modules

- **Availability Management** - Real-time slot availability checking with conflict detection for single slots, monthly calendars, and multi-hall dashboards
- **Enquiry Management** - Track customer enquiries with follow-up scheduling (Phone, WhatsApp, Email) and conversion to bookings
- **Booking Lifecycle** - Complete booking flow with payments, invoicing, menu selection, modifications, and cancellations
- **Slot Holds** - Temporary slot reservations during the enquiry process with automatic expiration
- **Customer Management** - Customer profiles with duplicate detection and booking history

### Admin Configuration

- **Hall Management** - Define banquet halls with slot configurations (Morning, Evening, Full Day)
- **Package Management** - Per-plate or fixed pricing packages with menu rules
- **Menu Management** - Food items with course categorization and veg/non-veg types
- **Add-ons** - Extra services (decor, photography, etc.)
- **Pricing Rules** - Dynamic pricing by date, slot, or day of week
- **Cancellation Policies** - Configurable refund rules based on cancellation timing
- **Settings** - Restaurant configuration (GST, branding, defaults)
- **User Management** - Staff and admin user roles

### Reports & Analytics

- Dashboard metrics for business overview
- Revenue, payment, and booking reports for data analysis
- Search functionality across bookings and customers

## Tech Stack

| Category | Technology |
|----------|------------|
| Runtime | Node.js (>= 20.0.0, npm >= 10.0.0) |
| Language | TypeScript 5.9.3 |
| Framework | Express.js 5.2.1 |
| Database | MongoDB with Mongoose 7.8.9 |
| Validation | Zod 4.3.6 |
| Security | Helmet 8.1.0, express-rate-limit 8.2.1, express-mongo-sanitize 2.2.0, CORS 2.8.6 |
| Authentication | bcryptjs 3.0.3, cookie-parser 1.4.7 |
| HTTP Client | axios 1.13.2 |
| Utilities | dotenv 16.6.1, http-status-codes 2.3.0, compression 1.8.1 |
| Build Tools | tsc-alias 1.8.16, tsx 4.21.0, rimraf 6.1.2 |
| API Docs | swagger-jsdoc 6.2.8, swagger-ui-express 5.0.1 |
| Linting | ESLint 9.39.2 + Prettier 3.8.1 |
| Dev Server | nodemon 3.1.11 |

**Important:** This project requires **Express.js 5+**. Using older versions of Express (v4.x) will cause compatibility issues and code breakage.

## Project Structure

```
src/
├── app.ts                    # Express app setup with middlewares
├── server.ts                 # Server initialization
├── config/                   # Configuration files (swagger, index)
├── database/                 # MongoDB connection logic
├── middlewares/              # Express middlewares (error handling)
├── models/                   # Mongoose data models
│   ├── banquet/              # Hall, Package, Add-on, Pricing, Cancellation, Slot Holds
│   ├── bookings/             # Booking, Payment, Invoice, Menu selection, Snapshots
│   ├── users/                # Users (admin/staff)
│   ├── food-menu/            # Menu items
│   ├── enquiry/              # Enquiries and follow-ups
│   └── restaurant/           # Restaurant settings
├── routes/                   # API route definitions (17 route files)
├── controllers/              # Request handlers (organized by domain)
│   ├── admin/                # Admin CRUD operations
│   ├── booking/              # Booking operations
│   ├── dashboard/            # Dashboard and reports
│   ├── enquiry/             # Enquiry and availability
│   ├── menu/                 # Menu management
│   ├── payment/              # Payment and invoice
│   └── user/                 # Customer operations
├── services/                 # Business logic (14 service files)
├── shared/                   # Shared utilities
│   ├── errors/               # Custom error classes (AppError)
│   ├── utils/                # Utility functions (auth, validation, response)
│   └── validations/          # Zod validation schemas
└── types/                    # TypeScript type definitions
```

## Getting Started

### Prerequisites

- Node.js >= 20.0.0
- npm >= 10.0.0
- MongoDB instance (local or cloud)

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables (see Environment Variables section)
4. Start the development server:
   ```bash
   npm run dev
   ```

### Environment Variables

Create a `.env` file based on `.env.example`:

```env
# Database
MONGODB_URI=mongodb://localhost:27017/shine_banquet

# JWT
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d

# CORS
CORS_ORIGIN=http://localhost:3000

# Server
PORT=5000
NODE_ENV=development

# SMTP (for email notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
```

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Compile TypeScript to dist/ folder |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Fix ESLint issues |
| `npm run format` | Format code with Prettier |
| `npm run type-check` | Run TypeScript type checking without emit |
| `npm run validate` | Run type-check, lint, and tests |
| `npm run clean` | Remove dist folder |
| `npm run seed` | Seed database with sample data |

## API Overview

### Public/Customer Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/availability/check` | Check single slot availability |
| GET | `/api/availability/calendar` | Monthly availability calendar |
| GET | `/api/availability/all-halls` | Multi-hall availability view |
| POST | `/api/enquiries` | Create new enquiry |
| GET | `/api/enquiries/:id` | Get enquiry details |
| PATCH | `/api/enquiries/:id` | Update enquiry |
| POST | `/api/enquiries/:id/follow-ups` | Add follow-up to enquiry |
| POST | `/api/customers/search` | Search for existing customers |
| POST | `/api/customers` | Create new customer |

### Slot Holds Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/slot-holds` | Create slot hold |
| GET | `/api/slot-holds/:id` | Get hold details |
| DELETE | `/api/slot-holds/:id` | Release/cancel hold |

### Booking Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/bookings` | List all bookings (with filters) |
| POST | `/api/bookings` | Create new booking |
| GET | `/api/bookings/:id` | Get booking details |
| PATCH | `/api/bookings/:id` | Update booking |
| POST | `/api/bookings/:id/payments` | Record payment |
| POST | `/api/bookings/:id/invoice` | Generate invoice |
| POST | `/api/bookings/:id/cancel` | Cancel booking |
| POST | `/api/bookings/:id/modify` | Modify booking details |

### Dashboard & Reports

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard` | Dashboard metrics |
| GET | `/api/dashboard/search` | Search across bookings |
| GET | `/api/reports/revenue` | Revenue reports |
| GET | `/api/reports/payments` | Payment reports |
| GET | `/api/reports/bookings` | Booking reports |

### Admin Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET/POST | `/api/halls` | List/Create banquet halls |
| GET/POST/PATCH/DELETE | `/api/halls/:id` | Hall CRUD operations |
| GET/POST | `/api/packages` | List/Create packages |
| GET/POST/PATCH/DELETE | `/api/packages/:id` | Package CRUD operations |
| GET/POST | `/api/menu-items` | List/Create menu items |
| GET/POST/PATCH/DELETE | `/api/menu-items/:id` | Menu item CRUD |
| GET/POST | `/api/add-ons` | List/Create add-ons |
| GET/POST/PATCH/DELETE | `/api/add-ons/:id` | Add-on CRUD |
| GET/POST | `/api/pricing-rules` | List/Create pricing rules |
| GET/POST/PATCH/DELETE | `/api/pricing-rules/:id` | Pricing rule CRUD |
| GET/POST | `/api/cancellation-policies` | List/Create cancellation policies |
| GET/POST/PATCH/DELETE | `/api/cancellation-policies/:id` | Policy CRUD |
| GET/PATCH | `/api/settings` | Get/Update restaurant settings |
| GET/POST | `/api/users` | List/Create admin users |
| GET/POST/PATCH/DELETE | `/api/users/:id` | User management |

### Health Check

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server health check |

## Business Logic Flow

### 1. Enquiry Flow
Customer submits enquiry → Slot hold created → Follow-up scheduled → Convert to booking or dropped

### 2. Booking Flow
Create booking → Record advance payment → Confirm booking → Record final payment → Generate invoice → Complete event

### 3. Cancellation Flow
Cancel booking → Apply cancellation policy → Calculate refund → Process refund payment

### 4. Availability Flow
Slots marked as unavailable when confirmed/booked, with conflict detection for related slots (e.g., Evening conflicts with Full Day)

### Booking Status State Machine

```
NULL → PENDING_ADVANCE (create booking)
PENDING_ADVANCE → CONFIRMED (advance payment >= required %)
PENDING_ADVANCE → CANCELLED (cancel before paying)
CONFIRMED → COMPLETED (event done + final payment)
CONFIRMED → CANCELLED (cancel confirmed booking)
BLOCKED → CANCELLED (unblock slot)
```

## Database Schema Highlights

### Key Models

- **Halls** - Define banquet halls with slot configurations
- **Packages** - Pricing packages with per-plate or fixed pricing
- **Bookings** - Complete booking records with customer, hall, package, menu snapshots
- **Customers** - Customer profiles with contact info and history
- **Enquiries** - Lead tracking with follow-ups
- **Payments** - Payment records with types (Advance, Final, Refund)
- **Invoices** - GST-compliant invoices
- **Slot Holds** - Temporary reservations with expiration
- **Pricing Rules** - Dynamic surcharges and discounts
- **Cancellation Policies** - Refund rules based on timing

### Key Indexes

- Unique indexes on codes (halls, packages, menu items)
- Compound index on bookings for double-booking prevention: `{ hallId: 1, eventDate: 1, slotCode: 1 }`
- Indexes for availability queries and customer history

## Security Features

- **Helmet** - HTTP security headers
- **CORS** - Whitelist-based origin validation
- **Rate Limiting** - 100 requests per 15 minutes (stricter for auth)
- **Mongo Sanitize** - NoSQL injection prevention
- **Zod Validation** - Strict input validation on all endpoints
- **Custom Error Handling** - Operational vs programming error distinction
- **JWT Authentication** - Secure token-based auth for admin routes

## Validation Schemas

All endpoints use Zod for input validation. Key schemas include:

- `BookingSchema` - Booking creation/updates
- `EnquirySchema` - Enquiry creation
- `CustomerSchema` - Customer profiles
- `PaymentSchema` - Payment recording
- `InvoiceSchema` - Invoice generation
- `CancellationSchema` - Booking cancellation
- `AvailabilitySchema` - Availability checks

See `src/shared/validations/schemas/` for complete schema definitions.

## Documentation

Detailed API flow documentation is available in the `flow/` directory:

- `flow/implemented-app-flow.md` - Complete documentation of implemented endpoints
- `flow/remaining-app-flow.md` - Planned features and roadmap

## Deployment

The project is configured for deployment on Vercel.

### Vercel Deployment

```bash
npm run build
vercel --prod
```

### Other Platforms

1. Build the project: `npm run build`
2. Set environment variables on your platform
3. Start the server: `npm start`

## Error Handling

The API uses a custom `AppError` class for operational errors:

```typescript
// Validation error
throw new AppError('Invalid date format', 400);

// Not found
throw new AppError('Booking not found', 404);

// Conflict
throw new AppError('Slot already booked', 409);
```

All errors are returned in a consistent format:

```json
{
  "status": "error",
  "message": "Error message here"
}
```

## Contributing

1. Follow the existing code structure and patterns
2. Use TypeScript strict mode
3. Run linting before committing: `npm run lint`
4. Format code with Prettier: `npm run format`
5. Add appropriate indexes for new database queries
6. Update API documentation in `flow/` directory

## License

[Add your license information here]

## Support

For questions or issues, please [add contact information or issue tracker link].