const PRIVATE_ADMIN_EMAIL = "marketing@digitaletextil.com.br";

export function canAccessPrivateAdminModules(email?: string | null): boolean {
  return email?.trim().toLowerCase() === PRIVATE_ADMIN_EMAIL;
}

export function isPrivateAdminModule(path?: string): boolean {
  return !!path && /^\/admin\/(radar|fabric-leads|agente-crm|agente-vendedor|agente-leads|prospeccao-ia)(?:\/|$)/.test(path);
}
