# Spec Delta

## Purpose

Defines what the admin's own pages do: how somebody signs in, what they are shown once they have,
and what the console does when the session it was relying on is gone.

## ADDED Requirements

### Requirement: The console lives under `/admin` and the public catalog does not depend on it

The admin console SHALL be served under `/admin`, and SHALL be the only place it is reachable. No
public route SHALL render admin screens, and no public route SHALL require a session.

#### Scenario: The public catalog is unaffected by the console

- **WHEN** `/` and `/produtos/:id` are requested with no session and no cookie
- **THEN** they answer exactly as they did before the console existed

#### Scenario: The console is not reachable outside its prefix

- **WHEN** an admin screen's address is requested without the `/admin` prefix
- **THEN** it does not render as an admin screen

### Requirement: Somebody signs in from the console

The console SHALL present a sign-in form that submits credentials to the sign-in route and, on
success, shows the product list. On failure it SHALL show an error and establish no session. The
sign-in page SHALL be the only admin page that does not require a session to be shown.

#### Scenario: Correct credentials lead to the product list

- **WHEN** the correct credentials are submitted from the sign-in form
- **THEN** the product list is shown

#### Scenario: Incorrect credentials keep the visitor at sign-in

- **WHEN** incorrect credentials are submitted from the sign-in form
- **THEN** an error is shown, no session is established, and the product list is not shown

#### Scenario: The sign-in page needs no session

- **WHEN** the sign-in page is requested with no session
- **THEN** it is shown rather than refused

### Requirement: The console lists every product with its publication state

The console's product list SHALL show every product, whether published or not, and SHALL make each
product's publication state visible, so that the difference between the admin's view and the
visitor's is not something an admin has to remember.

#### Scenario: An unpublished product is listed and marked

- **WHEN** the product list is shown and an unpublished product exists
- **THEN** that product appears, and its publication state is visible

#### Scenario: An empty catalogue says so

- **WHEN** the product list is shown and no product exists
- **THEN** the console says the catalogue is empty rather than showing nothing

### Requirement: A product is registered and changed from the console

The console SHALL offer a form that creates a product and a form that changes one, both submitting
to the admin product routes. A write the API rejects SHALL be reported to the person who made it,
rather than appearing to succeed.

#### Scenario: A product is registered from the console

- **WHEN** the creation form is submitted with values the API accepts
- **THEN** the product list reflects the new product

#### Scenario: A product's publication state is changed from the console

- **WHEN** a product's publication state is changed from the console
- **THEN** the list reflects the change

#### Scenario: A rejected write is reported

- **WHEN** the creation form is submitted with values the API rejects
- **THEN** the rejection is shown to the person who submitted it

### Requirement: A console page whose session is gone returns to sign-in

When a console page is shown and its requests are refused because there is no valid session, the
console SHALL present the sign-in page rather than an error or an empty screen. Because the session
cookie cannot be read by script, the console SHALL determine whether a session exists by asking the
server rather than by inspecting anything stored in the browser.

#### Scenario: A refused request returns to sign-in

- **WHEN** a console page's request is refused for want of a session
- **THEN** the sign-in page is shown

#### Scenario: No session material is readable by script

- **WHEN** the console is inspected in the browser
- **THEN** no session token is found in `localStorage`, `sessionStorage` or any script-readable
  store

#### Scenario: The session is asked about on the server

- **WHEN** the console determines whether a session exists
- **THEN** it does so by asking the server, not by reading a value the browser holds
