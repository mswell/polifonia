// Every UI string lives here, in both languages (docs/v1.md §9).
const en = {
  "setup.title": "Create the admin",
  "setup.intro": "This is a fresh install. The installation code is in the server log (docker compose logs).",
  "setup.submit": "Create admin and sign in",
  "setup.invalidCode": "That installation code is not valid.",
  "field.name": "Name",
  "field.email": "E-mail",
  "field.password": "Password",
  "field.installCode": "Installation code",
  "login.title": "Sign in",
  "login.submit": "Sign in",
  "login.invalid": "Wrong e-mail or password.",
  "error.passwordTooShort": "The password needs at least 8 characters.",
  "error.generic": "Something went wrong. Try again.",
  "sessions.title": "Sessions",
  "sessions.empty": "Your Sessions show up here.",
  "menu.language": "Language",
  "menu.theme": "Theme",
  "menu.theme.system": "System",
  "menu.theme.light": "Light",
  "menu.theme.dark": "Dark",
  "menu.signOut": "Sign out",
} as const;

export type MessageKey = keyof typeof en;

const ptBR: Record<MessageKey, string> = {
  "setup.title": "Criar o admin",
  "setup.intro": "Esta é uma instalação nova. O código de instalação está no log do servidor (docker compose logs).",
  "setup.submit": "Criar admin e entrar",
  "setup.invalidCode": "Esse código de instalação não vale.",
  "field.name": "Nome",
  "field.email": "E-mail",
  "field.password": "Senha",
  "field.installCode": "Código de instalação",
  "login.title": "Entrar",
  "login.submit": "Entrar",
  "login.invalid": "E-mail ou senha errados.",
  "error.passwordTooShort": "A senha precisa de pelo menos 8 caracteres.",
  "error.generic": "Algo deu errado. Tente de novo.",
  "sessions.title": "Sessões",
  "sessions.empty": "Suas Sessões aparecem aqui.",
  "menu.language": "Língua",
  "menu.theme": "Tema",
  "menu.theme.system": "Sistema",
  "menu.theme.light": "Claro",
  "menu.theme.dark": "Escuro",
  "menu.signOut": "Sair",
};

export const messages = { en, "pt-BR": ptBR };
export type Locale = keyof typeof messages;
export const LOCALES: { id: Locale; label: string }[] = [
  { id: "pt-BR", label: "Português (Brasil)" },
  { id: "en", label: "English" },
];

/** Picks the first supported browser language; falls back to en. */
export function browserLocale(langs: readonly string[] = navigator.languages): Locale {
  for (const lang of langs) {
    if (lang.toLowerCase().startsWith("pt")) return "pt-BR";
    if (lang.toLowerCase().startsWith("en")) return "en";
  }
  return "en";
}
