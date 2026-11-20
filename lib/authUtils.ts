// NOTE: This is a lightweight client-side hash used because this demo runs
// entirely against on-device storage (no backend server in this environment).
// It is NOT cryptographically secure. A production deployment must move
// authentication to a real backend with bcrypt/argon2 password hashing,
// HTTPS, and server-issued sessions/JWTs (see SCHEMA.md "Known limitations").
export function hashPassword(pw: string): string {
  let hash = 5381;
  for (let i = 0; i < pw.length; i++) {
    hash = (hash * 33) ^ pw.charCodeAt(i);
  }
  return 'h' + Math.abs(hash).toString(36) + '_' + pw.length;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string): boolean {
  return /^[+]?[0-9\s-]{7,15}$/.test(phone);
}

export function avatarColorFor(seed: string): string {
  const colors = ['#0F766E', '#2563EB', '#7C3AED', '#DC2626', '#F59E0B', '#059669', '#DB2777'];
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return colors[sum % colors.length];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
