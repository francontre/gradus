// src/utils/dailyPhrases.js

const phrases = [
  {
    text: 'El éxito es la suma de pequeños esfuerzos repetidos día tras día.',
    author: 'R. Collier',
  },
  { text: 'No estudias para aprobar. Estudias para aprender.', author: 'Gradus' },
  { text: 'Cada nota que introduces es un paso hacia tu objetivo.', author: 'Gradus' },
  {
    text: 'La disciplina es elegir entre lo que quieres ahora y lo que más quieres.',
    author: 'A. Lincoln',
  },
  {
    text: 'El talento gana partidos, pero el trabajo en equipo gana campeonatos.',
    author: 'M. Jordan',
  },
  { text: 'No te compares con nadie. Sé mejor que quien eras ayer.', author: 'Gradus' },
  { text: 'El aprendizaje nunca agota la mente.', author: 'Leonardo da Vinci' },
  { text: 'La educación es el arma más poderosa para cambiar el mundo.', author: 'N. Mandela' },
  { text: 'Cae siete veces, levántate ocho.', author: 'Proverbio japonés' },
  {
    text: 'El único lugar donde el éxito viene antes que el trabajo es en el diccionario.',
    author: 'Vidal Sassoon',
  },
  { text: 'Tu futuro es creado por lo que haces hoy, no mañana.', author: 'R. Kiyosaki' },
  { text: 'Pequeños pasos cada día llevan a grandes destinos.', author: 'Gradus' },
  {
    text: 'No es que sea muy listo. Es que me quedo más tiempo con los problemas.',
    author: 'A. Einstein',
  },
  { text: 'El conocimiento es el único bien que crece cuando se comparte.', author: 'Gradus' },
  { text: 'Empieza donde estás. Usa lo que tienes. Haz lo que puedes.', author: 'A. Ashe' },
  {
    text: 'La perseverancia no es una carrera larga. Son muchas carreras cortas.',
    author: 'W. Elliott',
  },
  { text: 'Lo que no te reta, no te cambia.', author: 'Gradus' },
  {
    text: 'El mejor momento para plantar un árbol fue hace 20 años. El segundo mejor es hoy.',
    author: 'Proverbio chino',
  },
  {
    text: 'Estudiar es invertir en la única persona que siempre estará contigo.',
    author: 'Gradus',
  },
  {
    text: 'Los que dicen que es imposible no deberían interrumpir a los que lo están haciendo.',
    author: 'Proverbio',
  },
  { text: 'La motivación te pone en marcha. El hábito te mantiene en camino.', author: 'Jim Ryun' },
  { text: 'Cada experto fue alguna vez un principiante.', author: 'H. Jackson Brown' },
  { text: 'El esfuerzo de hoy es el resultado de mañana.', author: 'Gradus' },
  {
    text: 'No busques el tiempo libre. Busca la libertad que da el trabajo bien hecho.',
    author: 'Gradus',
  },
  { text: 'La excelencia no es un destino. Es un viaje continuo.', author: 'Gradus' },
  { text: 'Confía en el proceso. Los resultados llegan.', author: 'Gradus' },
  { text: 'No hay ascensor hacia el éxito. Hay que usar las escaleras.', author: 'Zig Ziglar' },
  { text: 'Tu actitud determina tu dirección.', author: 'Gradus' },
  { text: 'Lo difícil lleva tiempo. Lo imposible un poco más.', author: 'F. Nansen' },
  {
    text: 'Haz hoy lo que otros no harán y mañana tendrás lo que otros no tienen.',
    author: 'Gradus',
  },
];

/**
 * Devuelve una frase diferente cada día, siempre la misma dentro del mismo día.
 */
export const getDailyPhrase = () => {
  const today = new Date();
  const dayOfYear = Math.floor(
    (today - new Date(today.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24),
  );
  return phrases[dayOfYear % phrases.length];
};
