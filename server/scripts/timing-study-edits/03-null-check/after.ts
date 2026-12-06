interface User {
  name: string;
  email: string;
}

export function label(user: User | null | undefined): string {
  if (user == null) return "";
  return user.name.toUpperCase();
}

export function mailto(user: User): string {
  return "mailto:" + user.email;
}
