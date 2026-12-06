import { IsString, Length } from 'class-validator';

/**
 * The longest username the sign-in route will look up, in characters.
 *
 * There is no column limit behind this — Prisma maps `String` to `text`, so the database would
 * take any length. The bound exists because this is the one unauthenticated route that costs a
 * database read, and a bound on the input is what keeps "how much work can one request ask for?"
 * answerable without reading the schema.
 */
export const MAX_USERNAME_LENGTH = 64;

/**
 * The longest password the sign-in route will verify, in characters.
 *
 * A length bound on a password is normally the wrong thing, and this one is chosen so that it
 * cannot be: 256 characters is far past any passphrase an operator would set in `.env`, and the
 * value it protects is the argon2 verification's cost, which grows with the input. Without it, a
 * request could ask this server to hash an arbitrarily large string on an unauthenticated route.
 *
 * A refusal here is a `400` naming the field, so an operator who somehow exceeds it is told
 * which field and why — not left with a password that silently does not work.
 */
export const MAX_PASSWORD_LENGTH = 256;

/**
 * The sign-in route's only input.
 *
 * `@IsString()` is doing more work than it looks like. `ValidationPipe` runs with `transform`,
 * but Nest does not coerce implicitly, so a JSON number typed into the password field stays a
 * number and fails here rather than reaching `verify` — which is how a client bug becomes a
 * `400` instead of a confusing `401`.
 *
 * Neither field is trimmed or otherwise normalised. Both are compared against stored values
 * character for character, so a DTO that "helpfully" stripped whitespace would accept a password
 * this server did not issue and, worse, reject a legitimate one containing a space.
 */
export class LoginDto {
  @IsString()
  @Length(1, MAX_USERNAME_LENGTH)
  username!: string;

  @IsString()
  @Length(1, MAX_PASSWORD_LENGTH)
  password!: string;
}
