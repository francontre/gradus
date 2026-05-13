// src/utils/motivationMessages.js

const messages = {
  // Nota muy alta (>= 9)
  excellent: [
    { title: '¡Sobresaliente!',     body: 'Eso es dedicación de verdad. Sigue así.' },
    { title: '¡Máquina!',           body: 'Una nota así no es suerte. Es trabajo.' },
    { title: '¡Brutal!',            body: 'Ese resultado habla por sí solo.' },
    { title: '¡Perfecto!',          body: 'Difícil hacerlo mejor. Enhorabuena.' },
  ],

  // Nota buena (>= 7)
  good: [
    { title: '¡Muy bien!',          body: 'Estás en el buen camino. No pares.' },
    { title: '¡Genial!',            body: 'Una nota para estar orgulloso.' },
    { title: 'Vas muy bien',        body: 'Sigue con esta energía hasta el final.' },
    { title: '¡Buen trabajo!',      body: 'Cada nota así te acerca más al objetivo.' },
  ],

  // Objetivo alcanzado
  achieved: [
    { title: '¡Objetivo conseguido!', body: 'Lo que te propusiste, lo lograste.' },
    { title: '¡Meta cumplida!',       body: 'Este resultado no es casualidad.' },
    { title: '¡Lo conseguiste!',      body: 'Objetivo en el bolsillo. A por más.' },
  ],

  // Muy cerca del objetivo (diferencia <= 0.5)
  almostThere: [
    { title: 'Casi lo tienes',      body: 'Te falta muy poco para llegar al objetivo.' },
    { title: '¡A un paso!',         body: 'Un empujón más y lo alcanzas.' },
    { title: 'Tan cerca...',        body: 'El objetivo está al alcance de la mano.' },
  ],

  // Primera nota de la asignatura
  firstGrade: [
    { title: '¡Primer paso!',       body: 'Ya tienes la primera nota. A seguir sumando.' },
    { title: '¡Comenzamos!',        body: 'El primer registro siempre es el más especial.' },
    { title: 'En marcha',           body: 'Primera nota anotada. Vamos a por todas.' },
  ],
};

/**
 * Devuelve un mensaje motivador según el contexto de la nota introducida.
 * @param {number} grade        - Nota introducida (0-10)
 * @param {object} result       - Resultado de calcNeededGrade
 * @param {boolean} isFirstGrade - Si es la primera nota de la asignatura
 * @returns {object|null}       - { title, body } o null si no hay mensaje
 */
export const getMotivationMessage = (grade, result, isFirstGrade) => {
  const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];

  if (isFirstGrade) return rand(messages.firstGrade);
  if (result.achieved) return rand(messages.achieved);
  if (grade >= 9) return rand(messages.excellent);
  if (grade >= 7) {
    // Si además está muy cerca del objetivo
    if (result.needed !== null && result.needed <= 0.5) {
      return rand(messages.almostThere);
    }
    return rand(messages.good);
  }
  return null; // Notas bajas no generan mensaje positivo
};