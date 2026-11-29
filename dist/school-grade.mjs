export const schoolGrades = ['7', '8', '9', '10', '11'];

export function currentGrade(value) {
  const grade = String(value ?? '');
  return schoolGrades.includes(grade) ? grade : '';
}

const guidance = {
  7: 'Explore subjects now. Later, you can consider college after Grade 9 or continue to Grade 11.',
  8: 'Look at a few subjects and college programmes now so you have options when you reach Grade 9.',
  9: 'Compare going to college after this school year with staying in school through Grade 11.',
  10: 'Start a shortlist for after Grade 11 and check which subjects or tests you may need.',
  11: 'Check application dates, required documents and scholarships for your planned intake.'
};

export function schoolGradePicker(grade) {
  return `<div class="school-grade"><label for="current-grade">What grade are you in now?</label>
    <select id="current-grade" aria-describedby="grade-guidance">
      <option value="" ${!grade ? 'selected' : ''}>Choose a grade (optional)</option>
      ${schoolGrades.map(value => `<option value="${value}" ${grade === value ? 'selected' : ''}>Grade ${value}</option>`).join('')}
    </select>
    <p id="grade-guidance" aria-live="polite">${guidance[grade] || 'Choose your current grade for a suggested next step.'}</p>
  </div>`;
}
