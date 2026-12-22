# Content guide

The year files in `content/` contain unit order, English and Bahasa Melayu titles, learning goals, subtopics and original questions. `content/schema.js` turns each row into a question with a stable ID and deterministic answer ordering.

## Edit a question

A row contains six fields separated by `^`.

```js
'1^How could you group the objects?^By shape~By sound~By time^0^Look at their outlines.^Shape describes the outline of an object.'
```

The fields are zero-based subtopic indices, prompt, choices separated by `~`, zero-based correct choice index, concept hint and explanation. Separate multiple topic indices with commas when the question genuinely assesses each topic.

For a numeric answer, replace the choices with an equals sign and number, such as `=4`. The fourth field remains `0`. Add the question's unit to `questionUnit` in `src/quiz.js` so equivalent numeric formats can be checked.

Keep existing rows in place when editing. IDs are derived from year, unit and row position. Append new rows to preserve existing IDs. Update `content/revision.js` if a new question belongs in the Year 6 challenge.

## Validate

Run `npm test` and `npm run coverage`. The latter regenerates `CURRICULUM.md` from the actual question tags. Review the mapping after changing a question. Tags are editorial claims and require a human review of the question itself.
