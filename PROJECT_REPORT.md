# GATHERLY
## Event Booking and QR Ticket Management System

**Project Type:** MERN Stack Web Application  
**Purpose:** Software Developer Intern Assessment – Frigga Cloud Labs

---

## 1. Abstract

Gatherly is a web-based event booking and QR ticket management platform developed using the MERN stack. It provides a centralized platform where users can discover events, book tickets, manage reservations, and access digital tickets with QR codes.

The platform includes an administrator dashboard for managing events, monitoring customer bookings, confirming payment status, and validating tickets through QR scanning.

A major focus of Gatherly is ticket security. QR ticket credentials are protected using AES-256-GCM encryption and SHA-256 hashing. The check-in process also prevents duplicate ticket usage.

## 2. Introduction

Event management often involves separate processes for event discovery, ticket booking, payment verification, and attendee validation.

Gatherly aims to simplify these activities through a single web application.

The system provides two primary roles:

- **Customer:** Can explore events, book tickets, manage bookings, and access digital tickets.
- **Administrator:** Can manage events, monitor bookings, confirm payments, and validate customer tickets.

## 3. Problem Statement

Traditional event booking processes can involve manual registration, ticket handling, and attendee verification.

These processes may lead to:
- Difficulty managing event reservations.
- Limited visibility into available seats.
- Manual tracking of booking information.
- Inefficient ticket verification.
- Duplicate ticket usage.
- Difficulty monitoring customer bookings.

Gatherly addresses these challenges through an integrated event booking and QR ticket management platform.

## 4. Objectives

The main objectives are:

1. Develop a user-friendly event discovery platform.
2. Provide secure user registration and authentication.
3. Enable customers to book event tickets.
4. Maintain event seat availability.
5. Provide digital tickets with QR codes.
6. Implement secure ticket validation.
7. Prevent duplicate check-ins.
8. Provide administrators with booking and event management tools.

## 5. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Backend | Node.js |
| Server Framework | Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JWT |
| Password Security | bcryptjs |
| API Requests | Axios |
| QR Generation | qrcode |
| QR Scanning | html5-qrcode |
| Data Visualization | Recharts |
| Encryption | AES-256-GCM |
| Hashing | SHA-256 |

## 6. System Architecture

Gatherly follows a three-layer architecture.

### 6.1 Presentation Layer

The React frontend provides the user interface for customers and administrators.

It includes:
- Home page and event discovery.
- Login and registration.
- Event details.
- Customer dashboard.
- Admin dashboard.
- Digital ticket display.
- QR scanner interface.

### 6.2 Application Layer

The Node.js and Express.js backend handles:
- Authentication and authorization.
- Event management.
- Booking operations.
- Payment status confirmation.
- Ticket generation.
- QR retrieval and validation.
- Notifications and wishlist operations.

### 6.3 Database Layer

MongoDB stores application data using Mongoose models.

The database maintains users, events, bookings, tickets, wishlists, and notifications.

## 7. Main Modules

### 7.1 User Authentication

- User registration and login.
- Password hashing using bcryptjs.
- JWT-based authentication.
- Role-based access control.

### 7.2 Event Management

- Display available events.
- Search and filter events.
- View event information.
- Admin event creation, updating, and deletion.
- Track available seats.

### 7.3 Booking Management

- Customers can book tickets.
- Booking quantity and total amount are calculated.
- Seat availability is updated during booking.
- Customers can view their booking history.
- Booking cancellation is supported.

### 7.4 Payment Management

The administrator can view customer bookings and manually confirm payment status.

The current implementation does not integrate an external payment gateway.

### 7.5 Wishlist Management

Customers can add events to their wishlist and manage saved events through their dashboard.

### 7.6 QR Ticket Generation

After booking confirmation, the system generates digital tickets containing unique QR credentials.

Ticket credentials are:
- Hashed using SHA-256.
- Encrypted using AES-256-GCM.
- Retrieved through protected API endpoints.

### 7.7 QR Ticket Validation

The administrator can scan customer QR tickets through the admin dashboard.

The system checks:
- Ticket validity.
- Booking confirmation.
- Payment status.
- Event status.
- Previous check-in status.

Successful check-in marks the ticket as used and prevents duplicate admission.

## 8. Database Design

The application uses the following MongoDB collections.

| Collection | Purpose |
|---|---|
| User | Stores customer and administrator details |
| Event | Stores event information and seat availability |
| Booking | Stores customer reservations |
| Ticket | Stores ticket credentials and check-in information |
| Wishlist | Stores saved customer events |
| Notification | Stores user notifications |

### Relationships

- A user can create multiple bookings.
- An event can have multiple bookings.
- A booking can generate multiple tickets depending on quantity.
- A user can maintain a wishlist.
- A user can receive multiple notifications.

## 9. Security Implementation

Security is an important part of Gatherly.

### Authentication
JWT-based authentication protects private API endpoints.

### Password Protection
Passwords are hashed using bcryptjs before storage.

### QR Credential Encryption
AES-256-GCM protects QR ticket credentials stored in the database.

### Credential Verification
SHA-256 hashes are used to verify scanned ticket credentials without storing plaintext ticket codes.

### Authorization
Customers can access their own tickets, while administrators have additional management and validation permissions.

### Single-Use Check-in
Atomic database updates prevent multiple successful check-ins for the same ticket.

### Rate Limiting
Rate limits protect QR retrieval and ticket validation endpoints against excessive requests.

## 10. Testing and Verification

The following verification activities were performed.

| Test / Verification | Result |
|---|---|
| QR encryption and decryption | Passed |
| QR secret validation | Passed |
| Ticket generation and uniqueness | Passed |
| Customer QR authorization | Passed |
| Admin QR authorization | Passed |
| Sensitive response sanitization | Passed |
| Duplicate check-in prevention | Passed |
| Concurrent check-in validation | Passed |
| Invalid ticket rejection | Passed |
| Cancelled and unpaid ticket rejection | Passed |
| API rate limiting | Passed |
| Frontend production build | Passed |
| Backend syntax validation | Passed |

**Automated test result:** 45 passed, 0 failed.

The QR ticket flow tests use mocked database operations. Live MongoDB and physical camera end-to-end verification have not been completed.

The frontend production build completed successfully, with a non-blocking large JavaScript bundle advisory.

## 11. Limitations

- Payment confirmation is currently manual.
- External payment gateway integration is not implemented.
- Live MongoDB end-to-end QR testing remains to be completed.
- Physical camera scanning has not been verified in a real event environment.
- Frontend lint issues remain for further cleanup.

## 12. Future Enhancements

- Integrate a secure online payment gateway.
- Add email-based booking confirmations.
- Introduce advanced event analytics.
- Improve frontend performance through code splitting.
- Conduct complete end-to-end testing.
- Deploy the application to a production hosting environment.

## 13. Conclusion

Gatherly provides an integrated solution for event discovery, ticket booking, reservation management, and QR-based ticket validation.

The MERN stack provides the foundation for a scalable web application, while encryption, hashing, authentication, and single-use check-in mechanisms improve ticket security.

The project demonstrates practical implementation of full-stack development, REST API integration, database management, authentication, security mechanisms, and automated testing.

---

**Project:** Gatherly  
**Assessment:** Software Developer Intern – Frigga Cloud Labs  
**GitHub Repository:** https://github.com/Sreenath0203/Gatherly
