# Content guide

The question bank lives in `content/year-2.js`, `content/year-4.js` and `content/year-6.js`. Each file exports units in curriculum order. A unit contains its number, English title, Bahasa Melayu title, learning goal, subtopics and question rows.

## Edit a question

A row has six fields separated by `^`. This example uses a multiple-choice question.

```js
'1^How could you group the objects?^By shape~By sound~By time^0^Look at their outlines.^Shape describes the outline of an object.'
```

| Field | Meaning |
| --- | --- |
| `1` | Zero-based index of the subtopic in the unit’s subtopic list |
| Question text | A short, age-appropriate prompt |
| `By shape~By sound~By time` | Choices separated by `~` |
| `0` | Zero-based index of the correct choice in the source row |
| Hint | A clue that helps the learner reason through the question |
| Explanation | Why the answer is correct |

Use commas between subtopic indices when a question assesses more than one topic. Check the actual wording before adding a tag. The schema shuffles choice order deterministically and updates the answer index.

For a numeric question, use `=4` in the choices field and `0` in the fourth field. Add the question ID and expected unit to `questionUnit` in `src/quiz.js`. This lets the answer parser accept equivalent forms such as `4`, `4.0` and `4 m/s` for a speed question.

## Keep IDs stable

The schema derives IDs from the year, unit number and row position. For example, `y6-u07-q02` means Year 6, Unit 7, Question 2. Edit existing rows in place and append new questions where possible. Reordering rows changes IDs and can affect the revision selection or numeric unit mapping.

The Year 6 challenge is selected in `content/revision.js`. Its entries refer to unit and question numbers, so check those references after changing the bank.

## Review before publishing

1. Read the prompt, every choice, the hint and the explanation together. Check that there is one clear answer.
2. Check the science, units and age level. Use Malaysian or British spelling and keep practical activities safe.
3. Run `npm test` to check IDs, answer keys, required fields and the practice models.
4. Run `npm run coverage` to regenerate [CURRICULUM.md](../CURRICULUM.md). Review the topic tags in the resulting diff.

The coverage report lists the questions tagged for each topic. A tag shows where a topic is addressed and does not establish complete mastery of that topic.
