import crypto from 'node:crypto';

// Letters and digits that are easy to read out loud, minus the confusing ones.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// A short code the squad shares around, so nobody has to copy a long id.
export function generateJoinCode() {
  let code = '';
  const bytes = crypto.randomBytes(8);
  for (let index = 0; index < 6; index += 1) {
    code += CODE_ALPHABET[bytes[index] % CODE_ALPHABET.length];
  }
  return code;
}
