import axios, { AxiosError, AxiosInstance } from 'axios';
import { toast } from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('accessToken');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.api.interceptors.response.use(
      (response) => response,
      async (error: AxiosError<any>) => {
        if (error.response?.status === 401 && error.response?.data?.code === 'TOKEN_EXPIRED') {
          const refreshToken = localStorage.getItem('refreshToken');
          if (refreshToken) {
            try {
              const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
              localStorage.setItem('accessToken', data.data.tokens.accessToken);
              error.config!.headers.Authorization = `Bearer ${data.data.tokens.accessToken}`;
              return this.api.request(error.config!);
            } catch {
              localStorage.clear();
              window.location.href = '/login';
            }
          }
        }
        return Promise.reject(error);
      }
    );
  }

  // Auth
  async login(email: string, password: string) {
    const { data } = await this.api.post('/auth/login', { email, password });
    return data;
  }

  async register(userData: any) {
    const { data } = await this.api.post('/auth/register', userData);
    return data;
  }

  async logout() {
    const { data } = await this.api.post('/auth/logout');
    return data;
  }

  async getProfile() {
    const { data } = await this.api.get('/auth/profile');
    return data;
  }

  async updateProfile(profileData: any) {
    const { data } = await this.api.patch('/auth/profile', profileData);
    return data;
  }

  async changePassword(passwords: { currentPassword: string; newPassword: string }) {
    const { data } = await this.api.post('/auth/change-password', passwords);
    return data;
  }

  // Bookings
  async getBookings(params?: any) {
    const { data } = await this.api.get('/bookings', { params });
    return data;
  }

  async getBookingById(id: string) {
    const { data } = await this.api.get(`/bookings/${id}`);
    return data;
  }

  async getBookingsByDate(date: string) {
    const { data } = await this.api.get(`/bookings/date/${date}`);
    return data;
  }

  async createBooking(bookingData: any) {
    const { data } = await this.api.post('/bookings', bookingData);
    return data;
  }

  async updateBooking(id: string, bookingData: any) {
    const { data } = await this.api.patch(`/bookings/${id}`, bookingData);
    return data;
  }

  async deleteBooking(id: string) {
    const { data } = await this.api.delete(`/bookings/${id}`);
    return data;
  }

  async getBookingStats(params?: any) {
    const { data } = await this.api.get('/bookings/stats', { params });
    return data;
  }

  // Dashboard
  async getDashboardOverview() {
    const { data } = await this.api.get('/dashboard/overview');
    return data;
  }

  async getDailyStats(params?: any) {
    const { data } = await this.api.get('/dashboard/daily-stats', { params });
    return data;
  }

  async getTodayStats() {
    const { data } = await this.api.get('/dashboard/today');
    return data;
  }

  async getWeeklyTrend() {
    const { data } = await this.api.get('/dashboard/weekly-trend');
    return data;
  }

  async getMonthlyTrend() {
    const { data } = await this.api.get('/dashboard/monthly-trend');
    return data;
  }

  async getPerformanceSummary(params?: any) {
    const { data } = await this.api.get('/dashboard/performance', { params });
    return data;
  }

  async recalculateStats(dateRange: any) {
    const { data } = await this.api.post('/dashboard/recalculate', dateRange);
    return data;
  }

  // Analytics (AI)
  async getAIInsights() {
    const { data } = await this.api.get('/analytics/insights');
    return data;
  }

  async detectPatterns() {
    const { data } = await this.api.get('/analytics/patterns');
    return data;
  }

  async generatePredictions(params?: any) {
    const { data } = await this.api.get('/analytics/predictions', { params });
    return data;
  }

  async getRecommendations(params?: any) {
    const { data} = await this.api.get('/analytics/recommendations', { params });
    return data;
  }

  async reviewRecommendation(id: string, reviewData: any) {
    const { data } = await this.api.patch(`/analytics/recommendations/${id}/review`, reviewData);
    return data;
  }

  async detectAnomalies(params?: any) {
    const { data } = await this.api.get('/analytics/anomalies', { params });
    return data;
  }

  async resolveAnomaly(id: string, notes: any) {
    const { data } = await this.api.patch(`/analytics/anomalies/${id}/resolve`, notes);
    return data;
  }

  async analyzeBookingBehavior() {
    const { data } = await this.api.get('/analytics/behavior');
    return data;
  }

  // Notifications
  async getNotifications(params?: any) {
    const { data } = await this.api.get('/notifications', { params });
    return data;
  }

  async getUnreadCount() {
    const { data } = await this.api.get('/notifications/unread-count');
    return data;
  }

  async markAsRead(id: string) {
    const { data } = await this.api.patch(`/notifications/${id}/read`);
    return data;
  }

  async markAllAsRead() {
    const { data } = await this.api.post('/notifications/mark-all-read');
    return data;
  }

  async deleteNotification(id: string) {
    const { data } = await this.api.delete(`/notifications/${id}`);
    return data;
  }

  async getNotificationPreferences() {
    const { data } = await this.api.get('/notifications/preferences');
    return data;
  }

  async updateNotificationPreferences(preferences: any) {
    const { data } = await this.api.patch('/notifications/preferences', preferences);
    return data;
  }

  // Users
  async getUsers(params?: any) {
    const { data } = await this.api.get('/users', { params });
    return data;
  }

  async createUser(userData: any) {
    const { data } = await this.api.post('/users', userData);
    return data;
  }

  async updateUser(id: string, userData: any) {
    const { data } = await this.api.patch(`/users/${id}`, userData);
    return data;
  }

  async deleteUser(id: string) {
    const { data } = await this.api.delete(`/users/${id}`);
    return data;
  }

  async assignRoles(id: string, roleIds: string[]) {
    const { data } = await this.api.post(`/users/${id}/roles`, { roleIds });
    return data;
  }

  // Roles
  async getRoles() {
    const { data } = await this.api.get('/roles');
    return data;
  }

  async getPermissions() {
    const { data } = await this.api.get('/roles/permissions');
    return data;
  }

  async createRole(roleData: any) {
    const { data } = await this.api.post('/roles', roleData);
    return data;
  }

  async assignPermissions(id: string, permissionIds: string[]) {
    const { data } = await this.api.post(`/roles/${id}/permissions`, { permissionIds });
    return data;
  }
}

export const api = new ApiService();
export default api;
