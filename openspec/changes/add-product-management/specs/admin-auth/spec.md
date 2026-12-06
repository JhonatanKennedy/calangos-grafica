# Spec Delta

## Purpose

Defines the boundary that protects everything under `/api/admin`: who may reach it, what proves
they may, and what happens to a session that is missing, forged, or no longer valid.

## ADDED Requirements

### Requirement: Every admin route requires a valid session

Every route under `/api/admin` SHALL require a valid session, and SHALL answer `401` without one.
The requirement SHALL be enforced for the whole prefix rather than route by route, so that a route
added later is protected without its author having to do anything.

Exactly one route SHALL be exempt — the route that establishes a session. That exemption SHALL be
the only one, and the set of exempt routes SHALL be readable as data so that a test fails if a
second route is ever added to it.

An unauthenticated request SHALL be rejected before any handler runs, so a protected route cannot
act and then report a failure.

#### Scenario: A protected route is refused without a session

- **WHEN** `GET /api/admin/products` is requested with no cookie
- **THEN** the response is `401`, and no product data is returned

#### Scenario: A protected route is refused with a forged session

- **WHEN** `GET /api/admin/products` is requested with a `token` cookie that this server did not
  issue, or whose signature does not verify
- **THEN** the response is `401`

#### Scenario: A refused request changes nothing

- **WHEN** `POST /api/admin/products` is requested with no cookie and an otherwise valid product
  body
- **THEN** the response is `401`, and the admin product list is unchanged

#### Scenario: An admin path matching no route is still refused

- **WHEN** a path under `/api/admin` that matches no route is requested with no cookie
- **THEN** the response is `401` rather than `404`

#### Scenario: Establishing a session is the only exemption

- **WHEN** the set of routes exempt from the session requirement is read
- **THEN** it is exactly the one route that establishes a session, and nothing else

### Requirement: The session is a token in a cookie scoped to the admin prefix

The session cookie SHALL be named `token`, and SHALL be `HttpOnly`, `Secure`, `SameSite=Lax`, and
scoped to `Path=/api/admin`. The token SHALL be delivered in a cookie and only in a cookie: it
SHALL NOT appear in any response body, and it SHALL NOT be readable by script.

#### Scenario: Signing in sets the documented cookie

- **WHEN** `POST /api/admin/auth/login` succeeds
- **THEN** the response sets a `token` cookie that is `HttpOnly`, `Secure`, `SameSite=Lax`, and
  carries `Path=/api/admin`

#### Scenario: The token is not returned in a body

- **WHEN** `POST /api/admin/auth/login` succeeds
- **THEN** the response body contains no token

#### Scenario: The cookie is scoped away from the public surface

- **WHEN** the session cookie is inspected
- **THEN** its `Path` is `/api/admin`, so a request under `/api/public` does not carry it

### Requirement: Credentials are verified without revealing which part was wrong

Signing in SHALL verify the supplied password against a hash produced with **argon2**, which
`CLAUDE.md` mandates in place of bcrypt. Correct credentials SHALL establish a session; incorrect
credentials SHALL answer `401`.

The answer SHALL NOT reveal whether the username or the password was the part that failed: an
unknown username and a wrong password SHALL produce the same status and the same body.

#### Scenario: Correct credentials establish a session

- **WHEN** the correct username and password are submitted
- **THEN** the response is `200` and sets a session cookie

#### Scenario: A wrong password is refused

- **WHEN** the correct username and a wrong password are submitted
- **THEN** the response is `401`, and no session cookie is set

#### Scenario: An unknown username is refused identically

- **WHEN** a username that does not exist is submitted
- **THEN** the response is `401` with the same body as a wrong password

#### Scenario: No password material is ever returned

- **WHEN** any route under `/api/admin` answers
- **THEN** the response body contains no password and no password hash

### Requirement: Signing in is rate-limited

Repeated sign-in attempts SHALL be rate-limited, so that guessing a password is bounded rather
than unbounded.

#### Scenario: Attempts beyond the limit are refused

- **WHEN** sign-in is attempted with wrong credentials more times than the configured limit allows
  within its window
- **THEN** further attempts are refused with `429`

### Requirement: A session stops being accepted when the account's token version changes

Each issued session SHALL carry the account's token version, and the guard SHALL reject a session
whose version does not match the version stored for that account. Incrementing the stored version
SHALL therefore invalidate every session issued before it, which is what makes a password change
end existing sessions.

The endpoint that changes a password is not part of this change. The version is compared by the
guard, and the invalidation is observable by changing the stored version.

#### Scenario: A session is accepted while the version matches

- **WHEN** a session is obtained and then used
- **THEN** the request is authorized

#### Scenario: An older session is rejected once the version changes

- **WHEN** a session is obtained, the account's stored token version is then incremented, and the
  session is used again
- **THEN** the response is `401`

### Requirement: The signed-in account can be asked about without a body

`GET /api/admin/auth/me` SHALL report the currently signed-in account, and SHALL itself require a
valid session. It exists because the session cookie is `HttpOnly`, so no script can read it and
this route is the only way the admin console can learn whether a session exists.

#### Scenario: The signed-in account is reported

- **WHEN** `GET /api/admin/auth/me` is requested with a valid session
- **THEN** the response is `200` and names the signed-in account

#### Scenario: No session is reported as unauthorized

- **WHEN** `GET /api/admin/auth/me` is requested with no session
- **THEN** the response is `401`

#### Scenario: No password material is reported

- **WHEN** `GET /api/admin/auth/me` answers
- **THEN** its body contains no password and no password hash
