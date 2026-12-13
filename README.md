# Gatherly — Event Booking & QR Ticket Management

Gatherly is a MERN stack event booking platform that allows users to discover events, book tickets, manage their bookings, and access secure QR-based tickets. Administrators can manage events, monitor bookings, confirm payments, and validate tickets through a QR check-in system.

## Application Screenshots

### 1. Home Page

![Gatherly Home Page](screenshots/home.png)

The landing page showcases the platform and allows users to explore available events.

### 2. Customer Dashboard

![Gatherly Customer Dashboard](screenshots/customer-dashboard.png)

The customer dashboard displays booking information, personal tickets, and secure QR codes.

### 3. Admin Dashboard

![Gatherly Admin Dashboard](screenshots/admin-dashboard.png)

The admin dashboard provides an overview of bookings and allows administrators to manage events and payment statuses.

### 4. QR Ticket Scanner

![Gatherly QR Scanner](screenshots/qr-scanner.png)

The QR scanner allows administrators to validate customer tickets and prevent duplicate check-ins.

## Features

### Customer Features
- User registration and login.
- Browse and search upcoming events.
- View event details, venue, date, category, and ticket price.
- Book tickets with seat availability management.
- Manage bookings and view booking history.
- Add and remove events from the wishlist.
- Access personal tickets and QR codes.
- View ticket check-in status.

### Admin Features
- Create, update, and delete events.
- View all customer bookings.
- Search and filter bookings.
- Monitor booking and payment statuses.
- Manually confirm payment status.
- Scan and validate customer QR tickets.
- Prevent duplicate ticket check-ins.

### Security Features
- Password hashing using bcrypt.
- JWT-based authentication and role-based authorization.
- AES-256-GCM encryption for QR ticket credentials.
- SHA-256 hashing for ticket credential verification.
- Protected QR retrieval endpoints.
- Single-use ticket validation.
- Rate limiting for QR retrieval and check-in endpoints.
- Sensitive environment files excluded from Git.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| API Communication | Axios |
| QR Generation | qrcode |
| QR Scanning | html5-qrcode |
| Charts | Recharts |
| Icons | Lucide React |
| Security | Helmet, express-rate-limit, AES-256-GCM |

## Project Structure

```text
Gatherly/
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── services/
│       ├── App.jsx
│       └── main.jsx
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── tests/
│   ├── utils/
│   └── server.js
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites
- Node.js
- npm
- MongoDB Atlas account or MongoDB instance
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Sreenath0203/Gatherly.git
cd Gatherly
```

### 2. Install backend dependencies

```bash
cd server
npm install
```

Configure the backend environment variables using the project's environment example or setup instructions. Do not commit actual secrets.

### 3. Install frontend dependencies

```bash
cd ../client
npm install
```

Create the frontend `.env` file:

```env
VITE_API_URL=http://localhost:5000/api
```

### 4. Start the backend

From the project root:

```bash
cd server
npm run dev
```

### 5. Start the frontend

Open another terminal:

```bash
cd client
npm run dev
```

Open the local Vite URL displayed in the terminal.

## QR Ticket Security

Gatherly uses encrypted QR ticket credentials to protect ticket data.

- Ticket credentials are generated uniquely.
- Credentials are stored as SHA-256 hashes and encrypted using AES-256-GCM.
- QR images are delivered through authenticated API endpoints.
- Ticket ownership and administrator permissions are checked.
- A successful check-in marks the ticket as used.
- Duplicate check-ins are rejected.

The QR encryption key must be configured securely through the backend environment.

## Testing

The QR security and ticket flow test suites were executed successfully.

| Test | Result |
|---|---|
| QR encryption tests | Passed |
| QR ticket flow tests | 45 passed, 0 failed |
| Frontend production build | Passed |
| Backend syntax check | Passed |

The QR flow tests use mocked database operations. Live MongoDB and physical camera end-to-end testing are not represented by these results.

## Payment Handling

Payment confirmation in the current implementation is performed manually by an administrator. The project does not claim an integrated payment gateway.

## Future Enhancements
- Integration with a payment gateway.
- Email notifications and booking confirmations.
- Live event analytics and reporting.
- Automated deployment.
- Expanded end-to-end testing.

## Developer

**Gatherly** — Software Developer Intern Assessment Project  
Built using the MERN stack.

GitHub: https://github.com/Sreenath0203/Gatherly