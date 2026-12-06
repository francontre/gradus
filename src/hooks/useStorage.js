// src/hooks/useStorage.js
//
// Guardado y lectura de datos en el móvil (AsyncStorage).
// Reglas:
//  - Si guardar falla, se avisa al usuario (antes solo iba a un registro invisible).
//  - Si un dato está dañado, se conserva una copia aparte ANTES de que nada
//    pueda sobrescribirlo, y se avisa.

import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Prefijo de las copias de datos dañados: '@gradus_dato_danado_<clave>_<momento>'
export const CORRUPT_PREFIX = '@gradus_dato_danado_';

// Para no llenar la pantalla de avisos si varios guardados fallan seguidos.
const ALERT_COOLDOWN_MS = 15000;
let lastAlertAt = 0;

function notifyUser(title, message) {
  const now = Date.now();
  if (now - lastAlertAt < ALERT_COOLDOWN_MS) return;
  lastAlertAt = now;
  Alert.alert(title, message);
}

// Claves que no se pudieron LEER: mientras tanto no se escribe encima, o un guardado
// posterior borraría para siempre los datos reales que siguen en el móvil.
const unreadableKeys = new Set();
export const isUnreadable = (key) => unreadableKeys.has(key);

// Texto -> número corto, para que la copia de un dato dañado tenga siempre el mismo
// nombre y no se acumulen copias idénticas en cada arranque.
function hashText(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

// Solo para pruebas.
export const resetStorageAlerts = () => {
  lastAlertAt = 0;
  unreadableKeys.clear();
};

// Devuelve true si se guardó y false si falló.
export const saveData = async (key, value) => {
  if (unreadableKeys.has(key)) {
    console.error('No se guarda sobre un dato que no se pudo leer:', key);
    notifyUser(
      'No se guardó para proteger tus datos',
      'Al abrir la app no se pudieron leer tus datos, así que no se guarda nada encima para no perderlos. Cierra la app y vuelve a abrirla.',
    );
    return false;
  }
  try {
    const json = JSON.stringify(value);
    await AsyncStorage.setItem(key, json);
    return true;
  } catch (e) {
    console.error('Error guardando datos:', key, e);
    notifyUser(
      'No se pudo guardar',
      'Tu último cambio no se ha guardado en el móvil. Comprueba que tienes espacio libre e inténtalo de nuevo.',
    );
    return false;
  }
};

export const loadData = async (key) => {
  let json;
  try {
    json = await AsyncStorage.getItem(key);
    unreadableKeys.delete(key);
  } catch (e) {
    console.error('Error leyendo datos:', key, e);
    unreadableKeys.add(key);
    notifyUser(
      'No se pudieron leer tus datos',
      'Cierra la app y vuelve a abrirla. Si el problema sigue, no hagas cambios todavía.',
    );
    return null;
  }

  if (json == null) return null;

  try {
    return JSON.parse(json);
  } catch (e) {
    console.error('Datos dañados:', key, e);
    // Se guarda el texto original aparte para que no se pierda aunque luego se
    // guarden datos nuevos con la misma clave.
    try {
      await AsyncStorage.setItem(`${CORRUPT_PREFIX}${key}_${hashText(json)}`, json);
    } catch (copyError) {
      console.error('No se pudo conservar el dato dañado:', key, copyError);
    }
    notifyUser(
      'Datos dañados',
      `No se han podido leer algunos datos ("${key}"). Se ha guardado una copia aparte para no perderlos.`,
    );
    return null;
  }
};

export const removeData = async (key) => {
  try {
    await AsyncStorage.removeItem(key);
  } catch (e) {
    console.error('Error eliminando datos:', e);
  }
};
