# Feature Flow: Auth (Register + Login)
> Plain-English spec. No code. Claude reads this before implementing anything.

---

## 1. Register

### Happy Path
1. User navigates to `/register`
2. Sees form: Full Name, Email, Password, Confirm Password + Submit button
3. User fills in all fields and submits
4. Frontend validates (see rules below)
5. POST `/api/v1/auth/register` is called
6. Backend creates user, returns access token + refresh token
7. Tokens are stored (see Token Storage section)
8. User is redirected to `/` (home/product listing)

### Validation Rules (Frontend — before hitting the API)
- Full Name: required, min 2 chars
- Email: required, valid email format
- Password: required, min 8 chars
- Confirm Password: must match Password exactly
- Show inline error under each field that fails

### Backend Rules
- If email already exists → return 409 Conflict: "An account with this email already exists"
- Password is hashed with bcrypt before storing — never store plain text
- Never return the hashed password in any response

### Edge Cases
| Scenario | Expected Behavior |
|---|---|
| Email already registered | Show error under email field: "This email is already in use" |
| Network error / server down | Show toast: "Something went wrong, please try again" |
| User submits twice quickly (double-click) | Disable submit button after first click until response returns |
| User navigates to /register while already logged in | Redirect to `/` immediately |

---

## 2. Login

### Happy Path
1. User navigates to `/login`
2. Sees form: Email, Password + Login button + link "Don't have an account? Register"
3. User fills in credentials and submits
4. Frontend validates (fields not empty)
5. POST `/api/v1/auth/login` is called
6. Backend verifies credentials, returns access token + refresh token
7. Tokens stored (see Token Storage section)
8. User is redirected to wherever they came from (or `/` if no prior page)

### Edge Cases
| Scenario | Expected Behavior |
|---|---|
| Wrong email or password | Show generic error: "Invalid email or password" (never say which one is wrong) |
| Empty fields | Inline validation before API call: "This field is required" |
| Network error | Toast: "Something went wrong, please try again" |
| Already logged in | Redirect to `/` immediately |
| Account doesn't exist | Same generic error as wrong password (security — don't reveal if email exists) |

---

## 3. Token Storage & Auth State

- **Access token** (expires 15 min): stored in memory (React state / context) — NOT in localStorage
- **Refresh token** (expires 7 days): stored in an `httpOnly` cookie — inaccessible to JavaScript
- On app load: if refresh cookie exists → silently call `/api/v1/auth/refresh` to get a new access token
- If refresh fails → treat user as logged out, redirect to `/login`

---

## 4. Logout

- User clicks "Logout" (from nav)
- Frontend clears access token from memory
- POST `/api/v1/auth/logout` is called → backend invalidates the refresh token
- Redirect to `/login`

---

## 5. Silent Token Refresh

- When any API call returns 401 Unauthorized:
  1. Pause the original request
  2. Call `/api/v1/auth/refresh` using the refresh cookie
  3. If successful: retry the original request with the new access token
  4. If refresh also fails: log the user out and redirect to `/login`

---

## 6. API Endpoints Summary

| Method | Endpoint | Auth required | Description |
|---|---|---|---|
| POST | `/api/v1/auth/register` | No | Create account |
| POST | `/api/v1/auth/login` | No | Login, returns tokens |
| POST | `/api/v1/auth/refresh` | No (uses cookie) | Get new access token |
| POST | `/api/v1/auth/logout` | Yes | Invalidate refresh token |

---

## 7. What We Are NOT Building Yet
- Forgot password / reset flow
- Social login (Google, etc.)
- Email verification
- Remember Me checkbox
