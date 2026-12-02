# Wanderlust — Complete Technical Documentation & Interview Preparation Guide

> **Document Purpose:** A comprehensive, codebase-verified technical reference and fresher Software Engineer interview preparation guide for the **Wanderlust** property-listing web application. Every file path, route, schema, middleware, and limitation in this guide is verified directly against the repository source code.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Architecture and Folder Structure](#3-architecture-and-folder-structure)
4. [Database Design](#4-database-design)
5. [Authentication and Authorization](#5-authentication-and-authorization)
6. [Routes, Controllers, and REST APIs](#6-routes-controllers-and-rest-apis)
7. [Middleware, Validation, and Error Handling](#7-middleware-validation-and-error-handling)
8. [Frontend and EJS](#8-frontend-and-ejs)
9. [Deployment and Production](#9-deployment-and-production)
10. [Important Code Walkthroughs (Top 10)](#10-important-code-walkthroughs-top-10)
11. [Challenges and Technical Decisions](#11-challenges-and-technical-decisions)
12. [Technical Interview Question Bank (84 Questions)](#12-technical-interview-question-bank-84-questions)
13. [Interview Risk Assessment](#13-interview-risk-assessment)

---

## 1. Project Overview

### What Problem Does Wanderlust Solve?
Wanderlust solves the problem of publishing, browsing, and reviewing short-term property rental listings in one centralized web platform. Instead of scattering property details across unstructured posts, hosts can list properties with pricing and location details, and travelers can browse properties and read or leave star-rated reviews.

### What Does the Application Do?
Wanderlust is a **full-stack, server-side rendered (SSR) MVC web application** inspired by Airbnb. It allows:
- **Public browsing** of all property listings and detailed listing pages (with reviews).
- **User registration and login** using username, email, and password.
- **Authenticated CRUD operations** on property listings (create, edit, delete), strictly enforced by ownership checks.
- **Authenticated review creation and deletion**, with a 1–5 star visual rating system (Starability CSS) and ownership checks.
- **Persistent sessions** stored in MongoDB (`connect-mongo`), so users remain logged in across requests and server restarts.

### Intended Users
1. **Guests / Browsers (Unauthenticated):** Can view the listings index (`/listings`), view individual listing details (`/listings/:id`), read reviews, and navigate to `/signup` or `/login`.
2. **Registered Users / Reviewers (Authenticated):** Can do everything guests can, plus create new listings and post/delete their own reviews on any listing.
3. **Property Owners (Listing Creators):** Registered users who created a specific listing; only they see the **Edit** and **Delete** buttons on their listing and pass backend `isOwner` authorization checks.

### Main Features (Verified in Codebase)
| Feature | Status | Codebase Evidence |
| :--- | :--- | :--- |
| Browse all listings | **Implemented** | `GET /listings` -> `controllers/listings.js` (`index`), `views/listings/index.ejs` |
| View single listing + reviews | **Implemented** | `GET /listings/:id` -> `controllers/listings.js` (`showListing`), `views/listings/show.ejs` |
| Create listing (auth required) | **Implemented** | `GET /listings/new`, `POST /listings` -> `isLoggedIn`, `validateListing` |
| Edit/Update listing (owner only) | **Implemented** | `GET /listings/:id/edit`, `PUT /listings/:id` -> `isLoggedIn`, `isOwner`, `validateListing` |
| Delete listing + cascade delete reviews | **Implemented** | `DELETE /listings/:id` -> `Listing.findByIdAndDelete` + Mongoose `post("findOneAndDelete")` hook |
| User Signup, Login, Logout | **Implemented** | `routes/user.js`, `controllers/users.js`, `models/user.js` (`passport-local-mongoose`) |
| Post-login redirect back to target page | **Implemented** | `isLoggedIn` saves `req.session.redirectUrl`, `saveRedirectUrl` restores it |
| Star-rated reviews + delete own review | **Implemented** | `routes/reviews.js`, `controllers/reviews.js`, `public/css/rating.css`, `isReviewAuthor` |
| Flash notifications (success/error) | **Implemented** | `connect-flash`, `views/includes/flash.ejs` |
| Image file upload (Cloudinary/Multer) | **Not Implemented** | Schema has `image.url` & `image.filename` with Unsplash default, but `new.ejs` & `edit.ejs` have no image input |
| Search, category filters, maps, booking/payments | **Not Implemented** | No search/filter routes, no geocoding/maps, no booking/payment models or routes |
| Privacy & Terms pages | **Stubbed Links Only** | `views/includes/footer.ejs` links to `/Privacy` and `/Terms`, which currently hit the 404 handler |

### Complete User Journey
1. **Landing:** Visiting `/` redirects (`302`) to `/listings` (`app.js`), displaying all property cards.
2. **Signup:** Clicking **Sign up** opens `/signup`. Submitting `username`, `email`, and `password` registers the user via `User.register()`, automatically logs them in (`req.login()`), flashes `"Welcome to Wanderlust!"`, and redirects to `/listings`.
3. **Create Listing:** Clicking **Add New Listings** (`/listings/new`) checks `isLoggedIn`. If not logged in, the requested URL is saved in `req.session.redirectUrl` and the user is redirected to `/login`. Once logged in, submitting the form validates inputs via Bootstrap (client-side) and Joi (server-side), sets `listing.owner = req.user._id`, saves to MongoDB, and redirects to `/listings`.
4. **View Listing:** Clicking any listing card navigates to `/listings/:id`, populating `reviews` (with each review's `author`) and `owner`.
5. **Edit & Delete Listing:** If `currentUser._id.equals(listing.owner._id)`, **Edit** and **Delete** buttons appear. Editing sends `POST /listings/:id?_method=PUT` (converted to `PUT` by `method-override`). Deleting sends `POST /listings/:id?_method=DELETE`, which deletes the listing and triggers the Mongoose `post("findOneAndDelete")` middleware to delete all associated `Review` documents.
6. **Review System & Ownership:** Logged-in users see the review form on `show.ejs` with a 1–5 star Starability widget. Submitting posts to `/listings/:id/reviews`, saves a `Review` with `author = req.user._id`, pushes its ID into `listing.reviews`, and saves both. Only the review's author sees the **Delete** button (`currentUser._id.equals(review.author._id)`), and `isReviewAuthor` enforces this on the server before pulling the review ID from `listing.reviews` and deleting the `Review` document.

---

## 2. Technology Stack

Every dependency below is verified in `package.json` or `views/layouts/boilerplate.ejs`:

| Technology / Library | Version (`package.json`) | What It Is | Why Used in Wanderlust | Where Used | Alternatives |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Node.js** | Runtime | V8-based JavaScript runtime for server-side execution | Runs the Express web server and database scripts | `app.js`, `init/index.js` | Deno, Bun, Python (Django/Flask), Java (Spring Boot) |
| **Express.js** | `^5.2.1` | Minimalist web framework for Node.js | Handles routing, middleware pipelines, HTTP requests/responses, and error handling | `app.js`, `routes/*.js` | Fastify, Koa, NestJS, Hapi |
| **MongoDB** | Atlas / Local | NoSQL document-oriented database storing BSON documents | Flexible schema for listings, embedded/referenced reviews, and session storage | Local `127.0.0.1:27017` or MongoDB Atlas | PostgreSQL, MySQL, SQLite |
| **Mongoose** | `^9.7.0` | Object Data Modeling (ODM) library for MongoDB & Node.js | Defines schemas, validations, defaults, `populate()`, and middleware hooks | `models/*.js`, `app.js`, `init/index.js` | Native `mongodb` driver, Prisma |
| **EJS** | `^6.0.1` | Embedded JavaScript templating engine | Renders dynamic HTML on the server using `<%= %>` and `<% %>` tags | `views/**/*.ejs`, `app.js` | Pug, Handlebars, React/Next.js |
| **ejs-mate** | `^4.0.0` | Layout & partial helper engine for EJS | Enables `<% layout('/layouts/boilerplate') %>` so navbar, footer, and CSS/JS aren't repeated | `app.js`, `views/layouts/boilerplate.ejs`, all views | `express-ejs-layouts`, Handlebars partials |
| **Bootstrap** | `^5.3.8` (also CDN in `boilerplate.ejs`) | CSS/JS UI framework | Responsive grid, cards, navbar, alerts, and `.needs-validation` form validation | `boilerplate.ejs`, all `.ejs` views | Tailwind CSS, Material UI, Bulma |
| **Passport.js** | `^0.7.0` | Authentication middleware for Node.js | Manages authentication strategies, `req.login()`, `req.logout()`, `req.isAuthenticated()`, and session serialization | `app.js`, `routes/user.js`, `controllers/users.js`, `middleware.js` | Auth0, Clerk, custom bcrypt + JWT, Express-session manual auth |
| **passport-local** | `^1.0.0` | Passport strategy for username + password authentication | Verifies username/password credentials on `POST /login` | `app.js` (`LocalStrategy`) | `passport-google-oauth20`, `passport-jwt` |
| **passport-local-mongoose** | `^9.2.0` | Mongoose plugin for Passport local auth | Automatically adds `username`, `hash`, `salt` fields, PBKDF2 hashing, `User.register()`, and `User.authenticate()` | `models/user.js`, `app.js`, `controllers/users.js` | `bcrypt` / `bcryptjs` + manual Mongoose methods |
| **express-session** | `^1.19.0` | Session middleware for Express | Assigns a signed session cookie (`connect.sid`) and manages server-side session state | `app.js`, `middleware.js` (`req.session.redirectUrl`) | `cookie-session`, stateless JWT |
| **connect-mongo** | `^6.0.0` | MongoDB session store for `express-session` | Persists sessions in MongoDB instead of RAM (essential for production stability) | `app.js` (`MongoStore.create`) | `connect-redis`, PostgreSQL session store |
| **connect-flash** | `^0.1.1` | Flash message middleware stored in session | Displays one-time `success` and `error` alerts across redirects | `app.js`, `controllers/*.js`, `middleware.js`, `views/includes/flash.ejs` | Query string messages, custom session array |
| **cookie-parser** | `^1.4.7` | Parses `Cookie` header into `req.cookies` | Registered as app-level middleware in `app.js` (note: `express-session` v1.5+ reads cookies directly, so `cookie-parser` is optional here) | `app.js` line 32 | Built-in `express-session` cookie handling |
| **Joi** | `^18.2.9` | Schema description & data validation library | Validates incoming `req.body` for listings and reviews before hitting Mongoose | `schema.js`, `middleware.js` | Zod, Yup, `express-validator` |
| **method-override** | `^3.0.0` | Middleware to support HTTP verbs like `PUT` and `DELETE` | HTML `<form>` only supports `GET` and `POST`; converts `?_method=PUT` / `?_method=DELETE` into `PUT`/`DELETE` | `app.js`, `edit.ejs`, `show.ejs` | Fetch/Axios `PUT`/`DELETE` requests from client JS |
| **dotenv** | `^18.0.10` | Loads `.env` key-value pairs into `process.env` | Loads local secrets (`PORT`, `SECRET`, `ATLASDB_URL`) when `NODE_ENV !== "production"` | `app.js`, `init/index.js` | Node `--env-file` flag, host-injected env vars |
| **FontAwesome & Google Fonts** | CDN | Icon library & `Plus Jakarta Sans` typography | Compass logo, social icons, and clean font styling | `views/layouts/boilerplate.ejs`, `navbar.ejs`, `footer.ejs` | Lucide, Heroicons, self-hosted fonts |
| **Starability CSS** | Static CSS | Pure CSS accessible star rating widget | Renders interactive star radio inputs and static star rating results | `public/css/rating.css`, `views/listings/show.ejs` | Custom JS star rating, FontAwesome stars |

---

## 3. Architecture and Folder Structure

### Overall Architecture
Wanderlust uses a **monolithic, server-side rendered (SSR) Model-View-Controller (MVC)** architecture running on a single Node.js/Express process connected to MongoDB.

### How MVC Works in Wanderlust
- **Models (`models/`):** Define the data structure, validation rules, relationships (`ref`), and database hooks using Mongoose (`listing.js`, `review.js`, `user.js`).
- **Views (`views/`):** EJS templates that receive data from controllers and generate HTML on the server (`listings/*.ejs`, `users/*.ejs`, `includes/*.ejs`, `layouts/boilerplate.ejs`, `error.ejs`).
- **Controllers (`controllers/`):** Contain business logic—querying/mutating MongoDB via models, setting flash messages, and deciding whether to `res.render()` or `res.redirect()` (`listings.js`, `reviews.js`, `users.js`).
- **Routes (`routes/`):** Map HTTP methods and URLs to middleware chains and controller functions (`listing.js`, `reviews.js`, `user.js`).

### Request Lifecycle Diagram
```mermaid
flowchart LR
    B[Browser Client] -->|HTTP Request| A[app.js: Express Pipeline]
    A -->|cookieParser, urlencoded, static, methodOverride| S[Session & Passport Middleware]
    S -->|res.locals: flash & currentUser| R[Router: routes/*.js]
    R -->|isLoggedIn / isOwner / validateListing| C[Controller: controllers/*.js]
    C -->|Mongoose Query/Save| M[Model: models/*.js]
    M <-->|BSON over TCP/TLS| DB[(MongoDB / Atlas)]
    C -->|res.render + data| V[EJS View + ejs-mate]
    V -->|HTML Response| B
    C -->|Error via wrapAsync| E[Express Error Handler -> error.ejs]
```

### Folder Structure & Important Files
```text
MAJORPROJECT/
├── app.js                  # Entry point: DB connection, session/MongoStore, Passport, routers, 404 & error handler
├── middleware.js           # Custom middleware: isLoggedIn, saveRedirectUrl, isOwner, isReviewAuthor, Joi validators
├── schema.js               # Joi schemas: ListingSchema and reviewSchema
├── package.json            # Dependencies and "start": "node app.js" script
├── render.yaml             # Render Blueprint config for deployment
├── DEPLOYMENT.md           # Step-by-step MongoDB Atlas + Render deployment guide
├── .env.example            # Safe environment variable template
├── .gitignore              # Ignores node_modules/, .env, .DS_Store
├── controllers/
│   ├── listings.js         # index, renderNewForm, showListing, renderEditForm, createListing, updateListing, destroyListing
│   ├── reviews.js          # createReview, destroyReview
│   └── users.js            # renderSignupForm, signup, renderLoginForm, login, logout
├── models/
│   ├── listing.js          # Listing schema + cascade review deletion hook
│   ├── review.js           # Review schema
│   └── user.js             # User schema + passportLocalMongoose plugin
├── routes/
│   ├── listing.js          # /listings routes using router.route()
│   ├── reviews.js          # /listings/:id/reviews routes with mergeParams: true
│   └── user.js             # /signup, /login, /logout routes
├── utils/
│   ├── ExpressError.js     # Custom Error subclass with statusCode and message
│   └── wrapAsync.js        # Higher-order function to catch async rejections and pass to next(err)
├── init/
│   ├── data.js             # 29 sample property listings
│   └── index.js            # Script to wipe and seed the listings collection
├── public/
│   ├── css/
│   │   ├── style.css       # Custom layout, navbar, footer, card, and button styles
│   │   └── rating.css      # Starability star-rating styles
│   └── js/
│       └── script.js       # Bootstrap client-side form validation (.needs-validation)
└── views/
    ├── layouts/boilerplate.ejs
    ├── includes/{navbar.ejs, footer.ejs, flash.ejs}
    ├── listings/{index.ejs, show.ejs, new.ejs, edit.ejs}
    ├── users/{signup.ejs, login.ejs}
    └── error.ejs
```

### Tracing an Actual Request: `POST /listings/:id/reviews`
1. **Browser:** User selects a star rating, enters a comment on `views/listings/show.ejs`, and clicks **Submit**. Bootstrap JS (`public/js/script.js`) validates `required` fields.
2. **`app.js`:** Request hits Express -> `express.urlencoded({ extended: true })` parses `req.body.review` -> `session()` loads session from MongoDB -> `passport.session()` deserializes `req.user` -> `app.use("/listings/:id/reviews", reviewsRouter)` matches.
3. **`routes/reviews.js`:** Router has `{ mergeParams: true }` so `req.params.id` is preserved. Runs `[isLoggedIn, validateReview, wrapAsync(reviews.createReview)]`.
4. **`middleware.js`:**
   - `isLoggedIn` checks `req.isAuthenticated()`.
   - `validateReview` validates `req.body` against `reviewSchema` in `schema.js`.
5. **`controllers/reviews.js`:** `createReview` finds the listing by `req.params.id`, creates `new Review(req.body.review)`, sets `newReview.author = req.user._id`, pushes `newReview` into `listing.reviews`, awaits `newReview.save()` and `listing.save()`, sets `req.flash("success", "New Review Created")`, and calls `res.redirect("/listings/" + listing.id)`.
6. **Next Request (`GET /listings/:id`):** Browser follows redirect, `showListing` populates `reviews` + `author` and `owner`, and renders `show.ejs` with the flash alert and new review.

---

## 4. Database Design

### Entity-Relationship Diagram
```mermaid
erDiagram
    USER ||--o{ LISTING : "owns (owner)"
    USER ||--o{ REVIEW : "writes (author)"
    LISTING ||--o{ REVIEW : "has (reviews[])"

    USER {
        ObjectId _id
        String email "required"
        String username "added by passport-local-mongoose"
        String hash "added by passport-local-mongoose"
        String salt "added by passport-local-mongoose"
    }

    LISTING {
        ObjectId _id
        String title "required"
        String description
        String image_url "default Unsplash URL"
        String image_filename "default 'listingimage'"
        Number price
        String location
        String country
        ObjectId[] reviews "ref Review"
        ObjectId owner "ref User"
    }

    REVIEW {
        ObjectId _id
        String comment
        Number rating "min 1, max 5"
        Date createdAt "default Date.now()"
        ObjectId author "ref User"
    }
```

### Detailed Model Breakdown

#### 1. `User` (`models/user.js`)
- **Explicit fields:** `email` (`String`, `required: true`). Note: `unique: true` is **not** set on `email` in the schema, though `passport-local-mongoose` enforces unique `username`.
- **Plugin-added fields (`passport-local-mongoose`):** `username` (unique string), `hash` (PBKDF2 hashed password), `salt` (cryptographic salt).

#### 2. `Listing` (`models/listing.js`)
- `title`: `String`, `required: true`.
- `description`: `String`.
- `image`: Nested object `{ url: String, filename: String }`. `url` has a default Unsplash image URL and a Mongoose `set` hook (`v === "" ? defaultUrl : v`). `filename` defaults to `"listingimage"`.
- `price`: `Number`.
- `location`: `String`.
- `country`: `String`.
- `reviews`: Array of `Schema.Types.ObjectId` referencing `"Review"`.
- `owner`: `Schema.Types.ObjectId` referencing `"User"`.
- **Middleware Hook:** `listingSchema.post("findOneAndDelete", async (listing) => { ... })` automatically runs `Review.deleteMany({ _id: { $in: listing.reviews } })` whenever a listing is deleted via `findByIdAndDelete`.

#### 3. `Review` (`models/review.js`)
- `comment`: `String`.
- `rating`: `Number`, `min: 1`, `max: 5`.
- `createdAt`: `Date`, `default: Date.now()` *(Note: `Date.now()` is invoked once at schema definition time rather than passing `Date.now` as a function reference—a subtle detail interviewers may spot)*.
- `author`: `Schema.Types.ObjectId` referencing `"User"`.

### Embedded vs. Referenced Documents
- **`image` in `Listing`:** **Embedded** sub-object (`{ url, filename }`) because an image belongs exclusively to one listing and is always loaded with it.
- **`reviews` & `owner` in `Listing`, `author` in `Review`:** **Referenced** via `ObjectId` (`ref: "Review"` / `ref: "User"`). Why? A listing can accumulate many reviews (avoiding MongoDB's 16MB document limit), and user profiles shouldn't be duplicated across every listing/review (if a user updates or is referenced, the ObjectId points to the single `User` document).

### How `populate()` Is Used
In `controllers/listings.js` (`showListing`):
```js
const listing = await Listing.findById(id)
    .populate({
        path: "reviews",
        populate: { path: "author" }
    })
    .populate("owner");
```
This performs **nested population**: it replaces `listing.owner` with the full `User` document, replaces `listing.reviews` ObjectIds with `Review` documents, and inside each `Review`, replaces `review.author` with its `User` document.

### Example Documents
**User:**
```json
{
  "_id": "6740a1b2c3d4e5f600000001",
  "email": "host@example.com",
  "username": "alex_host",
  "salt": "a1b2c3d4...",
  "hash": "9f8e7d6c..."
}
```
**Listing:**
```json
{
  "_id": "6740a1b2c3d4e5f600000010",
  "title": "Cozy Beachfront Cottage",
  "description": "Escape to this charming beachfront cottage...",
  "image": {
    "url": "https://images.unsplash.com/photo-1552733407-5d5c46c3bb3b...",
    "filename": "listingimage"
  },
  "price": 1500,
  "location": "Malibu",
  "country": "United States",
  "reviews": ["6740a1b2c3d4e5f600000020"],
  "owner": "6740a1b2c3d4e5f600000001"
}
```
**Review:**
```json
{
  "_id": "6740a1b2c3d4e5f600000020",
  "comment": "Amazing ocean view!",
  "rating": 5,
  "createdAt": "2026-11-24T12:00:00.000Z",
  "author": "6740a1b2c3d4e5f600000001"
}
```

---

## 5. Authentication and Authorization

### Authentication vs. Authorization
- **Authentication ("Who are you?"):** Verifying a user's identity via `passport` + `passport-local` + `passport-local-mongoose`.
- **Authorization ("What are you allowed to do?"):** Checking whether the authenticated user owns the listing (`isOwner`) or wrote the review (`isReviewAuthor`) before allowing edits or deletions.

### How Each Flow Works
1. **Signup (`POST /signup` in `controllers/users.js`):**
   - Extracts `{ username, email, password }` from `req.body`.
   - Instantiates `new User({ email, username })` and calls `User.register(newUser, password)`.
   - `passport-local-mongoose` generates a random cryptographic `salt`, hashes the password using **PBKDF2** (HMAC-SHA256 by default in `passport-local-mongoose`), and saves the user.
   - Calls `req.login(registeredUser, ...)` so the user is automatically logged in after signup, flashes `"Welcome to Wanderlust!"`, and redirects to `/listings`.
   - Wrapped in `try/catch`: if username already exists, flashes `e.message` and redirects back to `/signup`.
2. **Login (`POST /login` in `routes/user.js` & `controllers/users.js`):**
   - `saveRedirectUrl` middleware runs **first** (crucial because Passport regenerates/clears session data on login!). It copies `req.session.redirectUrl` to `res.locals.redirectUrl`.
   - `passport.authenticate("local", { failureRedirect: "/login", failureFlash: true })` calls `User.authenticate()`, which hashes the submitted password with the user's stored `salt` and compares it to `hash`.
   - On success, `users.login` flashes `"Welcome back to Wanderlust!"` and redirects to `res.locals.redirectUrl || "/listings"`.
3. **Session & Cookie Persistence (`app.js`):**
   - `express-session` stores session data in MongoDB using `MongoStore.create({ mongoUrl: dbUrl, crypto: { secret }, touchAfter: 24 * 3600 })`.
   - The browser receives an `httpOnly: true` cookie (`maxAge: 7 days`) containing the signed session ID.
   - On every request, `passport.session()` calls `User.deserializeUser()` to fetch the user from MongoDB and attach it to `req.user`, which `app.js` exposes to all EJS views via `res.locals.currentUser = req.user`.
4. **Logout (`GET /logout` in `controllers/users.js`):**
   - Calls `req.logout((err) => { ... })` (Passport 0.6+ async callback style), which removes `req.user` and clears the login session, then flashes `"Logged you out!"` and redirects to `/listings`.

### Authorization Middleware (`middleware.js`)
- **`isLoggedIn`:** Checks `if (!req.isAuthenticated())`. Saves `req.originalUrl` to `req.session.redirectUrl`, flashes `"You must be logged in!"`, and redirects to `/login`.
- **`isOwner`:** Fetches `Listing.findById(id)`. Checks `!listing.owner.equals(req.user._id)`. Note: Mongoose `.equals()` is used instead of `===` because `ObjectId`s are objects, not primitive strings.
- **`isReviewAuthor`:** Fetches `Review.findById(reviewId)`. Checks `!review.author || !review.author.equals(req.user._id)`.

### Session-Based Auth vs. JWT
| Aspect | Session-Based Auth (Used in Wanderlust) | JWT (Token-Based Auth) |
| :--- | :--- | :--- |
| **Where state lives** | Server/Database (`MongoStore` in MongoDB) | Client (browser `localStorage` or cookie) |
| **Revocation / Logout** | Instant—delete/clear session on server | Harder—tokens remain valid until expiry unless blocklisted |
| **Fit for SSR (EJS)** | Ideal—browsers automatically send session cookies on form posts & page loads | Better suited for SPAs (React/Vue), mobile apps, and microservices |
| **Scalability** | Requires shared session store (solved here via `connect-mongo`) | Stateless, no DB lookup per request |

---

## 6. Routes, Controllers, and REST APIs

### Complete Route Table

| HTTP Method | Endpoint | Purpose | Middleware Applied | Controller Function | DB Operation | Auth / Authz |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | Redirect root to listings | None | Inline in `app.js` | None | Public |
| `GET` | `/listings` | List all properties | `wrapAsync` | `listings.index` | `Listing.find({})` | Public |
| `GET` | `/listings/new` | Render create listing form | `isLoggedIn` | `listings.renderNewForm` | None | Logged in |
| `POST` | `/listings` | Create a new listing | `isLoggedIn`, `validateListing`, `wrapAsync` | `listings.createListing` | `listing.save()` | Logged in |
| `GET` | `/listings/:id` | Show listing + reviews | `wrapAsync` | `listings.showListing` | `Listing.findById().populate(...)` | Public |
| `GET` | `/listings/:id/edit` | Render edit listing form | `isLoggedIn`, `isOwner`, `wrapAsync` | `listings.renderEditForm` | `Listing.findById(id)` | Logged in + Owner |
| `PUT` | `/listings/:id` | Update a listing | `isLoggedIn`, `isOwner`, `validateListing`, `wrapAsync` | `listings.updateListing` | `Listing.findByIdAndUpdate(...)` | Logged in + Owner |
| `DELETE` | `/listings/:id` | Delete listing + reviews | `isLoggedIn`, `isOwner`, `wrapAsync` | `listings.destroyListing` | `Listing.findByIdAndDelete(id)` + hook | Logged in + Owner |
| `POST` | `/listings/:id/reviews` | Add review to listing | `isLoggedIn`, `validateReview`, `wrapAsync` | `reviews.createReview` | `newReview.save()`, `listing.save()` | Logged in |
| `DELETE` | `/listings/:id/reviews/:reviewId` | Delete a review | `isLoggedIn`, `isReviewAuthor`, `wrapAsync` | `reviews.destroyReview` | `Listing.findByIdAndUpdate($pull)`, `Review.findByIdAndDelete` | Logged in + Review Author |
| `GET` | `/signup` | Render signup form | None | `users.renderSignupForm` | None | Public |
| `POST` | `/signup` | Register & login user | `wrapAsync` | `users.signup` | `User.register()` | Public |
| `GET` | `/login` | Render login form | None | `users.renderLoginForm` | None | Public |
| `POST` | `/login` | Authenticate user | `saveRedirectUrl`, `passport.authenticate` | `users.login` | Passport lookup (`User.authenticate`) | Public |
| `GET` | `/logout` | Log out user | None | `users.logout` | Session cleared | Logged in (safe if not) |
| `ALL` | `/{*splat}` | Catch-all 404 handler | None | Inline in `app.js` | None | Public |

### HTTP Methods Explained with Project Examples
- **`GET` (Read):** Safe and idempotent. Used for `/listings` (read all), `/listings/:id` (read one), and rendering forms (`/listings/new`, `/login`).
- **`POST` (Create / Action):** Non-idempotent. Used to create listings (`POST /listings`), create reviews (`POST /listings/:id/reviews`), and submit auth forms (`POST /signup`, `POST /login`).
- **`PUT` (Full Replace/Update):** Idempotent. HTML forms cannot send `PUT` natively, so `edit.ejs` sends `POST /listings/:id?_method=PUT` and `method-override` converts it to `PUT`.
- **`PATCH` (Partial Update):** Not used in Wanderlust (`PUT` is used for listing updates).
- **`DELETE` (Remove):** Triggered via `?_method=DELETE` on `show.ejs` for deleting listings or reviews.

---

## 7. Middleware, Validation, and Error Handling

### What Is Middleware?
Middleware functions are functions with access to `(req, res, next)` (or `(err, req, res, next)` for error handlers) that execute sequentially during the HTTP request-response cycle. They can inspect/modify `req`/`res`, end the response, or call `next()` to pass control forward.

### Custom Middleware in Wanderlust (`app.js` & `middleware.js`)
1. **Flash & Locals Middleware (`app.js` lines 89–94):** Copies `req.flash("success")`, `req.flash("error")`, and `req.user` onto `res.locals` so every EJS template has access to `success`, `error`, and `currentUser`.
2. **Auth & Authz Middleware (`middleware.js`):** `isLoggedIn`, `saveRedirectUrl`, `isOwner`, `isReviewAuthor`.
3. **Validation Middleware (`middleware.js` & `schema.js`):**
   - `validateListing`: Validates `req.body` against `ListingSchema` (`title`, `description`, `location`, `country` required strings; `price` required number `>= 0`; `image` optional string allowing `""` or `null`).
   - `validateReview`: Validates `req.body` against `reviewSchema` (`rating` required number `1–5`; `comment` required string).
   - If Joi fails, it joins `error.details` messages and throws `new ExpressError(400, errMsg)`.

### Error Handling Architecture
- **`ExpressError` (`utils/ExpressError.js`):** Extends JavaScript's `Error` to carry `statusCode` and `message`.
- **`wrapAsync` (`utils/wrapAsync.js`):** Wraps `async` controller functions so any rejected Promise automatically calls `.catch(next)`, forwarding the error to Express's error handler instead of crashing the server.
- **404 Catch-All (`app.js` line 111):** `app.all("/{*splat}", (req, res, next) => next(new ExpressError(404, "Page not Found")))` *(uses Express 5 path-to-regexp syntax)*.
- **Central Error Handler (`app.js` lines 115–119):**
  ```js
  app.use((err, req, res, next) => {
      let { statusCode = 500, message = "Something went wrong" } = err;
      res.status(statusCode).render("error.ejs", { err });
  });
  ```
- **Invalid IDs & Missing Resources:**
  - *Valid 24-hex ObjectId that doesn't exist in DB:* `showListing`, `renderEditForm`, `isOwner`, and `isReviewAuthor` check `if (!listing)` / `if (!review)`, flash an error, and redirect safely.
  - *Malformed ObjectId (e.g., `/listings/123`):* Mongoose throws a `CastError`. `wrapAsync` catches it and passes it to the error handler, which renders `error.ejs` with `statusCode = 500` (since `CastError` lacks a `statusCode` property).
- **Input Sanitization:** Basic type/range validation via Joi + EJS `<%= %>` automatic HTML escaping (prevents XSS). **No dedicated NoSQL injection sanitizer** (like `express-mongo-sanitize`) is installed.

---

## 8. Frontend and EJS

### How EJS & `ejs-mate` Work
EJS (Embedded JavaScript) compiles `.ejs` templates on the server into HTML by injecting data passed from controllers (e.g., `res.render("listings/index.ejs", { allListing })`).
- `<%= value %>`: Escapes HTML entities (XSS-safe) and outputs the value.
- `<%- value %>`: Outputs unescaped HTML (used for `<%- include(...) %>` and `<%- body %>`).
- `<% code %>`: Executes JavaScript control flow (`if`, `for...of`) without outputting.

**Layout & Partials:** `views/layouts/boilerplate.ejs` defines the HTML shell, loads Bootstrap 5.3.8, FontAwesome 7.3.1, Google Fonts, `/css/style.css`, `/css/rating.css`, and `/js/script.js`. Every page uses `<% layout('/layouts/boilerplate') %>` and automatically inherits `navbar.ejs`, `flash.ejs`, and `footer.ejs`.

### Forms, Client-Side JS & Starability
- **Client-Side Validation (`public/js/script.js`):** Attaches submit listeners to `.needs-validation` forms (`novalidate` disables browser default popups), calls `form.checkValidity()`, prevents submission if invalid, and adds `.was-validated` so Bootstrap displays `.invalid-feedback` / `.valid-feedback`.
- **Method Override:** Forms in `edit.ejs` and `show.ejs` use `method="POST"` with `?_method=PUT` or `?_method=DELETE`.
- **Starability (`public/css/rating.css` & `show.ejs`):** Uses CSS-styled radio buttons (`starability-slot`) for selecting 1–5 stars and `<p class="starability-result" data-rating="...">` to render visual stars.

### Server-Side Rendering (EJS) vs. React (SPA)
| Feature | Wanderlust (EJS SSR) | React (Client-Side SPA) |
| :--- | :--- | :--- |
| **Where HTML is built** | On the Node.js server per request | In the user's browser via JavaScript |
| **Page transitions** | Full-page reload (`res.render` / `res.redirect`) | Client-side routing (`react-router`) without full reload |
| **SEO & Initial Load** | Fast first paint, SEO-friendly HTML out of the box | Slower initial JS bundle download; needs Next.js for SSR |
| **Backend API** | Controllers directly render HTML views | Express acts as a pure JSON API (`res.json()`) |

---

## 9. Deployment and Production

### Hosting & Database Architecture
- **Application Host:** Configured for **Render** via `render.yaml` (`env: node`, `buildCommand: npm install`, `startCommand: node app.js`) and documented in `DEPLOYMENT.md`.
- **Database Host:** **MongoDB Atlas** (cloud-hosted MongoDB cluster), connected over `mongodb+srv://` TLS using Mongoose and `connect-mongo`.

### Environment Variables & Dev vs. Production Config
- **Development (`NODE_ENV !== "production"`):** `app.js` and `init/index.js` load `.env` using `dotenv`. If `ATLASDB_URL` and `MONGO_URL` are absent, `app.js` falls back to `mongodb://127.0.0.1:27017/wanderlust`.
- **Production (`NODE_ENV === "production"`):** `dotenv` is skipped; Render injects `ATLASDB_URL`, `SECRET`, and `PORT` directly into `process.env`. `app.set("trust proxy", 1)` is enabled in `app.js` so Express trusts Render's reverse proxy headers.
- **Git & GitHub Workflow:** `.gitignore` ignores `node_modules/`, `.env`, and `.DS_Store`. `.env.example` provides non-secret bracketed placeholders (`<DB_USERNAME>`, `<DB_PASSWORD>`, `<CLUSTER_NAME>`, `<DB_NAME>`).

### Deployment Challenges & Considerations
- **Free Tier Cold Starts:** On Render's free plan, the Node service spins down after inactivity (~15 minutes), causing a 30–50s delay on the next request.
- **Atlas Network Access:** Atlas IP Allowlist must include Render's outbound IPs (or `0.0.0.0/0` for dynamic IPs on free tiers) so the deployed app can connect.
- **Session Persistence:** Without `connect-mongo`, Express's default `MemoryStore` would wipe all logged-in users whenever Render restarts or sleeps the container.

---

## 10. Important Code Walkthroughs (Top 10)

### 1. Application Bootstrap, DB Connection & Session Store (`app.js`)
- **Why required:** Wires together Express, MongoDB, session persistence, Passport, routes, and error handling in the exact required middleware order.
- **How it works:** Conditionally loads `dotenv` -> sets `trust proxy` in production -> connects Mongoose to `dbUrl` -> configures `MongoStore.create()` + `express-session` -> initializes `passport` -> populates `res.locals` -> mounts routers -> registers 404 and error middleware.
- **Follow-up:** *Why must `app.use(session(...))` come before `app.use(passport.session())` and `app.use(flash())`?* (Both Passport and Flash store their state inside `req.session`).

### 2. Post-Login Redirect Preservation (`isLoggedIn` & `saveRedirectUrl` in `middleware.js`)
- **Why required:** Improves UX by returning users to the page they tried to visit (e.g., `/listings/new`) after logging in.
- **How it works:** `isLoggedIn` saves `req.originalUrl` into `req.session.redirectUrl`. On `POST /login`, `saveRedirectUrl` runs **before** `passport.authenticate()` to copy `req.session.redirectUrl` into `res.locals.redirectUrl`, because Passport clears/regenerates the session upon authentication.
- **Follow-up:** *What happens if you don't use `saveRedirectUrl` before `passport.authenticate()`?* (`req.session.redirectUrl` becomes `undefined` after login).

### 3. Ownership Authorization (`isOwner` & `isReviewAuthor` in `middleware.js`)
- **Why required:** Hiding UI buttons in EJS is only cosmetic; anyone can send a `PUT` or `DELETE` request via `curl` or Postman. Server middleware enforces security.
- **How it works:** Queries the `Listing` or `Review` by ID, verifies it exists, and checks `.equals(req.user._id)`. If not equal, flashes an error and redirects.
- **Follow-up:** *Why use `.equals()` instead of `===`?* (`ObjectId`s are BSON objects; two `ObjectId` instances with the same hex value have different memory references).

### 4. Cascade Deletion Hook (`models/listing.js`)
- **Why required:** Deleting a listing leaves orphaned `Review` documents in the `reviews` collection unless cleaned up.
- **How it works:** `listingSchema.post("findOneAndDelete", async (listing) => { if (listing) await Review.deleteMany({ _id: { $in: listing.reviews } }); })` runs automatically after `Listing.findByIdAndDelete(id)` in `destroyListing`.
- **Follow-up:** *Does `post("findOneAndDelete")` trigger if you call `Listing.deleteMany()`?* (No, it only triggers for `findOneAndDelete` / `findByIdAndDelete`).

### 5. Async Error Wrapper (`utils/wrapAsync.js` & `utils/ExpressError.js`)
- **Why required:** In Express, unhandled rejections in `async` route handlers can hang requests or crash Node if not forwarded to `next(err)`.
- **How it works:** `wrapAsync(fn)` returns `(req, res, next) => fn(req, res, next).catch(next)`. Any thrown error or rejected promise goes straight to the 4-argument error middleware in `app.js`.
- **Follow-up:** *Does Express 5 handle async errors natively?* (Yes, Express 5 added native async rejection forwarding, though `wrapAsync` remains a clean, explicit pattern common in Express 4/5 codebases).

### 6. Server-Side Joi Validation (`schema.js` & `middleware.js`)
- **Why required:** Client-side Bootstrap validation can be bypassed easily (e.g., Postman or disabling JS). Joi validates `req.body` shape, types, and ranges before Mongoose touches the DB.
- **How it works:** `ListingSchema.validate(req.body)` checks required fields and `price >= 0`; `reviewSchema.validate(req.body)` checks `rating` (1–5) and `comment`. Errors throw `ExpressError(400, errMsg)`.
- **Follow-up:** *What is the difference between Joi validation and Mongoose schema validation?* (Joi validates raw HTTP request payloads early at the route layer; Mongoose validates at the database/ODM layer).

### 7. Nested Population (`showListing` in `controllers/listings.js`)
- **Why required:** `Listing` only stores `ObjectId`s for `owner` and `reviews`, and `Review` only stores an `ObjectId` for `author`.
- **How it works:** `.populate({ path: "reviews", populate: { path: "author" } }).populate("owner")` resolves both levels so `show.ejs` can render `listing.owner.username` and `review.author.username`.
- **Follow-up:** *What happens if a review's author user was deleted?* (`review.author` is `null`; `show.ejs` handles this gracefully with `review.author ? review.author.username : "Former User"`).

### 8. Nested Review Router with `mergeParams: true` (`routes/reviews.js`)
- **Why required:** `reviewsRouter` is mounted at `/listings/:id/reviews` in `app.js`. By default, Express routers do not inherit `:id` from the parent mount path.
- **How it works:** `express.Router({ mergeParams: true })` merges parent route params so `req.params.id` is accessible inside `controllers/reviews.js` and `middleware.js`.
- **Follow-up:** *What error would occur without `mergeParams: true`?* (`req.params.id` would be `undefined`, causing `Listing.findById(undefined)` to return `null` and throw 404).

### 9. Review Creation & Deletion Synchronization (`controllers/reviews.js`)
- **Why required:** Maintaining referential integrity between `Listing.reviews` array and the `Review` collection.
- **How it works:** On create, saves `newReview` and pushes it into `listing.reviews`, then saves `listing`. On delete, uses MongoDB's `$pull` operator (`Listing.findByIdAndUpdate(id, { $pull: { reviews: reviewId } })`) and deletes the `Review` document.
- **Follow-up:** *Why use `$pull` instead of loading the listing and using `.filter()` in JS?* (`$pull` is an atomic MongoDB update operation—faster and avoids race conditions).

### 10. User Registration & Auto-Login (`controllers/users.js`)
- **Why required:** Provides seamless onboarding without forcing users to re-type credentials right after signing up.
- **How it works:** `User.register(newUser, password)` hashes and stores the user, then `req.login(registeredUser, cb)` establishes a Passport session cookie immediately.
- **Follow-up:** *How does `passport-local-mongoose` store passwords securely?* (Salted PBKDF2 hashing; plain-text passwords are never saved).

---

## 11. Challenges and Technical Decisions

These challenges are directly evidenced by the codebase and Git commit history:

1. **Starability `no-rate` Value (`0`) vs. Joi `min(1)` Validation Conflict:**
   - *Problem:* The default Starability `no-rate` radio button used `value="0"`, which failed `reviewSchema`'s `Joi.number().min(1)` check when submitted without clicking a star.
   - *Resolution:* Updated `#no-rate` in `views/listings/show.ejs` to `value="1" checked`.
   - *Alternative:* Make `rating` default to `1` in Joi/Mongoose or add custom client-side JS requiring a star click.

2. **Static Asset Placement (`routes/rating.css` -> `public/css/rating.css`):**
   - *Problem:* `rating.css` was initially placed in `routes/`, which Express does not serve statically.
   - *Resolution:* Relocated to `public/css/rating.css` so `express.static(path.join(__dirname, "public"))` serves it at `/css/rating.css`.

3. **Express 5 Wildcard Route Syntax (`/{*splat}`):**
   - *Problem:* Express `v5.2.1` uses `path-to-regexp` v8, where the older Express 4 `app.all("*", ...)` wildcard throws a `Missing parameter name` error.
   - *Resolution:* Used Express 5's named splat syntax `app.all("/{*splat}", ...)` in `app.js`.

4. **CJS Export Differences in `connect-mongo` (`v6`) & `passport-local-mongoose` (`v9`):**
   - *Problem:* Newer versions of these packages export `{ MongoStore }` / `{ default }` rather than a direct function/plugin.
   - *Resolution:* Used `require("connect-mongo").MongoStore || require("connect-mongo")` in `app.js` and `require("passport-local-mongoose").default` in `models/user.js`.

5. **GitHub Secret Scanning False Positive in `DEPLOYMENT.md`:**
   - *Problem:* An example URI in `DEPLOYMENT.md` (`wanderlust_user:your_password@...`) matched GitHub's MongoDB URI secret pattern.
   - *Resolution:* Replaced with bracketed uppercase placeholders (`<DB_USERNAME>:<DB_PASSWORD>@<CLUSTER_NAME>`) in `DEPLOYMENT.md` and `.env.example`.

6. **Session Persistence & Reverse Proxy in Production:**
   - *Problem:* Default `MemoryStore` drops sessions on restart, and cloud hosts like Render terminate TLS at a reverse proxy.
   - *Resolution:* Added `connect-mongo` (`MongoStore`) and `app.set("trust proxy", 1)` when `NODE_ENV === "production"`.

---

## 12. Technical Interview Question Bank (84 Questions)

*(Each answer follows the format: **Short Answer** → **Simple Explanation** → **Wanderlust Example** → **Follow-Up**.)*

### Category 1: Project Introduction and Architecture (Q1–Q7)

**Q1. Can you explain your Wanderlust project in 60 seconds?**
- **Short Answer:** Wanderlust is a full-stack property-listing web app built with Node.js, Express, MongoDB, Mongoose, and EJS following the MVC pattern, featuring user authentication, listing CRUD, and star-rated reviews.
- **Simple Explanation:** Users can browse properties, sign up/log in, create and manage their own listings, and leave reviews on properties. Access control ensures only owners can edit/delete their listings and reviews.
- **Wanderlust Example:** `app.js` connects to MongoDB Atlas, mounts `routes/listing.js`, `routes/reviews.js`, and `routes/user.js`, and renders views using `ejs-mate`.
- **Follow-Up:** *What features are missing that you would add next?* (Image upload via Multer/Cloudinary, search/filtering, and map integration.)

**Q2. Why did you choose the MVC architecture?**
- **Short Answer:** MVC separates data logic (Models), UI presentation (Views), and request handling (Controllers), making the codebase modular and easier to maintain.
- **Simple Explanation:** Instead of putting database queries, HTML, and routing in one giant `app.js` file, each responsibility has its own folder.
- **Wanderlust Example:** Commit `3a0b204` refactored route callbacks out of `routes/` into `controllers/listings.js`, `controllers/reviews.js`, and `controllers/users.js`.
- **Follow-Up:** *How do `routes/` fit into MVC?* (Routes act as the entry dispatcher that maps URLs and middleware to the right controller method.)

**Q3. Why did you use server-side rendering (EJS) instead of React?**
- **Short Answer:** EJS was chosen for rapid full-stack development with tight Express integration, built-in SEO, and simpler session/cookie handling without maintaining a separate frontend build pipeline.
- **Simple Explanation:** The server builds the complete HTML page and sends it to the browser, rather than sending an empty HTML shell and fetching JSON APIs.
- **Wanderlust Example:** `controllers/listings.js` calls `res.render("listings/index.ejs", { allListing })`.
- **Follow-Up:** *When would you switch to React?* (When building a highly interactive SPA, mobile app backend, or real-time dashboard.)

**Q4. Walk me through what happens when a user visits `/` in Wanderlust.**
- **Short Answer:** The `GET /` handler in `app.js` sends an HTTP `302` redirect to `/listings`, which queries MongoDB for all listings and renders `views/listings/index.ejs`.
- **Simple Explanation:** Visiting the homepage automatically forwards the browser to the listings catalog.
- **Wanderlust Example:** `app.get('/', (req, res) => res.redirect('/listings'))` -> `listings.index` -> `Listing.find({})`.
- **Follow-Up:** *What HTTP status code does `res.redirect()` send by default?* (`302 Found`.)

**Q5. How is your project structured to avoid code duplication?**
- **Short Answer:** We use `ejs-mate` layouts/partials for shared UI, `middleware.js` for reusable auth/validation checks, and `utils/wrapAsync.js` for async error handling.
- **Simple Explanation:** Common headers, navbars, and error wrappers are written once and reused everywhere.
- **Wanderlust Example:** `views/layouts/boilerplate.ejs` wraps every view with `navbar.ejs`, `flash.ejs`, and `footer.ejs`.
- **Follow-Up:** *How does `router.route()` reduce duplication in `routes/`?* (It chains `.get()`, `.post()`, `.put()`, `.delete()` on the same path.)

**Q6. What happens if a user requests a URL that does not exist, like `/random`?**
- **Short Answer:** It falls through all routers, hits the catch-all `app.all("/{*splat}", ...)` route in `app.js`, creates a 404 `ExpressError`, and renders `views/error.ejs`.
- **Simple Explanation:** Express checks routes top-to-bottom; if nothing matches, the last route catches it as a 404 Not Found.
- **Wanderlust Example:** `app.all("/{*splat}", (req, res, next) => next(new ExpressError(404, "Page not Found")))`.
- **Follow-Up:** *Why must the 404 handler be placed after all other routes?* (Otherwise it would intercept valid routes before they can run.)

**Q7. Is Wanderlust a microservices or monolithic application?**
- **Short Answer:** It is a monolithic application because routing, authentication, business logic, and HTML rendering all run inside a single Node.js process.
- **Simple Explanation:** Everything is deployed and scaled together as one unit.
- **Wanderlust Example:** `package.json` runs one entry point: `node app.js`.
- **Follow-Up:** *What are the pros and cons of a monolith for a project this size?* (Simple to build and deploy; harder to scale individual modules independently at massive scale.)

---

### Category 2: Node.js (Q8–Q14)

**Q8. What is Node.js and why is it suitable for web applications like Wanderlust?**
- **Short Answer:** Node.js is an event-driven, non-blocking I/O JavaScript runtime built on Chrome's V8 engine, ideal for I/O-heavy web apps like database-backed servers.
- **Simple Explanation:** While waiting for MongoDB to return listings, Node.js doesn't freeze—it can handle other incoming user requests.
- **Wanderlust Example:** `app.js` handles concurrent HTTP requests and async Mongoose queries without blocking.
- **Follow-Up:** *What type of tasks is Node.js NOT good at?* (Heavy CPU-bound tasks like video encoding or large matrix math, which block the event loop.)

**Q9. What is the difference between CommonJS (`require`) and ES Modules (`import`)? Which does Wanderlust use?**
- **Short Answer:** CommonJS uses synchronous `require()` and `module.exports`, while ES Modules use `import`/`export`. Wanderlust uses CommonJS (`"type": "commonjs"` in `package.json`).
- **Simple Explanation:** CommonJS is Node's traditional module system.
- **Wanderlust Example:** `const express = require('express')` in `app.js` and `module.exports = Listing` in `models/listing.js`.
- **Follow-Up:** *What happens if you try to use `import` in `app.js` right now?* (Node throws a `SyntaxError` unless `"type": "module"` is set.)

**Q10. What is `package.json` vs `package-lock.json`?**
- **Short Answer:** `package.json` lists project metadata, scripts, and semver dependency ranges; `package-lock.json` locks the exact installed dependency tree versions.
- **Simple Explanation:** `package.json` is the shopping list; `package-lock.json` is the exact receipt so every machine/server installs identical versions.
- **Wanderlust Example:** Render runs `npm install` using `package.json` and `package-lock.json`.
- **Follow-Up:** *What does `^5.2.1` mean in `package.json`?* (Compatible with minor and patch updates `< 6.0.0`.)

**Q11. How does `process.env` work in Node.js?**
- **Short Answer:** `process.env` is a global object containing environment variables passed by the OS or loaded from `.env` via `dotenv`.
- **Simple Explanation:** It lets us keep secrets like database passwords outside the source code.
- **Wanderlust Example:** `const port = process.env.PORT || 8080;` and `process.env.ATLASDB_URL` in `app.js`.
- **Follow-Up:** *Why do we only load `dotenv` when `NODE_ENV !== "production"`?* (In production on Render, env vars are injected directly by the platform, and `.env` shouldn't exist on the server.)

**Q12. Explain the Node.js Event Loop in simple terms.**
- **Short Answer:** The Event Loop is a single-threaded loop that delegates I/O operations (DB queries, file reads) to the OS/libuv thread pool and executes their callbacks/promises once ready.
- **Simple Explanation:** Like a single waiter taking orders from multiple tables and delivering food as the kitchen finishes each dish.
- **Wanderlust Example:** `await Listing.find({})` yields control back to the Event Loop until MongoDB responds.
- **Follow-Up:** *What happens if you run a synchronous infinite loop in a route?* (The entire server freezes for all users.)

**Q13. What is `__dirname` in Node.js?**
- **Short Answer:** `__dirname` is a CommonJS global variable containing the absolute directory path of the currently executing script.
- **Simple Explanation:** It ensures file paths work regardless of which directory you run `node` from.
- **Wanderlust Example:** `path.join(__dirname, "views")` and `path.join(__dirname, "public")` in `app.js`.
- **Follow-Up:** *Why use `path.join()` instead of string concatenation?* (Handles OS-specific path separators like `/` on Mac/Linux vs `\` on Windows.)

**Q14. What is `npm start` and why did you add `"start": "node app.js"` to `package.json`?**
- **Short Answer:** `npm start` is a standard npm script command that hosting platforms run by default to boot a Node.js app.
- **Simple Explanation:** Adding `"start": "node app.js"` tells Render (and developers) the exact command to launch the server.
- **Wanderlust Example:** Added in `package.json` during Phase 1.
- **Follow-Up:** *What is the difference between `node app.js` and `nodemon app.js`?* (`nodemon` auto-restarts on file changes for local dev; `node` is used in production.)

---

### Category 3: Express.js (Q15–Q21)

**Q15. What is Express.js and what does `const app = express()` create?**
- **Short Answer:** Express.js is a minimal web framework for Node.js; `express()` creates an application object with methods for routing, middleware registration, and HTTP server startup.
- **Simple Explanation:** It simplifies raw Node `http` server code into clean `app.get()`, `app.use()`, and `res.render()` calls.
- **Wanderlust Example:** `app.js` uses `app.set`, `app.engine`, `app.use`, `app.get`, `app.all`, and `app.listen`.
- **Follow-Up:** *What does `app.listen(port)` do internally?* (Creates an `http.Server` and binds it to the specified TCP port.)

**Q16. Why is `express.urlencoded({ extended: true })` required in `app.js`?**
- **Short Answer:** It parses URL-encoded HTML form submissions into `req.body`, and `extended: true` allows nested objects like `listing[title]` and `review[rating]`.
- **Simple Explanation:** Without it, `req.body` is `undefined` when a user submits a form.
- **Wanderlust Example:** `new.ejs` submits `name="listing[title]"`, which arrives as `req.body.listing.title`.
- **Follow-Up:** *What middleware would you use if building a JSON API instead?* (`express.json()`.)

**Q17. How does `express.static` work?**
- **Short Answer:** `express.static` serves static assets (CSS, client JS, images) directly from a folder without writing individual routes for each file.
- **Simple Explanation:** Any file inside `public/` becomes accessible from the root URL.
- **Wanderlust Example:** `app.use(express.static(path.join(__dirname, "public")))` serves `public/css/rating.css` at `/css/rating.css`.
- **Follow-Up:** *Why was moving `rating.css` out of `routes/` into `public/css/` necessary?* (Files in `routes/` are not publicly served by `express.static`.)

**Q18. What is `express.Router()` and why did you use it?**
- **Short Answer:** `express.Router()` creates modular, mountable route handlers so routes can be organized by resource in separate files.
- **Simple Explanation:** Like mini Express apps for `listings`, `reviews`, and `users` that plug into `app.js`.
- **Wanderlust Example:** `app.use("/listings", listingRouter)` in `app.js`.
- **Follow-Up:** *What does `{ mergeParams: true }` do in `routes/reviews.js`?* (Passes `:id` from `/listings/:id/reviews` down to the review router.)

**Q19. Why does middleware order matter in `app.js`?**
- **Short Answer:** Express executes middleware in the exact order it is registered with `app.use()`; if a route runs before session/body-parser middleware, `req.body` or `req.session` won't be available.
- **Simple Explanation:** Requests flow top-to-bottom like an assembly line.
- **Wanderlust Example:** `session()` -> `flash()` -> `passport.initialize()` -> `passport.session()` -> `res.locals` middleware -> routers -> 404 -> error handler.
- **Follow-Up:** *Why is the error-handling middleware placed at the very bottom?* (So it catches errors forwarded from any route or middleware above it.)

**Q20. What is `res.locals` and how is it used in Wanderlust?**
- **Short Answer:** `res.locals` is an object scoped to a single request-response cycle whose properties are automatically available inside all EJS templates.
- **Simple Explanation:** Instead of passing `currentUser` and `success` in every single `res.render()` call, we attach them once to `res.locals`.
- **Wanderlust Example:** `app.js` sets `res.locals.success`, `res.locals.error`, and `res.locals.currentUser` in a middleware before the routers.
- **Follow-Up:** *How does `res.locals` differ from `app.locals`?* (`app.locals` persists for the entire app lifetime across all users; `res.locals` is per-request.)

**Q21. What is `app.set("trust proxy", 1)` and why is it in `app.js`?**
- **Short Answer:** It tells Express to trust the `X-Forwarded-*` headers from the first reverse proxy (like Render's load balancer) in production.
- **Simple Explanation:** Hosting platforms sit in front of Node and forward requests over internal HTTP; `trust proxy` lets Express know the original request was HTTPS.
- **Wanderlust Example:** Enabled in `app.js` when `process.env.NODE_ENV === "production"`.
- **Follow-Up:** *What breaks if you use `cookie: { secure: true }` behind Render without `trust proxy`?* (Express thinks the connection is HTTP and refuses to set the session cookie.)

---

### Category 4: MongoDB and Mongoose (Q22–Q28)

**Q22. Why did you use MongoDB + Mongoose instead of SQL?**
- **Short Answer:** MongoDB stores JSON-like BSON documents that map naturally to JavaScript objects, and Mongoose adds structured schemas, validation, and hooks on top.
- **Simple Explanation:** No impedance mismatch between JS objects and database rows, and flexible schema evolution.
- **Wanderlust Example:** `Listing` stores an array of `reviews` ObjectIds and a nested `image` object cleanly.
- **Follow-Up:** *When would SQL (PostgreSQL) be a better choice?* (Complex multi-table joins, strict ACID financial transactions like booking payments.)

**Q23. What is the difference between a Mongoose Schema and a Mongoose Model?**
- **Short Answer:** A Schema defines the structure, types, and rules of a document; a Model is the compiled constructor/class built from that schema used to query and create documents.
- **Simple Explanation:** Schema = blueprint; Model = factory that builds/queries documents in a MongoDB collection.
- **Wanderlust Example:** `listingSchema` defines fields; `mongoose.model("Listing", listingSchema)` creates the `Listing` model (collection `listings`).
- **Follow-Up:** *How does Mongoose name the MongoDB collection from `"Listing"`?* (Lowercases and pluralizes it to `listings`.)

**Q24. How do you model relationships in Wanderlust?**
- **Short Answer:** Using `ObjectId` references (`Schema.Types.ObjectId` with `ref`) for User->Listing, Listing->Review, and User->Review, and embedding for `Listing.image`.
- **Simple Explanation:** References link documents by ID like foreign keys; embedding stores sub-data directly inside the parent document.
- **Wanderlust Example:** `owner: { type: Schema.Types.ObjectId, ref: "User" }` in `models/listing.js`.
- **Follow-Up:** *Why not embed all reviews inside the `Listing` document?* (A popular listing could exceed MongoDB's 16MB document size limit, and querying/deleting individual reviews is cleaner with a separate collection.)

**Q25. How does Mongoose `populate()` work?**
- **Short Answer:** `populate()` automatically replaces `ObjectId` references in a document with the actual referenced documents from other collections.
- **Simple Explanation:** It runs an extra query behind the scenes to fetch the linked `User` or `Review` data.
- **Wanderlust Example:** `showListing` in `controllers/listings.js` uses nested `.populate({ path: "reviews", populate: { path: "author" } }).populate("owner")`.
- **Follow-Up:** *Is `populate()` a SQL JOIN?* (No, Mongoose performs separate `$in` queries under the hood, not a database-level JOIN.)

**Q26. How do you handle deleting all reviews when a listing is deleted?**
- **Short Answer:** Using a Mongoose `post("findOneAndDelete")` middleware hook on `listingSchema` that runs `Review.deleteMany({ _id: { $in: listing.reviews } })`.
- **Simple Explanation:** Whenever a listing is deleted, Mongoose automatically cleans up all its child reviews so no orphan data remains.
- **Wanderlust Example:** `models/listing.js` lines 35–39, triggered by `Listing.findByIdAndDelete(id)` in `controllers/listings.js`.
- **Follow-Up:** *What happens if you delete a review individually?* (`destroyReview` uses `$pull` on `Listing.reviews` and `Review.findByIdAndDelete(reviewId)`.)

**Q27. What does `{ runValidators: true }` do in `Listing.findByIdAndUpdate`?**
- **Short Answer:** By default, Mongoose skips schema validators on `findByIdAndUpdate`; `{ runValidators: true }` forces Mongoose to validate updated fields against the schema.
- **Simple Explanation:** Ensures updates obey the same Mongoose rules as `.save()`.
- **Wanderlust Example:** `controllers/listings.js` line 53: `await Listing.findByIdAndUpdate(id, req.body.listing, { runValidators: true })`.
- **Follow-Up:** *Why do we also have `validateListing` (Joi) before the controller?* (Defense in depth—Joi catches bad payloads before even hitting Mongoose.)

**Q28. What is the Mongoose `set` hook on `Listing.image.url`?**
- **Short Answer:** A setter function `set: (v) => v === "" ? defaultUrl : v` that replaces an empty string with the default Unsplash URL.
- **Simple Explanation:** Mongoose `default` only applies when a field is `undefined`, not `""`; the setter handles empty string submissions.
- **Wanderlust Example:** `models/listing.js` line 15.
- **Follow-Up:** *Where is `image.url` currently set in the UI?* (Currently `new.ejs` and `edit.ejs` do not have an image input field, so new listings fall back to the default.)

---

### Category 5: Authentication and Passport.js (Q29–Q35)

**Q29. How does Passport.js work in Wanderlust?**
- **Short Answer:** Passport handles authentication strategies (`LocalStrategy`), password verification (`User.authenticate()`), and session serialization/deserialization (`serializeUser`, `deserializeUser`).
- **Simple Explanation:** On login, Passport verifies credentials and saves the user ID into the session; on future requests, it reads that ID and attaches `req.user`.
- **Wanderlust Example:** Configured in `app.js` lines 82–87 and used in `routes/user.js`.
- **Follow-Up:** *What is the difference between `passport.serializeUser` and `passport.deserializeUser`?* (`serializeUser` stores user ID in session; `deserializeUser` fetches the full user from DB on each request.)

**Q30. How are passwords stored in the database?**
- **Short Answer:** Never in plain text; `passport-local-mongoose` hashes passwords with a unique per-user cryptographic `salt` using PBKDF2 and stores `hash` and `salt`.
- **Simple Explanation:** Even if two users have the same password, their stored hashes are completely different because of the random salt.
- **Wanderlust Example:** `userSchema.plugin(passportLocalMongoose)` in `models/user.js`.
- **Follow-Up:** *Why is hashing used instead of encryption for passwords?* (Hashing is one-way; you never need to decrypt a password, only verify it.)

**Q31. Why do we use `req.login()` in `controllers/users.js` during signup?**
- **Short Answer:** So a newly registered user is automatically logged in right after signing up without having to submit the login form.
- **Simple Explanation:** `User.register()` only saves the user to MongoDB; `req.login()` creates their active Passport session.
- **Wanderlust Example:** `controllers/users.js` line 13.
- **Follow-Up:** *Why does `req.login()` take a callback?* (Session saving/serialization is asynchronous.)

**Q32. Why do we need `saveRedirectUrl` middleware before `passport.authenticate()`?**
- **Short Answer:** Passport regenerates/clears session properties upon successful login, which would wipe `req.session.redirectUrl` before `users.login` can read it.
- **Simple Explanation:** `saveRedirectUrl` rescues the saved URL into `res.locals.redirectUrl` right before Passport logs the user in.
- **Wanderlust Example:** `routes/user.js` lines 14–21.
- **Follow-Up:** *What happens if a user clicks Login directly from the navbar?* (`res.locals.redirectUrl` is undefined, so it defaults to `"/listings"`.)

**Q33. How does `req.isAuthenticated()` work?**
- **Short Answer:** Passport adds `req.isAuthenticated()`, which returns `true` if `req.user` was successfully populated from the session, and `false` otherwise.
- **Simple Explanation:** A quick boolean check to see if a visitor is logged in.
- **Wanderlust Example:** `isLoggedIn` in `middleware.js` line 8.
- **Follow-Up:** *Is `isLoggedIn` enough to protect `PUT /listings/:id`?* (No—any logged-in user would be able to edit someone else's listing; `isOwner` is also required.)

**Q34. How are sessions stored in production, and why not use the default MemoryStore?**
- **Short Answer:** Sessions are stored in MongoDB using `connect-mongo` (`MongoStore.create`); `MemoryStore` leaks memory, doesn't scale across processes, and wipes all sessions on server restart.
- **Simple Explanation:** Storing sessions in MongoDB keeps users logged in even if Render restarts the server.
- **Wanderlust Example:** `app.js` lines 47–61.
- **Follow-Up:** *What does `touchAfter: 24 * 3600` do?* (Limits unnecessary DB session writes to once per 24 hours if session data hasn't changed.)

**Q35. How does `httpOnly: true` on the session cookie improve security?**
- **Short Answer:** It prevents client-side JavaScript (`document.cookie`) from reading the session cookie, mitigating session hijacking via XSS.
- **Simple Explanation:** Even if an attacker injects JS into a page, they cannot steal the user's session ID cookie.
- **Wanderlust Example:** `app.js` line 71.
- **Follow-Up:** *What other cookie flag should be enabled in production HTTPS?* (`secure: true`.)

---

### Category 6: REST APIs and CRUD (Q36–Q42)

**Q36. What is REST, and how does Wanderlust follow RESTful routing?**
- **Short Answer:** REST (Representational State Transfer) maps standard HTTP verbs (`GET`, `POST`, `PUT`, `DELETE`) to resource URLs (`/listings`, `/listings/:id`).
- **Simple Explanation:** Instead of URLs like `/deleteListing?id=1`, we send a `DELETE` request to `/listings/1`.
- **Wanderlust Example:** `routes/listing.js` uses `GET /listings`, `POST /listings`, `GET /listings/:id`, `PUT /listings/:id`, `DELETE /listings/:id`.
- **Follow-Up:** *Why are `/listings/new` and `/listings/:id` ordered with `/new` first?* (If `/:id` came first, Express would treat `"new"` as a listing ID.)

**Q37. Why do we need `method-override` for `PUT` and `DELETE`?**
- **Short Answer:** Standard HTML `<form>` elements only support `GET` and `POST` methods; `method-override` intercepts `?_method=PUT` or `?_method=DELETE` and rewrites `req.method`.
- **Simple Explanation:** A bridge that lets plain HTML forms trigger RESTful `PUT` and `DELETE` routes.
- **Wanderlust Example:** `app.use(methodOverride("_method"))` and `action="/listings/<%=listing._id%>?_method=PUT"` in `edit.ejs`.
- **Follow-Up:** *How would you send `PUT` or `DELETE` without `method-override`?* (Using JavaScript `fetch()` or `axios`.)

**Q38. Explain the difference between `PUT` and `PATCH`. Which does Wanderlust use?**
- **Short Answer:** `PUT` replaces an entire resource, while `PATCH` applies a partial update. Wanderlust uses `PUT` (`PUT /listings/:id`).
- **Simple Explanation:** `edit.ejs` submits all listing fields (`title`, `description`, `price`, `country`, `location`), so `PUT` is used.
- **Wanderlust Example:** `routes/listing.js` line 15.
- **Follow-Up:** *If you only wanted to update a listing's price via an API, which verb would be better?* (`PATCH`.)

**Q39. Why are review routes nested under `/listings/:id/reviews`?**
- **Short Answer:** Because a review cannot exist independently—it belongs to a specific listing, so its URL reflects that parent-child hierarchy.
- **Simple Explanation:** Restfully expresses "the reviews of listing `:id`".
- **Wanderlust Example:** `app.use("/listings/:id/reviews", reviewsRouter)` in `app.js`.
- **Follow-Up:** *What is the full URL to delete a review?* (`DELETE /listings/:id/reviews/:reviewId`.)

**Q40. What is the difference between `req.params`, `req.query`, and `req.body`?**
- **Short Answer:** `req.params` holds URL path parameters (`:id`), `req.query` holds `?key=val` query strings, and `req.body` holds parsed POST/PUT form or JSON payloads.
- **Simple Explanation:** Path = which resource; Query = filters/overrides; Body = form data.
- **Wanderlust Example:** `req.params.id` in `showListing`, `?_method=PUT` (query), and `req.body.listing` in `createListing`.
- **Follow-Up:** *Which middleware populates `req.body`?* (`express.urlencoded()` or `express.json()`.)

**Q41. Why do `POST` routes end with `res.redirect()` instead of `res.render()`?**
- **Short Answer:** This is the Post/Redirect/Get (PRG) pattern, which prevents duplicate form submissions if the user refreshes the browser.
- **Simple Explanation:** Refreshing after `res.render()` re-sends the `POST` request; refreshing after `res.redirect()` just re-fetches the `GET` page.
- **Wanderlust Example:** `createListing` redirects to `/listings`; `createReview` redirects to `/listings/${listing.id}`.
- **Follow-Up:** *How do we show a success message across a redirect?* (Using `connect-flash` stored in the session.)

**Q42. What does `res.status(statusCode).render(...)` do in the error handler?**
- **Short Answer:** It sets the HTTP response status code (e.g., `400`, `404`, `500`) and renders the `error.ejs` page with the error details.
- **Simple Explanation:** Tells both the browser (via status code) and the user (via HTML) that something went wrong.
- **Wanderlust Example:** `app.js` line 118.
- **Follow-Up:** *Why shouldn't `err.stack` be rendered in production?* (Stack traces leak internal file paths and implementation details; `error.ejs` comments out `err.stack`.)

---

### Category 7: MVC and EJS (Q43–Q49)

**Q43. What is EJS and how does it prevent XSS by default?**
- **Short Answer:** EJS is an HTML templating engine; its `<%= %>` tag automatically HTML-escapes special characters like `<` and `>` into `&lt;` and `&gt;`.
- **Simple Explanation:** If a user types `<script>alert(1)</script>` as a listing title, EJS prints it as harmless text instead of executing it.
- **Wanderlust Example:** `<%= listing.title %>` in `show.ejs` and `index.ejs`.
- **Follow-Up:** *When do we use `<%- %>` instead of `<%= %>`?* (Only for trusted HTML like partials `<%- include(...) %>` and `<%- body %>`.)

**Q44. How does `ejs-mate` improve upon plain EJS?**
- **Short Answer:** `ejs-mate` adds `layout()` support so every page can wrap itself in a shared `boilerplate.ejs` without duplicating `<head>`, navbar, and footer includes.
- **Simple Explanation:** Plain EJS only has `include()`; `ejs-mate` gives you master page layouts.
- **Wanderlust Example:** `app.engine("ejs", ejsMate)` in `app.js` and `<% layout('/layouts/boilerplate') %>` in views.
- **Follow-Up:** *Where does the child view's HTML get injected inside `boilerplate.ejs`?* (At `<%- body %>`.)

**Q45. How do controllers pass data to EJS views?**
- **Short Answer:** By passing an object as the second argument to `res.render(viewPath, dataObject)`, or via `res.locals`.
- **Simple Explanation:** Keys in that object become variables inside the `.ejs` file.
- **Wanderlust Example:** `res.render("listings/show.ejs", { listing })` makes `listing` available in `show.ejs`.
- **Follow-Up:** *Why don't we pass `currentUser` explicitly in `res.render`?* (Because `app.js` sets `res.locals.currentUser = req.user` globally.)

**Q46. How does the navbar know whether to show "Login/Sign up" or "Log out"?**
- **Short Answer:** `views/includes/navbar.ejs` checks `<% if (!currentUser) { %>` vs `<% if (currentUser) { %>`.
- **Simple Explanation:** `currentUser` is `req.user` (set by Passport when logged in, `undefined` when logged out).
- **Wanderlust Example:** `views/includes/navbar.ejs` lines 14–21.
- **Follow-Up:** *What happens if `res.locals.currentUser` middleware is removed from `app.js`?* (EJS throws `ReferenceError: currentUser is not defined`.)

**Q47. How does `views/includes/flash.ejs` check if a flash message exists?**
- **Short Answer:** It checks `if (success && success.length)` and `if (error && error.length)` because `req.flash()` returns an array (`[]` when empty).
- **Simple Explanation:** An empty array `[]` is truthy in JavaScript, so checking `.length` prevents rendering empty Bootstrap alert boxes on every page.
- **Wanderlust Example:** `views/includes/flash.ejs` lines 1 and 13.
- **Follow-Up:** *Why did we remove `<%=success%>` from `index.ejs` in Phase 1?* (`boilerplate.ejs` already included `flash.ejs`, causing duplicate output.)

**Q48. How are prices formatted in `index.ejs` and `show.ejs`?**
- **Short Answer:** Using JavaScript's `listing.price.toLocaleString("en-IN")` to format numbers with Indian comma grouping (e.g., `1,500`).
- **Simple Explanation:** Makes prices human-readable.
- **Wanderlust Example:** `index.ejs` guards with `listing.price ? listing.price.toLocaleString("en-IN") : "N/A"`, whereas `show.ejs` calls `listing.price.toLocaleString("en-IN")` directly.
- **Follow-Up:** *What happens in `show.ejs` if `listing.price` is `null` or `undefined`?* (It would throw a `TypeError: Cannot read properties of null`.)

**Q49. How does Starability work in `show.ejs`?**
- **Short Answer:** `starability-slot` uses styled radio inputs (`name="review[rating]"`) for submitting 1–5 stars, and `starability-result` uses `data-rating="<%= review.rating %>"` CSS rules to display filled stars.
- **Simple Explanation:** Pure CSS sprite/background-position styling on top of accessible HTML radio buttons—no JavaScript required.
- **Wanderlust Example:** `public/css/rating.css` + `views/listings/show.ejs` lines 39–53 and 82–84.
- **Follow-Up:** *Why does `#no-rate` have `value="1" checked`?* (So submitting without clicking a star defaults to 1, satisfying Joi's `min(1)` rule.)

---

### Category 8: Middleware and Validation (Q50–Q56)

**Q50. What are the 4 arguments of an Express error-handling middleware?**
- **Short Answer:** `(err, req, res, next)`. Express identifies error-handling middleware specifically by its 4-parameter function signature.
- **Simple Explanation:** Normal middleware has 3 parameters `(req, res, next)`; adding `err` first tells Express "only run this when an error is passed to `next(err)`".
- **Wanderlust Example:** `app.js` line 115.
- **Follow-Up:** *What happens if you omit `next` from `(err, req, res, next)`?* (Express treats it as a 3-argument normal middleware where `err` becomes `req`, breaking error handling!)

**Q51. Why do we need both client-side (Bootstrap) and server-side (Joi) validation?**
- **Short Answer:** Client-side validation improves UX with instant feedback, while server-side validation enforces data integrity and security because client checks can be bypassed.
- **Simple Explanation:** Anyone can send raw HTTP requests with `curl` or Postman, completely skipping the browser form.
- **Wanderlust Example:** `public/js/script.js` handles `.needs-validation`; `middleware.js` runs `validateListing` and `validateReview` using `schema.js`.
- **Follow-Up:** *What HTTP status code does `validateListing` return on invalid input?* (`400 Bad Request` via `ExpressError(400, errMsg)`.)

**Q52. How does `wrapAsync` work?**
- **Short Answer:** `wrapAsync` is a higher-order function that takes an `async` function `fn` and returns a middleware function executing `fn(req, res, next).catch(next)`.
- **Simple Explanation:** Instead of writing `try { ... } catch (err) { next(err); }` in every controller, `wrapAsync` wraps it once.
- **Wanderlust Example:** `utils/wrapAsync.js`, used across `routes/listing.js`, `routes/reviews.js`, and `routes/user.js`.
- **Follow-Up:** *Why does `users.signup` in `controllers/users.js` still have a `try/catch`?* (To catch duplicate-username registration errors, flash the message, and redirect back to `/signup` instead of showing the generic `error.ejs` page.)

**Q53. What is `ExpressError` and why extend `Error`?**
- **Short Answer:** `ExpressError` extends JavaScript's built-in `Error` class to attach an HTTP `statusCode` alongside `message`.
- **Simple Explanation:** Built-in `Error` only has `message` and `stack`; our error middleware needs `statusCode` (like `400` or `404`).
- **Wanderlust Example:** `utils/ExpressError.js`.
- **Follow-Up:** *What happens in `app.js` if a non-`ExpressError` (without `statusCode`) reaches the error handler?* (`statusCode` defaults to `500`.)

**Q54. How does `validateListing` extract error messages from Joi?**
- **Short Answer:** `const { error } = ListingSchema.validate(req.body);` and if `error` exists, it maps `error.details.map(el => el.message).join(",")`.
- **Simple Explanation:** Converts Joi's array of validation failure objects into one readable error string.
- **Wanderlust Example:** `middleware.js` lines 66–78.
- **Follow-Up:** *By default, does Joi stop at the first error or return all errors?* (By default `abortEarly: true` stops at the first error unless `{ abortEarly: false }` is passed.)

**Q55. What is `connect-flash` and how does it work under the hood?**
- **Short Answer:** `connect-flash` stores temporary messages in `req.session.flash` and automatically deletes them as soon as they are read once.
- **Simple Explanation:** A "read-once" sticky note attached to the user's session so messages survive a redirect and vanish on the next refresh.
- **Wanderlust Example:** `req.flash("success", "New Listing Created!")` in `controllers/listings.js`.
- **Follow-Up:** *Why must `app.use(session(...))` be registered before `app.use(flash())`?* (Flash reads and writes to `req.session`.)

**Q56. What happens if a route parameter `:id` is not a valid 24-character hex MongoDB ObjectId?**
- **Short Answer:** Mongoose throws a `CastError`, which `wrapAsync` forwards to the error middleware, rendering `error.ejs` with a 500 status code.
- **Simple Explanation:** MongoDB cannot cast `"abc"` into an `ObjectId`.
- **Wanderlust Example:** Visiting `/listings/invalid-id` hits `Listing.findById("invalid-id")`.
- **Follow-Up:** *How could you handle `CastError` more gracefully?* (Check `mongoose.Types.ObjectId.isValid(id)` or handle `err.name === "CastError"` with status `400` / flash + redirect.)

---

### Category 9: JavaScript and Asynchronous Programming (Q57–Q63)

**Q57. Explain `async/await` vs Promises (`.then/.catch`).**
- **Short Answer:** `async/await` is syntactic sugar over Promises that lets asynchronous code be written in a clean, sequential style.
- **Simple Explanation:** `await` pauses the execution of that `async` function until the Promise resolves, without blocking the main Node.js thread.
- **Wanderlust Example:** Controllers use `async/await` (`await listing.save()`), while `app.js` uses `main().then(...).catch(...)` for DB connection.
- **Follow-Up:** *What does an `async` function always return?* (A `Promise`.)

**Q58. What is destructuring in JavaScript? Give an example from Wanderlust.**
- **Short Answer:** Destructuring unpacks properties from objects or elements from arrays into distinct variables.
- **Simple Explanation:** Shorter, cleaner syntax than `req.params.id` or `err.statusCode` repeated everywhere.
- **Wanderlust Example:** `const { id, reviewId } = req.params;` in `controllers/reviews.js` and `let { statusCode = 500, message = "Something went wrong" } = err;` in `app.js`.
- **Follow-Up:** *What does `statusCode = 500` do in that destructuring?* (Sets a default value if `err.statusCode` is `undefined`.)

**Q59. What is the spread operator (`...`) and where is it used in your project?**
- **Short Answer:** The spread operator expands iterable or object properties into a new array or object.
- **Simple Explanation:** Used to clone objects while adding or overriding properties.
- **Wanderlust Example:** `init/index.js` uses `initData.data.map((obj) => ({ ...obj, owner: ... }))` to attach an `owner` to every sample listing.
- **Follow-Up:** *Does `{ ...obj }` perform a shallow or deep copy?* (Shallow copy.)

**Q60. What is a higher-order function? Give an example from Wanderlust.**
- **Short Answer:** A function that accepts another function as an argument and/or returns a function.
- **Simple Explanation:** Lets you wrap behavior (like error catching) around any function.
- **Wanderlust Example:** `wrapAsync` in `utils/wrapAsync.js` takes `fn` and returns `function(req, res, next)`.
- **Follow-Up:** *Are `.map()` and `.forEach()` also higher-order functions?* (Yes—used in `middleware.js` and `public/js/script.js`.)

**Q61. Why does `public/js/script.js` wrap its code in `(() => { ... })()`?**
- **Short Answer:** That is an IIFE (Immediately Invoked Function Expression) used to avoid polluting the global browser `window` scope and enable `'use strict'`.
- **Simple Explanation:** Keeps variables like `forms` private to that script.
- **Wanderlust Example:** `public/js/script.js` lines 1–18.
- **Follow-Up:** *Why use `Array.from(forms)` on `document.querySelectorAll()`?* (`querySelectorAll` returns a `NodeList`; `Array.from` ensures full Array methods.)

**Q62. In `controllers/reviews.js`, `newReview.save()` and `listing.save()` are awaited sequentially. Could they be run differently?**
- **Short Answer:** Yes, since `listing.reviews.push(newReview)` only needs `newReview._id` (generated synchronously on `new Review()`), `Promise.all([newReview.save(), listing.save()])` could run them in parallel.
- **Simple Explanation:** Sequential `await` waits for the first save before starting the second; `Promise.all` runs both DB writes concurrently.
- **Wanderlust Example:** `controllers/reviews.js` lines 15–16.
- **Follow-Up:** *What is the downside of `Promise.all` if one save fails?* (You could end up with a saved review not referenced by the listing unless wrapped in a MongoDB transaction.)

**Q63. Why is `Date.now()` vs `Date.now` an important distinction in Mongoose schemas?**
- **Short Answer:** Passing `Date.now()` (with parentheses) evaluates the timestamp once when the server boots, whereas passing `Date.now` (function reference) evaluates it each time a document is created.
- **Simple Explanation:** Functions without `()` are callbacks; with `()`, they execute immediately.
- **Wanderlust Example:** `models/review.js` line 13 currently has `default: Date.now()`, which should be `default: Date.now`.
- **Follow-Up:** *How would you fix that without breaking existing data?* (Change `Date.now()` to `Date.now` in `models/review.js`.)

---

### Category 10: Deployment and Security (Q64–Q70)

**Q64. How does Wanderlust switch between local MongoDB and MongoDB Atlas?**
- **Short Answer:** Through environment variable fallback: `const dbUrl = process.env.ATLASDB_URL || process.env.MONGO_URL || MONGO_URL;`.
- **Simple Explanation:** In production, `ATLASDB_URL` is set; locally without `.env`, it seamlessly falls back to `127.0.0.1:27017`.
- **Wanderlust Example:** `app.js` line 14 and `init/index.js` line 10.
- **Follow-Up:** *Why shouldn't `ATLASDB_URL` be hardcoded in `app.js`?* (Exposing DB credentials in Git lets anyone read/delete your database.)

**Q65. What is `.gitignore` and what happens if you commit `.env` by mistake?**
- **Short Answer:** `.gitignore` tells Git which files to exclude from tracking. If `.env` is committed, deleting it in a later commit does NOT remove it from Git history—you must rotate the credentials immediately.
- **Simple Explanation:** Git remembers every past commit, so secrets once pushed to GitHub are considered compromised.
- **Wanderlust Example:** `.gitignore` ignores `.env`, while `.env.example` documents required keys with bracketed placeholders.
- **Follow-Up:** *How did we verify `.env` wasn't tracked in this repo?* (`git ls-files --error-unmatch .env` and `git log --all --full-history -- ".env*"`.)

**Q66. What is `render.yaml`?**
- **Short Answer:** A Render Blueprint (Infrastructure-as-Code) YAML file defining the web service type, runtime, build/start commands, and environment variable keys.
- **Simple Explanation:** Automates Render service configuration directly from the Git repository.
- **Wanderlust Example:** `render.yaml` specifies `buildCommand: npm install`, `startCommand: node app.js`, and `NODE_ENV: production`.
- **Follow-Up:** *Why is `ATLASDB_URL` marked `sync: false` in `render.yaml`?* (So Render prompts for the secret in its dashboard instead of storing it in the YAML file.)

**Q67. Why did GitHub Secret Scanning trigger on `DEPLOYMENT.md` earlier, and how was it fixed?**
- **Short Answer:** An example URI containing `wanderlust_user:your_password@cluster0...` matched GitHub's MongoDB credential regex; replacing it with `<DB_USERNAME>:<DB_PASSWORD>@<CLUSTER_NAME>` fixed the false positive.
- **Simple Explanation:** Automated scanners flag anything shaped like `user:password@host` unless clearly marked as bracketed placeholders.
- **Wanderlust Example:** Fixed in commit `feef79d`.
- **Follow-Up:** *Should you ever ignore a secret alert without auditing Git history?* (No—always check `git log -p` first to confirm no real secret was ever committed.)

**Q68. What security headers or protections are currently missing in Wanderlust?**
- **Short Answer:** `helmet` (HTTP security headers), `express-rate-limit` (brute-force protection on `/login`), `csurf`/CSRF protection, NoSQL injection sanitization, and `cookie.secure: true` in production.
- **Simple Explanation:** The app has core auth, validation, and `httpOnly` cookies, but lacks production-hardening middleware.
- **Wanderlust Example:** `app.js` has `httpOnly: true` but not `secure: process.env.NODE_ENV === "production"` on `sessionOptions.cookie`.
- **Follow-Up:** *How does NoSQL injection work against Mongoose?* (Sending `{"$ne": null}` in JSON/query fields can bypass naive `.find()` filters if input isn't validated as a string.)

**Q69. Why is `saveUninitialized: true` in `sessionOptions` worth reviewing?**
- **Short Answer:** `saveUninitialized: true` creates and stores a session in MongoDB for every single anonymous visitor, even if they never log in or trigger a flash message.
- **Simple Explanation:** Setting `saveUninitialized: false` saves database storage and only creates sessions when data (like Passport login or flash) is stored.
- **Wanderlust Example:** `app.js` line 67 currently has `saveUninitialized: true`.
- **Follow-Up:** *What does `resave: false` do?* (Prevents saving the session back to MongoStore if nothing in `req.session` was modified during the request.)

**Q70. What happens if `process.env.SECRET` is missing in production?**
- **Short Answer:** In `app.js`, it falls back to `"mysupersecretcode"`, which is a weak, publicly visible fallback string in the repo.
- **Simple Explanation:** If an attacker knows the session secret, they can forge session cookies. In strict production, missing `SECRET` should throw an error or always be set in Render.
- **Wanderlust Example:** `app.js` lines 53 and 65.
- **Follow-Up:** *Why is a fallback acceptable for local dev but dangerous in production?* (Local dev isn't exposed to the internet; production is.)

---

### Category 11: Practical Scenario-Based Questions (Q71–Q77)

**Q71. Scenario: A user logs in, and then 2 hours later Render restarts the server. Will the user be logged out?**
- **Short Answer:** No, because sessions are persisted in MongoDB Atlas via `connect-mongo`, and the browser's `connect.sid` cookie has a 7-day `maxAge`.
- **Simple Explanation:** When Render boots back up, it reads the existing session from MongoDB Atlas.
- **Wanderlust Example:** `MongoStore.create({ mongoUrl: dbUrl, ... })` in `app.js`.
- **Follow-Up:** *What if `MongoStore` wasn't used?* (Everyone would be logged out immediately on restart.)

**Q72. Scenario: A malicious user inspects the HTML, sees the Edit/Delete buttons are hidden, and manually sends a `DELETE /listings/123?_method=DELETE` request using `curl`. What happens?**
- **Short Answer:** First `isLoggedIn` checks authentication; if they are logged in as a different user, `isOwner` checks `listing.owner.equals(req.user._id)`, flashes `"You don't have permission"`, and redirects without deleting anything.
- **Simple Explanation:** UI hiding is for UX; server middleware is for actual security.
- **Wanderlust Example:** `routes/listing.js` line 16 + `middleware.js` lines 27–42.
- **Follow-Up:** *What if the listing ID doesn't exist?* (`isOwner` catches `!listing`, flashes `"Listing not found"`, and redirects to `/listings`.)

**Q73. Scenario: A user submits a review with an empty comment by bypassing Bootstrap validation in DevTools. What happens?**
- **Short Answer:** `validateReview` runs `reviewSchema.validate(req.body)` on the server, detects `comment` is required, and throws `ExpressError(400, ...)` which renders `error.ejs`.
- **Simple Explanation:** Joi catches it before it ever reaches MongoDB.
- **Wanderlust Example:** `routes/reviews.js` line 14 + `schema.js` lines 13–18.
- **Follow-Up:** *What if they also pass `rating: 10`?* (Joi rejects it because `.max(5)` is enforced.)

**Q74. Scenario: You seeded 29 listings with `node init/index.js` and then clicked one of them. What could break on `show.ejs` if `listing.owner` doesn't match a real User?**
- **Short Answer:** `listing.owner` populates as `null`, and `show.ejs` line 12 accesses `listing.owner.username`, which would throw `TypeError: Cannot read properties of null (reading 'username')`.
- **Simple Explanation:** `init/index.js` assigns a hardcoded `SEED_OWNER_ID` fallback; if that user isn't in the `users` collection, `.populate("owner")` returns `null`.
- **Wanderlust Example:** `show.ejs` line 12 (`<%= listing.owner.username %>`) vs line 76 (`<%= review.author ? review.author.username : "Former User" %>`).
- **Follow-Up:** *How would you fix `show.ejs` line 12?* (Add a null check: `listing.owner ? listing.owner.username : "Unknown"`.)

**Q75. Scenario: A user tries to visit `/listings/new` while logged out, then logs in. Where do they land?**
- **Short Answer:** They land back on `/listings/new` automatically.
- **Simple Explanation:** `isLoggedIn` saves `/listings/new` in `req.session.redirectUrl`, `saveRedirectUrl` preserves it in `res.locals.redirectUrl`, and `users.login` redirects there.
- **Wanderlust Example:** `middleware.js` lines 7–24 + `controllers/users.js` lines 31–35.
- **Follow-Up:** *What bug happens if a logged-out user clicks the Delete button on a review or listing (`POST ...?_method=DELETE`) and then logs in?* (Redirecting via `GET` to `/listings/:id/reviews/:reviewId?_method=DELETE` after login would hit a 404 because there is no `GET` route for that URL!)

**Q76. Scenario: Your MongoDB Atlas cluster is temporarily unreachable when someone visits `/listings`. What happens?**
- **Short Answer:** `Listing.find({})` rejects, `wrapAsync` catches the error and passes it to the Express error handler, which renders `error.ejs` with status `500` instead of crashing the Node process.
- **Simple Explanation:** `wrapAsync` prevents unhandled promise rejections from taking down the server.
- **Wanderlust Example:** `wrapAsync(listings.index)` -> `app.use((err, req, res, next) => ...)`.
- **Follow-Up:** *What happens to `MongoStore` if Atlas drops?* (`store.on("error", ...)` logs `"ERROR in MONGO SESSION STORE"`.)

**Q77. Scenario: How would you add image upload (using Multer + Cloudinary) without breaking existing listings?**
- **Short Answer:** Add `multer` and `multer-storage-cloudinary` middleware to `POST /listings` and `PUT /listings/:id`, add `enctype="multipart/form-data"` and `<input type="file">` to `new.ejs`/`edit.ejs`, and store `req.file.path` and `req.file.filename` in `listing.image`.
- **Simple Explanation:** The `Listing` schema already has `{ url, filename }` specifically structured for this!
- **Wanderlust Example:** `models/listing.js` lines 11–21 already mirror Cloudinary's `{ url, filename }` structure.
- **Follow-Up:** *Why must `enctype="multipart/form-data"` be added to the form?* (`express.urlencoded` cannot parse binary file uploads.)

---

### Category 12: Deep Technical Cross-Questioning (Q78–Q84)

**Q78. Why does `show.ejs` still use `listing.owner.username` without a null check, while `review.author` has one?**
- **Short Answer:** `review.author` was guarded with a ternary (`review.author ? review.author.username : "Former User"`), whereas `listing.owner` assumed every listing always has an existing owner document—which is a potential bug for seeded data.
- **Simple Explanation:** Good catch in code review: defensive null checking should be applied to `listing.owner` too.
- **Wanderlust Example:** `views/listings/show.ejs` line 12 vs line 76.
- **Follow-Up:** *How does `isOwner` behave if `listing.owner` is `null`?* (`listing.owner.equals(...)` would throw a `TypeError`.)

**Q79. Why did `edit.ejs` use `type="text"` for `price` while `new.ejs` had no `type` attribute, and how does Joi still validate it as a number?**
- **Short Answer:** HTML form inputs always send strings in `req.body` (e.g., `"1500"`), and Joi's `Joi.number()` automatically coerces numeric strings into numbers during validation.
- **Simple Explanation:** Joi converts `"1500"` -> `1500` by default (`convert: true`), and rejects `"abc"` with a `400` error.
- **Wanderlust Example:** `schema.js` line 8 (`price: Joi.number().required().min(0)`).
- **Follow-Up:** *What happens if you pass `convert: false` to Joi?* (Every form submission would fail because `req.body` values from URL-encoded forms are strings.)

**Q80. In `controllers/listings.js`, `createListing` and `destroyListing` redirect to `/listings`, while `updateListing` redirects to `/listings/${id}`. Why?**
- **Short Answer:** After updating a specific listing, the user wants to immediately see their updated changes on the detail page; after deleting it, that detail page no longer exists so `/listings` is the only valid destination.
- **Simple Explanation:** Standard UX best practice for CRUD flows.
- **Wanderlust Example:** `controllers/listings.js` lines 48, 55, 62.
- **Follow-Up:** *Could `createListing` redirect to `/listings/${listing._id}` instead?* (Yes, `listing._id` is available right after `await listing.save()`.)

**Q81. Is `cookie-parser` actually needed in `app.js` right now?**
- **Short Answer:** No—`express-session` (`>= 1.5.0`) reads and writes cookies directly on `req.headers.cookie` without needing `cookie-parser`, and no route in Wanderlust reads `req.cookies`.
- **Simple Explanation:** It's harmless legacy/boilerplate middleware left in `app.js`, and removing it wouldn't break sessions.
- **Wanderlust Example:** `app.js` lines 21 and 32.
- **Follow-Up:** *When WOULD you need `cookie-parser`?* (If you wanted to read custom non-session cookies via `req.cookies` or signed cookies via `req.signedCookies`.)

**Q82. Why does `app.js` require `passportLocalMongoose = require("passport-local-mongoose").default` when `app.js` doesn't use that variable?**
- **Short Answer:** It's an unused import in `app.js` (line 28); `passport-local-mongoose` is actually used in `models/user.js`.
- **Simple Explanation:** `User.authenticate()` in `app.js` comes from the plugin attached in `models/user.js`, so `app.js` doesn't need to import `passport-local-mongoose` directly.
- **Wanderlust Example:** `app.js` line 28 vs `models/user.js` line 3.
- **Follow-Up:** *What tool catches unused imports automatically?* (ESLint with `no-unused-vars`.)

**Q83. How does `Express` know how to serve `views/listings/index.ejs` when you write `res.render("listings/index.ejs")`?**
- **Short Answer:** Because `app.set("view engine", "ejs")` and `app.set("views", path.join(__dirname, "views"))` tell Express where to look and which engine to use.
- **Simple Explanation:** Express resolves `"listings/index.ejs"` relative to the `views/` folder.
- **Wanderlust Example:** `app.js` lines 44–46.
- **Follow-Up:** *What happens if you omit `.ejs` and write `res.render("listings/index")`?* (It still works because `view engine` is set to `"ejs"`.)

**Q84. If two users edit the same listing at the exact same time, how does `updateListing` behave?**
- **Short Answer:** Last-write-wins (`findByIdAndUpdate` overwrites the fields with whichever request arrives second).
- **Simple Explanation:** There is no optimistic locking (`__v` version check) enforced on updates.
- **Wanderlust Example:** `controllers/listings.js` line 53.
- **Follow-Up:** *How could you prevent lost updates?* (Check Mongoose's `__v` version key or use `optimisticConcurrency: true` on the schema.)

---

## 13. Interview Risk Assessment

### 1. Common Resume Claims That Need Strong Justification
*(Note: Your external resume file outside this workspace was not inspected; below are the standard claims for a Wanderlust/MERN-style project mapped against what is actually in this repo.)*
- **If your resume says "MERN Stack":** Be ready to clarify that this project uses **MongoDB, Express, Node.js, and EJS (SSR)**—*not* React. Never claim React is in Wanderlust; explain why EJS SSR was chosen here and how you'd build a React frontend on top of a JSON API if asked.
- **If your resume says "Image Upload / Cloudinary":** **Not implemented** in this codebase (`models/listing.js` has `{ url, filename }` ready, but `multer` and `cloudinary` are not installed). State honestly that the schema is prepared for it and default Unsplash URLs are currently used.
- **If your resume says "Maps / Geocoding / Search Filters":** **Not implemented** in this repository. Do not claim them.
- **If your resume says "Production Deployment / Cloud Database":** **Verified**—you have `connect-mongo`, `dotenv`, `trust proxy`, `render.yaml`, `DEPLOYMENT.md`, and live MongoDB Atlas seeding.

### 2. Incomplete or Missing Features (Be Honest If Asked)
1. **Listing image input:** `new.ejs` and `edit.ejs` have no image URL or file upload input.
2. **Footer links:** `/Privacy` and `/Terms` in `views/includes/footer.ejs` have no route handlers (they trigger 404).
3. **Search, category filters, maps, and bookings:** Not implemented.
4. **Automated tests:** `package.json` `"test"` script is still the default placeholder (`exit 1`).

### 3. Security Weaknesses in the Current Codebase
1. **`cookie.secure` not enabled in production:** `sessionOptions.cookie` in `app.js` has `httpOnly: true` but lacks `secure: process.env.NODE_ENV === "production"`.
2. **Weak `SECRET` fallback:** `process.env.SECRET || "mysupersecretcode"`—if `SECRET` is ever omitted in production, the hardcoded fallback is used.
3. **`saveUninitialized: true`:** Stores empty sessions in MongoDB for every unauthenticated visitor.
4. **Missing production hardening packages:** No `helmet` (security headers), no `express-rate-limit` (brute-force protection on `/login` and `/signup`), no CSRF tokens, and no NoSQL injection sanitization (`express-mongo-sanitize`).
5. **`User.email` is not `unique: true`:** Multiple accounts can register with the same email (only `username` is unique via `passport-local-mongoose`).

### 4. Architectural & Code Limitations
- **Null-pointer risks on `show.ejs`:** `listing.owner.username` (line 12) and `listing.price.toLocaleString("en-IN")` (line 14) lack null guards if `owner` or `price` is missing.
- **Mongoose `CastError` returns 500:** Invalid ObjectIds in `/listings/:id` render a `500` error page instead of `400` or `404`.
- **`Date.now()` in `models/review.js`:** Evaluates once at startup instead of `Date.now` per document.
- **Unreachable `isOwner` guard if `listing.owner` is null:** `listing.owner.equals(...)` in `middleware.js` assumes `listing.owner` is always defined.

### 5. Questions Most Likely to Expose Gaps
1. *"Show me how `saveRedirectUrl` works—why couldn't you just read `req.session.redirectUrl` inside `users.login`?"*
2. *"Your `Listing` schema has `image: { url, filename }`, so where is Multer/Cloudinary in `package.json`?"*
3. *"What happens when someone visits `/listings/123` (an invalid ObjectId)?"*
4. *"Why did you use `res.locals` instead of passing `currentUser` to every `res.render()`?"*
5. *"How does `method-override` work, and why do HTML forms need it?"*

### 6. Top 5 Things to Revise First Before Your Interview
1. **The Middleware Pipeline in `app.js`:** Memorize the exact order (`urlencoded` -> `methodOverride` -> `session` -> `flash` -> `passport` -> `res.locals` -> routers -> 404 -> 4-arg error handler) and *why* order matters.
2. **Auth & Authz Flow:** Know `User.register()`, `passport.authenticate("local")`, `saveRedirectUrl`, `isLoggedIn`, `isOwner`, and `isReviewAuthor`.
3. **Database Relationships & Cascade Delete:** Be able to draw the 3-model ER diagram (`User`, `Listing`, `Review`), explain nested `populate()`, and explain the `post("findOneAndDelete")` hook.
4. **Error Handling:** Explain `wrapAsync`, `ExpressError`, Joi validation (`schema.js`), and why both client and server validation are needed.
5. **Honest Scope Awareness:** Know clearly what is implemented vs. what is not (no React, no Cloudinary upload yet, no maps/booking), and be ready to explain how you *would* add them cleanly.
