export function makeYear(year) {
  return (number, title, malay, goal, topicText, rows) => {
    const id = 'y' + year + '-u' + String(number).padStart(2, '0');
    const topics = topicText.split('|');
    const questions = rows.map((row, index) => {
      const [tags, prompt, choices, key, hint, explanation] = row.split('^');
      const numeric = choices.startsWith('=');
      const options = numeric ? [] : choices.split('~');
      let answer = Number(key);
      if (!numeric) {
        const correct = options[answer];
        let seed = (year * 1000 + number * 31 + index * 17) >>> 0;
        for (let i = options.length - 1; i > 0; i--) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const j = seed % (i + 1);
          [options[i], options[j]] = [options[j], options[i]];
        }
        answer = options.indexOf(correct);
      }
      return {
        id: id + '-q' + String(index + 1).padStart(2, '0'),
        topics: tags.split(',').map(Number), prompt,
        type: numeric ? 'number' : 'choice',
        ...(numeric ? { answer: Number(choices.slice(1)) } : { options, answer }),
        hint, explanation
      };
    });
    return { id, year, number, title, malay, goal, topics, questions };
  };
}
