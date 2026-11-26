export interface UserProfile {
  id: string;
  name: string;
  email: string;
  locality: string;
  favoriteStationId: string;
  healthProfile: 'general' | 'cyclist' | 'respiratory' | 'elderly';
  notificationsEnabled: boolean;
  avatarColor: string;
  role?: 'citizen' | 'admin';
}

export const HEALTH_PROFILE_LABELS: Record<UserProfile['healthProfile'], string> = {
  general: 'Población General',
  cyclist: 'Ciclista / Movilidad Activa',
  respiratory: 'Sensibilidad Respiratoria (Asma / EPOC)',
  elderly: 'Adulto Mayor / Niños'
};
