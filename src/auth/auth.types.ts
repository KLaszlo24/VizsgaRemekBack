export interface AuthenticatedUser {
  id: number;
  email: string;
  username: string;
  role: 'USER' | 'ADMIN';
}
