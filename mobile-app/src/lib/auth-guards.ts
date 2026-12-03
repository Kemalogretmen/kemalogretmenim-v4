export function isAuthCallbackUrl(raw: string, scheme: string) {
  if (!raw || /[\u0000-\u0020\\]/.test(raw)) return false;
  try {
    const url = new URL(raw);
    return url.protocol === scheme.toLowerCase() + ':' && url.hostname === 'auth' && !url.port && !url.username && !url.password && url.pathname === '/callback';
  } catch { return false; }
}
export function authCallbackPayload(raw: string, scheme: string): { kind: 'code'; code: string } | { kind: 'error'; message: string } | null {
  if (!isAuthCallbackUrl(raw, scheme)) return null;
  const url = new URL(raw);
  // PKCE is configured on the client. A caller-provided bearer token pair is
  // deliberately not an alternate login method: authorization codes must match
  // the verifier generated on this device by Supabase.
  if (url.searchParams.has('access_token') || url.searchParams.has('refresh_token') || /(?:^|[&#])(?:access_token|refresh_token)=/.test(url.hash)) return null;
  const error = url.searchParams.get('error');
  if (error) return { kind: 'error', message: (url.searchParams.get('error_description') || error).slice(0, 300) };
  const codes = url.searchParams.getAll('code');
  if (codes.length !== 1 || !codes[0] || codes[0].length > 4096 || /[\u0000-\u0020]/.test(codes[0])) return null;
  return { kind: 'code', code: codes[0] };
}

export function authMessage(caught: unknown, fallback: string) {
  const code = typeof caught === 'object' && caught !== null && 'code' in caught ? caught.code : '';
  switch (code) {
    case 'invalid_credentials': return 'E-posta adresi veya şifre hatalı.';
    case 'email_not_confirmed': return 'Önce e-posta adresine gönderilen doğrulama bağlantısını aç.';
    case 'user_already_exists':
    case 'email_exists': return 'Bu e-posta ile zaten bir hesap var. Giriş yapabilir veya şifreni yenileyebilirsin.';
    case 'weak_password': return 'Daha güçlü bir şifre belirle.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Çok sık deneme yapıldı. Biraz bekleyip tekrar dene.';
    case 'otp_expired':
    case 'flow_state_expired':
    case 'flow_state_not_found': return 'Bağlantının süresi dolmuş veya daha önce kullanılmış. Yeni bir bağlantı iste.';
    case 'same_password': return 'Yeni şifren önceki şifrenden farklı olmalı.';
    case 'teacher_document_type': return 'Öğretmen belgesi için JPEG, PNG veya PDF seç.';
    case 'teacher_document_size': return 'Dosya boş olmamalı ve boyutu 12 MB’ı geçmemeli.';
    default: return fallback;
  }
}

export function schoolRecordId(value: unknown) {
  return typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value) ? value : null;
}

export function teacherNeedsDocument(profile: { role: string; approval_status?: string; verification_status?: string; verification_file_path?: string } | null) {
  return profile?.role === 'teacher' && profile.approval_status !== 'active' &&
    (!profile.verification_file_path || profile.verification_status === 'rejected');
}

export type SignInDestination = 'home' | 'profile' | 'messages' | 'assignments';
export function signInDestination(value: unknown): SignInDestination {
  return value === 'profile' || value === 'messages' || value === 'assignments' ? value : 'home';
}
export type AuthIdentityTicket = { id: string; revision: number };
export function createAuthIdentityGuard() {
  let owner: string | null = null; let revision = 0;
  return {
    owner: () => owner,
    accept: (id: string | null) => { const changed = owner !== id; if (changed) revision++; owner = id; return changed; },
    invalidate: () => { revision++; owner = null; },
    ticket: (id: string): AuthIdentityTicket | null => owner === id ? { id, revision } : null,
    current: (ticket: AuthIdentityTicket | null) => !!ticket && ticket.id === owner && ticket.revision === revision,
  };
}
