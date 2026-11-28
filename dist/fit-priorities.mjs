export const priorityCards = [
  ['projects', '🛠️', 'Hands-on projects', 'Build, design or solve problems during your studies.'],
  ['placements', '💼', 'Internships and placements', 'Find opportunities to gain experience during your studies.'],
  ['research', '🔬', 'Undergraduate research', 'Work on research projects as an undergraduate.'],
  ['campus', '📍', 'Campus setting', 'Choose between a city location and a campus with its own grounds.'],
  ['cost', '💰', 'Cost and scholarships', 'Give more weight to tuition and your funding needs.'],
  ['size', '👥', 'University size', 'Think about whether you prefer a smaller or larger community.'],
  ['climate', '☀️', 'Climate', 'Consider the weather you would live in throughout the year.'],
  ['life', '🎨', 'Student life', 'Look into societies, clubs and activities outside class.']
];

export function togglePriority(current, id) {
  if (!priorityCards.some(([key]) => key === id)) return current;
  if (current.includes(id)) return current.filter(key => key !== id);
  return current.length >= 5 ? current : [...current, id];
}
