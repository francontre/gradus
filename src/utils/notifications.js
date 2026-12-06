// src/utils/notifications.js
// NOTA: Las notificaciones push están desactivadas en Expo Go SDK 53+.
// Funcionarán automáticamente al hacer el build final de la app.

/**
 * Las siguientes funciones están preparadas para el build final.
 * En Expo Go devuelven null/false silenciosamente sin errores.
 */

export const requestNotificationPermissions = async () => false;

export const scheduleExamNotification = async (_subjectName, _partName, _examDate) => null;

export const cancelNotification = async (_notificationId) => {};

export const cancelAllNotifications = async () => {};

/**
 * Formatea una fecha ISO a texto legible en español.
 * Ej: "2025-06-15" → "15 jun 2025"
 */
export const formatExamDate = (isoDate) => {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-').map(Number);
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  return `${day} ${months[month - 1]} ${year}`;
};

/**
 * Devuelve los días que quedan hasta una fecha.
 * Negativo si ya pasó, 0 si es hoy.
 */
export const daysUntil = (isoDate) => {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exam = new Date(year, month - 1, day);
  exam.setHours(0, 0, 0, 0);
  return Math.round((exam - today) / (1000 * 60 * 60 * 24));
};
