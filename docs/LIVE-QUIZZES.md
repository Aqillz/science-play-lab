# Live classroom quizzes

Open /play/ on a running Science Play Lab server. The practice site links to the live page when the server is available. A GitHub Pages build can also link to a separately hosted service.

## Host a game

1. Select **Host**, choose a Science quiz and select individual or two-team mode. If the server requires a teacher workspace, create or restore one in **Creator** first.
2. Open the lobby and share the six-digit PIN or join link.
3. Wait for players to appear, then start the game.
4. Each question closes on the server when its timer expires. Review the answer and leaderboard, then advance to the next question.
5. After the final question, show the podium or start redemption. Download the CSV or PDF report from the podium.

Keep the host tab open. If you refresh it, the room credential is saved in that tab’s session storage. The live home page lists rooms available in the tab. Closing the tab can remove access to the room.

## Join a game

Select **Join**, enter the PIN, choose a nickname and avatar, and wait for the host. No student account is required. Players can send reactions in the lobby, between questions and on the podium.

The server accepts one answer per question. Correct answers earn between half and all of the question’s points according to the time remaining. A wrong or missed answer earns zero. The server uses its own clock and reveals the answer after the question closes.

After three consecutive correct answers, a player earns a power. Further powers are earned at each multiple of three in the streak. Available powers rotate through double points, 50/50, time freeze and streak saver.

- **Double points** doubles the points for a correct answer.
- **50/50** removes wrong choices before the player answers.
- **Time freeze** gives that player five extra seconds. Other players keep their original deadline.
- **Streak saver** protects the current streak from the next wrong or missed answer.

A player may activate one power per question. Redemption lets each player choose one missed question and retry it for up to half its base points. The retry has a 20-second limit within the 45-second redemption period.

Team mode assigns players to the smaller team as they join. The leaderboard shows the sum of individual scores for each team.

## Create and edit quizzes

1. Open **Creator** and create a workspace. If the server requires an access key, enter the one provided by the administrator.
2. Write a title and at least two questions. Each question needs three to six distinct choices, a correct choice, a time limit and a points value.
3. Save the quiz. It appears in the host and homework lists. Editing a saved quiz affects future games and assignments. Existing sessions keep their original questions.
4. Keep a private copy of the creator key using **Copy private creator key**. Use **Restore a workspace** on another device to regain access.

Creator keys work like passwords. Anyone with a key can manage that workspace. Avoid copying keys on shared devices.

### Generate a draft

An administrator can enable the OpenAI integration. Enter a topic or notes, or import text from a PDF of up to 5 MB. PDF import reads the first 30 pages and keeps up to 12,000 characters. Scanned pages need OCR before import.

Select **Generate draft** to send the notes to OpenAI. Review the ten generated questions, answers and explanations before saving. Generation requires an API key and a configured creator access key. The server keeps the API key private.

## Set homework

In **Creator**, choose a quiz and a deadline, then publish the assignment. Share the student link with the class. Students enter a nickname and work through timed questions independently. A question that times out is skipped, even if the student leaves the tab. The assignment deadline also closes the attempt.

The creator can download CSV and PDF reports from the published homework list. Students can resume an attempt while its tab session remains available.

## Reports and privacy

Reports include nicknames, scores and question accuracy. Live reports also include tab-switch counts and redemption points. The browser reports when a player leaves the visible tab during a live question. A tab switch can happen for ordinary reasons and is not proof of cheating.

Cloudflare’s PDF reports use a basic text font and may simplify characters outside the Latin alphabet. CSV reports preserve the original names and question text.

The server stores creator credentials as hashes, along with quiz content, nicknames, answers, timing and results. Restrict access to the database and exported reports. Agree on a retention policy before using the service with students. The operator is responsible for deleting records and backups when they are no longer needed.

The bundled Science bank is public and its answers are available in the repository and static practice files. For assessments that need private questions, create a custom quiz in a creator workspace. No browser-based quiz can prevent a student from receiving help elsewhere.
