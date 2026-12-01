import { operationClient } from '@/lib/api';
export const profileApi = {
  getMe: operationClient('getMe'),
  updateProfile: operationClient('updateProfile'),
  updatePreferences: operationClient('updatePreferences'),
  updateAvatar: operationClient('updateAvatar'),
  listNotifications: operationClient('listNotifications'),
  markNotificationRead: operationClient('markNotificationRead'),
};
