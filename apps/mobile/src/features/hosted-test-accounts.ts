export type TestRole = 'admin' | 'landlord';
type Credentials = { email: string; password: string };
type TestAccounts = Record<TestRole, Credentials>;

function validCredentials(value: unknown): value is Credentials {
  if (!value || typeof value !== 'object') return false;
  const { email, password } = value as Partial<Credentials>;
  return typeof email === 'string' && /^[^\s@]+@silong\.example$/.test(email)
    && typeof password === 'string' && password.length >= 16;
}

export function readHostedTestAccounts(backend: string | undefined, config: string | undefined): TestAccounts | null {
  if (!backend || !config) return null;
  try {
    const { projectUrl, admin, landlord } = JSON.parse(config);
    const url = new URL(backend);
    if (url.protocol !== 'https:' || url.origin !== projectUrl || !validCredentials(admin) || !validCredentials(landlord)) return null;
    return { admin, landlord };
  } catch {
    return null;
  }
}
