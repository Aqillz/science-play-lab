export function revisionQuestions(year6) {
  const pick = (unit, question) => year6.find(u => u.number === unit).questions[question - 1];
  return [pick(1, 8), pick(3, 4), pick(4, 3), pick(5, 3), pick(6, 7),
    pick(7, 2), pick(7, 3), pick(7, 4), pick(8, 5), pick(9, 4),
    pick(10, 2), pick(11, 3), pick(12, 1), pick(13, 6)];
}
